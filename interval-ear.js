// One answer per audible distance. The quiz still distinguishes written spellings.
function earIntervals(entries) {
  return entries
    .filter((item) => item.symbol !== "ум5")
    .map((item) => (item.symbol === "ув4" ? { ...item, name: "Тритон", symbol: "ув4 / ум5" } : item))
    .sort((a, b) => a.tones - b.tones);
}

function earPair(start, tones, direction, together = direction === "together") {
  const end = start + (direction === "down" ? -2 : 2) * tones;
  if (together)
    return start === end
      ? [[start, 0, 1.6]]
      : [
          [start, 0, 1.6],
          [end, 0, 1.6],
        ];
  return [
    [start, 0, 0.9],
    [end, 0.75, 1.4],
  ];
}

function toggleEarGroup(current, group, all) {
  if (group === all || current.size === all.length) return new Set(group);
  const updated = new Set(current);
  const remove = group.every((item) => current.has(item));
  for (const item of group) {
    if (remove) updated.delete(item);
    else updated.add(item);
  }
  return updated;
}

function initIntervalEar() {
  const all = earIntervals(quizIntervals);
  const saved = readProgress("intervalEar");
  const valid = all.filter((i) => Array.isArray(saved?.tones) && saved.tones.includes(i.tones));
  let selected = valid.length >= 2 ? valid : all;
  let direction = ["up", "down", "together"].includes(saved?.direction) ? saved.direction : "up";
  let root = saved?.root === "fixed" ? "fixed" : "random";
  let draft = new Set(selected),
    question,
    ticket = 0,
    correct = 0,
    total = 0;
  const errors = new Map();
  const settings = $("settings");
  const active = () => !$("earTask").hidden;
  function add(parent, label, click) {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = click;
    $(parent).append(button);
    return button;
  }
  const filters = all.map((item) =>
    add("earFilter", item.name, () => {
      if (!draft.delete(item)) draft.add(item);
      refreshFilter();
    }),
  );
  const sets = [
    ["Все", all],
    ["Секунды", all.slice(1, 3)],
    ["Терции", all.slice(3, 5)],
    ["ч4 и ч5", [all[5], all[7]]],
    ["Сексты", all.slice(8, 10)],
    ["Септимы", all.slice(10, 12)],
  ];
  const presets = sets.map(([label, items]) =>
    add("earSets", label, () => {
      draft = toggleEarGroup(draft, items, all);
      refreshFilter();
    }),
  );
  function refreshFilter() {
    filters.forEach((b, i) => b.setAttribute("aria-pressed", draft.has(all[i])));
    presets.forEach((b, i) => {
      const group = sets[i][1];
      b.setAttribute(
        "aria-pressed",
        draft.size === all.length ? group === all : group.every((item) => draft.has(item)),
      );
    });
    $("earApply").disabled = draft.size < 2;
    $("earCount").textContent =
      draft.size < 2
        ? "Выбери хотя бы два разных интервала."
        : "Выбрано — " + draft.size + " из " + all.length + ". Можно сочетать группы и отдельные интервалы.";
  }
  function editSettings() {
    draft = new Set(selected);
    $("earDirection").value = direction;
    $("earRoot").value = root;
    refreshFilter();
  }
  settings.addEventListener("toggle", () => {
    if (settings.open && active()) editSettings();
  });
  $("earConfigure").onclick = () => {
    editSettings();
    settings.open = true;
  };
  $("earApply").onclick = () => {
    if (draft.size < 2) return;
    selected = all.filter((i) => draft.has(i));
    direction = $("earDirection").value;
    root = $("earRoot").value;
    writeProgress("intervalEar", { tones: selected.map((i) => i.tones), direction, root });
    settings.open = false;
    newQuestion();
  };
  function mode(ear) {
    if (ear === active()) return;
    ticket++;
    session.reset();
    settings.open = false;
    $("earTab").setAttribute("aria-pressed", ear);
    $("theoryTab").setAttribute("aria-pressed", !ear);
    $("earOptions").hidden = $("earTask").hidden = !ear;
    $("theoryOptions").hidden = ear;
    for (const node of document.querySelectorAll(".task-card,.answer-card,#intervalQuiz")) node.hidden = ear;
    if (ear) {
      if (!question) newQuestion();
      else summary();
    } else {
      syncSettings();
      piano();
    }
  }
  $("earTab").onclick = () => mode(true);
  $("theoryTab").onclick = () => mode(false);
  function summary() {
    const how = question.together ? "вместе" : direction === "down" ? "вниз" : "вверх";
    $("earPlay").setAttribute("aria-pressed", !question.together);
    $("earTogether").setAttribute("aria-pressed", question.together);
    $("settingsSummary").textContent = "На слух · " + how;
    $("earConfigure").textContent =
      (selected.length === all.length
        ? "Все интервалы"
        : selected.map((i) => (i.tones === 3 ? "тритон" : i.symbol)).join(", ")) +
      " · " +
      (root === "fixed" ? "от До" : "от разных нот") +
      " ⚙";
  }
  function newQuestion() {
    session.reset();
    ticket++;
    // Independent draws keep two-choice rounds unpredictable.
    const item = selected[Math.floor(Math.random() * selected.length)];
    const start = root === "fixed" ? 12 : Math.floor(Math.random() * 12) + (direction === "down" ? 12 : 0);
    question = { item, start, answered: false, heard: false, together: direction === "together" };
    summary();
    $("earMessage").textContent = "";
    $("earReveal").hidden = true;
    $("earSoundLabel").textContent = "";
    for (const id of ["earPiano", "earCompare", "earAnswers"]) $(id).replaceChildren();
    for (const option of selected) {
      const b = add("earAnswers", option.name, () => answer(option));
      b.disabled = true;
    }
  }
  async function listen(item, together = question.together) {
    question.together = together;
    summary();
    const id = ++ticket;
    session.reset();
    const notes = earPair(question.start, item.tones, direction, together);
    const ok = await playNotes(notes);
    if (id !== ticket) return;
    if (!ok) {
      $("earMessage").textContent = "Звук недоступен. Попробуй ещё раз.";
      return;
    }
    if (question.answered) {
      showKeys(item);
      return;
    }
    question.heard = true;
    $("earMessage").textContent = "";
    for (const b of $("earAnswers").children) b.disabled = false;
  }
  function showKeys(item) {
    $("earSoundLabel").textContent =
      "На клавиатуре — " + item.name.toLowerCase() + " · " + quizTones(item.tones);
    const pitches = earPair(question.start, item.tones, direction).map((n) => n[0]);
    renderKeyboard($("earPiano"), {
      whiteCount: 15,
      label: (_, key) => names[key.pitch % 12],
      onPress: playNote,
      decorate(node, key) {
        if (pitches.includes(key.pitch))
          node.classList.add("hit", key.pitch === question.start ? "lower" : "upper");
      },
    });
  }
  function score() {
    $("earScore").textContent = correct + " из " + total;
    $("earMistakes").replaceChildren();
    if (!errors.size) $("earMistakes").textContent = "Пока без ошибок.";
    for (const [pair, count] of errors) {
      const line = document.createElement("p");
      line.textContent = pair + " × " + count;
      $("earMistakes").append(line);
    }
  }
  function answer(choice) {
    if (question.answered || !question.heard) return;
    question.answered = true;
    ticket++;
    const { item } = question;
    const right = item === choice;
    total++;
    if (right) correct++;
    else {
      const pair = item.name + " → ответ «" + choice.name.toLowerCase() + "»";
      errors.set(pair, (errors.get(pair) || 0) + 1);
    }
    score();
    Array.from($("earAnswers").children).forEach((b, i) => {
      b.disabled = true;
      if (selected[i] === item) b.className = "right";
      else if (selected[i] === choice) b.className = "wrong";
    });
    $("earMessage").textContent =
      (right ? "Верно! " : "Правильный ответ — ") +
      item.name +
      " (" +
      item.symbol +
      "), " +
      quizTones(item.tones) +
      ".";
    $("earReveal").hidden = false;
    showKeys(item);
    if (!right) {
      add("earCompare", "▶ Задание · " + item.name, () => listen(item));
      add("earCompare", "▶ Твой ответ · " + choice.name, () => listen(choice));
    }
  }
  $("earPlay").onclick = () => listen(question.item, false);
  $("earTogether").onclick = () => listen(question.item, true);
  $("earNext").onclick = () => {
    newQuestion();
    $(question.together ? "earTogether" : "earPlay").focus({ preventScroll: true });
    $("earTask").scrollIntoView({ block: "nearest" });
    listen(question.item);
  };
  score();
}
if (typeof document !== "undefined") initIntervalEar();
