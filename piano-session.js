// Release the device when iOS backgrounds the page. Only a playback gesture
// opens the next context: a visibility/focus event cannot unlock Web Audio.
function createPianoSession(onReset = () => {}) {
  let current = null,
    opening = null,
    lastCheck = 0,
    lastTime = 0;
  function discard() {
    const old = current;
    current = null;
    opening = null;
    lastCheck = 0;
    if (old && old.state !== "closed") old.close().catch(() => {});
  }
  function reset() {
    onReset();
    discard();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  window.addEventListener("pagehide", reset);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) reset();
  });
  function ready() {
    if (document.hidden) return Promise.reject(new Error("Page is hidden"));
    const now = performance.now();
    const stalled = current && lastCheck && now - lastCheck > 500 && current.currentTime === lastTime;
    if (current && (current.state === "closed" || current.state === "interrupted" || (!opening && stalled)))
      discard();
    if (opening) return opening;
    if (current?.state === "running") {
      lastCheck = now;
      lastTime = current.currentTime;
      return Promise.resolve(current);
    }
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch {}
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ctx = (current ??= new Audio());
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Audio session did not resume")), 1500);
    });
    opening = Promise.race([ctx.resume(), timeout])
      .then(() => {
        if (current !== ctx || ctx.state !== "running") throw new Error("Audio session was interrupted");
        lastCheck = performance.now();
        lastTime = ctx.currentTime;
        return ctx;
      })
      .catch((error) => {
        if (current === ctx) discard();
        throw error;
      })
      .finally(() => {
        clearTimeout(timer);
        if (current === ctx) opening = null;
      });
    return opening;
  }
  return { ready, reset, owns: (ctx) => current === ctx };
}

const pianoFiles = [
  "C4.mp3",
  "Ds4.mp3",
  "Fs4.mp3",
  "A4.mp3",
  "C5.mp3",
  "Ds5.mp3",
  "Fs5.mp3",
  "A5.mp3",
  "C6.mp3",
  "Ds6.mp3",
  "Fs6.mp3",
  "A6.mp3",
  "C7.mp3",
];
// Each sample is three semitones above the previous one, starting at C4.
const pianoRequests = new Map();
const pianoSampleBuffers = [];

function pianoRoot(offset) {
  return Math.max(0, Math.min(pianoFiles.length - 1, Math.round(offset / 3)));
}

function loadPianoSample(ctx, index) {
  if (!pianoRequests.has(index)) {
    const request = fetch("./sounds/" + pianoFiles[index])
      .then((response) => {
        if (!response.ok) throw new Error("Sample unavailable");
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        pianoSampleBuffers[index] = buffer;
        return buffer;
      })
      .catch((error) => {
        pianoRequests.delete(index);
        throw error;
      });
    pianoRequests.set(index, request);
  }
  return pianoRequests.get(index);
}

function loadPianoSamples(ctx, roots) {
  return Promise.all(Array.from(new Set(roots), (index) => loadPianoSample(ctx, index)));
}

function playPianoSample(ctx, buffer, key, root, start, duration) {
  const source = ctx.createBufferSource();
  const envelope = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 2 ** ((key - root) / 12);
  const end = start + duration;
  const gain = 0.55;
  envelope.gain.setValueAtTime(gain, start);
  envelope.gain.setValueAtTime(gain, end - 0.18);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(envelope);
  envelope.connect(ctx.destination);
  source.onended = () => {
    source.disconnect();
    envelope.disconnect();
  };
  source.start(start);
  source.stop(end);
}
