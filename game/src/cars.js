// Top speed and acceleration use world units. Brake, grip and steer scale the
// chassis defaults; drift scales slide propensity. Nose is the front width fraction.
export const CARS = [
  {
    id: "kestrel", name: "Kestrel GT", blurb: "A planted grand tourer. Clip the curb and carry speed.",
    color: "#397dd1", accent: "#ffe9ba",
    stats: { topSpeed: 300, accel: 182, brake: 1, grip: 1, steer: 1, mass: 1, drift: 1 },
    shape: { length: 38, width: 19, nose: 0.65, cabin: "teardrop", wing: false, openWheels: false },
  },
  {
    id: "marlin", name: "Marlin V8", blurb: "A long hood and long legs. Brake early, launch hard.",
    color: "#ee705e", accent: "#fff2d7",
    stats: { topSpeed: 330, accel: 169, brake: 0.91, grip: 0.92, steer: 0.82, mass: 1.28, drift: 1.17 },
    shape: { length: 43, width: 22, nose: 0.92, cabin: "fastback", wing: false, openWheels: false },
  },
  {
    id: "wisp", name: "Wisp R", blurb: "An open-wheel sprinter. Trade straight-line pace for late apexes.",
    color: "#85e2b6", accent: "#263039",
    stats: { topSpeed: 274, accel: 205, brake: 1.12, grip: 1.15, steer: 1.21, mass: 0.81, drift: 0.88 },
    shape: { length: 34, width: 20, nose: 0.32, cabin: "cockpit", wing: true, openWheels: true },
  },
];
