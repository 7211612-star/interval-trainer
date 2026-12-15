function handSpan(group) {
  return group.length ? group.at(-1).pitch - group[0].pitch : 0;
}

function fingers(group, left) {
  if (!group.length) return [];
  const size = handSpan(group);
  if (group.length > 5 || size > 16)
    return group.map((v) => ({ ...v, hand: left ? "left" : "right", finger: null }));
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

function fingerHands(items) {
  const sorted = items.slice().sort((a, b) => a.pitch - b.pitch);
  return ["left", "right"]
    .flatMap((hand) =>
      fingers(
        sorted.filter((v) => v.hand === hand),
        hand === "left",
      ),
    )
    .sort((a, b) => a.pitch - b.pitch);
}

function handAdvice(items, limit) {
  const span = handSpan(items);
  if (items.length > 5) return "Больше пяти звуков. Перенеси часть в другую руку.";
  if (span > limit) return "Шире выбранной растяжки. Перенеси крайний звук на октаву или в другую руку.";
  return "";
}

function distributeHands(voices, limit, forceSplit = false) {
  // Prefer one hand for closed triads, and balance stretches across two hands otherwise.
  let split = 0;
  if (forceSplit || voices.length > 5 || handSpan(voices) > limit) {
    let best = Infinity;
    for (let i = 1; i < voices.length; i++) {
      const left = voices.slice(0, i),
        right = voices.slice(i);
      if (Math.max(left.length, right.length) > 5) continue;
      const score =
        Math.max(handSpan(left), handSpan(right)) * 2 +
        Math.abs(i - right.length) +
        (i > right.length ? 1 : 0);
      if (score < best) {
        best = score;
        split = i;
      }
    }
  }
  return [...fingers(voices.slice(0, split), true), ...fingers(voices.slice(split), false)];
}
