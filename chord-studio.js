// Each mode keeps its own draft. Only an explicit transfer replaces the editor.
let studioMode = "read";
const detector = { items: [], history: [] };
let editor;
let systemChanged = false;
function draft() {
  return studioMode === "detect" ? detector : editor;
}
function openEditor(items, source, baseInput = false) {
  editor = { items, original: items, source, baseInput, history: [], base: chord, style };
}
function switchMode(mode) {
  studioMode = mode;
  const read = mode === "read",
    edit = mode === "edit";
  document.querySelector("main").dataset.mode = mode;
  for (const tab of el("tabs").children) tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
  for (const selector of [".builder", ".more", "#formula"]) document.querySelector(selector).hidden = !read;
  for (const id of ["studio", "studioTools", "picked"]) el(id).hidden = read;
  for (const id of ["editor", "resetEdit", "comparison"]) el(id).hidden = !edit;
  el("transfer").hidden = edit;
  if (read) {
    el("arp").disabled = el("together").disabled = false;
    if (systemChanged) {
      setChord(readSetting("chordEntry") || chord.label);
      systemChanged = false;
    } else {
      renderBuilder();
      renderNotes();
      renderVoices();
      renderComparison();
      renderFunction();
    }
    return;
  }
  if (edit && (editor?.base !== chord || editor.style !== style))
    openEditor(chordVoicing(chord, style), chord, true);
  renderStudio();
  el("scrollKeys").scrollLeft = Math.max(
    0,
    (el("board").offsetWidth * 7) / 22 - el("scrollKeys").clientWidth * 0.25,
  );
}
function changeDraft(items) {
  const state = draft();
  if (items === state.items) return;
  state.history.push(state.items);
  if (state.history.length > 100) state.history.shift();
  state.items = items;
  renderStudio();
}
function pressKey(pitch) {
  const items = draft().items;
  const current = items.find((v) => v.pitch === pitch);
  changeDraft(editVoices(items, { type: current?.muted ? "toggle" : current ? "remove" : "add", pitch }));
  if (!current || current.muted) play([{ pitch }]);
  el("board")
    .querySelector('[data-note="' + pitch + '"]')
    .focus({ preventScroll: true });
}
function renderStudio() {
  session.reset();
  const editing = studioMode === "edit";
  const { items, history } = draft();
  const key = lookupKey(el("labKey").value);
  const analysis = identifyChord(
    items.filter((v) => !v.muted).map((v) => v.pitch),
    { key, german: german(), preferred: editing ? editor.source : null },
  );
  const match = analysis.candidates[0];
  voices = spelledVoices(items, analysis, key);
  if (!editing) voices = distributeHands(voices, Number(el("reach").value));
  el("systemName").textContent = german() ? "H = си" : "B = си";
  el("name").textContent = analysis.label;
  el("quality").textContent = analysis.title;
  drawInstrument(voices, { firstOctave: 3, whiteCount: 22 }, pressKey, true);
  const picked = empty("picked");
  for (const v of voices) button(picked, noteName(v.name) + octaveOf(v) + " ×", () => pressKey(v.pitch));
  el("undo").disabled = !history.length;
  el("clear").disabled = !items.length;
  for (const id of ["arp", "together", "mine", "transfer"]) el(id).disabled = !voices.length;
  el("tip").textContent = "Повторное нажатие снимает ноту. Бас — самая низкая нота.";
  if (el("scrollKeys").scrollWidth > el("scrollKeys").clientWidth)
    el("tip").textContent += " Листай клавиши вбок.";
  el("transfer").onclick = () => {
    openEditor(voices, match);
    switchMode("edit");
  };
  if (editing) renderEditor(items, key);
  el("changeInfo").textContent = editing ? describeChanges(editor.source, voices) : "";
  const variants = empty("variants");
  if (match) {
    line(variants, match.tones.map((t) => symbol(t.degree) + " · " + noteName(t.name)).join("   "));
    if (match.detail) line(variants, match.detail);
    if (analysis.candidates.length > 1) {
      const other = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Другие названия (" + (analysis.candidates.length - 1) + ")";
      other.append(summary);
      for (const alt of analysis.candidates.slice(1))
        line(other, alt.label + " — " + alt.title + ". " + alt.detail);
      variants.append(other);
    }
  }
  el("functionInfo").textContent = match && key ? chordFunction(match, key, german()) : "";
}
function octaveOf(v) {
  return 4 + Math.floor(v.pitch / 12);
}
function renderEditor(items, key) {
  const original = identifyChord(
    editor.original.map((v) => v.pitch),
    { preferred: editor.source, german: german(), key },
  );
  el("editing").textContent =
    "Исходный вариант · " +
    (editor.baseInput
      ? display(editor.source.root) +
        symbol(editor.source.suffix) +
        (editor.source.bass ? "/" + display(editor.source.bass) : "")
      : original.label);
  const presets = empty("presets");
  for (const [name, notes] of editorPresets(editor.source)) button(presets, name, () => changeDraft(notes));
  const rows = empty("rows");
  for (const item of items.slice().sort((a, b) => a.pitch - b.pitch)) {
    const { pitch, hand, muted } = item;
    const voice = voices.find((v) => v.pitch === pitch) || item;
    const name = noteName(voice.name || pitchSpelling(pitch, key));
    const row = document.createElement("div");
    row.className = "voice" + (muted ? " muted" : "");
    rows.append(row);
    const text = (value) => {
      const span = document.createElement("span");
      span.textContent = value;
      row.append(span);
    };
    text(symbol(voice.degree || "—"));
    button(row, name, () => play([voice]));
    const edit = (type, direction) => editVoices(items, { pitch, type, direction });
    button(row, hand === "left" ? "Л" : "П", () => changeDraft(edit("hand"))).ariaLabel =
      "Сменить руку · " + name;
    for (const direction of [-1, 1]) {
      const moved = edit("move", direction);
      const b = button(row, direction < 0 ? "−" : "+", () => changeDraft(moved));
      b.ariaLabel = name + " на октаву " + (direction < 0 ? "ниже" : "выше");
      b.disabled = moved === items;
      if (direction < 0) text(octaveOf(item));
    }
    button(row, muted ? "–" : "✓", () => changeDraft(edit("toggle")), !muted).ariaLabel =
      "Включить звук · " + name;
  }
  const spans = empty("spans");
  for (const hand of ["left", "right"]) {
    const group = voices.filter((v) => v.hand === hand);
    if (!group.length) continue;
    const advice = handAdvice(group, Number(el("reach").value));
    const p = line(
      spans,
      (hand === "left" ? "Левая" : "Правая") +
        " · " +
        handSpan(group) +
        " пт · " +
        intervalTitle(handSpan(group)) +
        ". " +
        advice,
    );
    if (advice) p.className = "warning";
  }
}
for (const tab of el("tabs").children) tab.onclick = () => switchMode(tab.dataset.mode);
el("clear").onclick = () => changeDraft([]);
el("undo").onclick = () => {
  const state = draft();
  if (state.history.length) {
    state.items = state.history.pop();
    renderStudio();
  }
};
el("resetEdit").onclick = () => changeDraft(editor.original);
el("original").onclick = () => play(editor.original, false, el("original"));
el("mine").onclick = () => play(voices);
populateKeys(el("labKey"));
el("labKey").onchange = renderStudio;
el("reach").value = readSetting("chordReach") || "12";
el("reach").onchange = () => {
  writeSetting("chordReach", el("reach").value);
  if (studioMode !== "read") renderStudio();
};
