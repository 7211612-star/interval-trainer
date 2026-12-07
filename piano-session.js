// Release the device when iOS backgrounds the page. Only a playback gesture
// opens the next context: a visibility/focus event cannot unlock Web Audio.
function createPianoSession(onReset = () => {}) {
  let current = null, opening = null, lastCheck = 0, lastTime = 0;
  function discard() {
    const old = current;
    current = null;
    opening = null;
    lastCheck = 0;
    if (old && old.state !== "closed") old.close().catch(() => {});
  }
  function reset() { onReset(); discard(); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  window.addEventListener("pagehide", reset);
  window.addEventListener("pageshow", event => { if (event.persisted) reset(); });
  function ready() {
    if (document.hidden) return Promise.reject(new Error("Page is hidden"));
    const now = performance.now();
    const stalled = current && lastCheck && now - lastCheck > 500 && current.currentTime === lastTime;
    if (current && (current.state === "closed" || current.state === "interrupted" || (!opening && stalled))) discard();
    if (opening) return opening;
    if (current?.state === "running") {
      lastCheck = now;
      lastTime = current.currentTime;
      return Promise.resolve(current);
    }
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ctx = current ??= new Audio();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Audio session did not resume")), 1500);
    });
    opening = Promise.race([ctx.resume(), timeout]).then(() => {
      if (current !== ctx || ctx.state !== "running") throw new Error("Audio session was interrupted");
      lastCheck = performance.now();
      lastTime = ctx.currentTime;
      return ctx;
    }).catch(error => {
      if (current === ctx) discard();
      throw error;
    }).finally(() => {
      clearTimeout(timer);
      if (current === ctx) opening = null;
    });
    return opening;
  }
  return {ready, reset, owns: ctx => current === ctx};
}
