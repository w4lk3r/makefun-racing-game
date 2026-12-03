export const ACTION_CONFIRM = 1, ACTION_PAUSE = 2, ACTION_RESTART = 4, ACTION_BACK = 8;
export const ACTION_LEFT = 16, ACTION_RIGHT = 32, ACTION_UP = 64, ACTION_DOWN = 128;
export const ACTION_CAMERA = 256;

// Escape means back in menus, pause on the road. The active screen consumes one mask.
const keys = new Map([
  ["ArrowLeft", ACTION_LEFT], ["KeyA", ACTION_LEFT], ["ArrowRight", ACTION_RIGHT], ["KeyD", ACTION_RIGHT],
  ["ArrowUp", ACTION_UP], ["KeyW", ACTION_UP], ["ArrowDown", ACTION_DOWN], ["KeyS", ACTION_DOWN],
  ["Enter", ACTION_CONFIRM], ["Space", ACTION_CONFIRM], ["KeyP", ACTION_PAUSE],
  ["KeyC", ACTION_CAMERA],
  ["Escape", ACTION_PAUSE | ACTION_BACK], ["KeyR", ACTION_RESTART], ["ShiftLeft", 0], ["ShiftRight", 0],
]);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0, pointer = null, pointerSteer = 0, buttons = 0;
  const down = (...codes) => codes.some(code => held.has(code));

  window.addEventListener("keydown", event => {
    if (!keys.has(event.code) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat && !held.has(event.code)) actions |= keys.get(event.code);
    held.add(event.code);
  });
  window.addEventListener("keyup", event => {
    if (held.delete(event.code)) event.preventDefault();
  });

  // Hold primary to accelerate, secondary to brake; drag from the press point to steer.
  let originX = 0;
  function release() { pointer = null; buttons = 0; pointerSteer = 0; }
  canvas.addEventListener("pointerdown", event => {
    if (pointer !== null || !event.isPrimary) return;
    pointer = event.pointerId;
    originX = event.clientX;
    buttons = event.buttons;
    if (event.button === 0) actions |= ACTION_CONFIRM;
    canvas.setPointerCapture(pointer);
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer) return;
    buttons = event.buttons;
    pointerSteer = Math.max(-1, Math.min(1, (event.clientX - originX) / (canvas.clientWidth * 0.12 || 1)));
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, event => { if (event.pointerId === pointer) release(); });
  }
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  window.addEventListener("blur", () => { held.clear(); actions = 0; release(); });

  return {
    steer: () => Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft")) || pointerSteer,
    throttle: () => Number(down("KeyW", "ArrowUp") || !!(buttons & 1)),
    brake: () => Number(down("KeyS", "ArrowDown") || !!(buttons & 2)),
    handbrake: () => down("Space", "ShiftLeft", "ShiftRight"),
    takeActions() { const pending = actions; actions = 0; return pending; },
    anyKey: () => held.size > 0 || pointer !== null,
  };
}
