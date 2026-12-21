import * as T from "three";
import { buildInterceptor, buildLauncher } from "./launcher";
import { createMeteor } from "./meteor";
import { Burst, embers, glow, plume, type Point } from "./effects";
import { flightTime, type Event, type Target, type Round } from "./game";

export function createScene(
  canvas: HTMLCanvasElement,
  effects: HTMLCanvasElement,
  labels: HTMLElement,
  round: Round,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  const ctx = effects.getContext("2d")!;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3000);
  camera.position.z = 1500;
  const launcher = buildLauncher();
  const basalt = new T.TextureLoader().load(
    "/assets/meteor-defense/basalt.webp",
  );
  basalt.wrapS = basalt.wrapT = T.RepeatWrapping;
  const slots = Array.from({ length: round.lanes }, (_, lane) => {
    const meteor = createMeteor(lane, basalt);
    const missile = buildInterceptor();
    scene.add(meteor.root, missile);
    return { meteor, missile, origin: null as Point | null };
  });
  scene.add(launcher.root);
  const sky = new T.HemisphereLight(0xcbdcff, 0x825d50, 1.73);
  const key = new T.DirectionalLight(0xe1efff, 2.65);
  key.position.set(4, 7, 4.9);
  const rim = new T.DirectionalLight(0xffb06e, 3.8);
  rim.position.set(-6, 4, -4);
  const flare = new T.PointLight(0xff7029, 0, 0, 1.5);
  scene.add(sky, key, rim, flare);
  let width = 0,
    height = 0,
    baseY = 0,
    scale = 0,
    radius = 0,
    upper = 0;
  let time = 0,
    angle = 0.84,
    recoil = 0,
    shake = 0;
  let bursts: Burst[] = [];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const muzzle = new T.Vector3();
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    effects.width = Math.floor(width * dpr);
    effects.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    const narrow = width < 720;
    const dock =
      height < 520
        ? 55
        : narrow
          ? 116
          : Math.min(109, Math.max(80, height * 0.113));
    baseY = height - dock - (narrow ? 18 : 9);
    scale = Math.max(5, Math.min(height * 0.033, width * 0.047));
    radius = Math.max(
      10,
      Math.min(height * 0.044, width * (narrow ? 0.059 : 0.036), 54),
    );
    upper =
      height < 520
        ? height * 0.21
        : narrow
          ? Math.min(height * 0.33, 159)
          : Math.max(85, height * 0.178);
    launcher.root.scale.setScalar(scale);
    launcher.root.position.set(0, height / 2 - baseY, 200);
    canvas.parentElement!.style.setProperty("--ground", baseY + "px");
    canvas.parentElement!.style.setProperty("--scale", scale + "px");
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function location(t: Target) {
    const lane = t.lane;
    const progress = t.fall;
    const start = (
      round.lanes === 4 ? [0.185, 0.382, 0.592, 0.773] : [0.19, 0.51, 0.823]
    )[lane];
    const finish = (
      round.lanes === 4 ? [0.115, 0.3, 0.687, 0.875] : [0.15, 0.5, 0.85]
    )[lane];
    const r = radius * ([0.94, 0.8, 1.06, 0.88][lane] + progress * 0.15);
    const x = width * (start + progress * (finish - start));
    const y = upper + (baseY - upper - r * 1.3) * progress;
    return { x, y, r };
  }

  function event({ cue, target }: Event) {
    if (!target) return;
    if (cue === "fire") {
      recoil = 1;
      slots[target.lane].origin = null;
    } else if (cue === "impact" || cue === "hit") {
      const p = location(target);
      const impact = cue === "impact";
      const text = impact ? target.word.english : "+" + target.points;
      bursts.push(new Burst(p, text, impact));
      if (!reduce) shake = impact ? 7 : 2;
    }
  }

  function render(dt: number) {
    time += dt;
    ctx.clearRect(0, 0, width, height);
    const locked = round.locked;
    const firing = round.targets.find(
      (t) => t.shot !== null && !slots[t.lane].origin,
    );
    // Hold the bearing through impact unless the player selects another word.
    const target =
      firing ?? locked ?? round.targets.find((t) => t.shot !== null);
    const focus = target ? location(target) : null;
    const goal = focus
      ? T.MathUtils.clamp(
          Math.atan2(
            Math.max(0, baseY - scale * 2.48 - focus.y),
            focus.x - width / 2,
          ),
          0.32,
          Math.PI - 0.53,
        )
      : 0.84;
    angle = T.MathUtils.damp(angle, goal, firing ? 43 : 13, dt);
    recoil *= Math.exp(-dt * 10);
    launcher.aim(angle, recoil * 0.42);
    launcher.root.updateMatrixWorld();
    const marker = new T.Vector3();
    for (const [x, y, z, size, color] of [
      [-3.49, 2.77, 1, 0.57, "#ff9e27"],
      [-3.94, 4.22, 0.74, 0.36, "#ff3211"],
      [-4.02, 1.28, 1.54, 0.44, "#ff3719"],
      [4.02, 1.28, 1.54, 0.52, "#ff9b15"],
    ] as const) {
      marker.set(x, y, z).applyMatrix4(launcher.root.children[0].matrixWorld);
      glow(
        ctx,
        { x: width / 2 + marker.x, y: height / 2 - marker.y },
        scale * size,
        color,
        0.56,
      );
    }
    launcher.tip.getWorldPosition(muzzle);
    flare.position.copy(muzzle);
    flare.position.z += scale;
    flare.intensity = scale ** 1.5 * recoil * 32;
    shake *= Math.exp(-dt * 9);
    if (shake > 0.12)
      canvas.parentElement!.style.transform =
        "translateY(" + Math.sin(time * 122) * shake + "px)";
    else canvas.parentElement!.style.transform = "";
    for (const { meteor, missile } of slots)
      meteor.root.visible = missile.visible = false;
    for (const t of round.targets) {
      const { x, y, r } = location(t);
      const slant = [0.39, 0.36, -0.31, -0.5][t.lane];
      const slot = slots[t.lane];
      const { meteor, missile } = slot;
      meteor.root.visible = true;
      meteor.root.position.set(x - width / 2, height / 2 - y, 0);
      meteor.root.scale.setScalar(r);
      meteor.animate(reduce ? 0 : time, slant);
      embers(ctx, { x, y }, r, slant, reduce ? 0 : time);
      const label = labels.querySelector<HTMLElement>(
        '[data-lane="' + t.lane + '"]',
      );
      if (label) {
        const top = Math.min(y + r + 8, baseY - (width < 720 ? 65 : 78));
        label.style.transform =
          "translate(" +
          Math.round(x) +
          "px," +
          Math.round(top) +
          "px) translateX(-50%)";
        label.style.setProperty("--center", y - top + "px");
        label.style.setProperty("--radius", r + "px");
      }
      if (t.shot !== null) {
        const fraction = Math.max(0, (t.shot - 0.09) / (flightTime - 0.09));
        if (!fraction) continue;
        // Keep each missile's launch point even when the next lock slews the turret.
        slot.origin ??= {
          x: muzzle.x / width + 0.5,
          y: 0.5 - muzzle.y / height,
        };
        const from = { x: slot.origin.x * width, y: slot.origin.y * height };
        const dx = x - from.x,
          dy = y - from.y;
        const progress = 0.28 * fraction + 0.72 * fraction * fraction;
        const pos = { x: from.x + progress * dx, y: from.y + progress * dy };
        missile.position.set(pos.x - width / 2, height / 2 - pos.y, 420);
        missile.scale.setScalar(scale * (1.32 - 0.58 * progress));
        missile.rotation.z = Math.atan2(-dx, -dy);
        missile.visible = true;
        plume(ctx, from, pos, progress, missile.scale.x);
      }
    }
    if (recoil > 0.1)
      glow(
        ctx,
        { x: width / 2 + muzzle.x, y: height / 2 - muzzle.y },
        scale * 1.8,
        "#ffad36",
        recoil,
      );
    for (const burst of bursts) {
      burst.age += dt;
      burst.render(ctx, radius);
    }
    bursts = bursts.filter((b) => b.age < 1.12);
    renderer.render(scene, camera);
  }

  function destroy() {
    observer.disconnect();
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    basalt.dispose();
    renderer.dispose();
  }
  return { render, event, destroy };
}
