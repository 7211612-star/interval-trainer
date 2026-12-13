const letters = "CDEFGAB";
const syllables = ["до", "ре", "ми", "фа", "соль", "ля", "си"];
const sharpOrder = "FCGDAEB",
  flatOrder = "BEADGCF";
const majorRoots = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
function noteName(n) {
  return syllables[letters.indexOf(n[0])] + n.slice(1).replaceAll("#", "♯").replaceAll("b", "♭");
}
function symbol(n) {
  return n.replaceAll("#", "♯").replaceAll("b", "♭");
}
function keyName(n, minor) {
  return noteName(n) + (minor ? " минор" : " мажор") + " · " + symbol(n) + (minor ? "m" : "");
}
function scale(count, minor) {
  const start = (letters.indexOf(majorRoots[count + 7][0]) + (minor ? 5 : 0)) % 7;
  const altered = (count < 0 ? flatOrder : sharpOrder).slice(0, Math.abs(count));
  return Array.from({ length: 7 }, (_, i) => {
    const l = letters[(start + i) % 7];
    return l + (altered.includes(l) ? (count < 0 ? "b" : "#") : "");
  });
}
function raised(n) {
  return n.endsWith("b") ? n.slice(0, -1) : n + "#";
}
function pitchClass(name) {
  const natural = [0, 2, 4, 5, 7, 9, 11][letters.indexOf(name[0])];
  return (natural + [...name.slice(1)].reduce((sum, a) => sum + (a === "#" ? 1 : -1), 0) + 12) % 12;
}
function pitchesFor(group) {
  const p = [];
  for (const n of group) {
    let v = pitchClass(n);
    while (p.length && v <= p.at(-1)) v += 12;
    p.push(v);
  }
  return p;
}
// Preserve the diatonic spelling when deriving a relative key from a triad.
function transposeSpelled(root, steps, semitones) {
  const letter = letters[(letters.indexOf(root[0]) + steps + 7) % 7];
  const delta = ((pitchClass(root) + semitones - pitchClass(letter) + 18) % 12) - 6;
  return letter + (delta < 0 ? "b" : "#").repeat(Math.abs(delta));
}
function triad(d, n) {
  return [0, 2, 4].map((j) => n[(d + j) % 7]);
}

function scaleForm(count, minor, kind, descending = false) {
  const tones = scale(count, minor);
  if (minor && !(kind === 2 && descending)) {
    if (kind === 1 || kind === 2) tones[6] = raised(tones[6]);
    if (kind === 2) tones[5] = raised(tones[5]);
  }
  if (!minor && kind === 1) tones[5] = transposeSpelled(tones[5], 0, -1);
  return tones;
}

function populateKeys(select) {
  for (const minor of [false, true]) {
    const group = document.createElement("optgroup");
    group.label = minor ? "Минор" : "Мажор";
    for (let count = -7; count <= 7; count++) {
      const root = scale(count, minor)[0];
      const label = keyName(root, minor);
      group.append(new Option(label[0].toUpperCase() + label.slice(1), root + (minor ? "m" : "")));
    }
    const ordered = [...group.children].sort(
      (a, b) => pitchClass(a.value.replace(/m$/, "")) - pitchClass(b.value.replace(/m$/, "")),
    );
    group.replaceChildren(...ordered);
    select.append(group);
  }
}

function lookupKey(value) {
  for (const minor of [false, true]) {
    for (let count = -7; count <= 7; count++) {
      const root = scale(count, minor)[0];
      if (value === root + (minor ? "m" : "")) return { count, minor, root, value };
    }
  }
  return null;
}

function chordName(chord) {
  const [base, third, fifth] = pitchesFor(chord);
  const suffix = fifth - base === 6 ? "dim" : fifth - base === 8 ? "aug" : third - base === 3 ? "m" : "";
  return symbol(chord[0]) + suffix;
}

// The teacher's scheme always starts with the natural form.
function relatedTriads(count, minor) {
  const natural = scale(count, minor);
  const relatives = minor ? [2, 5, 6] : [5, 1, 2];
  return [0, 3, 4, ...relatives].map(degree => ({ degree, chord: triad(degree, natural) }));
}

function harmonicTriad(count, minor) {
  return triad(minor ? 4 : 3, scaleForm(count, minor, 1));
}

function dominantSeventh(count, minor) {
  const notes = scaleForm(count, minor, minor ? 1 : 0);
  return [4, 6, 1, 3].map(i => notes[i]);
}

function resolveDominant(pitches, inversion, minor) {
  // Voice order from root position: V, VII, II, IV.
  const shifts = [inversion === 0 ? -7 : 0, 1, -2, minor ? -2 : -1];
  return pitches.map((pitch, i) => pitch + shifts[(inversion + i) % 4]);
}

// Zero-based degrees, including the upper tonic at index 7.
const degreeResolutions = { 1: [0, 2], 3: [2], 5: [4], 6: [7] };

function degreeMotion(notes, from, to) {
  const scaleNotes = [...notes, notes[0]];
  const pitches = pitchesFor(scaleNotes);
  const path = to === undefined ? [from] : [from, to];
  return { notes: path.map(i => scaleNotes[i]), pitches: path.map(i => pitches[i]) };
}
