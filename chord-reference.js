const el = (id) => document.getElementById(id);
const families = {
  "Трезвучия · maj, m, dim, aug, 5": ["", "m", "dim", "aug", "5"],
  "Задержания и сексты · sus, 6": ["sus2", "sus4", "7sus4", "6", "m6"],
  "Септаккорды · 7, maj7, m7": ["7", "maj7", "m7", "mMaj7", "m7b5", "dim7"],
  "С ноной · 9, maj9, add9": ["9", "maj9", "m9", "add9", "madd9"],
  "С 11-й и 13-й ступенями": ["11", "m11", "13", "m13", "maj13"],
  "С альтерациями · 7♭9, 7♯5": ["7b9", "7#9", "7#5", "7b5"],
};
const german = () => el("system").value === "de";
const display = (note) => chordLetter(note, german());
let chord,
  voices,
  style = "full";
let generation = 0;
const session = createPianoSession(() => {
  generation++;
  highlight([]);
  document.querySelector(".audition")?.classList.remove("audition");
  el("status").textContent = "";
});
function highlight(pitches) {
  document.querySelectorAll("[data-pitch]").forEach((node) => {
    node.classList.toggle("playing", pitches.includes(Number(node.dataset.pitch)));
  });
}

async function play(items, arp = false, row = null) {
  if (!items.length) return;
  session.reset();
  const ticket = generation;
  try {
    el("status").textContent = "Загружаю звук…";
    const ctx = await session.ready();
    const pitches = items.map((v) => v.pitch);
    await loadPianoSamples(ctx, pitches.map(pianoRoot));
    if (ticket !== generation || !session.owns(ctx)) return;
    el("status").textContent = "";
    const start = ctx.currentTime + 0.04;
    const groups = arp ? pitches.map((p) => [p]) : [pitches];
    groups.forEach((group, i) => {
      const delay = i * 0.46;
      group.forEach((p) => {
        const root = pianoRoot(p);
        playPianoSample(ctx, pianoSampleBuffers[root], p, root * 3, start + delay, arp ? 0.76 : 1.9);
      });
      setTimeout(
        () => {
          if (ticket !== generation) return;
          if (row) row.classList.add("audition");
          else highlight(group);
        },
        40 + delay * 1000,
      );
    });
    setTimeout(
      () => {
        if (ticket !== generation) return;
        highlight([]);
        row?.classList.remove("audition");
      },
      arp ? groups.length * 460 + 200 : 1900,
    );
  } catch {
    if (ticket === generation) el("status").textContent = "Не удалось загрузить звук. Попробуй ещё раз.";
  }
}

function button(parent, text, action, active) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  if (active !== undefined) b.setAttribute("aria-pressed", String(active));
  b.onclick = action;
  parent.append(b);
  return b;
}
function line(parent, text) {
  const node = document.createElement("p");
  node.textContent = text;
  parent.append(node);
  return node;
}
function empty(id) {
  const node = el(id);
  node.replaceChildren();
  return node;
}
function setChord(text, focusId) {
  let parsed;
  try {
    parsed = parseChord(text, german());
  } catch (err) {
    el("error").textContent = err.message + " Ниже остаётся " + chord.label + ".";
    el("entry").setAttribute("aria-invalid", "true");
    return;
  }
  el("error").textContent = "";
  el("entry").removeAttribute("aria-invalid");
  chord = parsed;
  style = "full";
  el("entry").value = text.trim();
  writeSetting("chordEntry", el("entry").value);
  renderBuilder();
  renderNotes();
  renderVoices();
  renderComparison();
  renderFunction();
  if (focusId) el(focusId).querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
}

