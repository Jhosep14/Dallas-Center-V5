const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const W = (canvas.width = 864),
  H = (canvas.height = 540);
const ease = (t) => 1 - (1 - t) ** 3;
const smooth = (t) => t * t * (3 - 2 * t);
const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerp = (a, b, f) => a + (b - a) * f;
const colors = {
  party: ["#4a2036", "#0e0b16", "#ffd1a9"],
  connections: ["#25418d", "#080e21", "#b5cfff"],
  hidden: ["#563923", "#120e12", "#ffe9c6"],
};
function fill(x, y, w, h, r, c) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = c;
  ctx.fill();
}
function ellipse(x, y, rx, ry, c) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.fill();
}
function text(s, x, y, size, color, font = "Arial", weight = 600) {
  ctx.font = weight + " " + size + "px " + font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}
function line(x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function background(kind, t, cx, cy) {
  const [light, dark, ink] = colors[kind];
  const screen = ctx.createLinearGradient(0, 0, W, H);
  screen.addColorStop(0, dark);
  screen.addColorStop(1, "#07080f");
  ctx.fillStyle = screen;
  ctx.fillRect(0, 0, W, H);
  const pool = ctx.createRadialGradient(cx, cy, 28, cx, cy, 490);
  pool.addColorStop(0, light);
  pool.addColorStop(1, light + "00");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 66; i++) {
    const x = (i * 149.2 + W + ((i % 3) - 1) * t * 9) % W;
    const y = (i * i * 73.9 + H - t * (6 + (i % 11))) % H;
    ctx.globalAlpha = 0.04 + (i % 6) * 0.024;
    ellipse(x, y, 0.65 + (i % 4) * 0.28, 0.65 + (i % 4) * 0.28, ink);
  }
  ctx.restore();
}
function hit(x, y, t, ink) {
  if (t < 0 || t > 1) return;
  const q = ease(t);
  ctx.save();
  ctx.globalAlpha = (1 - t) ** 2 * 0.82;
  ctx.beginPath();
  ctx.ellipse(x, y, 18 + q * 128, 18 + q * 104, 0, 0, Math.PI * 2);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let j = 0; j < 31; j++) {
    const a = j * 2.39996,
      distance = q * (45 + ((j * 37.37) % 126));
    const px = x + Math.cos(a) * distance,
      py = y + Math.sin(a) * distance + t * t * 35;
    line(
      px,
      py,
      px + Math.cos(a) * (5 + (j % 8)) * (1 - t),
      py + Math.sin(a) * (5 + (j % 8)) * (1 - t),
      ink,
      1 + (j % 3),
    );
  }
  ctx.restore();
}
function balloon(x, y, w, h, rotate, color, label, opacity, power = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate);
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.bezierCurveTo(32, h * 0.67, -19, h * 0.78, 7, h * 1.04);
  ctx.strokeStyle = "#fff1ee70";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, h * 0.44);
  ctx.lineTo(-6, h * 0.535);
  ctx.lineTo(6, h * 0.535);
  ctx.closePath();
  ctx.fillStyle = color[2];
  ctx.fill();
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.48);
    ctx.bezierCurveTo(
      -w * 0.28,
      h * 0.48,
      -w * 0.54,
      h * 0.13,
      -w * 0.52,
      -h * 0.12,
    );
    ctx.bezierCurveTo(
      -w * 0.5,
      -h * 0.68,
      w * 0.5,
      -h * 0.68,
      w * 0.52,
      -h * 0.12,
    );
    ctx.bezierCurveTo(w * 0.54, h * 0.13, w * 0.28, h * 0.48, 0, h * 0.48);
  };
  shape();
  const latex = ctx.createRadialGradient(
    -w * 0.23,
    -h * 0.32,
    w * 0.03,
    w * 0.19,
    h * 0.21,
    w * 0.97,
  );
  latex.addColorStop(0, color[0]);
  latex.addColorStop(0.38, color[1]);
  latex.addColorStop(0.72, color[2]);
  latex.addColorStop(1, "#18091e");
  ctx.shadowColor = "#07061080";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = latex;
  ctx.fill();
  ctx.shadowColor = "transparent";
  const bloom = ctx.createRadialGradient(
    -w * 0.24,
    -h * 0.32,
    0,
    -w * 0.24,
    -h * 0.32,
    w * 0.38,
  );
  bloom.addColorStop(0, "#ffffff65");
  bloom.addColorStop(1, "#ffffff00");
  shape();
  ctx.fillStyle = bloom;
  ctx.fill();
  if (power > 0) {
    shape();
    ctx.strokeStyle =
      "#fff2cb" +
      Math.round(power * 165)
        .toString(16)
        .padStart(2, "0");
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (label) text(label, 0, -h * 0.02, Math.max(24, w * 0.27), "#fff4f3");
  ctx.restore();
}
function party(t) {
  background("party", t, 460, 225);
  const travel = smooth(ramp(t, 1.05, 2.52));
  const squeeze = Math.sin((ramp(t, 2.47, 3.22) * Math.PI) / 2);
  const cut = ramp(t, 3.23, 3.4);
  const float = (shift) => Math.sin(t * 1.9 + shift) * 12;
  balloon(
    65 + float(0.9),
    132 + float(3),
    103,
    127,
    -0.28,
    ["#f2d1e0", "#905d90", "#35254c"],
    "",
    0.6,
  );
  balloon(
    804 + float(0.5),
    339 + float(2),
    138,
    160,
    0.28,
    ["#90c6e7", "#4c658f", "#2d2b62"],
    "",
    0.46,
  );
  balloon(
    161 + float(3),
    455 + float(1),
    117,
    135,
    0.2,
    ["#c392d4", "#744c94", "#30244d"],
    "",
    0.51,
  );
  balloon(
    714 + float(3),
    111 + float(2),
    88,
    110,
    0.29,
    ["#f2b7a1", "#a15369", "#582b58"],
    "",
    0.56,
  );
  const centerY = 254 + (1 - travel) * float(0.6);
  const left = lerp(271, 359, travel),
    right = lerp(603, 505, travel);
  if (t < 3.4) {
    ctx.save();
    const chord = smooth(ramp(t, 1.58, 2.34)) * (1 - cut);
    ctx.globalAlpha = chord * 0.8;
    line(left + 48, centerY, right - 48, centerY, "#ffeac4", 2);
    for (let i = 0; i < 5; i++)
      ellipse(lerp(left + 58, right - 58, i / 4), centerY, 1.6, 1.6, "#fff4d0");
    ctx.restore();
    balloon(
      left,
      centerY,
      165 * (1 - squeeze * 0.1),
      192 * (1 + squeeze * 0.09),
      lerp(-0.18, 0.02, travel),
      ["#ffbda2", "#e65c66", "#8a2348"],
      "HOT",
      1 - cut,
      chord,
    );
    balloon(
      right,
      centerY,
      165 * (1 - squeeze * 0.1),
      192 * (1 + squeeze * 0.09),
      lerp(0.18, -0.02, travel),
      ["#b8e7fb", "#488cc5", "#304d9e"],
      "COLD",
      1 - cut,
      chord,
    );
  }
  hit(363, 256, (t - 3.2) / 1.45, "#ffac8f");
  hit(502, 256, (t - 3.24) / 1.43, "#a2e3ff");
  const land = ease(ramp(t, 3.71, 4.47));
  if (land) {
    ctx.save();
    ctx.globalAlpha = land;
    text(
      "hot  /  cold",
      432,
      239 + (1 - land) * 19,
      84,
      "#fff1de",
      "Georgia",
      400,
    );
    text("OPPOSITES", 432, 316 + (1 - land) * 13, 21, "#ffd3be");
    ctx.restore();
  }
}
const words = [
  "lemon",
  "shirt",
  "grape",
  "jacket",
  "peach",
  "rose",
  "plum",
  "daisy",
  "socks",
  "tulip",
  "iris",
  "scarf",
];
const group = [0, 2, 4, 6];
function tile(x, y, w, h, word, active, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "#02040c95";
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, active ? "#fff9df" : "#284789");
  g.addColorStop(1, active ? "#eac272" : "#121d3d");
  fill(x - w / 2, y - h / 2, w, h, 7, g);
  ctx.shadowColor = "transparent";
  line(
    x - w / 2 + 10,
    y - h / 2 + 0.7,
    x + w / 2 - 10,
    y - h / 2 + 0.7,
    active ? "#fff8e7" : "#9dbaff52",
    1,
  );
  text(word, x, y + 1, 27, active ? "#251f2e" : "#eef2ff", "Georgia", 400);
  ctx.restore();
}
function connections(t) {
  background("connections", t, 432, 243);
  const move = smooth(ramp(t, 2.52, 3.63));
  const split = ease(ramp(t, 3.43, 4.16));
  ctx.save();
  ctx.translate(432, 272);
  ctx.scale(1.025 - move * 0.025, 1.025 - move * 0.025);
  ctx.translate(-432, -272);
  for (let k = 0; k < 2; k++) {
    ctx.strokeStyle = k ? "#83a5f415" : "#a1bafb27";
    ctx.lineWidth = 1;
    ctx.strokeRect(89 - k * 13, 124 - k * 13, 686 + k * 26, 289 + k * 26);
  }
  words.forEach((word, i) => {
    const active = group.includes(i);
    if (active && move > 0.01) return;
    const row = Math.floor(i / 4),
      col = i % 4,
      shift = smooth(ramp(t, 0.08 + i * 0.024, 0.75 + i * 0.026));
    const x = 183 + col * 166,
      y = 171 + 94 * row + (1 - shift) * 22;
    const selected = active && t > 1.07 + group.indexOf(i) * 0.28;
    tile(
      x,
      y,
      150,
      76,
      word,
      selected,
      (0.55 + shift * 0.45) * (active ? 1 : 1 - 0.77 * move),
    );
  });
  if (move > 0) {
    group.forEach((i, j) => {
      const x = lerp(183 + (i % 4) * 166, 183 + j * 166, move);
      const arc = Math.sin(Math.PI * move);
      const verticalClearance = [0, -50, 64, 0][j];
      const y =
        lerp(171 + 94 * Math.floor(i / 4), 265, move) + arc * verticalClearance;
      tile(x, y, 150 + move * 3, 76, words[i], true, 1);
    });
    ctx.save();
    ctx.globalAlpha = split;
    line(106, 191, 758, 191, "#cfe1ff62", 1);
    text("FRUIT", 432, 148 + (1 - split) * 17, 43, "#fff1c9", "Georgia", 400);
    line(106, 340, 758, 340, "#cfe1ff39", 1);
    ctx.restore();
  }
  ctx.restore();
}
const media = {};
function photo(key, x, y, w, h) {
  const image = media[key];
  if (!image) return;
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale,
    sh = h / scale;
  ctx.drawImage(
    image,
    (image.naturalWidth - sw) / 2,
    (image.naturalHeight - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}
function print(key, x, y, w, h, angle, alpha, selected) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "#06040799";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  fill(-w / 2, -h / 2, w, h, 5, selected ? "#ffe2ac" : "#ede5d5");
  ctx.shadowColor = "transparent";
  photo(key, -w / 2 + 7, -h / 2 + 7, w - 14, h - 24);
  line(
    -w * 0.28,
    h * 0.37,
    w * 0.28,
    h * 0.37,
    selected ? "#926237" : "#cfc4b0",
  );
  ctx.restore();
}
function hidden(t) {
  background("hidden", t, 562, 240);
  const lift = smooth(ramp(t, 1.41, 2.48)) * (1 - smooth(ramp(t, 3.66, 4.43)));
  const top = 151 - 83 * lift,
    bot = 290 + 8 * lift,
    dx = 557,
    dw = 176;
  const pedestal = ctx.createRadialGradient(dx, 481, 2, dx, 481, 150);
  pedestal.addColorStop(0, "#0a0808ec");
  pedestal.addColorStop(1, "#0a080800");
  ellipse(dx, 478, 190, 36, pedestal);
  ellipse(dx, 478, 109, 20, "#b8925d79");
  ellipse(dx, 471, 109, 19, "#755944");
  const focus = smooth(ramp(t, 1.05, 1.69));
  const flight = smooth(ramp(t, 2.07, 3.48));
  const done = smooth(ramp(t, 3.7, 4.47));
  const dim = (1 - done) * 0.69 + 0.31;
  text("mountain biking", 267, 145, 41, "#fff1d2", "Georgia", 400);
  print("tv", 187, 281, 130, 120, -0.16, 0.66 * dim, false);
  print("skate", 273, 363, 126, 117, 0.23, 0.57 * dim, false);
  if (!lift && t < 1.41) ctx.drawImage(media.doll, dx - dw / 2, top, dw, 318);
  else {
    ctx.save();
    ctx.globalAlpha = lift;
    const gold = ctx.createRadialGradient(dx, 304, 7, dx, 304, 120);
    gold.addColorStop(0, "#ffcf816b");
    gold.addColorStop(1, "#ffcf8100");
    ellipse(dx, 304, 130, 120, gold);
    ellipse(dx, bot + 9, 76, 20, "#2b1914");
    ellipse(dx, bot + 10, 63, 15, "#bd8148");
    ctx.restore();
    ctx.drawImage(media.bot, dx - dw / 2, bot, dw, 179);
    ctx.drawImage(media.top, dx - dw / 2, top, dw, 139);
  }
  if (t < 3.46) {
    const px = lerp(341, dx, flight),
      py = lerp(281, bot + 5, flight) - Math.sin(Math.PI * flight) * 149;
    const scale = 1 + 0.13 * focus - 0.76 * flight;
    print(
      "bike",
      px,
      py,
      148 * scale,
      136 * scale,
      lerp(0.12, -1.42, flight),
      1 - ramp(flight, 0.94, 1),
      focus > 0.35,
    );
  }
  hit(dx, bot + 10, (t - 3.34) / 1.15, "#ffe2a1");
  if (done) {
    ctx.save();
    ctx.globalAlpha = done;
    text(
      "Word matched",
      267,
      308 + (1 - done) * 12,
      26,
      "#ffe1ad",
      "Arial",
      500,
    );
    ctx.restore();
  }
}
window.loadMedia = async (sources) => {
  await Promise.all(
    Object.entries(sources).map(async ([key, src]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      media[key] = img;
    }),
  );
};
window.render = (kind, t) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ({ party, connections, hidden })[kind](t);
  return canvas.toDataURL("image/png").split(",")[1];
};
