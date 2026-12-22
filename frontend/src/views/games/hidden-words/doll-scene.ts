import {
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from "three";

// Pixel coordinates in the transparent atlas. The join is at row 442 on
// every doll. Revolve the turned wood profile around its vertical axis.
const seam = 442;
// Each fraction is relative to that round's original responsive doll size.
const roundScale = [0.5, 0.6, 0.7, 0.8];
export const growth = (index: number) =>
  (1 + index * 0.045) * roundScale[index];
const profile = [
  [8, 0],
  [10, 35],
  [16, 60],
  [24, 81],
  [40, 108],
  [60, 130],
  [90, 150],
  [120, 163],
  [150, 171],
  [180, 173],
  [210, 172],
  [240, 169],
  [270, 170],
  [300, 177],
  [330, 191],
  [360, 205],
  [390, 216],
  [420, 224],
  [seam, 228],
  [460, 229],
  [490, 230],
  [520, 227],
  [550, 222],
  [580, 215],
  [610, 205],
  [640, 193],
  [670, 178],
  [700, 159],
  [713, 154],
  [720, 157],
  [734, 163],
  [750, 165],
  [758, 161],
  [768, 139],
  [774, 91],
  [778, 0],
];

function shell(index: number, upper: boolean, atlas: Texture) {
  const part = new Group();
  const curve = profile.filter(([y]) => (upper ? y <= seam : y >= seam));
  const turned = new LatheGeometry(
    curve.reverse().map(([y, radius]) => new Vector2(radius, seam - y)),
    96,
  );
  // Project the front-facing painted artwork without stretching the face.
  const { position, uv } = turned.attributes;
  const center = [249, 750, 1251, 1752][index];
  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      (center + position.getX(i) * 0.989) / 2001,
      1 - (seam - position.getY(i)) / 786,
    );
  }
  part.add(
    new Mesh(turned, new MeshBasicMaterial({ map: atlas, alphaTest: 0.45 })),
  );

  // A hollow stepped joint. No flat cover over the opening: the photo
  // crosses the back lip and is occluded by the front wall as it falls.
  function wood(color: string, ...points: [number, number][]) {
    const path = points.map(([r, y]) => new Vector2(r, upper ? -y : y));
    const geometry = new LatheGeometry(path, 80);
    const vertices = geometry.attributes.position;
    const shades = [];
    // Warm light from the left, with a darker grain inside the joint.
    for (let i = 0; i < vertices.count; i++) {
      const depth = Math.abs(vertices.getY(i));
      const light = 0.84 - 0.0017 * vertices.getX(i) + 0.001 * vertices.getZ(i);
      const shade = light * Math.max(0.09, 1 - depth / 104);
      shades.push(shade, shade, shade);
    }
    geometry.setAttribute("color", new Float32BufferAttribute(shades, 3));
    part.add(
      new Mesh(
        geometry,
        new MeshBasicMaterial({ color, vertexColors: true, side: DoubleSide }),
      ),
    );
  }
  wood("#c47a40", [228, 0], [211, 1], [211, 15]);
  wood("#ffda92", [211, 15], [205, 19], [201, 19]);
  wood("#de9b57", [201, 19], [199, 19]);
  wood("#ffdc9c", [199, 19], [188, 19]);
  wood("#c88444", [188, 19], [185, 12], [185, 0]);
  wood("#874523", [185, 0], [177, -53]);
  wood("#2b1312", [177, -53], [140, -174], [0, -175]);
  return part;
}

function photo(image: HTMLImageElement) {
  const paper = document.createElement("canvas");
  paper.width = paper.height = 512;
  const ctx = paper.getContext("2d")!;
  ctx.fillStyle = "#fffaf1";
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 512, 42);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(16, 16, 480, 480, 28);
  ctx.clip();
  const { naturalWidth: w, naturalHeight: h } = image;
  const size = Math.min(w, h);
  ctx.drawImage(
    image,
    (w - size) / 2,
    (h - size) / 2,
    size,
    size,
    16,
    16,
    480,
    480,
  );
  const texture = new CanvasTexture(paper);
  texture.colorSpace = SRGBColorSpace;
  return new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: texture, transparent: true }),
  );
}

function sparkle() {
  const star = new Shape();
  star.moveTo(0, 1);
  star.quadraticCurveTo(0.1, 0.12, 0.8, 0);
  star.quadraticCurveTo(0.1, -0.12, 0, -1);
  star.quadraticCurveTo(-0.1, -0.12, -0.8, 0);
  star.quadraticCurveTo(-0.1, 0.12, 0, 1);
  return new Mesh(
    new ShapeGeometry(star),
    new MeshBasicMaterial({ color: "#ffedac", side: DoubleSide }),
  );
}

function shadow() {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 128;
  const ctx = surface.getContext("2d")!;
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#341509a8");
  fade.addColorStop(0.5, "#723d1f44");
  fade.addColorStop(1, "#7f401000");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map, transparent: true }),
  );
}

function range(t: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}
function ease(t: number) {
  return t * t * (3 - 2 * t);
}

