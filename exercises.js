const sectionConfig = {
  keys: { title: "Тональности и гаммы", steps: [0, 1, 2, 3] },
  ear: { title: "Ладовый слух", steps: [10, 7, 8, 9] },
  harmony: { title: "Аккорды и гармония", steps: [4, 6, 5] },
  all: { title: "Комплексная тренировка", steps: [0, 1, 2, 3, 10, 7, 8, 9, 4, 6, 5] },
};

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeDeck({ limit, fixedKey, kinds, mode }) {
  const cards = [];
  if (fixedKey) {
    if (!fixedKey.minor) return [[fixedKey.count, false, false, false]];
    return shuffled(kinds.map(k => [fixedKey.count, true, k === 1, k === 2]));
  }
  for (let signs = -limit; signs <= limit; signs++) {
    if (mode !== 9) cards.push([signs, false, false, false]);
    for (const k of kinds) cards.push([signs, true, k === 1, k === 2]);
  }
  return shuffled(cards);
}

function takeCard(deck, previousCount) {
  const next = deck.findIndex(card => card[0] !== previousCount);
  return deck.splice(Math.max(0, next), 1)[0];
}

function choose(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// IDs and degree codes are also stored in keysProgressV2.
function exerciseDegree(step, saved) {
  const options = {
    3: [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13],
    6: [0, 3, 4],
    7: [0, 1, 2, 3, 4, 5, 6],
    8: Object.keys(degreeResolutions).map(Number),
    10: [0, 1, 2, 3, 4, 5, 6],
  }[step];
  if (!options) return null;
  return options.includes(saved) ? saved : choose(options);
}

function mainTriads(notes) {
  return [0, 3, 4].map((degree, i) => {
    const chord = triad(degree, notes);
    const minor = (pitchClass(chord[1]) - pitchClass(chord[0]) + 12) % 12 === 3;
    const fn = (minor ? "tsd" : "TSD")[i] + "₅₃";
    const title = ["Тоника", "Субдоминанта", "Доминанта"][i];
    return { degree, title, fn, chord, key: keyName(chord[0], minor) };
  });
}

function kinshipTask(count, minor, index, total) {
  if (index === total - 1) {
    const chord = harmonicTriad(count, minor);
    return {
      prompt: minor
        ? "Гармонический минор · повысь VII ступень и построй доминанту"
        : "Гармонический мажор · понизь VI ступень и построй субдоминанту",
      notes: chord,
      key: keyName(chord[0], !minor),
      feedback: (minor ? "D₅₃" : "s₅₃") + " · " + keyName(chord[0], !minor),
    };
  }
  const i = index % 3;
  const base = mainTriads(scale(count, minor))[i];
  const feedback = base.fn + " · " + base.key;
  if (index < 3) {
    return { key: base.key, prompt: "Построй трезвучие · " + base.title, notes: base.chord, feedback };
  }
  const target = relatedTriads(count, minor)[index].chord;
  const key = keyName(target[0], !minor);
  return {
    key,
    prompt: "Построй тоническое трезвучие параллельной тональности к " +
      ["тонике", "субдоминанте", "доминанте"][i],
    notes: target,
    feedback: feedback + " → " + key,
  };
}

function scaleAnswerPitches(notes, count, melodic) {
  const up = pitchesFor([...notes, notes[0]]);
  if (!melodic) return up;
  const natural = scale(count, true);
  return up.concat(pitchesFor([...natural, natural[0]]).reverse());
}

// Always follow the teaching order, regardless of the order of taps.
function toggleExercise(steps, selected, value) {
  if (value === -1) return selected.length === steps.length ? selected : steps;
  if (selected.length === 1 && selected[0] === value) return selected;
  return steps.filter(step => step === value ? !selected.includes(step) : selected.includes(step));
}

function availableExercises(selected, minor) {
  return selected.filter(step => step !== 9 || minor);
}
