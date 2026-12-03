import { PHYSICS } from "./config.js";
import { curveAhead, trackPoint } from "./tracks.js";

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Decisions only: the caller applies these controls through the same tires and engine as the player.
export function driveAI(car, race) {
  const { track } = race, stats = car.spec.stats;
  const speed = Math.max(0, car.speed);
  const sight = 28 + speed * 0.25;
  const aim = trackPoint(track, car.s + sight);
  const dx = aim.x - Math.sin(aim.angle) * car.lane - car.x;
  const dy = aim.y + Math.cos(aim.angle) * car.lane - car.y;
  const headingError = Math.atan2(dy, dx) - car.angle;
  const error = Math.atan2(Math.sin(headingError), Math.cos(headingError));
  const steer = clamp(error * 2.3 + aim.curvature * speed / (PHYSICS.steerRate * stats.steer) * 0.75, -1, 1);

  const bend = Math.abs(curveAhead(track, car.s, sight + speed * speed / (2 * PHYSICS.brake * stats.brake)));
  const cornerSpeed = Math.sqrt(365 * stats.grip / Math.max(bend, 0.0001));
  const gap = race.player.dist - car.dist;
  const pace = 1 + clamp(gap / 4000, -0.04, 0.04);
  const target = Math.min(stats.topSpeed, cornerSpeed) * pace;
  const throttle = clamp((target - speed + 9) / 18, 0, 1);
  const brake = clamp((speed - target - 3) / 23, 0, 1);
  const handbrake = car.onTrack && Math.abs(aim.curvature) > 0.009 && speed > 105 &&
    Math.abs(error) > 0.065 && Math.sign(error) === Math.sign(aim.curvature) && Math.abs(car.slip) < 48;
  return { steer, throttle, brake, handbrake };
}
