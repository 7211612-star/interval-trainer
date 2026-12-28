const get = (id) => document.getElementById(id);
const degrees = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const query = new URLSearchParams(location.search);
let key = lookupKey(query.get("key")) || lookupKey("C#m");
let form = Number(query.get("form"));
let tones;
const tonicLabel = (n, minor) => symbol(n) + (minor ? "m" : "");
const spell = (group) => group.map(noteName).join("–");
const octave = (group) => [...group, group[0]];

function control(parent, label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.onclick = action;
  parent.append(button);
  return button;
}

function caption(button, text) {
  const small = document.createElement("small");
  small.textContent = text;
  button.append(small);
}

let generation = 0;
const session = createPianoSession(() => {
  generation++;
  highlight([]);
  document.querySelectorAll(".sequence .playing").forEach((button) => button.classList.remove("playing"));
});
function stopPlayback() {
  session.reset();
  get("status").textContent = "";
}
get("stop").onclick = stopPlayback;

function highlight(pitches) {
  get("shortArps")
    .querySelectorAll(".playing")
    .forEach((node) => node.classList.remove("playing"));
  document.querySelectorAll("[data-pitch]").forEach((node) => {
    node.classList.toggle("playing", pitches.includes(Number(node.dataset.pitch)));
  });
}

// Each event contains simultaneous pitches, in semitones from C4.
async function play(events, beat = 0.6, sequence = null, onStep = null) {
  stopPlayback();
  const ticket = generation;
  try {
    const ctx = await session.ready();
    if (ticket !== generation) return;
    await loadPianoSamples(ctx, events.flat().map(pianoRoot));
    if (ticket !== generation || !session.owns(ctx)) return;
    const start = ctx.currentTime + 0.03;
    events.forEach((group, i) => {
      for (const pitch of group) {
        const root = pianoRoot(pitch);
        playPianoSample(
          ctx,
          pianoSampleBuffers[root],
          pitch,
          root * 3,
          start + i * beat,
          events.length === 1 ? 1.6 : beat + 0.14,
        );
      }
      setTimeout(
        () => {
          if (ticket !== generation) return;
          highlight(onStep ? [] : group);
          onStep?.(i);
          if (sequence) {
            sequence.children[i - 1]?.classList.remove("playing");
            sequence.children[i].classList.add("playing");
          }
        },
        30 + i * beat * 1000,
      );
    });
    setTimeout(
      () => {
        if (ticket !== generation) return;
        highlight([]);
        sequence?.lastElementChild?.classList.remove("playing");
      },
      (events.length === 1 ? 1.6 : events.length * beat) * 1000,
    );
  } catch {
    if (ticket === generation) get("status").textContent = "Не удалось воспроизвести. Попробуй ещё раз.";
  }
}

function showNotes(group, melodic = false, descending = false, offset = 0) {
  const pitches = pitchesFor(group).map((p) => p + offset);
  buildKeyboard(Math.max(...pitches));
  drawStaff(get("staff"), key.count, [group], {
    arp: melodic,
    desc: descending,
    absolute: [pitches],
    useRegister: true,
    showLabels: true,
  });
  if (!melodic) markFingers(get("keyboard"), pitches, null);
  return pitches;
}

function playChord(chord, offset = 0) {
  const pitches = showNotes(chord, false, false, offset);
  play(get("arp").checked ? pitches.map((p) => [p]) : [pitches], 0.35);
}

function buildKeyboard(high) {
  const board = get("keyboard");
  const count = high > 29 ? 21 : high > 24 ? 18 : 15;
  if (board.childElementCount && board.style.getPropertyValue("--key-count") === String(count)) return;
  renderKeyboard(board, {
    whiteCount: count,
    label: noteName,
    onPress: (pitch) => play([[pitch]]),
    decorate: (node, key) => {
      node.dataset.pitch = key.pitch;
    },
  });
}

let handMode = readSetting("referenceHands") || "both";
const handButtons = Array.from(get("hands").children);
if (!handButtons.some((button) => button.dataset.hand === handMode)) handMode = "both";
let scaleDown = false;
let arpIndex = 0;

function fingerDigits(parent, fingers, index, down = null) {
  if (handMode === "off") return;
  const stack = document.createElement("span");
  stack.className = "digits";
  for (const hand of ["right", "left"]) {
    if (handMode !== "both" && handMode !== hand) continue;
    const digit = document.createElement("b");
    digit.className = hand;
    digit.textContent = fingers[hand][index];
    const under = down !== null && thumbUnder(fingers[hand], index, down);
    if (under) digit.classList.add("under");
    digit.title =
      (hand === "right" ? "Правая" : "Левая") +
      " · " +
      digit.textContent +
      (under ? " · подложи большой палец" : "");
    digit.setAttribute("aria-label", digit.title);
    stack.append(digit);
  }
  parent.append(stack);
}

