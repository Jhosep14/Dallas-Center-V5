import {
  flight,
  ease,
  palette,
  type Game,
  type Bead,
  type Group,
  type Position,
} from "./game";
import { Track, separation, pointBetween } from "./track";
import { glassRenderer } from "./glass";
import { aiming, floor, gate, glow, letter, Shards, socket } from "./art";

export function createBoard(
  el: HTMLDivElement,
  game: Game,
  onAim: (group: Group | null) => void,
) {
  const base = el.querySelector<HTMLCanvasElement>("[data-floor]")!;
  const fx = el.querySelector<HTMLCanvasElement>("[data-effects]")!;
  const renderer = glassRenderer(
    el.querySelector<HTMLCanvasElement>("[data-glass]")!,
  );
  const c = fx.getContext("2d")!;
  const entrance = gate(false),
    exit = gate(true);
  const shards = new Shards();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let track: Track,
    d = 0,
    time = 0,
    cells = 0;
  let pointer: Position | null = null;
  let held: { start: Position; bead: Bead } | null = null;
  let selected: Bead | null = null;
  let keyboard = false;
  const positions = new Map<Bead, Position>();
  const at = (bead: Bead) => positions.get(bead)!;
  function layout() {
    positions.clear();
    for (const group of game.groups) {
      for (const { bead, position } of track.layout(game, group))
        positions.set(bead, position);
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    const ratio = Math.min(2, window.devicePixelRatio);
    track = new Track(w, h);
    layout();
    cells = game.cells;
    d = track.length / cells;
    for (const layer of [base, fx]) {
      layer.width = Math.round(w * ratio);
      layer.height = Math.round(h * ratio);
      layer.getContext("2d")!.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    floor(base.getContext("2d")!, track, d);
    renderer.resize(track, d, ratio);
    const { center, idol, next } = track;
    for (const [key, value] of Object.entries({
      cx: center.x,
      cy: center.y,
      size: idol,
      nx: next.x,
      ny: next.y,
      ball: d,
    }))
      el.style.setProperty("--" + key, value + "px");
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();

  function select(bead: Bead | null) {
    if (bead === selected) return;
    selected = bead;
    onAim(bead?.group ?? null);
  }
  function aim(p: Position | null, press = false) {
    keyboard = false;
    pointer = p;
    if (!p || press) held = null;
    select(p ? near(p) : null);
    if (press && p && selected?.empty && !game.busy)
      held = { start: p, bead: selected };
  }
  function near(p: Position): Bead | null {
    // A tap stays on its logical gap if the word rounds a bend between
    // press and release. A deliberate drag picks a different target.
    if (held) {
      if (
        positions.has(held.bead) &&
        separation(held.start, p) < Math.max(7, 0.3 * d)
      )
        return held.bead;
      held = null;
    }
    // Prefer a slot if the player touches its rim. Never snap across
    // a whole marble or silently pick a different word with the right letter.
    let closest: Bead | null = null;
    let best = Infinity;
    for (const [bead, position] of positions) {
      const distance = separation(p, position);
      const tol = bead.empty
        ? Math.max(d * 0.66, Math.min(20, d * 0.8))
        : d * 0.56;
      const score = distance - (bead.empty ? d * 0.22 : 0);
      if (distance <= tol && score < best) {
        best = score;
        closest = bead;
      }
    }
    return closest;
  }
  function fire(p?: Position) {
    if (game.busy || game.finished) return;
    if (p) aim(p);
    if (!p && !selected) return;
    if (
      p &&
      !selected &&
      game.incoming &&
      track
        .layout(game, game.incoming)
        .some(
          ({ position, slot }) => slot > 0 && separation(position, p) < d * 0.7,
        )
    )
      return;
    const target = selected ? at(selected) : p!;
    if (separation(track.muzzle, target) < track.idol * 0.19) return;
    game.fire(selected, {
      x: target.x / track.width,
      y: target.y / track.height,
    });
    aim(null);
  }
  function cycle(direction: number) {
    const list = game.gaps;
    if (!list.length || game.busy) return;
    const previous = selected ? list.indexOf(selected) : -1;
    const next =
      previous < 0
        ? direction > 0
          ? 0
          : list.length - 1
        : (previous + direction + list.length) % list.length;
    keyboard = true;
    select(list[next]);
  }
  function burst(group: Group) {
    for (const bead of group.beads)
      shards.burst(at(bead), palette[group.color], d * 0.5);
  }

  function render(dt: number) {
    if (cells !== game.cells) resize();
    if (!track) return;
    layout();
    time += dt;
    const { muzzle, next, idol, width, height } = track;
    const anim = reduce ? 0 : time;
    const ammoRadius = idol * 0.188;
    const beads = game.beads;
    const shot = game.shot;
    if (game.busy || game.finished) {
      held = null;
      select(null);
    } else if (!keyboard && pointer) select(near(pointer));
    c.clearRect(0, 0, width, height);
    for (const [t, stamp] of [
      [0, entrance],
      [1, exit],
    ] as const) {
      const p = track.at(t);
      const r = d * 0.82;
      const warning = t === 1 && game.groups.length && game.danger;
      glow(
        c,
        p,
        2 * r,
        t ? "#ff5f16" : "#00e48c",
        warning ? 0.92 : 0.32 + 0.09 * Math.sin(anim * 4),
      );
      c.save();
      c.translate(p.x, p.y);
      if (!t) {
        const dir = track.curve.getTangentAt(0);
        c.rotate(Math.atan2(-dir.y, -dir.x));
      }
      c.drawImage(stamp, -1.48 * r, -1.48 * r, 2.96 * r, 2.96 * r);
      c.restore();
      if (warning) glow(c, p, r, "#ff0000", 0.32 + 0.2 * Math.cos(anim * 11));
    }

    if (game.freeze) {
      c.save();
      c.strokeStyle = "#6bdcff";
      c.lineWidth = d * 1.24;
      c.lineCap = "round";
      c.globalAlpha = 0.22;
      c.beginPath();
      for (let i = 0; i <= 240; i++) {
        const p = track.at(i / 240);
        c.lineTo(p.x, p.y);
      }
      c.stroke();
      c.restore();
    }
    if (!game.busy && (selected || pointer)) {
      aiming(c, muzzle, selected ? at(selected) : pointer!, ammoRadius, anim);
    }

    const hint = game.hint
      ? beads.find((b) => b.empty && b.letter === game.ammo)
      : null;
    const gapButtons = el.querySelectorAll<HTMLElement>("[data-gap]");
    // The rolling train emerges behind the green gate. It has no active
    // targets until its final marble has come into view.
    if (game.incoming) {
      const color = palette[game.incoming.color];
      for (const { bead, position, slot } of track.layout(
        game,
        game.incoming,
      )) {
        if (slot <= 0.76) continue;
        const r = d * 0.492 * ease(Math.min(1, (slot - 0.76) / 0.66));
        if (r < 1) continue;
        if (bead.empty) socket(c, position, r, color, false, false, anim);
        else {
          renderer.marble(position.x, position.y, r, color, slot);
          letter(c, position, r, bead.letter);
        }
      }
    }
    let gapIndex = 0;
    for (const b of beads) {
      const pos = at(b);
      const color = palette[b.group.color];
      const r = d * 0.492;
      const filled =
        shot?.correct && shot.bead?.group === b.group && shot.time >= flight;
      if (b.empty) {
        socket(c, pos, r, color, b === selected, b === hint, anim);
        const button = gapButtons[gapIndex++];
        if (button)
          button.style.transform =
            "translate(" + (pos.x - r) + "px," + (pos.y - r) + "px)";
      } else {
        renderer.marble(pos.x, pos.y, r, color, b.at + game.travel * 0.45);
        if (filled || b.group === selected?.group) {
          c.beginPath();
          c.arc(pos.x, pos.y, r * 0.975, 0, Math.PI * 2);
          c.lineWidth = Math.max(1, r * 0.075);
          c.strokeStyle = filled ? "#fff693" : "#fffbd09c";
          c.stroke();
        }
        letter(c, pos, r, b.letter);
      }
    }

    if (game.next) {
      const r = idol * 0.119;
      renderer.marble(next.x, next.y, r, "#e08612", 0, 2);
      letter(c, next, r, game.next);
    }

    if (shot && (!shot.correct || shot.time < flight)) {
      const q = { x: shot.to.x * width, y: shot.to.y * height };
      const t = Math.min(1, shot.time / flight);
      const p = pointBetween(muzzle, q, t);
      const r = ammoRadius * (1 - t) + d * 0.49 * t;
      if (t < 1) {
        for (let i = 1; i < 9; i++) {
          const tail = pointBetween(muzzle, q, Math.max(0, t - i * 0.022));
          glow(c, tail, r * 0.98, "#ffcb49", 0.38 - i * 0.039);
        }
        const lift = Math.sin(t * Math.PI);
        p.y -= lift * d * 0.45;
        glow(
          c,
          { x: p.x, y: p.y + d * 0.35 + lift * d * 0.72 },
          r * 1.25,
          "#161005",
          0.55,
        );
      } else {
        const bounce = (shot.time - flight) / 0.4;
        p.x += (muzzle.x - q.x) * 0.34 * bounce;
        p.y +=
          d * (2 * bounce * bounce - 1.6 * bounce) +
          (muzzle.y - q.y) * 0.24 * bounce;
        glow(c, q, r * 2, "#ff3c17", 1 - bounce);
        c.globalAlpha = 1 - bounce;
      }
      const remaining =
        t < 1 ? 1 : Math.max(0.01, 1 - (shot.time - flight) / 0.4);
      renderer.marble(
        p.x,
        p.y,
        r * remaining,
        t < 1 ? "#ffb300" : "#ff5529",
        time * 4,
        3,
      );
      letter(c, p, r * remaining, shot.letter);
      c.globalAlpha = 1;
    } else if (game.ammo) {
      renderer.marble(muzzle.x, muzzle.y, ammoRadius, "#ffb509", anim * 0.8, 2);
      letter(c, muzzle, ammoRadius, game.ammo);
    }
    shards.draw(c, dt);
    renderer.paint();
  }
  function destroy() {
    observer.disconnect();
    renderer.dispose();
  }
  return {
    render,
    destroy,
    aim,
    fire,
    cycle,
    burst,
    selectGap(i: number) {
      keyboard = true;
      select(game.gaps[i] ?? null);
    },
  };
}
