import { driveAI } from "./ai.js";
import { CARS } from "./cars.js";
import { STEP } from "./config.js";
import { createRace, stepRace } from "./race.js";
import { TRACKS } from "./tracks.js";

export const SHOTS = {
  start:  { carIndex: 0, trackIndex: 0, title: "Starting Grid" },
  race:   { carIndex: 0, trackIndex: 0, title: "Sunset Ridge" },
  overview: { carIndex: 0, trackIndex: 0, title: "Sunset Ridge Overview" },
  drift:  { carIndex: 2, trackIndex: 2, title: "Canyon Coil Drift" },
  finish: { carIndex: 1, trackIndex: 1, title: "Harbor Hairpin Finish" },
};

// Draw once and return a redraw function for resizes. No wall clock or DOM.
export function stageShot(name, renderer, seed = 1) {
  if (!Object.hasOwn(SHOTS, name)) throw new RangeError(`Unknown shot: ${name}`);
  const { carIndex, trackIndex } = SHOTS[name];
  let draw;
  if (name === "start") {
    const selection = { carIndex, trackIndex, row: 0 };
    draw = () => renderer.drawTitle(selection, 0);
  } else {
    const race = createRace(TRACKS[trackIndex], CARS[carIndex], seed);
    const car = race.player;
    let slidingTicks = 0, ready = false;
    for (let tick = 0; tick < 180 / STEP && !ready; tick++) {
      const controls = driveAI(car, race);
      if (name === "drift" && car.speed > 130 && Math.abs(controls.steer) > 0.29) controls.handbrake = true;
      stepRace(race, STEP, controls);
      if (name === "drift") {
        // Hold a real slide long enough for several pairs of rear tire marks.
        slidingTicks = car.handbrake && car.onTrack && Math.abs(car.slip) > 25 ? slidingTicks + 1 : 0;
        ready = slidingTicks >= 12 && Math.abs(car.slip) > 42 && race.skids.length >= 8;
      } else if (name === "finish") ready = car.finished && race.resultsTime >= 2 - 1e-9;
      else ready = race.time >= (name === "overview" ? 10 : 12 - 1e-9);
    }
    if (!ready) throw new Error(`Race did not reach the ${name} scene for seed ${seed}`);
    draw = name === "finish" ? () => renderer.drawResults(race, "overview") :
      () => renderer.drawRace(race, name === "overview" ? "overview" : "chase", { snap: true });
  }
  draw();
  return draw;
}
