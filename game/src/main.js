import { CARS } from "./cars.js";
import { STEP, TOTAL_LAPS } from "./config.js";
import { createInput, ACTION_LEFT, ACTION_RIGHT, ACTION_UP, ACTION_DOWN, ACTION_CONFIRM,
  ACTION_PAUSE, ACTION_BACK, ACTION_RESTART, ACTION_CAMERA } from "./input.js";
import { createRace, stepRace } from "./race.js";
import { createRenderer } from "./render.js";
import { SHOTS, stageShot } from "./shots.js";
import { TRACKS, formatTime } from "./tracks.js";

const canvas = document.getElementById("game");
const status = document.getElementById("status");
const renderer = createRenderer(canvas);
function announce(message) {
  if (status.textContent !== message) status.textContent = message;
}

function play() {
  const input = createInput(canvas);
  const selection = { carIndex: 0, trackIndex: 0, row: 0 };
  const controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  let race = null, paused = false, camera = "chase";
  let lastFrame = null, bank = 0, lastLap = 0, lastPlace = 0, lastCount = 0, nextPlaceReport = 0;
  let finishReported = false;

  function announceTitle() {
    announce(`Car: ${CARS[selection.carIndex].name}. Circuit: ${TRACKS[selection.trackIndex].name}. Enter to race.`);
  }
  function report() {
    const car = race.player;
    if (car.finished) {
      if (finishReported) return;
      finishReported = true;
      announce(`Finish. Place ${race.playerPlace} of four. Total time ${formatTime(car.finishTime)}. R to restart, Escape for selection.`);
    } else if (race.countdown > 0) {
      const count = Math.ceil(race.countdown);
      if (count !== lastCount) { announce(`Starting in ${count}.`); lastCount = count; }
    } else if (lastLap !== car.lap || (lastPlace !== car.place && race.time >= nextPlaceReport)) {
      announce(`${lastLap ? "" : "Green flag. "}Lap ${car.lap} of ${TOTAL_LAPS}. Place ${car.place} of four.`);
      lastLap = car.lap; lastPlace = car.place; nextPlaceReport = race.time + 2;
    }
  }
  function start() {
    race = createRace(TRACKS[selection.trackIndex], CARS[selection.carIndex], 1);
    paused = false; finishReported = false; camera = "chase"; lastFrame = null; bank = 0;
    lastLap = lastPlace = lastCount = nextPlaceReport = 0;
    report();
  }
  function pause() {
    paused = true; bank = 0; lastFrame = null;
    announce("Paused. P to resume, R to restart, Escape for selection.");
  }
  function handle(actions) {
    if (!race) {
      const dx = Number(!!(actions & ACTION_RIGHT)) - Number(!!(actions & ACTION_LEFT));
      const dy = Number(!!(actions & ACTION_DOWN)) - Number(!!(actions & ACTION_UP));
      selection.carIndex = (selection.carIndex + dx + CARS.length) % CARS.length;
      selection.trackIndex = (selection.trackIndex + dy + TRACKS.length) % TRACKS.length;
      if (dx || dy) { selection.row = dy ? 1 : 0; announceTitle(); }
      if (actions & ACTION_CONFIRM) start();
      return;
    }
    if (actions & ACTION_RESTART) { start(); return; }
    if ((actions & ACTION_BACK) && (paused || race.player.finished)) {
      race = null; paused = false; bank = 0; announceTitle(); return;
    }
    if ((actions & ACTION_PAUSE) && !race.player.finished) {
      if (!paused) pause();
      else { paused = false; lastFrame = null; lastCount = lastPlace = 0; nextPlaceReport = 0; report(); }
    }
    if (actions & ACTION_CAMERA) camera = camera === "chase" ? "overview" : "chase";
  }

  function frame(timestamp) {
    const actions = input.takeActions();
    if (actions) handle(actions);
    if (!race) renderer.drawTitle(selection, timestamp / 1000);
    else if (paused) renderer.drawPaused(race, camera);
    else {
      // RAF elapsed time schedules ticks; the simulation sees only STEP and controls.
      bank = Math.min(5 * STEP, bank + (timestamp - (lastFrame ?? timestamp)) / 1000);
      controls.steer = input.steer(); controls.throttle = input.throttle();
      controls.brake = input.brake(); controls.handbrake = input.handbrake();
      while (bank >= STEP) { stepRace(race, STEP, controls); bank -= STEP; }
      if (race.player.finished) renderer.drawResults(race, camera);
      else renderer.drawRace(race, camera);
      report();
    }
    lastFrame = timestamp;
    requestAnimationFrame(frame);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && race && !race.player.finished && !paused) pause();
  });
  window.addEventListener("resize", renderer.resize);
  announceTitle(); requestAnimationFrame(frame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (Object.hasOwn(SHOTS, shot)) {
  window.__shotReady = false;
  document.documentElement.classList.add("capture");
  document.title = `Golden Apex — ${SHOTS[shot].title}`;
  const raw = params.get("seed"), value = Number(raw);
  const seed = /^[-+]?\d+$/.test(raw ?? "") && Number.isSafeInteger(value) ? value : 1;
  const redraw = stageShot(shot, renderer, seed);
  announce(document.title);
  window.addEventListener("resize", () => { renderer.resize(); redraw(); });
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
} else play();
