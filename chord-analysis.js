// Inputs are integer semitones relative to C4. Playback retains every octave.
const pitchId = (pitch) => ((pitch % 12) + 12) % 12;
const intervalTitles = [
  "Прима",
  "Малая секунда",
  "Большая секунда",
  "Малая терция",
  "Большая терция",
  "Чистая кварта",
  "Тритон",
  "Чистая квинта",
  "Малая секста",
  "Большая секста",
  "Малая септима",
  "Большая септима",
  "Октава",
  "Малая нона",
  "Большая нона",
  "Малая децима",
  "Большая децима",
];

function intervalTitle(distance) {
  return (
    intervalTitles[distance] ||
    (distance % 12 === 0
      ? distance / 12 + " окт."
      : Math.floor(distance / 12) + " окт. + " + intervalTitles[distance % 12].toLowerCase())
  );
}

const sharpNames = "C C# D D# E F F# G G# A A# B".split(" ");
const flatNames = "C Db D Eb E F Gb G Ab A Bb B".split(" ");
function pitchSpelling(pitch, key) {
  const id = pitchId(pitch);
  if (key) {
    const diatonic = scale(key.count, key.minor).find((n) => pitchClass(n) === id);
    if (diatonic) return diatonic;
  }
  return (key?.count > 0 ? sharpNames : flatNames)[id];
}

const analysisTypes = Object.keys(chordTypes).map((suffix) => ({
  suffix,
  title: chordTypes[suffix][0],
  tones: chordTones("C", suffix),
}));
// Additional interpretations of incomplete suspended dominants and added fourths.
analysisTypes.push(
  {
    suffix: "add11",
    title: "Мажор с добавленной ундецимой",
    tones: [...chordTones("C", ""), { degree: "11", interval: 17 }],
  },
  {
    suffix: "13sus4(no5,no9)",
    title: "Доминантовое созвучие с квартой и терцдецимой без квинты и ноны",
    tones: [...chordTones("C", "7sus4").filter((t) => t.degree !== "5"), { degree: "13", interval: 21 }],
  },
);

function identifyChord(pitches, { key = null, german = false, preferred = null } = {}) {
  const sorted = [...new Set(pitches)].sort((a, b) => a - b);
  const ids = [...new Set(sorted.map(pitchId))];
  const bassId = ids[0];

  const candidates = [];
  const label = (n) => chordLetter(n, german);
  if (!ids.length) return { label: "Выбери ноты", title: "Нажми клавиши по очереди", candidates };
  const bass = pitchSpelling(bassId, key);
  if (ids.length === 1 && sorted.length === 1)
    return { label: label(bass), title: noteName(bass), candidates };
  if (ids.length <= 2) {
    const distance =
      (ids.length === 1 ? sorted.at(-1) : sorted.find((p) => pitchId(p) !== bassId)) - sorted[0];
    return {
      label: intervalTitle(distance),
      title: distance + " пт" + (distance % 12 === 7 ? " · " + label(bass) + "5" : ""),
      candidates,
    };
  }
  for (const id of ids) {
    const fixedRoot = preferred && pitchClass(preferred.root) === id ? preferred.root : null;
    const spelling = pitchSpelling(id, key);
    for (const shape of analysisTypes) {
      const pcs = shape.tones.map((t) => pitchId(id + t.interval));
      const extraBass = !pcs.includes(bassId);
      if (ids.some((pc) => pc !== bassId && !pcs.includes(pc))) continue;
      const missing = shape.tones.filter((t, i) => !ids.includes(pcs[i]));
      if (missing.length > 1) continue;
      const omitted = missing[0]?.degree;
      if (
        omitted &&
        (shape.tones.length < 4 ||
          !["5", "3", "b3"].includes(omitted) ||
          shape.suffix.includes("no") ||
          (omitted !== "5" && shape.suffix.startsWith("m") && !shape.suffix.startsWith("maj")))
      )
        continue;
      if (extraBass && shape.tones.length < 3) continue;
      if (omitted === "3" && (shape.suffix.includes("#9") || (extraBass && shape.suffix !== "maj7")))
        continue;
      // Prefer familiar minor spellings (C♯m, F♯m, G♯m) outside a key.
      const minor = shape.tones.some((t) => t.degree === "b3");
      const root = fixedRoot || (!key && minor && [1, 6, 8].includes(id) ? sharpNames[id] : spelling);
      const tones = shape.tones
        .filter((t) => !missing.includes(t))
        .map((t) => ({
          degree: t.degree,
          interval: t.interval,
          name: transposeSpelled(root, Number(t.degree.match(/\d+/)[0]) - 1, t.interval),
        }));
      const low = tones.find((t) => pitchClass(t.name) === bassId)?.name || bass;
      const suffix = shape.suffix;
      const labelText =
        label(root) +
        symbol(suffix) +
        (omitted ? "(no" + omitted.slice(-1) + ")" : "") +
        (id === bassId ? "" : "/" + label(low));
      // Prefer exact formulas, then bass position. Key membership only breaks ties.
      // A ninth played only below the root is more naturally read as a separate bass.
      const lowNinth =
        tones.some((t) => t.degree === "9" && pitchClass(t.name) === bassId) &&
        sorted.slice(1).every((p) => pitchId(p) !== bassId);
      const cost =
        (lowNinth ? 9 : 0) +
        (extraBass ? 5 : id === bassId ? 0 : 2) +
        (omitted ? 6 : 0) +
        (suffix.includes("no") ? 4 : 0) +
        (key && !scale(key.count, key.minor).includes(root) ? 0.5 : 0) +
        (preferred?.root === root && preferred.suffix === suffix ? -5 : 0);
      const note = omitted === "5" ? "Без квинты." : omitted ? "Без терции, лад неоднозначен." : "";
      candidates.push({
        root,
        suffix,
        label: labelText,
        bass: id === bassId ? null : low,
        tones,
        cost,
        title: shape.title,
        detail: [
          note,
          extraBass
            ? "Отдельный бас " + noteName(low) + "."
            : id !== bassId
              ? "Обращение, в басу " + noteName(low) + "."
              : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);
  return {
    label: candidates[0]?.label || "Нет точного совпадения",
    title: candidates[0]?.title || "Попробуй изменить состав",
    candidates,
  };
}

function describeChanges(source, notes) {
  if (!source || !notes.length) return "";
  const formula = source.tones.slice();
  if (source.bass && !formula.some((t) => pitchClass(t.name) === pitchClass(source.bass)))
    formula.push({ name: source.bass, degree: "бас" });
  const missing = formula.filter((t) => !notes.some((n) => pitchId(n.pitch) === pitchClass(t.name)));
  const extra = notes.filter((n) => !formula.some((t) => pitchId(n.pitch) === pitchClass(t.name)));
  const remarks = missing.map((t) => {
    const why = {
      5: "Квинту часто можно пропустить.",
      3: "Без терции мажорная окраска менее определённа.",
      b3: "Без терции минорная окраска менее определённа.",
      9: "Нона больше не звучит.",
      7: "Большая септима больше не звучит.",
      1: "Нет основного тона.",
    }[t.degree];
    return "Убрана нота " + noteName(t.name) + ". " + (why || "");
  });
  if (extra.length) remarks.push("Вне формулы — " + extra.map((n) => noteName(n.name)).join(", ") + ".");
  if (source.tones.some((t) => t.degree === "9" && pitchClass(t.name) === pitchId(notes[0].pitch)))
    remarks.push("Нона в басу. Верхние звуки можно рассматривать как отдельный аккорд.");
  if (!remarks.length) remarks.push("Все звуки аккорда сохранены.");
  return remarks.join(" ");
}
