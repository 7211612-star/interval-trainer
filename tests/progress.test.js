const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./scripts.cjs");

test("Unavailable storage, quota errors and malformed JSON do not stop lessons", () => {
  const p = load("progress");
  assert.equal(p.readProgress("test"), null);
  p.localStorage = { getItem: () => "{", setItem() { throw Error("quota"); } };
  assert.equal(p.readProgress("test"), null);
  p.writeProgress("test", { step: 0 });
});

test("Existing progress keys and scale pitches survive a round trip", () => {
  const p = load("progress");
  const data = new Map();
  p.localStorage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const fixed = { value: "C#m", count: 4, minor: true };
  const id = p.keysProgressKey("keys", fixed);
  assert.equal(id, "keysProgressV2-keys-C#m");
  assert.equal(p.keysProgressKey("keys"), "keysProgressV2-keys");
  const state = { step: 2, mode: -1, count: 4, minor: true, values: [{ value: "C#", pitch: "13" }] };
  p.writeProgress(id, state);
  const read = () => p.loadKeysProgress(id, [0, 1, 2, 3], [0], fixed, 4);
  assert.equal(read().values[0].pitch, "13");
  p.writeProgress(id, { ...state, step: 1, solved: true, kinshipVersion: 1, chordIndex: 6 });
  assert.equal(read().solved, false);
  assert.equal(read().values.length, 0);
  p.writeProgress(id, { ...state, count: 1 });
  assert.equal(read(), null);
});

test("Restore single, full and custom series from the same storage key", () => {
  const p = load("progress");
  const steps = [10, 7, 8, 9];
  function restore(mode, selectedSteps) {
    p.localStorage = { getItem: () => JSON.stringify({ step: 7, mode, selectedSteps, count: 0 }) };
    return p.loadKeysProgress("ear", steps, [0], null, 0);
  }
  assert.deepEqual(Array.from(restore(7).selectedSteps), [7]);
  assert.deepEqual(restore(-1).selectedSteps, steps);
  assert.deepEqual(restore(-1, [7, 10, 7, 99]).selectedSteps, [10, 7]);
  assert.equal(restore(-1, [8, 9]), null);
});