function renderBuilder() {
  const { root, bass, suffix } = chord;
  const change = (name, type = suffix, low = bass, focus) =>
    setChord(display(name) + type + (low ? "/" + display(low) : ""), focus);
  el("systemName").textContent = german() ? "H = си" : "B = си";
  // Keep the shared key picker values canonical, including B minor and B-flat major.
  for (const option of el("context").options) {
    const value = option.value.replace(/m$/, "");
    if (value.startsWith("B"))
      option.text =
        option.text.split(" · ")[0] + " · " + display(value) + (option.value.endsWith("m") ? "m" : "");
  }
  const roots = empty("roots");
  for (const n of letters) {
    button(roots, display(n), () => change(n + root.slice(1), suffix, bass, "roots"), root[0] === n);
  }
  const signs = empty("signs");
  for (const [sign, title] of [
    ["b", "♭"],
    ["", "♮"],
    ["#", "♯"],
  ]) {
    const b = button(
      signs,
      title,
      () => change(root[0] + sign, suffix, bass, "signs"),
      root.slice(1) === sign,
    );
    b.setAttribute("aria-label", sign === "" ? "Без знака" : sign === "b" ? "Бемоль" : "Диез");
  }
  const low = empty("bass");
  low.append(new Option("Бас · " + display(root), ""));
  const names = new Set([...letters].flatMap((n) => [n, n + "#", n + "b"]));
  if (bass) names.add(bass);
  for (const n of names) low.append(new Option("/ " + display(n) + " · " + noteName(n), n));
  low.value = bass || "";
  low.onchange = () => change(root, suffix, low.value);
  const family = Object.keys(families).find((f) => families[f].includes(suffix));
  el("family").value = family;
  el("family").onchange = () => change(root, families[el("family").value][0]);
  const types = empty("types");
  for (const type of families[family]) {
    button(
      types,
      display(root) + (type === "" ? " (maj)" : symbol(type)),
      () => change(root, type, bass, "types"),
      type === suffix,
    );
  }
  const notice = empty("notice");
  if (chord.ambiguous) {
    notice.append(
      "maj без цифры читаем как мажорное трезвучие. Если в источнике есть большая септима, сравни с ",
    );
    button(notice, display(root) + "maj7", () => change(root, "maj7"));
  } else if (!german() && /^h/i.test(el("entry").value)) {
    notice.textContent = "H — это си. В международной записи этот аккорд обозначается " + chord.label + ".";
  } else if (/(^|\/)[BH]/i.test(el("entry").value)) {
    notice.textContent = german()
      ? "H — си, B — си♭. Система меняется в ⚙."
      : "B и H — си. Если B означает си♭, переключи систему в ⚙.";
  }
}

function renderNotes() {
  const { root, tones, title, label, bass } = chord;
  el("name").textContent = label;
  el("quality").textContent = title;
  const parts = empty("tones");
  const steps = empty("steps");
  for (const tone of tones) {
    const b = button(parts, symbol(tone.degree), () => {
      const item = voices.find((v) => pitchClass(v.name) === pitchClass(tone.name));
      const start = pitchClass(root);
      play([item || { pitch: (start > 6 ? start - 12 : start) + tone.interval }]);
    });
    for (const text of [noteName(tone.name), display(tone.name)]) {
      const span = document.createElement("span");
      span.textContent = text;
      b.append(span);
    }
    line(
      steps,
      symbol(tone.degree) +
        " · " +
        noteName(tone.name) +
        " (" +
        display(tone.name) +
        ") — " +
        tone.interval +
        " пт",
    );
  }
  el("explain").textContent =
    "Отсчитай от " +
    noteName(root) +
    " вверх указанное число полутонов (пт). Формула — " +
    tones.map((t) => symbol(t.degree)).join(" · ") +
    ".";
  const index = tones.findIndex((t) => t.name === bass);
  el("bassInfo").textContent = !bass
    ? ""
    : "Бас — " +
      noteName(bass) +
      ". " +
      (index === -1
        ? "Указан отдельно от состава аккорда."
        : index === 0
          ? "Основной тон."
          : "Внизу — тон " + symbol(tones[index].degree) + " из формулы.");
  const list = empty("inversions");
  tones.forEach(({ name }, i) => {
    const text = display(root) + symbol(chord.suffix) + (i ? "/" + display(name) : "");
    button(
      list,
      text + " · " + (i ? i + "-е обращение" : "Основной вид"),
      () => setChord(text, "inversions"),
      (bass || root) === name,
    );
  });
}

function renderVoices() {
  session.reset();
  voices = chordVoicing(chord, style);
  drawInstrument(voices, chordRange(voices), (pitch) => play([{ pitch }]));
  renderStyles();
}

