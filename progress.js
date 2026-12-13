// Access localStorage lazily: even reading the property can throw in private contexts.
function readSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Training remains available when storage is disabled or full.
  }
}

function readProgress(key) {
  try {
    return JSON.parse(readSetting(key));
  } catch {
    return null;
  }
}

function writeProgress(key, state) {
  writeSetting(key, JSON.stringify(state));
}

function keysProgressKey(section, fixedKey) {
  return "keysProgressV2-" + section + (fixedKey ? "-" + fixedKey.value : "");
}

function loadKeysProgress(key, steps, kinds, fixedKey, chordCount) {
  const saved = readProgress(key);
  if (!saved || !Number.isInteger(saved.count) || Math.abs(saved.count) > 7 ||
      !steps.includes(saved.step) || (saved.mode !== -1 && !steps.includes(saved.mode)) ||
      (saved.step === 9 && !saved.minor)) return null;

  // Legacy sessions contain only mode (-1 for a complete series).
  saved.selectedSteps = saved.mode !== -1 ? [saved.mode]
    : Array.isArray(saved.selectedSteps) ? steps.filter(step => saved.selectedSteps.includes(step)) : steps;
  if (!saved.selectedSteps.includes(saved.step)) return null;

  const matchesKey = (count, minor) => !fixedKey || (count === fixedKey.count && minor === fixedKey.minor);
  if (!matchesKey(saved.count, saved.minor)) return null;
  saved.deck = Array.isArray(saved.deck) ? saved.deck.filter(card =>
    Array.isArray(card) && Number.isInteger(card[0]) && Math.abs(card[0]) <= 7 &&
    matchesKey(card[0], card[1]) && (!card[1] || kinds.includes(card[3] ? 2 : card[2] ? 1 : 0))
  ) : [];
  saved.values = Array.isArray(saved.values) ? saved.values.filter(v => v && typeof v.value === "string") : [];
  if (saved.step === 1 && chordCount &&
      (saved.kinshipVersion !== 1 || !Number.isInteger(saved.chordIndex) ||
       saved.chordIndex < 0 || saved.chordIndex >= chordCount)) {
    saved.chordIndex = 0;
    saved.values = [];
    saved.solved = false;
  }
  return saved;
}

function collectAnswers(fields, step) {
  return [...fields.querySelectorAll("input:checked,select")].map(x => ({
    name: x.name,
    value: x.value,
    pitch: step === 2 && x.value ? x.dataset.pitch : undefined,
  }));
}

function restoreAnswers(fields, saved) {
  const selects = fields.querySelectorAll("select");
  const inputs = [...fields.querySelectorAll("input")];
  let i = 0;
  for (const v of saved.values) {
    if (v.name) {
      const input = inputs.find(x => x.name === v.name && x.value === v.value);
      if (input) input.checked = true;
    } else if (selects[i]) {
      const select = selects[i++];
      select.value = v.value;
      if (saved.step === 2 && v.value && v.pitch != null) select.dataset.pitch = v.pitch;
    }
  }
}
