const STEP = 1 / 60;
const WALL_GAP = 6;
const CONTACT_GAP = 6;

export function launchBalloon(order, bounds, entryX) {
  const { width, height, balloonWidth, balloonHeight } = bounds;
  const inlet = ((order + 1) * 0.61803398875) % 1;
  return {
    x: entryX ?? balloonWidth / 2 + (width - balloonWidth) * (0.18 + inlet * 0.64),
    y: height + balloonHeight / 2,
    vx: 0,
    vy: -height * 0.37,
    age: 0,
    phase: order * 2.4,
    entered: false,
  };
}

export function launchBurst(entries, bounds, firstOrder) {
  // Translate the whole formation below the field so it enters without overlapping.
  const firstVisibleY = bounds.height + bounds.balloonHeight / 2;
  const offset = firstVisibleY - Math.min(...entries.map(({ y }) => y));
  return entries.map(({ x, y }, index) => ({
    ...launchBalloon(firstOrder + index, bounds, x),
    y: y + offset,
    // The same drag as a single arrival slows the burst to its normal floating speed.
    vy: -bounds.height * 1.95,
  }));
}

export function findBalloonEntry(bodies, bounds, order) {
  const left = bounds.balloonWidth / 2 + WALL_GAP;
  const right = bounds.width - left;
  if (right < left) return null;

  const entryY = bounds.height - bounds.balloonHeight / 2 - WALL_GAP;
  const blocked = [];
  for (const body of bodies) {
    // Check the entire path from below the field to a fully visible balloon.
    const dy = Math.max(0, entryY - body.y) / (bounds.balloonHeight + CONTACT_GAP);
    if (dy >= 1) continue;
    const radius = (bounds.balloonWidth + CONTACT_GAP) * Math.sqrt(1 - dy * dy);
    blocked.push([body.x - radius, body.x + radius]);
  }

  const preferred = launchBalloon(order, bounds).x;
  const candidates = [preferred, left, right, ...blocked.flat()];
  let best = null;
  for (const x of candidates) {
    if (x < left || x > right || blocked.some(([start, end]) => x > start && x < end)) continue;
    if (best === null || Math.abs(x - preferred) < Math.abs(best - preferred)) best = x;
  }
  return best;
}

export function findBurstEntries(bodies, bounds, count) {
  const { width, height, balloonWidth, balloonHeight } = bounds;
  const left = balloonWidth / 2 + WALL_GAP;
  const right = width - left;
  const ceiling = balloonHeight / 2 + WALL_GAP;
  const floor = height - ceiling;
  const dx = balloonWidth + CONTACT_GAP;
  const dy = balloonHeight + CONTACT_GAP;
  if (right < left || floor < ceiling) return null;

  const lanes = [];
  for (let x = left; x < right; x += 4) lanes.push(x);
  for (let x = left; x < right; x += dx) lanes.push(x);
  lanes.push(right);
  lanes.sort((a, b) => a - b);

  function pack(minimumY) {
    const occupied = [...bodies];
    const entries = [];
    while (entries.length < count) {
      let best = null;
      for (const x of lanes) {
        let y = minimumY;
        for (const other of occupied) {
          const distance = Math.abs(x - other.x) / dx;
          if (distance < 1) y = Math.max(y, other.y + dy * Math.sqrt(1 - distance ** 2));
        }
        // This point is reachable straight up from below without crossing any balloon.
        if (y <= floor && (!best || y < best.y)) best = { x, y };
      }
      if (!best) break;
      entries.push(best);
      occupied.push(best);
    }
    return entries;
  }

  const lower = pack(Math.min(floor, ceiling + height * 0.22));
  if (lower.length === count) return lower;
  // Use the higher field if it admits more balloons, even if some must wait.
  const higher = pack(ceiling);
  const entries = higher.length > lower.length ? higher : lower;
  return entries.length ? entries : null;
}

function contain(body, bounds) {
  const left = Math.min(bounds.width / 2, bounds.balloonWidth / 2 + WALL_GAP);
  const right = bounds.width - left;
  const ceiling = bounds.balloonHeight / 2 + WALL_GAP;
  if (body.x < left || body.x > right) {
    body.x = Math.max(left, Math.min(right, body.x));
    body.vx = 0;
  }
  if (body.y < ceiling) {
    body.y = ceiling;
    body.vy = Math.max(0, body.vy);
  }
  const floor = bounds.height - bounds.balloonHeight / 2 - WALL_GAP;
  if (body.y <= floor) body.entered = true;
  if (body.entered && body.y > floor) {
    body.y = floor;
    body.vy = Math.min(0, body.vy);
  }
}

function separate(a, b, contactWidth, contactHeight) {
  // In this scaled space the two balloon ellipses behave like circles.
  const dx = (b.x - a.x) / contactWidth;
  const dy = (b.y - a.y) / contactHeight;
  const distance = Math.hypot(dx, dy);
  if (distance >= 1) return;

  const nx = distance > 0 ? dx / distance : 1;
  const ny = distance > 0 ? dy / distance : 0;
  const correction = (1 - distance) / 2;
  a.x -= nx * correction * contactWidth;
  b.x += nx * correction * contactWidth;
  a.y -= ny * correction * contactHeight;
  b.y += ny * correction * contactHeight;

  const closingSpeed = (b.vx - a.vx) * nx / contactWidth + (b.vy - a.vy) * ny / contactHeight;
  if (closingSpeed < 0) {
    const impulse = -closingSpeed * 0.52;
    a.vx -= nx * impulse * contactWidth;
    b.vx += nx * impulse * contactWidth;
    a.vy -= ny * impulse * contactHeight;
    b.vy += ny * impulse * contactHeight;
  }
}

export function advanceBalloons(bodies, bounds, seconds) {
  const contactWidth = bounds.balloonWidth + CONTACT_GAP;
  const contactHeight = bounds.balloonHeight + CONTACT_GAP;
  const riseSpeed = bounds.height * 0.81;

  // Small substeps keep contacts stable when the display drops a frame.
  while (seconds > 0) {
    const dt = Math.min(STEP, seconds);
    seconds -= dt;
    const drag = 1 - Math.exp(-5 * dt);
    for (const body of bodies) {
      body.age += dt;
      const sideDrift = body.entered ? 18 * Math.sin(body.age * 1.35 + body.phase) : 0;
      body.vx += (sideDrift - body.vx) * drag;
      body.vy += (-riseSpeed - body.vy) * drag;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      contain(body, bounds);
    }

    for (let pass = 0; pass < 7; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          separate(bodies[i], bodies[j], contactWidth, contactHeight);
        }
      }
      for (const body of bodies) contain(body, bounds);
    }
  }
}
