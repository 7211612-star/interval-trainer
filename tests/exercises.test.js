const test = require("node:test");
const assert = require("node:assert/strict");
const e = require("./scripts.cjs")("music-theory", "exercises");

test("Deck filters, signature rotation and saved choices", () => {
  const options = { limit: 2, mode: -1, kinds: [0, 1, 2] };
  const deck = e.makeDeck(options);
  assert.equal(deck.length, 20);
  assert.notEqual(e.takeCard(deck, deck[0][0])[0], undefined);
  const cards = [[1], [1], [2]];
  assert.equal(e.takeCard(cards, 1)[0], 2);
  assert.ok(e.makeDeck({ ...options, mode: 9 }).every(card => card[1]));
  const fixed = e.makeDeck({ ...options, fixedKey: e.lookupKey("C#m"), kinds: [2] });
  assert.equal(JSON.stringify(fixed), "[[4,true,false,true]]");
  assert.equal(e.exerciseDegree(8, 6), 6);
  assert.equal(e.exerciseDegree(6, 0), 0);
  assert.ok([1, 3, 5, 6].includes(e.exerciseDegree(8, 2)));
});

test("Teacher's kinship rows with and without parallel keys", () => {
  for (const [count, minor, names] of [
    [0, false, "C F G Am Dm Em Fm"],
    [0, true, "Am Dm Em C F G E"],
    [4, true, "C♯m F♯m G♯m E A B G♯"],
  ]) {
    const row = Array.from({ length: 7 }, (_, i) => e.chordName(e.kinshipTask(count, minor, i, 7).notes));
    assert.equal(row.join(" "), names);
    assert.equal(e.chordName(e.kinshipTask(count, minor, 3, 4).notes), row[6]);
  }
});

test("All 30 keys: D7 and inversions resolve to tonic with the expected bass", () => {
  for (let count = -7; count <= 7; count++) {
    for (const minor of [true, false]) {
      const notes = e.scale(count, minor);
      const seventh = e.dominantSeventh(count, minor);
      const root = e.pitchClass(seventh[0]);
      assert.deepEqual(Array.from(e.pitchesFor(seventh), p => p - root), [0, 4, 7, 10]);
      for (let i = 0; i < 4; i++) {
        const pitches = e.pitchesFor(seventh.slice(i).concat(seventh.slice(0, i)));
        const resolved = e.resolveDominant(pitches, i, minor);
        assert.equal((resolved[0] + 12) % 12, e.pitchClass(notes[i === 3 ? 2 : 0]));
        const expected = [0, 2, ...(i ? [4] : [])].map(d => e.pitchClass(notes[d]));
        assert.deepEqual(new Set(Array.from(resolved, p => (p + 12) % 12)), new Set(expected));
      }
    }
  }
});

test("Upper tonic and descending melodic minor use the correct register", () => {
  const notes = e.scaleForm(4, true, 2);
  assert.deepEqual(Array.from(e.degreeMotion(notes, 6, 7).pitches), [12, 13]);
  assert.deepEqual(Array.from(e.scaleAnswerPitches(notes, 4, true)),
    [1, 3, 4, 6, 8, 10, 12, 13, 13, 11, 9, 8, 6, 4, 3, 1]);
});

test("Every nonempty exercise selection follows teaching order and keeps the last step", () => {
  for (const steps of [[0, 1, 2, 3], [10, 7, 8, 9], [4, 6, 5]]) {
    for (let mask = 1; mask < 2 ** steps.length; mask++) {
      const expected = steps.filter((_, i) => mask & (1 << i));
      let selected = steps;
      for (const step of steps) {
        if (!expected.includes(step)) selected = e.toggleExercise(steps, selected, step);
      }
      assert.deepEqual(selected, expected);
      assert.deepEqual(Array.from(e.availableExercises(selected, true)), expected);
      assert.deepEqual(Array.from(e.availableExercises(selected, false)), expected.filter(v => v !== 9));
      if (selected.length === 1) assert.equal(e.toggleExercise(steps, selected, selected[0]), selected);
      for (const step of [...steps].reverse()) {
        if (!selected.includes(step)) selected = e.toggleExercise(steps, selected, step);
      }
      assert.deepEqual(selected, steps);
      assert.deepEqual(e.toggleExercise(steps, expected, -1), steps);
    }
  }
});