function markFingers(board, pitches, fingers, down = null) {
  board.querySelectorAll(".digits").forEach((el) => el.remove());
  for (const node of board.children) {
    const i = pitches.indexOf(Number(node.dataset.note));
    node.classList.toggle("marked", i >= 0);
    if (i >= 0 && fingers) fingerDigits(node, fingers, i, down);
  }
}

for (const button of handButtons)
  button.onclick = () => {
    stopPlayback();
    handMode = button.dataset.hand;
    writeSetting("referenceHands", handMode);
    showScale(scaleDown);
    showShortArps();
  };

function showShortArps() {
  const groups = shortArpeggios(tones, key.minor);
  const rows = get("arpRows");
  rows.replaceChildren();
  const board = get("arpBoard");
  get("arpKey").textContent = tonicLabel(key.root, key.minor);
  get("arpGuide").textContent = get("handLabel").textContent;
  get("arpGuide").hidden = handMode === "off";
  const titles = ["Основной вид", "Секстаккорд", "Квартсекстаккорд", "Октавой выше"];
  function select(index) {
    arpIndex = index;
    const group = groups[index];
    Array.from(rows.children).forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
    markFingers(board, group.pitches, group);
  }
  function playGroups(indices, down = false) {
    const steps = indices.flatMap((index) =>
      [0, 1, 2, 3].map((i) => ({ index, i, pitch: groups[index].pitches[i] })),
    );
    if (down) steps.reverse();
    select(steps[0].index);
    play(
      steps.map((step) => [step.pitch]),
      0.42,
      null,
      (position) => {
        const { index, i, pitch } = steps[position];
        if (index !== arpIndex) select(index);
        rows.children[index].querySelectorAll(".arpNote")[i].classList.add("playing");
        board.querySelector('[data-note="' + pitch + '"]').classList.add("playing");
      },
    );
  }
  renderKeyboard(board, {
    whiteCount: 15 + Math.ceil((pitchClass(key.root) * 7) / 12),
    label: noteName,
    onPress: (pitch, name, node) => play([[pitch]], 0.6, null, () => node.classList.add("playing")),
  });
  groups.forEach((group, index) => {
    const button = control(rows, "", () => playGroups([index]));
    const title = document.createElement("span");
    title.textContent = titles[index];
    button.append(title);
    group.notes.forEach((note, i) => {
      const cell = document.createElement("span");
      cell.className = "arpNote";
      cell.textContent = noteName(note);
      fingerDigits(cell, group, i);
      button.append(cell);
    });
  });
  get("arpUp").onclick = () => playGroups([0, 1, 2, 3]);
  get("arpDown").onclick = () => playGroups([0, 1, 2, 3], true);
  select(arpIndex);
}

function showScale(down = false) {
  scaleDown = down;
  for (const b of handButtons) b.setAttribute("aria-pressed", String(handMode === b.dataset.hand));
  get("fingerGuide").hidden = handMode === "off";
  get("handLabel").textContent =
    handMode === "both" ? "Сверху правая, снизу левая" : handMode === "right" ? "Правая рука" : "Левая рука";
  const fingers = scaleFingers(key, form, down);
  const group = octave(scaleForm(key.count, key.minor, form, down));
  const pitches = showNotes(group, true, down);
  markFingers(get("keyboard"), pitches, fingers, down);
  const row = get("degrees");
  row.replaceChildren();
  group.forEach((_, position) => {
    const i = down ? 7 - position : position;
    const note = group[i];
    const button = control(row, degrees[i], () => play([[pitches[i]]]));
    button.dataset.pitch = pitches[i];
    if ([0, 2, 4, 7].includes(i)) button.className = "stable";
    caption(button, symbol(note));
    fingerDigits(button, fingers, i, down);
    button.title = noteName(note);
  });
  if (down && form === 2)
    get("alterations").textContent = "Вниз — натуральный минор. Трезвучия ниже даны для восходящего вида.";
  else
    get("alterations").textContent = [
      "Все ступени соответствуют ключевым знакам.",
      key.minor
        ? "Повышена VII ступень — " + noteName(tones[6]) + "."
        : "Понижена VI ступень — " + noteName(tones[5]) + ".",
      "Вверх повышены VI и VII, вниз — натуральный минор.",
    ][form];
  return down ? pitches.slice().reverse() : pitches;
}
get("up").onclick = () =>
  play(
    showScale().map((p) => [p]),
    0.4,
  );
