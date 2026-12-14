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
  const span = (group) => group.at(-1).pitch - group[0].pitch;
  // Prefer one hand for closed triads, and balance stretches across two hands otherwise.
  let split = 0;
  if (
    style === "hands" ||
    voices.length > 4 ||
    span(voices) > 10 ||
    (chord.bass && !chord.tones.some((t) => t.name === bass))
  ) {
    let best = Infinity;
    for (let i = 1; i < voices.length; i++) {
      const left = voices.slice(0, i),
        right = voices.slice(i);
      if (Math.max(left.length, right.length) > 5) continue;
      const score =
        Math.max(span(left), span(right)) * 2 + Math.abs(i - right.length) + (i > right.length ? 1 : 0);
      if (score < best) {
        best = score;
        split = i;
      }
    }
  }
  function fingers(group, left) {
    if (!group.length) return [];
    const size = span(group);
    const wideFirst =
      group.length === 3 && group[1].pitch - group[0].pitch > group[2].pitch - group[1].pitch + 1;
    const digits = [
      [],
      [1],
      size <= 2 ? [1, 2] : size <= 5 ? [1, 3] : [1, 5],
      size <= 5 ? [1, 2, 4] : wideFirst ? [1, 4, 5] : [1, 3, 5],
      group.length === 4 && group[2].pitch - group[0].pitch >= 8 ? [1, 2, 4, 5] : [1, 2, 3, 5],
      [1, 2, 3, 4, 5],
    ][group.length];
    return group.map((v, i) => ({
      ...v,
      hand: left ? "left" : "right",
      finger: left ? 6 - digits[i] : digits[i],
    }));
  }
  return [...fingers(voices.slice(0, split), true), ...fingers(voices.slice(split), false)];
}

// Extra white keys keep the upper extensions on the keyboard even for B3–G♯5.
function chordRange(voices) {
  const firstOctave = voices[0].pitch < 0 ? 3 : 4;
  const high = voices.at(-1).pitch - (firstOctave - 4) * 12;
  return { firstOctave, whiteCount: high > 29 ? 20 : high > 24 ? 18 : 15 };
}
