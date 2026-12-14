function drawStaff(host, count, groups, { arp, desc, absolute, useRegister, showLabels, stack = false }) {
  host.replaceChildren();
  if (!groups.length) return;
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  const entries = [];
  let column = 0;
  for (const [gi, group] of groups.entries()) {
    const p = absolute?.[gi] || pitchesFor(group);
    let prev = -1;
    const list = group.map((n, i) => {
      let d = letters.indexOf(n[0]) + 7 * Math.round((p[i] - pitchClass(n)) / 12);
      if (absolute && useRegister) {
        // The register of a resolution is known, including downward motion and B-sharp across C.
        const letter = letters.indexOf(n[0]);
        const accidental = [...n.slice(1)].reduce((sum, a) => sum + (a === "#" ? 1 : -1), 0);
        const writtenPitch = [0, 2, 4, 5, 7, 9, 11][letter] + accidental;
        d = letter + 7 * Math.round((p[i] - writtenPitch) / 12);
      } else while (d <= prev) d += 7;
      prev = d;
      return { n, p: p[i], d };
    });
    if (desc) list.reverse();
    for (const item of list) {
      entries.push({ ...item, col: column });
      if (arp) column++;
    }
    if (!arp) column++;
  }
  const extraBelow = Math.max(0, ...entries.map((e) => -e.d)) * 5;
  const signs = Math.abs(count),
    left = 48 + signs * 12,
    width = Math.max(330, left + column * 34 + 18),
    top = 32 + Math.max(0, ...entries.map((e) => e.d - 12)) * 5;
  svg.setAttribute("viewBox", "0 0 " + width + " " + (top + 72 + extraBelow));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Ноты на нотном стане");
  const add = (tag, attrs, txt) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (txt) e.textContent = txt;
    svg.append(e);
    return e;
  };
  const y = (d) => top + 40 - (d - 2) * 5;
  for (let d = 2; d <= 10; d += 2)
    add("line", { x1: 6, x2: width - 6, y1: y(d), y2: y(d), stroke: "#77718a", "stroke-width": 0.8 });
  add("text", { x: 8, y: y(2) + 2, "font-size": 52, fill: "#302748", "font-family": "serif" }, "𝄞");
  const sigPos = count < 0 ? [6, 9, 5, 8, 4, 7, 3] : [10, 7, 11, 8, 5, 9, 6];
  for (let i = 0; i < signs; i++)
    add(
      "text",
      { x: 36 + i * 12, y: y(sigPos[i]) + 5, "font-size": 21, fill: "#302748" },
      count < 0 ? "♭" : "♯",
    );
  const altered = (count < 0 ? flatOrder : sharpOrder).slice(0, signs);
  // Separate adjacent heads and accidentals in dense, single-column piano voicings.
  let shifted = false,
    previous = -Infinity;
  const lanes = [];
  for (const e of entries) {
    shifted = stack && e.d - previous <= 1 && !shifted;
    previous = e.d;
    const center = left + ((e.col + 0.5) * (width - left - 12)) / column;
    const x = center + (shifted ? 11 : 0),
      yy = y(e.d),
      acc = e.n.slice(1),
      keyAcc = altered.includes(e.n[0]) ? (count < 0 ? "b" : "#") : "";
    for (let d = 0; d >= e.d; d -= 2)
      add("line", { x1: x - 9, x2: x + 9, y1: y(d), y2: y(d), stroke: "#77718a" });
    for (let d = 12; d <= e.d; d += 2)
      add("line", { x1: x - 9, x2: x + 9, y1: y(d), y2: y(d), stroke: "#77718a" });
    if (acc !== keyAcc) {
      let lane = 0;
      if (stack) {
        while (e.d - lanes[lane] < 4) lane++;
        lanes[lane] = e.d;
      }
      add(
        "text",
        {
          x: center - (stack ? 21 + lane * 24 : 14),
          y: yy + 5,
          "font-size": 16,
          fill: "#302748",
          "text-anchor": "middle",
        },
        acc ? symbol(acc) : "♮",
      );
    }
    add("ellipse", {
      cx: x,
      cy: yy,
      rx: 5.7,
      ry: 4,
      transform: "rotate(-18 " + x + " " + yy + ")",
      fill: "#7950c2",
      "data-pitch": e.p,
    });
    if (arp)
      add("line", {
        x1: x + 5,
        x2: x + 5,
        y1: yy,
        y2: yy - 25,
        stroke: "#7950c2",
        "stroke-width": 1.2,
        "data-pitch": e.p,
      });
    if (showLabels && arp)
      add(
        "text",
        { x, y: top + 62 + extraBelow, "font-size": 10, "text-anchor": "middle", fill: "#49328a" },
        noteName(e.n),
      );
  }
  if (!arp && showLabels)
    groups.forEach((g, i) =>
      add(
        "text",
        {
          x: left + ((i + 0.5) * (width - left - 12)) / column,
          y: top + 62 + extraBelow,
          "font-size": 9,
          "text-anchor": "middle",
          fill: "#49328a",
        },
        g.map(noteName).join("–"),
      ),
    );
  host.append(svg);
}
