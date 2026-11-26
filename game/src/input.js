// MERIDIAN SKIES — input.js
// Keyboard (+ mouse opsional) dengan state yang dibaca physics tiap frame.
// W/S throttle, panah pitch & roll, Q/E yaw, C kamera, R restart, M misi.

export function createInput() {
  const keys = new Set();
  const state = {
    pitch: 0,    // -1..1  (panah atas = menukik, bawah = naik)
    roll: 0,     // -1..1  (panah kiri/kanan)
    yaw: 0,      // -1..1  (Q/E)
    throttleUp: false,
    throttleDown: false,
    mousePitch: 0,
    mouseRoll: 0,
  };

  function updateDerived() {
    state.pitch = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)
      + state.mousePitch;
    state.roll = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)
      + state.mouseRoll;
    state.yaw = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    state.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft');
    state.throttleDown = keys.has('KeyS');
    state.pitch = Math.max(-1, Math.min(1, state.pitch));
    state.roll = Math.max(-1, Math.min(1, state.roll));
  }

  const listeners = {};
  function on(name, fn) { (listeners[name] ||= []).push(fn); }
  function emit(name, arg) { (listeners[name] || []).forEach((fn) => fn(arg)); }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyC') emit('camera');
    if (e.code === 'KeyR') emit('restart');
    if (e.code === 'KeyM') emit('mission');
    if (e.code === 'Digit1') emit('selectMission', 0);
    if (e.code === 'Digit2') emit('selectMission', 1);
    if (e.code === 'Digit3') emit('selectMission', 2);
    if (e.code === 'Enter') emit('confirm');
    updateDerived();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); updateDerived(); });
  window.addEventListener('blur', () => { keys.clear(); updateDerived(); });

  // Mouse opsional: gerakkan mouse sambil menahan tombol kiri = stick.
  let dragging = false, lastX = 0, lastY = 0;
  window.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('mouseup', () => { dragging = false; state.mousePitch = 0; state.mouseRoll = 0; updateDerived(); });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    state.mouseRoll = Math.max(-1, Math.min(1, (e.clientX - lastX) / 120));
    state.mousePitch = Math.max(-1, Math.min(1, (e.clientY - lastY) / 120));
    updateDerived();
  });

  return { state, on };
}