get("down").onclick = () =>
  play(
    showScale(true).map((p) => [p]),
    0.4,
  );

function showChords() {
  const list = get("triads");
  list.replaceChildren();
  const functions = [
    "Тоника",
    "Супертоника",
    "Медианта",
    "Субдоминанта",
    "Доминанта",
    "Субмедианта",
    pitchClass(tones[6]) === (pitchClass(tones[0]) + 11) % 12 ? "Вводный тон" : "Субтоника",
  ];
  tones.forEach((n, i) => {
    const chord = triad(i, tones);
    const button = control(list, "", () => {
      list.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      playChord(chord);
    });
    button.className = "list";
    const degree = document.createElement("b");
    degree.textContent = degrees[i];
    const label = document.createElement("span");
    label.textContent = chordName(chord);
    caption(label, functions[i]);
    const notes = document.createElement("span");
    notes.textContent = spell(chord);
    button.append(degree, label, notes);
  });
  const family = get("families");
  family.replaceChildren();
  relatedTriads(key.count, key.minor).forEach(({ degree, chord }, i) => {
    const button = control(family, chordName(chord), () => playChord(chord));
    caption(button, degrees[degree] + (i < 3 ? " · " + (key.minor ? "tsd" : "TSD")[i] : ""));
  });
  const altered = harmonicTriad(key.count, key.minor);
  get("extra").replaceChildren();
  control(get("extra"), (key.minor ? "D" : "s") + " · " + chordName(altered) + " · " + spell(altered), () =>
    playChord(altered),
  );
  get("extra").append(" Отдельно в гармоническом виде.");
}

function showDominant() {
  const source = scaleForm(key.count, key.minor, key.minor ? 1 : 0);
  const seventh = dominantSeventh(key.count, key.minor);
  get("dominantInfo").textContent =
    symbol(source[4]) +
    "7 · V, VII, II, IV. " +
    (key.minor ? "В гармоническом миноре VII повышена. " : "") +
    "Нажми для разрешения в тонику.";
  const list = get("dominant");
  list.replaceChildren();

  ["D₇", "D₆₅", "D₄₃", "D₂"].forEach((label, i) => {
    const chord = seventh.slice(i).concat(seventh.slice(0, i));
    const bass = chord[0];

    const description =
      label +
      " · " +
      symbol(source[4]) +
      "7" +
      (i ? "/" + symbol(bass) : "") +
      " → " +
      tonicLabel(source[0], key.minor) +
      (i === 3 ? "/" + symbol(source[2]) : "");
    const button = control(list, description, () => {
      const pitches = showNotes(chord, false, false, i === 0 && pitchClass(bass) < 7 ? 12 : 0);
      const resolved = resolveDominant(pitches, i, key.minor);
      play([pitches, [...new Set(resolved)]], 1);
    });
    caption(button, spell(chord));
  });
}

function showResolutions() {
  const list = get("resolutions");
  list.replaceChildren();
  const notes = octave(tones);
  const pitches = pitchesFor(notes);
  for (const [from, targets] of Object.entries(degreeResolutions)) {
    const a = Number(from);
    for (const b of targets) {
      control(
        list,
        degrees[a] + " → " + degrees[b] + " · " + noteName(notes[a]) + " → " + noteName(notes[b]),
        () => {
          showScale();
          play([[pitches[a]], [pitches[b]]]);
        },
      );
    }
  }
}

