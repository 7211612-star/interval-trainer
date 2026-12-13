// White-key positions start on C. Pitches are semitone offsets from C4.
const whitePitches = [0, 2, 4, 5, 7, 9, 11];

function pianoLayout(whiteCount, firstOctave = 4) {
  const keys = [];
  for (let i = 0; i < whiteCount; i++) {
    const degree = i % 7;
    const octave = firstOctave + Math.floor(i / 7);
    const pitch = whitePitches[degree] + 12 * (octave - 4);
    const name = "CDEFGAB"[degree];
    keys.push({ pitch, degree, octave, name, black: false });
    if (i + 1 < whiteCount && whitePitches[degree + 1] === whitePitches[degree] + 2) {
      keys.push({ pitch: pitch + 1, degree, octave, name: name + "#",
        flat: "CDEFGAB"[degree + 1] + "b", black: true, left: i + 1 });
    }
  }
  return keys;
}

// Split keys have two independent spellings but share a pitch and position.
// The page supplies labels, playback and answer handling.
function renderKeyboard(board, {
  whiteCount = 22, firstOctave = 4, split = false, width = "var(--white-width,34px)",
  label, onPress, decorate,
}) {
  const fragment = document.createDocumentFragment();
  board.style.setProperty("--key-count", whiteCount);
  for (const key of pianoLayout(whiteCount, firstOctave)) {
    const divided = split && key.black;
    const node = document.createElement(divided ? "div" : "button");
    node.className = key.black ? (divided ? "black split" : "black") : "white";
    node.dataset.note = key.pitch;
    if (key.black) node.style.left = "calc(" + key.left + " * " + width + ")";
    if (divided) {
      for (const name of [key.name, key.flat]) {
        const part = document.createElement("button");
        part.type = "button";
        part.dataset.spelling = name;
        part.textContent = label(name, key);
        part.onclick = () => onPress(key.pitch, name, part);
        node.append(part);
      }
    } else {
      node.type = "button";
      const text = label(key.name, key);
      if (key.black) node.setAttribute("aria-label", text);
      else node.textContent = text;
      if (onPress) node.onclick = () => onPress(key.pitch, key.name, node);
    }
    if (decorate) decorate(node, key);
    fragment.append(node);
  }
  board.replaceChildren(fragment);
}

function bindPianoTaps(keyboard, playNote) {
  function playPianoKey(e) {
    const key = e.target.closest("[data-note]");
    if (key) playNote(Number(key.dataset.note));
  }
  keyboard.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") playPianoKey(e);
  });
  keyboard.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") playPianoKey(e);
  });
  // Pointer events already play the note. Suppress Safari's native tap action
  // only for a single-finger tap, leaving scrolling and pinch gestures alone.
  let tapStart = null;
  keyboard.addEventListener("touchstart", (event) => {
    tapStart = event.touches.length === 1 && event.target.closest("[data-note]")
      ? event.touches[0] : null;
  }, { passive: true });
  keyboard.addEventListener("touchmove", (event) => {
    if (!tapStart) return;
    const finger = event.touches[0];
    if (event.touches.length !== 1 ||
        Math.hypot(finger.clientX - tapStart.clientX, finger.clientY - tapStart.clientY) > 10) {
      tapStart = null;
    }
  }, { passive: true });
  keyboard.addEventListener("touchcancel", () => { tapStart = null; });
  keyboard.addEventListener("touchend", (event) => {
    if (tapStart && !event.touches.length && event.cancelable) event.preventDefault();
    tapStart = null;
  }, { passive: false });
  keyboard.addEventListener("click", (event) => {
    // Keyboard and assistive activation have no preceding pointer event.
    if (event.detail === 0) playPianoKey(event);
  });
}