export function createScene(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 4000);
  camera.position.z = 2000;
  const scene = new Scene();
  const atlas = new Texture(image);
  atlas.colorSpace = SRGBColorSpace;
  atlas.needsUpdate = true;
  const dolls = Array.from({ length: 4 }, (_, index) => {
    const body = new Group();
    const lid = shell(index, true, atlas);
    const base = shell(index, false, atlas);
    body.add(lid, base);
    scene.add(body);
    return { body, lid, base };
  });
  const stars = Array.from({ length: 19 }, sparkle);
  const contact = shadow();
  scene.add(...stars, contact);
  const amber = new Color("#ef9924");
  const cream = new Color("#fff4be");
  let card: ReturnType<typeof photo> | undefined;

  function prepare(source?: HTMLImageElement) {
    if (card) {
      scene.remove(card);
      card.geometry.dispose();
      card.material.map?.dispose();
      card.material.dispose();
      card = undefined;
    }
    if (source) {
      card = photo(source);
      scene.add(card);
    }
  }

  function resize(width: number, height: number) {
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
  }

  function draw(
    index: number,
    t: number,
    doll: DOMRect,
    source?: DOMRect,
    destination = doll,
  ) {
    const scale = doll.height / 786;
    const x = doll.x + doll.width / 2;
    const y = -(doll.y + seam * scale);
    const nesting = !source;
    const active = nesting ? index + 1 : index;
    for (const [i, { body }] of dolls.entries())
      body.visible = i === active || i === index;
    const { body, lid, base } = dolls[active];
    const lift = nesting ? 1 : ease(range(t, 0.02, 0.34));
    const close = ease(range(t, 0.685, 0.9));
    const bounce = Math.sin(Math.PI * range(t, 0.9, 1));
    const open = lift * (1 - close) + 0.042 * bounce;
    const land = nesting ? ease(range(t, 0.835, 1)) : 0;
    const move = nesting ? ease(range(t, 0, 0.27)) - land : 0;
    const cx = x + (camera.right / 2 - x) * move;
    const nextSize = destination.height / 786;
    const displaySize =
      Math.min(-camera.bottom * 0.00068, camera.right * 0.00146) *
      roundScale[active];
    const landingY = -(destination.y + seam * nextSize);
    const cy = y + (camera.bottom * 0.55 - y) * move + (landingY - y) * land;
    body.position.set(cx, cy, 0);
    body.scale.setScalar(nextSize + (displaySize - nextSize) * move);
    const travel = nesting
      ? (1 - ease(range(t, 0.23, 0.555))) * (-camera.bottom / body.scale.x)
      : 0;
    lid.position.set(open * 36, open * (nesting ? 275 : 209) + travel, 0);
    lid.rotation.set(-open * 0.11, 0, -open * 0.096);
    base.position.y = nesting ? -open * 244 - travel : 0;
    base.rotation.x = open * 0.215;
    contact.visible = nesting;
    contact.position.set(cx, cy + (base.position.y - 329) * body.scale.x, -460);
    contact.scale.set(645 * body.scale.x, 115 * body.scale.x, 1);

    if (nesting) {
      const inner = dolls[index];
      inner.body.position.set(cx, cy, 0);
      inner.body.scale.setScalar(
        scale + (displaySize * 0.45 - scale) * ease(range(t, 0.05, 0.53)),
      );
      inner.lid.position.set(0, 0, 0);
      inner.lid.rotation.set(0, 0, 0);
      inner.base.position.y = inner.base.rotation.x = 0;
    } else if (source && card) {
      // Approach above the joint, then fall vertically into its hollow core.
      const fly = ease(range(t, 0, 0.54));
      const drop = range(t, 0.52, 0.755) ** 2;
      const arc = Math.sin(Math.PI * fly);
      const startX = source.x + source.width / 2;
      const startY = -(source.y + source.height / 2);
      const fromAbove = startY - cy > 250 * scale;
      card.position.set(
        startX + (cx - startX) * fly,
        startY +
          (cy + 106 * scale - startY) * fly +
          (fromAbove ? -64 : 118) * scale * arc -
          257 * scale * drop,
        350 * scale * (1 - ease(range(t, 0.41, 0.55))),
      );
      card.scale.setScalar(source.width * (1 - fly) + 150 * scale * fly);
      card.rotation.set(-0.3 * drop, -0.45 * arc, -0.23 * arc + 0.1 * drop);
      card.visible = t < 0.76;
    }
    for (const [i, star] of stars.entries()) {
      const p = range(t, 0.565 + (i % 4) * 0.033, 0.96 + (i % 3) * 0.02);
      const side = i % 2 ? 1 : -1;
      const spread = 110 + ((i * 71) % 248);
      star.position.set(
        cx + side * (46 + p * spread) * scale,
        cy + scale * (p * (280 + ((i * 83) % 409)) - 407 * p * p),
        280 * scale,
      );
      star.scale.setScalar(
        body.scale.x * (8 + (i % 5) * 4) * Math.sin(p * Math.PI),
      );
      star.rotation.z = p * side * 1.45;
      star.material.color.copy(cream).lerp(amber, p);
    }
    renderer.render(scene, camera);
  }
  function dispose() {
    prepare();
    scene.traverse((node) => {
      if (node instanceof Mesh) {
        node.geometry.dispose();
        node.material.dispose();
      }
    });
    atlas.dispose();
    contact.material.map?.dispose();
    renderer.dispose();
  }
  return { prepare, resize, draw, dispose };
}
