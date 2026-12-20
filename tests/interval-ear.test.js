const test = require("node:test");
const assert = require("node:assert/strict");
const { earPair, earIntervals, toggleEarGroup } = require("./scripts.cjs")("interval-ear");

test("The tritone has one audible answer for both notations", () => {
  const items = earIntervals([
    { symbol: "ум5", tones: 3 },
    { symbol: "ув4", tones: 3 },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].name, "Тритон");
});
test("Pairs can be isolated, combined and deselected", () => {
  const all = [1, 2, 3, 4, 5];
  let chosen = toggleEarGroup(new Set(all), [1, 2], all);
  assert.deepEqual([...chosen], [1, 2]);
  chosen = toggleEarGroup(chosen, [3, 4], all);
  assert.deepEqual([...chosen], [1, 2, 3, 4]);
  assert.deepEqual([...toggleEarGroup(chosen, [1, 2], all)], [3, 4]);
  assert.deepEqual([...toggleEarGroup(chosen, all, all)], all);
});
test("All simple distances remain inside the keyboard and preserve the anchor", () => {
  for (const direction of ["up", "down", "together"]) {
    for (let id = 0; id <= 12; id++) {
      for (let i = 0; i < 12; i++) {
        const start = direction === "down" ? i + 12 : i;
        const pair = earPair(start, id / 2, direction);
        assert.equal(pair[0][0], start);
        assert.equal(pair.at(-1)[0], start + (direction === "down" ? -id : id));
        assert.ok(pair.every(([key]) => key >= 0 && key <= 24));
        assert.equal(pair.at(-1)[1] === 0, direction === "together");
        assert.equal(pair.length, direction === "together" && id === 0 ? 1 : 2);
      }
    }
  }
});

test("Switching playback keeps both pitches and plays a simultaneous unison once", () => {
  for (const direction of ["up", "down", "together"]) {
    for (let distance = 0; distance <= 12; distance++) {
      const sequential = earPair(12, distance / 2, direction, false);
      const together = earPair(12, distance / 2, direction, true);
      assert.deepEqual(together.map(n => n[0]).join(), [...new Set(sequential.map(n => n[0]))].join());
      assert.ok(together.every(n => n[1] === 0));
      assert.ok(sequential[1][1] > 0);
    }
  }
});
