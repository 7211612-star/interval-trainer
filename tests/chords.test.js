const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const music = require("./scripts.cjs")(
  "music-theory",
  "chord-parser",
  "chord-fingering",
  "chord-voicings",
  "keyboard",
);
const { parseChord, chordVoicing, chordFunction, lookupKey, pitchClass, chordLetter } = music;

test("Chord spelling, H/B systems and alternate typographic symbols", () => {
  for (const [label, notes] of Object.entries({
    G: "G B D",
    Em: "E G B",
    C: "C E G",
    D: "D F# A",
    Cmaj9: "C E G B D",
    H7: "B D# F# A",
    D7: "D F# A C",
    Cmaj: "C E G",
    C9: "C E G Bb D",
    Cadd9: "C E G D",
    Cdim7: "C Eb Gb Bbb",
    "F♯m7♭5": "F# A C E",
    "C7(♯9)": "C E G Bb D#",
    "D#maj7": "D# F## A# C##",
    "B♭13": "Bb D F Ab C Eb G",
    Csus4: "C F G",
    Cm6: "C Eb G A",
  }))
    assert.equal(
      parseChord(label)
        .tones.map((t) => t.name)
        .join(" "),
      notes,
      label,
    );
  assert.equal(parseChord("Cmaj").ambiguous, true);
  assert.equal(parseChord("Cmaj7").ambiguous, false);
  assert.equal(parseChord("B7", true).root, "Bb");
  assert.equal(parseChord("B7").root, "B");
  assert.equal(parseChord("H/B", true).bass, "Bb");
  for (const text of ["", "R7", "C7/G/D", "G Em", "Cconstructor", "D14", "C7/"])
    assert.throws(() => parseChord(text));
});

test("Slash bass, compact ninth, optional fifth and possible secondary dominant", () => {
  for (const label of ["C/E", "D/F#", "Am/G", "D#maj7/C##"]) {
    const c = parseChord(label);
    assert.equal(chordVoicing(c)[0].name, c.bass);
  }
  const ninth = parseChord("Cmaj9");
  assert.deepEqual(
    Array.from(chordVoicing(ninth), (v) => v.pitch),
    [0, 4, 7, 11, 14],
  );
  assert.deepEqual(
    Array.from(chordVoicing(ninth, "compact"), (v) => v.pitch),
    [0, 2, 4, 7, 11],
  );
  assert.deepEqual(
    Array.from(chordVoicing(ninth, "light"), (v) => v.pitch),
    [0, 4, 11, 14],
  );
  assert.match(chordFunction(parseChord("H7"), lookupKey("G"), false), /VI ступени.*Em/);
  assert.match(chordFunction(parseChord("D7"), lookupKey("G"), false), /Доминанта к тонике/);
  assert.match(chordFunction(ninth, lookupKey("G"), false), /IV ступени.*субдоминанта/);
});

test("Every chord type and root spelling: register, hands, playable fingers and inversions", () => {
  for (const root of "CDEFGAB")
    for (const sign of ["", "#", "b"])
      for (const type of vm.runInContext("Object.keys(chordTypes)", music)) {
        const c = parseChord(root + sign + type);
        for (const tone of c.tones) {
          assert.equal(pitchClass(tone.name), (pitchClass(c.root) + tone.interval) % 12);
          for (const german of [false, true]) {
            const inversion = parseChord(
              chordLetter(c.root, german) + type + "/" + chordLetter(tone.name, german),
              german,
            );
            assert.equal(chordVoicing(inversion)[0].name, tone.name);
          }
        }
        for (const style of ["full", "compact", "hands", "light"]) {
          const notes = chordVoicing(c, style);
          const range = music.chordRange(notes);
          const keys = music.pianoLayout(range.whiteCount, range.firstOctave);
          for (const [i, n] of notes.entries()) {
            assert.ok(
              keys.some((k) => k.pitch === n.pitch),
              c.label,
            );
            assert.equal((n.pitch + 12) % 12, pitchClass(n.name));
            if (i) assert.ok(n.pitch > notes[i - 1].pitch);
            assert.ok(n.finger >= 1 && n.finger <= 5);
          }
          for (const side of ["left", "right"]) {
            const hand = notes.filter((n) => n.hand === side);
            assert.equal(new Set(hand.map((n) => n.finger)).size, hand.length);
            if (hand.length) assert.ok(hand.at(-1).pitch - hand[0].pitch <= 12);
          }
        }
      }
});