function drawInstrument(voices, range, press, interactive = false) {
  const pitches = voices.map((v) => v.pitch);
  drawStaff(el("staff"), 0, [voices.map((v) => v.name)], {
    arp: false,
    stack: true,
    absolute: [pitches],
    useRegister: true,
  });
  el("staff")
    .querySelectorAll("ellipse")
    .forEach((node, i) => node.classList.add(voices[i].hand));

  renderKeyboard(el("board"), {
    ...range,
    label: (name, key) => (interactive && name === "C" ? "C" + key.octave : noteName(name)),
    onPress: press,
    decorate(node, key) {
      node.dataset.pitch = key.pitch;
      const voice = voices.find((v) => v.pitch === key.pitch);
      if (interactive) node.setAttribute("aria-pressed", String(!!voice));
      if (!voice) return;
      node.classList.add(voice.hand);
      node.setAttribute(
        "aria-label",
        noteName(voice.name) +
          ", " +
          (voice.hand === "left" ? "левая" : "правая") +
          " рука" +
          (voice.finger ? ", палец " + voice.finger : ""),
      );
      if (!voice.finger) return;
      const digit = document.createElement("b");
      digit.textContent = voice.finger;
      node.append(digit);
    },
  });
}

function renderStyles() {
  const styles = empty("styles");
  const options = { full: "Полный", hands: "Две руки", compact: "Компактно", light: "Упрощённый" };
  const seen = new Set();
  for (const [id, title] of Object.entries(options)) {
    const candidate = chordVoicing(chord, id);
    const signature = candidate.map((v) => v.pitch + v.hand).join();
    if (seen.has(signature)) continue;
    seen.add(signature);
    button(
      styles,
      title,
      () => {
        style = id;
        renderVoices();
      },
      id === style,
    );
  }
  const hands = empty("hands");
  for (const side of ["left", "right"]) {
    const group = voices.filter((v) => v.hand === side);
    if (!group.length) continue;
    const b = button(
      hands,
      (side === "left" ? "Левая" : "Правая") +
        " · " +
        group.map((v) => noteName(v.name) + " (" + v.finger + ")").join("  "),
      () => play(group),
    );
    b.className = side;
  }
  const omitted = chord.tones.filter((t) => !voices.some((v) => pitchClass(v.name) === pitchClass(t.name)));
  if (omitted.length)
    line(hands, "Пропущены звуки — " + omitted.map((t) => noteName(t.name)).join(", ") + ".");
}

function renderComparison() {
  const list = empty("compare");
  const types = new Set([chord.suffix, "", "m", "7", "maj7", "add9", "9", "maj9"]);
  for (const type of types) {
    const other = parseChord(display(chord.root) + type, german());
    const b = button(list, other.label, () => play(chordVoicing(other), false, b), type === chord.suffix);
    for (const t of other.tones) {
      const span = document.createElement("span");
      span.textContent = noteName(t.name);
      if (!chord.tones.some((v) => v.name === t.name)) span.className = "new";
      b.append(span);
    }
  }
}

function renderFunction() {
  const key = lookupKey(el("context").value);
  el("role").textContent = chordFunction(chord, key, german());
  el("reference").href = "./key-reference.html?key=" + encodeURIComponent(key.value);
  writeSetting("chordKey", key.value);
}

for (const title of Object.keys(families)) el("family").append(new Option(title, title));
populateKeys(el("context"));
el("context").value = lookupKey(readSetting("chordKey"))?.value || "G";
el("context").onchange = renderFunction;
el("system").value = readSetting("chordSystem") === "de" ? "de" : "intl";
el("system").onchange = () => {
  writeSetting("chordSystem", el("system").value);
  if (studioMode === "read") setChord(readSetting("chordEntry") || chord.label);
  else {
    systemChanged = true;
    renderStudio();
  }
};
el("search").onsubmit = (e) => {
  e.preventDefault();
  setChord(el("entry").value);
  if (!el("error").textContent) el("entry").blur();
};
el("entry").onfocus = () => el("entry").select();
el("together").onclick = () => play(voices);
el("arp").onclick = () => play(voices, true);
el("stop").onclick = () => session.reset();
let initialValue = readSetting("chordEntry") || "Cmaj9";
try {
  parseChord(initialValue, german());
} catch {
  initialValue = "Cmaj9";
}
setChord(initialValue);
