// Starlight Surveyor — input: keyboard flight plus mouse click-to-fly.
// Keys: WASD / arrows thrust and turn, E scan, Space collect / confirm, P pause,
// R restart, M mute. A click on the map sets an autopilot course; a click on a
// planet flies to that planet. The renderer maps screen pixels back to world
// coordinates through the camera it is given.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, getCamera, getSites) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(codeOf(event));
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(codeOf(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * 1280;
    const py = ((event.clientY - rect.top) / rect.height) * 720;
    const cam = getCamera();
    const wx = px + cam.x;
    const wy = py + cam.y;
    // A click near a planet snaps the course to that planet's centre.
    let target = { x: wx, y: wy };
    for (const site of getSites()) {
      if (Math.hypot(site.x - wx, site.y - wy) < site.radius + 30) {
        target = { x: site.x, y: site.y };
        break;
      }
    }
    click = target;
    actions |= ACTION_CONFIRM;
  });

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  /** The flight keys held right now, as the world step reads them. */
  function flight() {
    return {
      thrust: keys.has('KeyW') || keys.has('ArrowUp'),
      left: keys.has('KeyA') || keys.has('ArrowLeft'),
      right: keys.has('KeyD') || keys.has('ArrowRight'),
      scan: keys.has('KeyE'),
      collect: keys.has('Space'),
    };
  }

  return { takeActions, takeClick, flight };
}