// Store the degree and form so changing the key keeps the harmonic pattern.
function exampleParts() {
  return [
    [0, 5, 6],
    [0, 5, 6, 4],
  ].map((part) => part.map((degree) => ({ degree, kind: 0 })));
}
let parts = exampleParts();
function partChord(item) {
  const scaleNotes = scaleForm(key.count, key.minor, item.kind);
  return item.seventh ? dominantSeventh(key.count, key.minor) : triad(item.degree, scaleNotes);
}
function partName(item) {
  const chord = partChord(item);
  return item.seventh ? symbol(chord[0]) + "7" : chordName(chord);
}
// Keep chord roots in the tonic octave so B rises to C-sharp across the key change.
function songOffset(chord) {
  return pitchClass(chord[0]) < pitchClass(key.root) ? 12 : 0;
}
function showParts() {
  get("songKey").textContent = symbol(key.value);
  const host = get("parts");
  host.replaceChildren();
  parts.forEach((part, index) => {
    const article = document.createElement("article");
    const title = index ? "Припев" : "Куплет";
    const line = document.createElement("div");
    line.className = "row";
    const heading = document.createElement("strong");
    heading.textContent = title;
    line.append(heading);
    control(line, "▶︎ Сыграть", () => {
      const events = part.map((item) => {
        const chord = partChord(item);
        return pitchesFor(chord).map((p) => p + songOffset(chord));
      });
      buildKeyboard(Math.max(...events.flat()));
      markFingers(get("keyboard"), [], null);
      play(events, 0.95, sequence);
    }).disabled = !part.length;
    article.append(line);
    const sequence = document.createElement("div");
    sequence.className = "sequence";
    for (const item of part) {
      const button = control(sequence, partName(item), () => {
        const chord = partChord(item);
        playChord(chord, songOffset(chord));
      });
      caption(button, degrees[item.degree] + (item.seventh ? "₇" : ""));
    }
    const edit = document.createElement("div");
    edit.className = "row";
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Добавить аккорд · " + title);
    select.append(new Option("+ Аккорд", ""));
    const options = [];
    const seen = new Set();
    for (const kind of key.minor ? [0, 1, 2] : [0, 1]) {
      for (let degree = 0; degree < 7; degree++) {
        const item = { degree, kind };
        const name = partName(item);
        if (seen.has(name)) continue;
        seen.add(name);
        select.append(new Option(name + " · " + degrees[degree], options.length));
        options.push(item);
      }
    }
    const dominant = { degree: 4, kind: key.minor ? 1 : 0, seventh: true };
    select.append(new Option(partName(dominant) + " · D₇", options.length));
    options.push(dominant);
    select.onchange = () => {
      if (select.value === "") return;
      stopPlayback();
      part.push(options[Number(select.value)]);
      showParts();
    };
    edit.append(select);
    control(edit, "⌫ Последний", () => {
      stopPlayback();
      part.pop();
      showParts();
    }).disabled = !part.length;
    article.append(sequence, edit);
    host.append(article);
  });
}
function transpose(direction) {
  // Two steps on the circle of fifths move the tonic by one whole tone.
  let count = key.count + 2 * direction;
  if (count > 7) count -= 12;
  if (count < -7) count += 12;
  const previous = key.value;
  key = lookupKey(scale(count, key.minor)[0] + (key.minor ? "m" : ""));
  render();
  get("shiftInfo").textContent =
    symbol(previous) +
    " → " +
    symbol(key.value) +
    " · " +
    (direction > 0 ? "на тон вверх" : "на тон вниз") +
    ". Ступени сохранены.";
}
get("higher").onclick = () => transpose(1);
get("lower").onclick = () => transpose(-1);
get("example").onclick = () => {
  parts = exampleParts();
  key = lookupKey("C#m");
  form = 0;
  render();
};

function render() {
  stopPlayback();
  if (![0, 1, 2].includes(form) || (!key.minor && form === 2)) form = 0;
  get("shiftInfo").textContent = "";
  get("key").value = key.value;
  get("practice").href = "./keys.html?section=keys&key=" + encodeURIComponent(key.value);
  const url = new URL(location.href);
  url.searchParams.set("key", key.value);
  url.searchParams.set("form", form);
  history.replaceState(null, "", url);
  const signs = (key.count < 0 ? flatOrder : sharpOrder).slice(0, Math.abs(key.count));
  get("signature").textContent = key.count
    ? "При ключе · " + [...signs].map((n) => n + (key.count < 0 ? "♭" : "♯")).join("  ")
    : "При ключе нет знаков";
  get("relatives").textContent =
    "Параллельная · " +
    tonicLabel(scale(key.count, !key.minor)[0], !key.minor) +
    "  /  Одноимённая · " +
    tonicLabel(key.root, !key.minor);
  const forms = get("forms");
  forms.replaceChildren();
  ["Натуральный", "Гармонический", "Мелодический"].forEach((label, i) => {
    if (!key.minor && i === 2) return;
    const button = control(forms, label, () => {
      form = i;
      render();
    });
    button.setAttribute("aria-pressed", String(form === i));
  });
  tones = scaleForm(key.count, key.minor, form);
  showScale();
  arpIndex = 0;
  showShortArps();
  showChords();
  showParts();
  showDominant();
  showResolutions();
}

const from = lookupKey(query.get("from"));
if (from) get("back").href += "&key=" + encodeURIComponent(from.value);
populateKeys(get("key"));
get("key").onchange = () => {
  const next = lookupKey(get("key").value);
  if (next.minor !== key.minor) {
    for (const item of parts.flat()) {
      if (item.seventh) item.kind = next.minor ? 1 : 0;
      else if (item.kind === 2) item.kind = 0;
    }
  }
  key = next;
  render();
};
render();
