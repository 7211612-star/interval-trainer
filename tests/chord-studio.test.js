const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const studio = require("./scripts.cjs")(
  "music-theory",
  "chord-parser",
  "chord-fingering",
  "chord-voicings",
  "chord-analysis",
  "chord-editor",
);
const { identifyChord, parseChord, lookupKey, handAdvice, editorPresets, editVoices, distributeHands } =
  studio;
const preferred = parseChord("Cmaj9");
test("Keyboard vocabulary covers all reference formulas", () => {
  for (const suffix of vm.runInContext("Object.keys(chordTypes)", studio)) {
    const chord = parseChord("C" + suffix);
    const result = identifyChord(chord.tones.map((t) => t.interval));
    if (suffix === "5") assert.match(result.title, /C5/);
    else assert.equal(result.label, chord.label, suffix);
  }
});
test("Register, bass, context and alternative interpretations", () => {
  assert.equal(identifyChord([]).label, "Выбери ноты");
  assert.equal(identifyChord([0, 4]).label, "Большая терция");
  assert.equal(identifyChord([0, 12]).label, "Октава");
  assert.equal(identifyChord([12, 4, 7]).label, "C/E");
  assert.equal(identifyChord([14, 11, 7, 0, 4, -12]).label, "Cmaj9");
  assert.equal(identifyChord([-1, 3, 6, 9], { german: true }).label, "H7");
  assert.equal(identifyChord([1, 4, 8], { key: lookupKey("C#m") }).label, "C♯m");
  assert.equal(identifyChord([0, 1, 2, 3, 4, 5, 6, 7, 8]).candidates.length, 0);
  const names = identifyChord([7, 0, -10, 11]).candidates.map((c) => c.label);
  for (const label of ["Cmaj7(no3)/D", "Gadd11/D", "D13sus4(no5,no9)"]) assert.ok(names.includes(label));
});
test("Omissions and moving the ninth into the bass", () => {
  for (const [notes, name] of [
    [[0, 4, 7, 11], "Cmaj7"],
    [[0, 4, 11, 14], "Cmaj9(no5)"],
    [[0, 7, 11, 14], "Cmaj9(no3)"],
    [[-10, 0, 4, 7, 11], "Cmaj7/D"],
  ]) {
    assert.equal(identifyChord(notes, { preferred }).label, name);
  }
});
test("Independent edits, protected pitch limits, distribution and stretch", () => {
  const presets = Object.fromEntries(editorPresets(preferred));
  assert.equal(Object.keys(presets).length, 6);
  const items = presets["Октава + аккорд"];
  assert.equal(items.map((v) => v.pitch).join(), "-12,0,4,7,11,14");
  assert.equal(items.map((v) => v.hand).join(), "left,left,right,right,right,right");
  for (const pitch of [-12, 0])
    assert.equal(editVoices(items, { type: "move", pitch, direction: -1 }), items);
  const muted = editVoices(items, { type: "toggle", pitch: 4 });
  assert.ok(muted[2].muted && !items[2].muted);
  assert.ok(handAdvice(items.slice(0, 2), 11));
  assert.equal(handAdvice(items.slice(0, 2), 12), "");
  assert.ok(distributeHands(items.slice(1), 12).some((v) => v.hand === "left"));
});
