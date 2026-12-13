const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const theory = {};
vm.runInNewContext(fs.readFileSync(require.resolve("../music-theory.js"), "utf8"), theory);
const { lookupKey, scaleForm, pitchesFor, triad, chordName } = theory;

test("All 30 signatures, scale forms, descending melodic minor and triads", () => {
  const keys = new Set();
  for (let count = -7; count <= 7; count++) {
    for (const minor of [true, false]) {
      const patterns = minor
        ? [
            [0, 2, 3, 5, 7, 8, 10],
            [0, 2, 3, 5, 7, 8, 11],
            [0, 2, 3, 5, 7, 9, 11],
          ]
        : [
            [0, 2, 4, 5, 7, 9, 11],
            [0, 2, 4, 5, 7, 8, 11],
          ];
      patterns.forEach((pattern, kind) => {
        const notes = scaleForm(count, minor, kind);
        const value = notes[0] + (minor ? "m" : "");
        keys.add(value);
        assert.equal(lookupKey(value).count, count);
        assert.equal(new Set(notes.map((note) => note[0])).size, 7);
        const pitches = pitchesFor(notes);
        assert.deepEqual(
          Array.from(pitches, (p) => p - pitches[0]),
          pattern,
        );
        assert.deepEqual(
          scaleForm(count, minor, kind, true),
          kind === 2 ? scaleForm(count, minor, 0) : notes,
        );
        notes.forEach((note, i) => {
          const chord = triad(i, notes);
          assert.equal(chord[0], note);
          const [a, b, c] = pitchesFor(chord);
          assert.ok([3, 4].includes(b - a) && [3, 4].includes(c - b));
        });
      });
    }
  }
  assert.equal(keys.size, 30);
});
test("Chorus transposed up a tone and raised leading tones", () => {
  function chorus(count) {
    const notes = scaleForm(count, true, 0);
    return [0, 5, 6, 4].map((i) => chordName(triad(i, notes)));
  }
  assert.deepEqual(chorus(4), ["C♯m", "A", "B", "G♯m"]);
  assert.deepEqual(chorus(6), ["D♯m", "B", "C♯", "A♯m"]);
  assert.equal(triad(4, scaleForm(4, true, 1)).join(" "), "G# B# D#");
  assert.equal(scaleForm(6, true, 1)[6], "C##");
  assert.equal(scaleForm(-7, false, 1)[5], "Abb");
});
