// Immutable edits keep disabled voices for restoration and make undo independent of pitch order.
function editVoices(items, action) {
  const voice = items.find((v) => v.pitch === action.pitch);
  if (action.type === "add" && !voice) {
    return [...items, { pitch: action.pitch, hand: action.pitch < 0 ? "left" : "right" }];
  }
  if (!voice) return items;
  if (action.type === "remove") return items.filter((v) => v !== voice);
  const updated = { ...voice };
  if (action.type === "move") {
    const next = voice.pitch + 12 * action.direction;
    if (next < -12 || next > 24 || items.some((v) => v.pitch === next)) return items;
    updated.pitch = next;
  } else if (action.type === "hand") updated.hand = voice.hand === "left" ? "right" : "left";
  else if (action.type === "toggle") updated.muted = !voice.muted;
  else return items;
  return items.map((v) => (v === voice ? updated : v));
}

function editorPresets(source) {
  if (!source || !Object.hasOwn(chordTypes, source.suffix)) return [];
  source = { ...source, tones: chordTones(source.root, source.suffix) };
  const full = chordVoicing(source);
  const compact = chordVoicing(source, "compact");
  const presets = [["Полный", full]];
  if (compact.length <= 5) presets.push(["Одной рукой", compact.map((v) => ({ ...v, hand: "right" }))]);
  const noFifth = compact.filter((v) => v.degree !== "5" || v === compact[0]);
  if (noFifth.length < compact.length && full.length > 3)
    presets.push([
      "Без квинты",
      noFifth.map((v) => ({ ...v, hand: noFifth.length <= 5 ? "right" : v.hand })),
    ]);
  const bass = full[0];
  const base = pitchClass(bass.name);
  const register = full.at(-1).pitch + base - bass.pitch > 24 ? base - 12 : base;
  const lower = { ...bass, pitch: register - 12, hand: "left" };
  const upper = full.slice(1).map((v) => ({ ...v, pitch: v.pitch + register - bass.pitch, hand: "right" }));
  if (upper.length <= 5 && lower.pitch >= -12) {
    presets.push(
      ["Бас + аккорд", [lower, ...upper]],
      ["Октава + аккорд", [lower, { ...lower, pitch: base }, ...upper]],
    );
    if (upper.some((v) => v.degree === "5") && upper.length >= 3)
      presets.push(["Облегчённый", [lower, ...upper.filter((v) => v.degree !== "5")]]);
  }
  return presets;
}

function spelledVoices(items, analysis, key) {
  const match = analysis.candidates[0];
  return fingerHands(
    items
      .filter((v) => !v.muted)
      .map((v) => {
        const tone = match?.tones.find((t) => pitchClass(t.name) === pitchId(v.pitch));
        return {
          ...v,
          name: tone?.name || v.name || pitchSpelling(v.pitch, key),
          degree: tone?.degree || v.degree || "—",
        };
      }),
  );
}
