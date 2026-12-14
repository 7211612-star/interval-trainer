// Degrees refer to the major scale above the chord root, including compound intervals.
const chordTypes = {
  "": ["Мажорное трезвучие", "1 3 5"],
  m: ["Минорное трезвучие", "1 b3 5"],
  dim: ["Уменьшённое трезвучие", "1 b3 b5"],
  aug: ["Увеличенное трезвучие", "1 3 #5"],
  sus2: ["С секундой вместо терции", "1 2 5"],
  sus4: ["С квартой вместо терции", "1 4 5"],
  5: ["Квинта без терции", "1 5"],
  6: ["Мажор с секстой", "1 3 5 6"],
  m6: ["Минор с большой секстой", "1 b3 5 6"],
  7: ["Малый мажорный септаккорд", "1 3 5 b7"],
  maj7: ["Большой мажорный септаккорд", "1 3 5 7"],
  m7: ["Малый минорный септаккорд", "1 b3 5 b7"],
  mMaj7: ["Большой минорный септаккорд", "1 b3 5 7"],
  m7b5: ["Полууменьшённый септаккорд", "1 b3 b5 b7"],
  dim7: ["Уменьшённый септаккорд", "1 b3 b5 bb7"],
  "7sus4": ["Септаккорд с квартой вместо терции", "1 4 5 b7"],
  add9: ["Мажор с добавленной ноной", "1 3 5 9"],
  madd9: ["Минор с добавленной ноной", "1 b3 5 9"],
  9: ["Доминантовый нонаккорд", "1 3 5 b7 9"],
  maj9: ["Большой мажорный нонаккорд", "1 3 5 7 9"],
  m9: ["Минорный нонаккорд", "1 b3 5 b7 9"],
  11: ["Доминантовый ундецимаккорд", "1 3 5 b7 9 11"],
  m11: ["Минорный ундецимаккорд", "1 b3 5 b7 9 11"],
  13: ["Доминантовый терцдецимаккорд", "1 3 5 b7 9 11 13"],
  m13: ["Минорный терцдецимаккорд", "1 b3 5 b7 9 11 13"],
  maj13: ["Большой мажорный терцдецимаккорд", "1 3 5 7 9 11 13"],
  "7b9": ["Септаккорд с пониженной ноной", "1 3 5 b7 b9"],
  "7#9": ["Септаккорд с повышенной ноной", "1 3 5 b7 #9"],
  "7#5": ["Септаккорд с повышенной квинтой", "1 3 #5 b7"],
  "7b5": ["Септаккорд с пониженной квинтой", "1 3 b5 b7"],
};

function chordLetter(note, german) {
  if (german && note === "Bb") return "B";
  return symbol(german ? note.replace(/^B/, "H") : note);
}

function chordTones(root, suffix) {
  return chordTypes[suffix][1].split(" ").map((degree) => {
    const index = Number(degree.match(/\d+/)[0]) - 1;
    const adjustment = degree.startsWith("#") ? 1 : -degree.match(/^b*/)[0].length;
    const interval = [0, 2, 4, 5, 7, 9, 11][index % 7] + 12 * Math.floor(index / 7) + adjustment;
    return { degree, interval, name: transposeSpelled(root, index, interval) };
  });
}

function parseChord(text, german = false) {
  const clean = text
    .trim()
    .replaceAll("♯", "#")
    .replaceAll("♭", "b")
    .replace(/\s*\/\s*/g, "/");
  const match = /^([A-Ha-h][#b]?)([^/\s]*)(?:\/([A-Ha-h](?:#{1,3}|b{1,3})?))?$/.exec(clean);
  if (!match) throw Error("Введи один аккорд, например Cmaj9, H7 или D/F♯.");
  function readNote(raw) {
    const letter = raw[0].toUpperCase();
    if (letter === "B" && german && raw.length === 1) return "Bb";
    return (letter === "H" ? "B" : letter) + raw.slice(1);
  }
  const root = readNote(match[1]);
  const bass = match[3] ? readNote(match[3]) : null;
  const aliases = {
    M: "",
    maj: "",
    min: "m",
    "-": "m",
    "+": "aug",
    "°": "dim",
    "°7": "dim7",
    ø: "m7b5",
    ø7: "m7b5",
    sus: "sus4",
    M7: "maj7",
    M9: "maj9",
    Δ7: "maj7",
    Δ9: "maj9",
    Δ: "maj7",
  };
  const raw = match[2].replace(/^maj/i, "maj").replace(/^(m?7)\(([#b][59])\)$/, "$1$2");
  const suffix = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
  if (!Object.hasOwn(chordTypes, suffix))
    throw Error("Не знаю такое обозначение. Выбери тип в конструкторе.");
  const tones = chordTones(root, suffix);
  const title = chordTypes[suffix][0];
  const ambiguous = raw === "maj";
  const label =
    chordLetter(root, german) +
    symbol(ambiguous ? "maj" : suffix) +
    (bass ? "/" + chordLetter(bass, german) : "");
  return { root, suffix, bass, tones, title, label, ambiguous };
}

function chordFunction(chord, key, german) {
  const notes = scale(key.count, key.minor);
  const index = notes.indexOf(chord.root);
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const roles = [
    "тоника",
    "II ступень",
    "медианта",
    "субдоминанта",
    "доминанта",
    "субмедианта",
    "VII ступень",
  ];
  const prefix =
    index < 0 ? "Основной тон вне натуральной гаммы" : "Основной тон на " + roman[index] + " ступени";
  const names = chord.tones.map((t) => t.name);
  if (chord.bass && !names.includes(chord.bass)) names.push(chord.bass);
  const outside = names.filter((n) => !notes.includes(n));
  const explanation = outside.length
    ? " Вне натуральной гаммы — " + outside.map(noteName).join(", ") + "."
    : " Все звуки входят в натуральную гамму.";
  const dominant = chord.tones.some((t) => t.degree === "3") && chord.tones.some((t) => t.degree === "b7");
  if (dominant) {
    const target = notes.indexOf(transposeSpelled(chord.root, 3, 5));
    if (target >= 0) {
      const tri = triad(target, notes);
      const name = chordName(tri);
      if (!name.endsWith("dim")) {
        const to = chordLetter(tri[0], german) + (name.endsWith("m") ? "m" : "");
        const role =
          target === 0
            ? "Доминанта к тонике"
            : "Возможная побочная доминанта к " + roman[target] + " ступени";
        return (
          prefix +
          "." +
          explanation +
          " " +
          role +
          " при разрешении в " +
          to +
          ". " +
          "Тяготение " +
          noteName(names[1]) +
          " → " +
          noteName(tri[0]) +
          "."
        );
      }
    }
  }
  if (index < 0 || outside.length)
    return prefix + "." + explanation + " Для определения функции нужны соседние аккорды.";
  const role = index === 5 && !key.minor ? "субмедианта, параллель к тонике" : roles[index];
  return prefix + (index === 1 || index === 6 ? "." : " — " + role + ".") + explanation;
}
