import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Assemble each rigid part once. Batch the individual plates, bolts and
// running gear into one draw call per finish, including their local transforms.
function assembly() {
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function add(
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material)!.push(geometry.translate(x, y, z));
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    bevel = 0,
    tilt = 0,
  ) {
    const geom = bevel
      ? new RoundedBoxGeometry(w, h, d, 1, bevel)
      : new T.BoxGeometry(w, h, d).toNonIndexed();
    add(geom.rotateZ(tilt), m, x, y, z);
  }
  function drum(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    axis: "x" | "y" | "z" = "z",
  ) {
    const geom = new T.CylinderGeometry(
      r,
      r,
      d,
      r > 0.15 ? 24 : 8,
    ).toNonIndexed();
    if (axis === "z") geom.rotateX(Math.PI / 2);
    if (axis === "x") geom.rotateZ(Math.PI / 2);
    add(geom, m, x, y, z);
  }
  function build() {
    const group = new T.Group();
    for (const [material, geos] of parts) {
      const batch = new T.Mesh(mergeGeometries(geos), material);
      group.add(batch);
      geos.forEach((g) => g.dispose());
    }
    return group;
  }
  return { box, drum, build };
}

export function buildLauncher() {
  const paint = (color: number, metalness = 0.28, roughness = 0.58) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const green = paint(0x555e4e),
    olive = paint(0x889078),
    rim = paint(0xabb097);
  const steel = paint(0x383f40, 0.5),
    shadow = paint(0x181c21),
    rubber = paint(0x13161b, 0, 0.9);
  const hub = paint(0x768179, 0.55, 0.37),
    gold = paint(0xf3a63b),
    white = paint(0xddd7b9);
  const light = new T.MeshBasicMaterial({ color: 0xffb44b });
  const red = new T.MeshBasicMaterial({ color: 0xff3a19 });
  const base = assembly(),
    rack = assembly();
  // Low trailer, twin bogies, wheel arches and stabilizers.
  base.box(shadow, 0, 0.83, 0, 8.2, 0.47, 2.48, 0.07);
  base.box(green, 0, 1.21, 0, 8.7, 0.35, 2.82, 0.04);
  base.box(olive, 0, 1.41, 0, 8.82, 0.09, 2.92, 0.015);
  for (const side of [-1, 1]) {
    for (const offset of [1.9, 3.22]) {
      const x = offset * side;
      base.drum(rubber, x, 0.63, 1, 0.625, 0.82);
      base.drum(shadow, x, 0.63, 1.42, 0.47, 0.045);
      base.drum(hub, x, 0.63, 1.45, 0.365, 0.052);
      base.drum(green, x, 0.63, 1.49, 0.296, 0.04);
      base.drum(steel, x, 0.63, 1.54, 0.155, 0.1);
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        base.box(
          rubber,
          x + 0.61 * Math.cos(angle),
          0.63 + 0.61 * Math.sin(angle),
          1,
          0.075,
          0.118,
          0.84,
          0,
          angle,
        );
        if (i % 3 === 0)
          base.drum(
            rim,
            x + 0.238 * Math.cos(angle),
            0.63 + 0.238 * Math.sin(angle),
            1.524,
            0.027,
            0.05,
          );
      }
    }
    base.box(steel, 2.55 * side, 1.31, 1.39, 2.8, 0.11, 0.54, 0.02);
    for (const z of [-1.28, 1.28]) {
      base.box(steel, 4.08 * side, 0.94, z, 0.47, 0.38, 0.54);
      base.drum(steel, 4.08 * side, 0.65, z, 0.14, 0.99, "y");
      base.drum(hub, 4.08 * side, 0.26, z, 0.082, 0.35, "y");
      base.box(shadow, 4.08 * side, 0.07, z, 0.61, 0.12, 0.58);
      base.box(gold, 4.08 * side, 0.95, z + 0.28, 0.4, 0.22, 0.02);
      for (let i = -1; i <= 1; i++)
        base.box(
          shadow,
          4.08 * side + i * 0.145,
          0.95,
          z + 0.296,
          0.07,
          0.25,
          0.02,
          0,
          -0.38,
        );
    }
    base.box(steel, side * 4.02, 1.28, 1.46, 0.47, 0.19, 0.12);
    base.box(
      side > 0 ? light : red,
      side * 4.02,
      1.28,
      1.54,
      0.26,
      0.105,
      0.05,
    );
    base.box(white, side * 1.55, 1.23, 1.421, 0.32, 0.066, 0.02);
    base.box(olive, side * 0.55, 0.87, 1.25, 1.01, 0.68, 0.55, 0.04);
    base.box(green, side * 0.55, 0.87, 1.54, 0.88, 0.55, 0.04);
    base.box(steel, side * 0.55, 1.01, 1.578, 0.27, 0.08, 0.04);
    for (let i = 0; i < 6; i++)
      base.box(steel, side * 0.55, 0.675 + 0.039 * i, 1.574, 0.68, 0.02, 0.015);
  }
  // Electronics cabinet and its antenna.
  base.box(green, -3.32, 2, 0, 1.68, 1.09, 2.32, 0.065);
  base.box(olive, -3.32, 2.55, 0, 1.8, 0.1, 2.38, 0.02);
  base.box(steel, -3.32, 2, 1.17, 1.44, 0.83, 0.03);
  for (let i = 0; i < 8; i++)
    base.box(hub, -3.56, 1.67 + i * 0.09, 1.207, 0.8, 0.038, 0.06);
  base.box(olive, -2.84, 2, 1.21, 0.46, 0.79, 0.065, 0.02);
  base.box(shadow, -2.84, 2.13, 1.26, 0.33, 0.28, 0.04);
  base.box(light, -2.84, 2.14, 1.31, 0.24, 0.07, 0.04);
  base.drum(steel, -3.94, 2.76, 0.74, 0.07, 0.4, "y");
  base.drum(steel, -3.94, 3.56, 0.74, 0.024, 1.3, "y");
  base.drum(red, -3.94, 4.22, 0.74, 0.04, 0.09, "y");
  base.box(shadow, -3.49, 2.63, 1, 0.25, 0.12, 0.25);
  base.drum(light, -3.49, 2.77, 1, 0.085, 0.18, "y");

  base.drum(shadow, 0, 1.56, 0, 1.55, 0.24, "y");
  base.drum(hub, 0, 1.71, 0, 1.49, 0.11, "y");
  base.box(green, 0, 1.96, 0, 2.72, 0.46, 2.59, 0.05);
  base.box(olive, 0, 2.19, 1.32, 1.72, 0.9, 0.21, 0.095);
  base.drum(steel, 0, 2.48, 1.49, 0.53, 0.2);
  base.drum(hub, 0, 2.48, 1.61, 0.36, 0.1);
  base.drum(green, 0, 2.48, 1.69, 0.19, 0.09);
  for (let i = 0; i < 8; i++)
    base.drum(
      white,
      0.29 * Math.cos(i * 0.7854),
      2.48 + 0.29 * Math.sin(i * 0.7854),
      1.693,
      0.029,
      0.04,
    );

  // Four independent square canisters, recessed end plates, raised rails,
  // bands, latches and stencilled safety markings.
  for (const row of [-1, 1])
    for (const col of [-1, 1]) {
      const y = row * 0.55,
        z = col * 0.55;
      rack.box(green, 2.38, y, z, 6.45, 1.06, 1.06, 0.055);
      rack.box(olive, 2.38, y, z, 6.32, 0.85, 1.085, 0.035);
      for (const sign of [-1, 1]) {
        rack.box(rim, 2.38, y + sign * 0.433, z, 6.28, 0.043, 1.105);
        rack.box(steel, 2.38, y + sign * 0.32, z, 6.21, 0.023, 1.104);
        const end = sign > 0 ? 5.64 : -0.88;
        rack.box(steel, end, y, z, 0.165, 1.06, 1.06, 0.032);
        rack.box(rim, end + sign * 0.088, y, z, 0.036, 0.934, 0.93);
        rack.box(shadow, end + sign * 0.12, y, z, 0.055, 0.83, 0.83);
        rack.drum(steel, end + sign * 0.153, y, z, 0.372, 0.034, "x");
        rack.drum(shadow, end + sign * 0.174, y, z, 0.29, 0.02, "x");
      }
      for (const x of [-0.54, 0.54, 1.85, 3.13, 4.4, 5.29]) {
        rack.box(green, x, y, z, 0.136, 1.115, 1.128, 0.018);
        rack.box(hub, x - 0.044, y, z, 0.033, 1.12, 1.132);
        rack.box(steel, x, y, z + 0.57, 0.167, 0.24, 0.04);
        rack.drum(rim, x, y, z + 0.6, 0.043, 0.024);
      }
      rack.box(gold, 4.99, y, z, 0.124, 1.09, 1.115);
      rack.box(white, 3.51, y + 0.1, z + 0.557, 0.36, 0.105, 0.023);
      for (let i = 0; i < 3; i++)
        rack.box(
          white,
          3.61,
          y - 0.04 - i * 0.058,
          z + 0.557,
          0.53,
          0.022,
          0.023,
        );
    }
  for (const x of [-0.7, 1.22, 4.13, 5.48]) {
    rack.box(steel, x, 0, 0, 0.14, 2.29, 2.32, 0.018);
    rack.box(olive, x + 0.065, 0, 0, 0.038, 2.32, 2.346);
  }
  rack.box(steel, 1.6, -1.19, 0, 5.7, 0.17, 1.93);
  rack.box(green, 1.6, -1.29, 0.8, 5.6, 0.11, 0.27);
  const chassis = base.build(),
    tubes = rack.build();
  const root = new T.Group();
  root.add(chassis, tubes);
  chassis.rotation.y = -0.22;
  root.rotation.x = 0.12;
  tubes.rotation.order = "YXZ";
  tubes.rotation.y = -0.54;
  tubes.rotation.z = 0.84;
  tubes.position.y = 2.48;
  const tip = new T.Object3D();
  tip.position.set(5.86, 0.56, 0.56);
  tubes.add(tip);
  // The piston follows a lug under the elevating rack.
  const lug = new T.Object3D();
  lug.position.set(3.62, -1.28, 0.92);
  tubes.add(lug);
  const sleeve = new T.Mesh(new T.CylinderGeometry(0.132, 0.132, 1, 12), steel);
  const rod = new T.Mesh(new T.CylinderGeometry(0.082, 0.082, 1, 12), rim);
  root.add(rod, sleeve);
  const anchor = new T.Vector3(2.93, 1.46, 1.16);
  const up = new T.Vector3(0, 1, 0);
  function aim(angle: number, recoil: number) {
    tubes.rotation.z = angle;
    tubes.position.x = -recoil * Math.cos(angle);
    tubes.position.y = 2.48 - recoil * Math.sin(angle);
    tubes.updateMatrix();
    const end = lug.position.clone().applyMatrix4(tubes.matrix);
    anchor.x = 2.93 * Math.cos(angle) * 1.34;
    const delta = end.clone().sub(anchor);
    rod.scale.y = delta.length();
    rod.position.lerpVectors(anchor, end, 0.5);
    sleeve.position.lerpVectors(anchor, end, 0.28);
    sleeve.scale.y = rod.scale.y * 0.56;
    rod.quaternion.setFromUnitVectors(up, delta.normalize());
    sleeve.quaternion.copy(rod.quaternion);
  }
  return { root, aim, tip };
}

export function buildInterceptor() {
  const missile = assembly();
  const white = new T.MeshStandardMaterial({
    color: 0xe2e8ed,
    roughness: 0.35,
  });
  const dark = new T.MeshStandardMaterial({ color: 0x262f38 });
  const band = new T.MeshBasicMaterial({ color: 0xff9b20 });
  missile.drum(white, 0, 0, 0, 0.095, 1.14, "y");
  missile.drum(dark, 0, -0.53, 0, 0.11, 0.12, "y");
  missile.drum(band, 0, 0.36, 0, 0.1, 0.082, "y");
  for (const s of [-1, 1])
    missile.box(dark, 0.12 * s, -0.41, 0, 0.13, 0.38, 0.034, 0, s * 0.35);
  const body = missile.build();
  const cone = new T.Mesh(new T.ConeGeometry(0.096, 0.31, 12), white);
  cone.position.y = 0.725;
  body.add(cone);
  return body;
}
