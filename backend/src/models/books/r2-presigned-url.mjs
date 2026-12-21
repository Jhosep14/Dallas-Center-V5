const encoder = new TextEncoder();

function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value) {
  return crypto.subtle.digest("SHA-256", encoder.encode(value));
}

async function hmac(key, value) {
  const rawKey = typeof key === "string" ? encoder.encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(value)));
}

function canonicalObjectPath(key) {
  return `/${key.split("/").map(encodeRfc3986).join("/")}`;
}

function signingTimestamp(date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

/**
 * @typedef {object} R2PresignedUrlOptions
 * @property {string} accountId
 * @property {string} accessKeyId
 * @property {string} secretAccessKey
 * @property {string} bucketName
 * @property {string} key
 * @property {"GET" | "HEAD"} [method]
 * @property {number} [expiresIn]
 * @property {Date} [now]
 */

/**
 * Create a Signature Version 4 URL that lets the browser read one private R2 object
 * directly. The secret key is used only while calculating the signature and is never
 * included in the returned URL.
 *
 * @param {R2PresignedUrlOptions} options
 */
export async function createR2PresignedUrl(options) {
  const {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    key,
    method = "GET",
    expiresIn = 7200,
    now = new Date(),
  } = options;

  if (![accountId, accessKeyId, secretAccessKey, bucketName, key].every((value) => value.trim())) {
    throw new Error("R2 signing configuration is incomplete.");
  }
  if (method !== "GET" && method !== "HEAD") throw new Error("Unsupported presigned URL method.");
  if (!Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 604800) {
    throw new Error("Presigned URL expiry must be between 1 second and 7 days.");
  }
  if (Number.isNaN(now.getTime())) throw new Error("Presigned URL date is invalid.");

  const timestamp = signingTimestamp(now);
  const shortDate = timestamp.slice(0, 8);
  const region = "auto";
  const service = "s3";
  const terminal = "aws4_request";
  const credentialScope = `${shortDate}/${region}/${service}/${terminal}`;
  const host = `${bucketName}.${accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = canonicalObjectPath(key);
  const query = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Content-Sha256": "UNSIGNED-PAYLOAD",
    "X-Amz-Credential": `${accessKeyId}/${credentialScope}`,
    "X-Amz-Date": timestamp,
    "X-Amz-Expires": String(expiresIn),
    "X-Amz-SignedHeaders": "host",
  });
  const canonicalQuery = [...query.entries()]
    .map(([name, value]) => [encodeRfc3986(name), encodeRfc3986(value)])
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    timestamp,
    credentialScope,
    hex(await sha256(canonicalRequest)),
  ].join("\n");
  const dateKey = await hmac(`AWS4${secretAccessKey}`, shortDate);
  const regionKey = await hmac(dateKey, region);
  const serviceKey = await hmac(regionKey, service);
  const signingKey = await hmac(serviceKey, terminal);
  const signature = hex(await hmac(signingKey, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
