// Each item carries its spelling and exact register all the way to the sample player.
function chordVoicing(chord, style = "full") {
  let tones = chord.tones;
  if (style === "light" && tones.length > 3) {
    tones = tones.filter((t) => !(t.degree === "5" || (tones.length > 6 && ["9", "11"].includes(t.degree))));
  }
  const bass = chord.bass || chord.root;
  const base = pitchClass(bass);
  const start = base > 6 ? base - 12 : base;
  let voices;
  if (chord.bass || style === "compact") {
    voices = tones
      .map((t) => ({ ...t, pitch: start + ((pitchClass(t.name) - base + 12) % 12) }))
      .sort((a, b) => a.pitch - b.pitch);
    if (voices[0].pitch !== start) voices.unshift({ name: bass, degree: "бас", pitch: start });
    else voices[0].name = bass;
  } else {
    voices = tones.map((t) => ({ ...t, pitch: start + t.interval }));
  }
  if (style === "hands" && voices.length <= 4 && voices.at(-1).pitch - start <= 10 && start >= 0) {
    voices[0].pitch -= 12;
  }
  const forceSplit =
    style === "hands" || voices.length > 4 || (chord.bass && !chord.tones.some((t) => t.name === bass));
  return distributeHands(voices, 10, forceSplit);
}

// Extra white keys keep the upper extensions on the keyboard even for B3–G♯5.
function chordRange(voices) {
  const firstOctave = voices[0].pitch < 0 ? 3 : 4;
  const high = voices.at(-1).pitch - (firstOctave - 4) * 12;
  return { firstOctave, whiteCount: high > 29 ? 20 : high > 24 ? 18 : 15 };
}
