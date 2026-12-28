const test = require("node:test");
const assert = require("node:assert/strict");
const { scale, scaleForm, lookupKey, pitchClass, scaleFingers, shortArpeggios, thumbUnder, pianoLayout } =
  require("./scripts.cjs")("music-theory", "piano-fingering", "keyboard");

test("One octave in both hands for all 30 keys, forms and directions", () => {
  for (let count = -7; count <= 7; count++)
    for (const minor of [false, true]) {
      const key = { root: scale(count, minor)[0], minor };
      for (const form of minor ? [0, 1, 2] : [0, 1])
        for (const down of [false, true]) {
          const notes = scaleForm(count, minor, form, down);
          const fingering = scaleFingers(key, form, down);
          if (form === 2 && down) assert.deepEqual(fingering, scaleFingers(key, 0));
          for (const [hand, digits] of Object.entries(fingering)) {
            assert.match(digits, /^[1-5]{8}$/);
            for (let i = 0; i < 8; i++) {
              if (digits[i] === "1")
                assert.ok(![1, 3, 6, 8, 10].includes(pitchClass(notes[i % 7])), key.root + " " + hand);
              if (i > 0)
                assert.ok([1, -2, -3].includes((digits[i] - digits[i - 1]) * (hand === "right" ? 1 : -1)));
            }
          }
        }
    }
});

test("White and black tonics, changed melodic sixth and thumb underpasses", () => {
  const g = scaleFingers(lookupKey("G"), 0);
  assert.equal(g.right, "12312345");
  assert.equal(g.left, "54321321");
  assert.equal(thumbUnder(g.right, 3, false), true);
  assert.equal(thumbUnder(g.left, 4, true), true);
  assert.equal(thumbUnder(g.left, 4, false), false);
  assert.equal(scaleFingers(lookupKey("F"), 0).right, "12341234");
  assert.equal(scaleFingers(lookupKey("B"), 0).left, "43214321");
  assert.equal(scaleFingers(lookupKey("C#m"), 2).right, "23123412");
  assert.equal(scaleFingers(lookupKey("C#m"), 2, true).right, "34123123");
  assert.equal(scaleFingers(lookupKey("G#m"), 0).left, "32132143");
  assert.deepEqual(scaleFingers(lookupKey("F#"), 0), scaleFingers(lookupKey("Gb"), 0));
});

test("Short arpeggios span an octave per group and return to the tonic two octaves above", () => {
  for (let count = -7; count <= 7; count++)
    for (const minor of [false, true]) {
      const tones = scale(count, minor);
      const groups = shortArpeggios(tones, minor);
      const base = pitchClass(tones[0]);
      const keyboard = pianoLayout(15 + Math.ceil((base * 7) / 12));
      assert.equal(groups.length, 4);
      assert.equal(groups[3].pitches[3], base + 24);
      for (const [i, group] of groups.entries()) {
        assert.equal(group.notes[0], tones[(i % 3) * 2]);
        assert.equal(group.pitches[3] - group.pitches[0], 12);
        assert.match(group.right, /^12[34]5$/);
        assert.match(group.left, /^5[34]21$/);
        for (const pitch of group.pitches) assert.ok(keyboard.some((k) => k.pitch === pitch));
      }
    }
});

test("Short arpeggios distinguish white keys, mixed major and mixed minor", () => {
  for (const [name, r, l] of [
    ["G", "3443", "4434"],
    ["D", "3443", "3433"],
    ["Cm", "3433", "4434"],
  ]) {
    const key = lookupKey(name);
    const groups = shortArpeggios(scale(key.count, key.minor), key.minor);
    assert.equal(groups.map((g) => g.right[2]).join(""), r);
    assert.equal(groups.map((g) => g.left[1]).join(""), l);
  }
});
