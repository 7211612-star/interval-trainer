const test = require("node:test");
const assert = require("node:assert/strict");
const { pianoLayout } = require("./scripts.cjs")("keyboard");

test("Keyboard ranges are chromatic, with no trailing black key", () => {
  for (const [count, octave, first, last] of [[22,3,-12,24], [22,4,0,36], [15,4,0,24], [18,4,0,29], [21,4,0,35]]) {
    const keys = pianoLayout(count, octave);
    assert.equal(keys.length, last - first + 1);
    assert.equal(keys.filter(k => !k.black).length, count);
    assert.equal(keys.at(-1).black, false);
    keys.forEach((key, i) => assert.equal(key.pitch, first + i));
  }
});

test("Accidentals share a position, with both diatonic spellings", () => {
  const black = pianoLayout(8).filter(key => key.black);
  assert.deepEqual(Array.from(black, k => [k.left, k.name, k.flat]), [
    [1,"C#","Db"], [2,"D#","Eb"], [4,"F#","Gb"], [5,"G#","Ab"], [6,"A#","Bb"],
  ]);
});
