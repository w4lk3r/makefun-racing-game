const DEFS = [
  {
    id: "sunset", name: "Sunset Ridge", blurb: "Follow the bluff through broad, banked sweepers.", width: 126,
    controlPoints: [[820,1130],[1270,1130],[1590,1020],[1750,755],[1660,510],[1390,415],
      [1120,175],[815,180],[720,450],[510,540],[250,480],[135,710],[270,1010],[495,1130]],
    theme: { grass: "#958453", asphalt: "#413d46", curbA: "#d96149", curbB: "#ffe6bb", sky: "#eca375", accent: "#ffd168", scenery: "coast" },
  },
  {
    id: "harbor", name: "Harbor Hairpin", blurb: "Brake at the cranes. Double back around the dry dock.", width: 104,
    controlPoints: [[865,1170],[1400,1170],[1670,1080],[1730,785],[1640,690],[1500,770],
      [1420,920],[1165,930],[1085,805],[1170,640],[1500,485],[1510,245],[1260,175],
      [1010,305],[900,575],[675,625],[555,470],[335,420],[195,575],[235,960],[475,1170]],
    theme: { grass: "#305859", asphalt: "#2d3746", curbA: "#35a9a0", curbB: "#eae4c6", sky: "#273854", accent: "#70ead3", scenery: "docks" },
  },
  {
    id: "canyon", name: "Canyon Coil", blurb: "Link three canyon bends, then unwind on the mesa straight.", width: 114,
    controlPoints: [[800,1220],[1260,1220],[1610,1170],[1770,945],[1705,675],[1510,540],
      [1450,290],[1250,195],[1100,325],[1150,555],[1060,745],[870,770],[755,585],
      [800,350],[680,185],[465,195],[310,400],[345,630],[535,805],[515,955],[310,1015],[330,1185],[560,1220]],
    theme: { grass: "#aa6846", asphalt: "#493c3f", curbA: "#ba4936", curbB: "#ffda9d", sky: "#dc8960", accent: "#ffb14e", scenery: "mesa" },
  },
];

function spline(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
}
function turn(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
function wrap(s, length) { return ((s % length) + length) % length; }

export function buildTrack(def) {
  const knots = def.controlPoints, count = knots.length, divisions = Math.round(600 / count);
  const samples = [];
  let length = 0;
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const edge = def.width / 2;
  for (let i = 0; i < count; i++) {
    const a = knots[(i + count - 1) % count], b = knots[i];
    const c = knots[(i + 1) % count], d = knots[(i + 2) % count];
    for (let j = 0; j < divisions; j++) {
      const t = j / divisions;
      const x = spline(a[0], b[0], c[0], d[0], t), y = spline(a[1], b[1], c[1], d[1], t);
      const prev = samples.at(-1);
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      samples.push({ x, y, s: length });
      bounds.minX = Math.min(bounds.minX, x - edge); bounds.maxX = Math.max(bounds.maxX, x + edge);
      bounds.minY = Math.min(bounds.minY, y - edge); bounds.maxY = Math.max(bounds.maxY, y + edge);
    }
  }
  const start = samples[0], last = samples.at(-1);
  length += Math.hypot(start.x - last.x, start.y - last.y);
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i], prev = samples[(i + samples.length - 1) % samples.length], next = samples[(i + 1) % samples.length];
    const incoming = Math.atan2(p.y - prev.y, p.x - prev.x), outgoing = Math.atan2(next.y - p.y, next.x - p.x);
    const delta = turn(outgoing - incoming);
    p.angle = turn(incoming + delta / 2);
    p.curvature = 2 * delta / Math.hypot(next.x - prev.x, next.y - prev.y);
  }
  return { ...def, samples, length, bounds, start };
}

export const TRACKS = DEFS.map(buildTrack);

export function trackPoint(track, s) {
  const { samples, length } = track;
  s = wrap(s, length); // Negative distances put the starting grid behind the stripe.
  let lo = 0, hi = samples.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (samples[mid].s <= s) lo = mid; else hi = mid;
  }
  const a = samples[lo], b = samples[hi % samples.length];
  const t = (s - a.s) / ((hi === samples.length ? length : b.s) - a.s);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y),
    angle: turn(a.angle + t * turn(b.angle - a.angle)), curvature: a.curvature + t * (b.curvature - a.curvature) };
}

// Project onto the centreline segments; index/sample name the nearer endpoint.
// Positive lateral is along (-sin(angle), cos(angle)), the right side on canvas.
export function nearestSample(track, x, y) {
  const { samples, length } = track;
  let best = Infinity, s = 0, lateral = 0, index = 0;
  for (let i = 0; i < samples.length; i++) {
    const j = (i + 1) % samples.length, a = samples[i], b = samples[j];
    const dx = b.x - a.x, dy = b.y - a.y, px = x - a.x, py = y - a.y;
    const len2 = dx*dx + dy*dy;
    const t = Math.max(0, Math.min(1, (px*dx + py*dy) / len2));
    const ex = px - t*dx, ey = py - t*dy, dist2 = ex*ex + ey*ey;
    if (dist2 >= best) continue;
    best = dist2;
    s = (a.s + t * ((j ? b.s : length) - a.s)) % length;
    lateral = (dx*py - dy*px) / Math.sqrt(len2);
    index = t < 0.5 ? i : j;
  }
  return { index, s, lateral, distance: Math.sqrt(best), sample: samples[index] };
}

// Signed curvature of the sharpest bend within the requested braking distance.
export function curveAhead(track, s, lookahead) {
  const steps = Math.max(1, Math.ceil(lookahead / 12));
  let peak = 0;
  for (let i = 0; i <= steps; i++) {
    const k = trackPoint(track, s + i * lookahead / steps).curvature;
    if (Math.abs(k) > Math.abs(peak)) peak = k;
  }
  return peak;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "–:––.–––";
  const ms = Math.round(seconds * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
}
