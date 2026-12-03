export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const START_COUNTDOWN = 2.6;

// Rates per second; surface grip/speed and maxSpeedScale are multipliers.
export const PHYSICS = {
  drag: 0.00055, rolling: 9, grip: 9, driftGrip: 2.1, steerRate: 2.45,
  brake: 270, reverse: 56, offTrackGrip: 0.53, offTrackSpeed: 0.46,
  carRadius: 12, maxSpeedScale: 1.04,
};
export const HUD = { roadWidth: 1000, panelWidth: 280, padding: 24 };
export const FONT = { display: "Georgia, serif", ui: "system-ui, sans-serif", digits: "ui-monospace, monospace" };
export const PALETTE = {
  asphalt: "#393842", grass: "#827953", curbRed: "#c35646", curbCream: "#f5ddae",
  sky: "#dd946e", panel: "#211d29", text: "#fff1d9", muted: "#c3b4ad", gold: "#ffc957",
  brakeRed: "#ff453f", headlightCream: "#fff3c9", player: "#438bdb",
  rivals: ["#ed715c", "#7cd8ae", "#cf9bd5"],
};
export const SHOT_QUERIES = {
  start: "?shot=start&seed=1", race: "?shot=race&seed=1",
  drift: "?shot=drift&seed=1", finish: "?shot=finish&seed=1",
};
export const SCREEN = { title: "title", countdown: "countdown", race: "race", paused: "paused", finished: "finished" };
