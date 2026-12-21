import { GraphQLScalarType, Kind } from "graphql";
import { createSchema, createYoga } from "graphql-yoga";
import { SITE_ORIGIN } from "../config/environment";
import { requireContext } from "../middleware/request-context";
import { requireAccount } from "../models/auth/session";
import { operations } from "../routes/operations";
import { coreResolvers, coreTypeDefs } from "./core";
function literal(n: any): any {
  if (n.kind === Kind.NULL) return null;
  if (n.kind === Kind.LIST) return n.values.map(literal);
  if (n.kind === Kind.OBJECT)
    return Object.fromEntries(
      n.fields.map((f: any) => [f.name.value, literal(f.value)]),
    );
  if (n.kind === Kind.INT || n.kind === Kind.FLOAT) return Number(n.value);
  if (n.kind === Kind.BOOLEAN) return n.value;
  return n.value;
}
const JSONScalar = new GraphQLScalarType({
  name: "JSON",
  serialize: (v) => v,
  parseValue: (v) => v,
  parseLiteral: literal,
});
async function invoke(op: (typeof operations)[number], input: any = {}) {
  const context = requireContext();
  const { request, response } = context;
  // Mutations in a single document run serially and can change permissions.
  if (op.method !== "GET") context.accountRead = undefined;
  try {
    if (op.path.startsWith("/api/test/")) await requireAccount();
    let pathname = op.path;
    for (const [key, value] of Object.entries(input.params || {}))
      pathname = pathname.replace(
        `[${key}]`,
        encodeURIComponent(String(value)),
      );
    if (/\[/.test(pathname))
      throw new Error("Required route parameters are missing.");
    const url = new URL(pathname, SITE_ORIGIN);
    for (const [k, v] of Object.entries(input.query || {}))
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers))
      if (
        typeof value === "string" &&
        !["content-length", "connection", "transfer-encoding"].includes(key)
      )
        headers.set(key, value);
    headers.set("host", new URL(SITE_ORIGIN).host);
    headers.set("content-type", "application/json");
    const req = new Request(url, {
      method: op.method,
      headers,
      body: op.method === "GET" ? undefined : JSON.stringify(input.body ?? {}),
    });
    Object.defineProperty(req, "nextUrl", { value: url });
    const result = await (op.handler as any)(req, {
      params: Promise.resolve(input.params || {}),
    });
    const cookie = result.headers.get("set-cookie");
    if (cookie) response.append("Set-Cookie", cookie);
    let body: any;
    const value = await result.text();
    try {
      body = JSON.parse(value);
    } catch {
      body = { error: value };
    }
    return { status: result.status, body };
  } catch (error: any) {
    const status = error.status || 400;
    if (status >= 500) console.error(error);
    return {
      status,
      body: { error: error.message || "The operation failed." },
    };
  }
}
const queries = operations.filter((o) => o.method === "GET"),
  mutations = operations.filter((o) => o.method !== "GET");
export const yoga = createYoga({
  logging: false,
  graphqlEndpoint: "/graphql",
  graphiql: process.env.NODE_ENV !== "production",
  schema: createSchema({
    typeDefs: [
      coreTypeDefs,
      `scalar JSON\ninput OperationInput {params:JSON query:JSON body:JSON}\ntype OperationResult {status:Int! body:JSON}\ntype Query {${queries.map((o) => `${o.field}(input:OperationInput):OperationResult!`).join("\n")}}\ntype Mutation {${mutations.map((o) => `${o.field}(input:OperationInput):OperationResult!`).join("\n")}}`,
    ],
    resolvers: {
      ...coreResolvers(operations, invoke),
      JSON: JSONScalar,
      Query: {
        ...coreResolvers(operations, invoke).Query,
        ...Object.fromEntries(
          queries.map((o) => [
            o.field,
            (_: unknown, { input }: any) => invoke(o, input),
          ]),
        ),
      },
      Mutation: {
        ...coreResolvers(operations, invoke).Mutation,
        ...Object.fromEntries(
          mutations.map((o) => [
            o.field,
            (_: unknown, { input }: any) => invoke(o, input),
          ]),
        ),
      },
    },
  }),
});
