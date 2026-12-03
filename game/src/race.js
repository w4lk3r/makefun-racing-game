// createRace(track, spec, seed) owns all mutable state. stepRace(race, dt, controls)
// advances one physics tick; its player event flags are reused until the next tick.
// standings(race) returns a sorted copy. car.s wraps at the stripe, car.dist is
// validated race distance, car.speed is signed forward speed, and times are seconds.
import { CARS } from "./cars.js";
import { PALETTE, PHYSICS as P, START_COUNTDOWN, TOTAL_LAPS } from "./config.js";
import { driveAI } from "./ai.js";
import { createRandom } from "./random.js";
import { nearestSample, trackPoint } from "./tracks.js";

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const MAX_SKIDS = 700;

function compareCars(a, b) {
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  if (a.finished) return a.finishTime - b.finishTime || a.finishFraction - b.finishFraction || a.id - b.id;
  return b.dist - a.dist || a.id - b.id;
}

export function standings(race) { return race.cars.slice().sort(compareCars); }

export function createRace(track, playerCar, seed = 1) {
  const random = createRandom(seed);
  const specs = [playerCar, ...CARS.filter(spec => spec.id !== playerCar.id), playerCar];
  const cars = specs.map((spec, id) => {
    const dist = [-75, -20, -31, -87][id];
    const gridLane = (id === 1 || id === 3 ? 1 : -1) * track.width * 0.19;
    const p = trackPoint(track, dist);
    const x = p.x - gridLane * Math.sin(p.angle), y = p.y + gridLane * Math.cos(p.angle);
    const s = nearestSample(track, x, y).s;
    return {
      id, name: id === 0 ? "You" : ["Sable", "Reed", "Vale"][id - 1], spec,
      x, y, angle: p.angle, vx: 0, vy: 0, speed: 0, slip: 0, ...IDLE,
      dist: s - track.length, s, lap: 1, place: [3, 1, 2, 4][id], finished: false, finishTime: null, finishFraction: 0,
      splits: 0, lapStart: 0, lastLap: null, bestLap: null, onTrack: true, lateral: gridLane, skidTimer: 0,
      color: id === 3 ? PALETTE.rivals[2] : spec.color, accent: spec.accent, shape: spec.shape,
      lane: track.width * ([0, 0.19, -0.17, 0.04][id] + (random() - 0.5) * 0.045),
    };
  });
  return { track, cars, player: cars[0], playerPlace: cars[0].place, order: cars.slice().sort(compareCars),
    phase: "countdown", countdown: START_COUNTDOWN, time: 0, resultsTime: 0, sectors: Math.ceil(track.length / 80),
    skids: [], dust: [], decisionTimer: 0, events: { started: false, lap: false, finished: false, hit: false } };
}

function controls(car, input) {
  car.steer = clamp(input.steer ?? 0, -1, 1);
  car.throttle = clamp(input.throttle ?? 0, 0, 1);
  car.brake = clamp(input.brake ?? 0, 0, 1);
  car.handbrake = !!input.handbrake;
}

function drive(car, dt, bounds) {
  const st = car.spec.stats;
  const moving = clamp(car.speed / 64, -1, 1);
  const slide = car.handbrake && car.speed > 55;
  const yaw = P.steerRate * st.steer * (slide ? 1 + 0.35 * st.drift : 1);
  car.angle += car.steer * moving * yaw * dt;
  const c = Math.cos(car.angle), s = Math.sin(car.angle);
  let fwd = car.vx*c + car.vy*s;
  const grip = (slide ? P.driftGrip / st.drift : P.grip) * st.grip * (car.onTrack ? 1 : P.offTrackGrip);
  car.slip = (car.vy*c - car.vx*s) * Math.exp(-grip * dt);
  const resistance = P.rolling + P.drag * fwd*fwd + (car.onTrack ? 0 : 55) + (slide ? 25 : 0);
  fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), resistance * dt);
  fwd += dt * (car.throttle * st.accel - car.brake * (fwd > 0 ? P.brake * st.brake : st.accel * 0.48));
  const limit = st.topSpeed * (car.onTrack ? P.maxSpeedScale : P.offTrackSpeed);
  if (fwd > limit) fwd = Math.max(limit, fwd - (car.onTrack ? st.accel : 480) * dt);
  car.speed = Math.max(-P.reverse, fwd);
  car.vx = car.speed*c - car.slip*s;
  car.vy = car.speed*s + car.slip*c;
  car.x = clamp(car.x + car.vx * dt, bounds.minX - 40, bounds.maxX + 40);
  car.y = clamp(car.y + car.vy * dt, bounds.minY - 40, bounds.maxY + 40);
}

