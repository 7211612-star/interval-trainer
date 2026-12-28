// One octave, indexed by sounding tonic, in low-to-high order for both directions.
// Based on UWF Scale Fingering Chart (p. 3), with single-octave endings.
// Enharmonic keys share physical keys, never the printed spelling.
function scaleFingers(key, form, down = false) {
  const root = pitchClass(key.root);
  const melodicUp = key.minor && form === 2 && !down;
  const naturalMinor = key.minor && (form === 0 || (form === 2 && down));
  let right = "12312345";
  let left = "54321321";
  switch (root) {
    case 1: // D-flat / C-sharp
      right = key.minor && !melodicUp ? "34123123" : "23123412";
      left = "32143213";
      break;
    case 3:
      right = "31234123";
      left = key.minor ? "21432132" : "32143213";
      break;
    case 5:
      right = "12341234";
      break;
    case 6:
      right = key.minor ? (melodicUp ? "23123412" : "34123123") : "23412312";
      left = "43213214";
      break;
    case 8:
      right = "34123123";
      left = naturalMinor ? "32132143" : "32143213";
      break;
    case 10:
      right = "41231234";
      left = key.minor ? "21321432" : "32143213";
      break;
    case 11:
      left = "43214321";
      break;
  }
  return { right, left };
}

// Underpass in the actual direction of travel, excluding the first attack.
function thumbUnder(digits, index, down) {
  const previous = digits[index + (down ? 1 : -1)];
  return digits[index] === "1" && Number(previous) >= 3;
}

// E. A. Lugovaya's three patterns for short arpeggios. The fourth group
// repeats the root position an octave higher to complete the cycle.
function shortArpeggios(tones, minor) {
  const chord = triad(0, tones);
  const black = chord.some((n) => [1, 3, 6, 8, 10].includes(pitchClass(n)));
  const right = ["1235", "1245", minor && black ? "1235" : "1245"];
  const left = [!minor && black ? "5321" : "5421", "5421", "5321"];
  const notes = [...chord, ...chord, chord[0]];
  const pitches = pitchesFor(notes);
  return [0, 1, 2, 3].map((i) => ({
    notes: notes.slice(i, i + 4),
    pitches: pitches.slice(i, i + 4),
    right: right[i % 3],
    left: left[i % 3],
  }));
}