function separate(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy);
  const overlap = 2 * P.carRadius - gap;
  if (overlap <= 0) return false;
  const nx = gap ? dx / gap : 1, ny = gap ? dy / gap : 0;
  const share = b.spec.stats.mass / (a.spec.stats.mass + b.spec.stats.mass);
  const push = overlap * 0.65;
  const impulse = Math.max(0, (a.vx - b.vx)*nx + (a.vy - b.vy)*ny) * 1.08;
  a.x -= nx*push*share; a.y -= ny*push*share;
  b.x += nx*push*(1-share); b.y += ny*push*(1-share);
  a.vx -= nx*impulse*share; a.vy -= ny*impulse*share;
  b.vx += nx*impulse*(1-share); b.vy += ny*impulse*(1-share);
  return true;
}

// Virtual timing gates roughly every 80 units. A grass excursion can rejoin
// within its sector; a missed gate requires returning to it, not a free jump.
function progress(race, car, dt) {
  const { track } = race, L = track.length;
  const p = nearestSample(track, car.x, car.y);
  let delta = p.s - car.s;
  delta -= L * Math.round(delta / L);
  const previousS = car.s, wasOn = car.onTrack;
  car.s = p.s; car.lateral = p.lateral; car.onTrack = p.distance <= track.width / 2;
  if (!car.onTrack) return;

  const before = car.dist;
  const from = previousS + L * Math.round((before - previousS) / L);
  const to = from + delta, scale = race.sectors / L, sector = Math.floor(before * scale);
  const crossedLegally = wasOn && Math.floor(from * scale) === sector &&
    Math.abs(delta) < 10 + 2.5 * Math.hypot(car.vx, car.vy) * dt;
  if (Math.floor(to * scale) !== sector && !crossedLegally) return;
  car.dist = to;
  car.lap = Math.min(TOTAL_LAPS, 1 + Math.floor(Math.max(0, to) / L));

  // Detect the forward wrap, including a tick landing exactly on sample zero.
  // floor(to / L) can round below an integer even when to equals the line.
  if (!crossedLegally || p.s >= previousS || delta <= 0) return;
  const completed = Math.round(to / L);
  const fraction = clamp((L - previousS) / delta, 0, 1);
  const crossing = race.time - dt * (1 - fraction);
  if (completed === 0 && car.lapStart === 0) car.lapStart = crossing;
  // Re-crossing a line in the same lap does not create another split.
  if (completed <= car.splits) return;
  car.splits = completed;
  car.lastLap = crossing - car.lapStart;
  car.bestLap = Math.min(car.bestLap ?? Infinity, car.lastLap);
  car.lapStart = crossing;
  if (car === race.player) race.events.lap = true;
  if (completed === TOTAL_LAPS) {
    car.finished = true; car.finishTime = race.time; car.finishFraction = fraction;
    if (car === race.player) { race.events.finished = true; race.phase = "finished"; }
  }
}

function layRubber(race, car, dt) {
  car.skidTimer = Math.max(0, car.skidTimer - dt);
  if (!car.onTrack || car.skidTimer > 0 || Math.abs(car.slip) < (car.handbrake ? 15 : 40)) return;
  car.skidTimer = 0.045;
  const c = Math.cos(car.angle), s = Math.sin(car.angle), rear = -car.shape.length * 0.32;
  for (let side = -1; side <= 1; side += 2) {
    const offset = side * car.shape.width * 0.38;
    race.skids.push({ x: car.x + c*rear - s*offset, y: car.y + s*rear + c*offset,
      angle: Math.atan2(car.vy, car.vx), width: 2.5, alpha: 0.62, color: "#191721" });
  }
}

export function stepRace(race, dt, input = IDLE) {
  const ev = race.events, cars = race.cars;
  ev.started = ev.lap = ev.hit = ev.finished = false;
  if (race.phase === "countdown") {
    race.countdown = Math.max(0, race.countdown - dt);
    if (race.countdown < 1e-9) { race.countdown = 0; race.phase = "race"; ev.started = true; }
    return ev;
  }
  if (race.phase === "finished") race.resultsTime += dt;
  race.time += dt;
  race.decisionTimer -= dt;
  for (const car of cars) {
    if (car.finished) continue;
    if (car === race.player) controls(car, input);
    else if (race.decisionTimer <= 0) controls(car, driveAI(car, race));
  }
  if (race.decisionTimer <= 0) race.decisionTimer = 0.08;
  for (const car of cars) if (!car.finished) drive(car, dt, race.track.bounds);
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      if (!cars[i].finished && !cars[j].finished && separate(cars[i], cars[j]) && i === 0) ev.hit = true;
    }
  }
  let keep = 0;
  for (const mark of race.skids) {
    mark.alpha -= 0.085 * dt;
    if (mark.alpha > 0) race.skids[keep++] = mark;
  }
  race.skids.length = keep;
  for (const car of cars) {
    if (car.finished) continue;
    progress(race, car, dt);
    layRubber(race, car, dt);
  }
  if (race.skids.length > MAX_SKIDS) race.skids.splice(0, race.skids.length - MAX_SKIDS);
  race.order.sort(compareCars);
  for (let i = 0; i < cars.length; i++) race.order[i].place = i + 1;
  race.playerPlace = race.player.place;
  return ev;
}
