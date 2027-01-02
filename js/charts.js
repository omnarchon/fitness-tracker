/* Small SVG chart kit: line, bars, donut. Each draws into a container and wires touch interaction. */
(function (root) {
  const FT = root.FT || (root.FT = {});
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const r1 = (n) => Math.round(n * 10) / 10;

  function niceTicks(lo, hi, n) {
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
    const start = Math.floor(lo / step) * step, out = [];
    for (let v = start; v <= hi + step * 0.01; v += step) out.push(+v.toFixed(6));
    return out;
  }

  function showTip(box, html, xPct, yPx) {
    const tip = box.querySelector(".tip");
    if (!tip) return;
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.min(Math.max(xPct, 18), 82) + "%";
    tip.style.top = Math.max(yPx - 8, 0) + "px";
  }

  /* spec: { series:[{name,color,dash,dots,pts:[{x,y,tip}]}], xmin, xmax, ticks:[{x,label}], fmt, h } */
  function line(box, spec) {
    const W = 340, H = spec.h || 200, L = 38, R = 10, T = 10, B = 24;
    const all = spec.series.flatMap((s) => s.pts);
    if (!all.length) { box.innerHTML = '<p class="empty">Nothing to chart yet.</p>'; return; }
    let lo = Math.min(...all.map((p) => p.y)), hi = Math.max(...all.map((p) => p.y));
    const padY = (hi - lo) * 0.12 || 1; lo -= padY; hi += padY;
    const yt = niceTicks(lo, hi, 4); lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
    const xmin = spec.xmin, xmax = spec.xmax === spec.xmin ? spec.xmin + 1 : spec.xmax;
    const X = (x) => L + ((x - xmin) / (xmax - xmin)) * (W - L - R);
    const Y = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
    let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(spec.label || "Line chart") + '">';
    yt.forEach((v) => { s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + r1(Y(v)) + '" y2="' + r1(Y(v)) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (r1(Y(v)) + 3.5) + '" text-anchor="end">' + esc(spec.fmt ? spec.fmt(v) : v) + "</text>"; });
    (spec.ticks || []).forEach((t) => { const tx = X(t.x), edge = tx > W - 20; s += '<text class="ax" x="' + r1(edge ? W - 1 : tx) + '" y="' + (H - 6) + '" text-anchor="' + (edge ? "end" : "middle") + '">' + esc(t.label) + "</text>"; });
    spec.series.forEach((se) => {
      if (!se.pts.length) return;
      const d = se.pts.map((p, i) => (i ? "L" : "M") + r1(X(p.x)) + " " + r1(Y(p.y))).join("");
      if (se.area && se.pts.length > 1) s += '<path d="' + d + "L" + r1(X(se.pts[se.pts.length - 1].x)) + " " + (H - B) + "L" + r1(X(se.pts[0].x)) + " " + (H - B) + 'Z" fill="' + se.color + '" opacity=".12"/>';
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.dash ? 1.6 : se.faint ? 1.4 : 2.4) + '"' + (se.faint ? ' opacity=".55"' : "") + ' stroke-linecap="round" stroke-linejoin="round"' + (se.dash ? ' stroke-dasharray="5 4"' : "") + "/>";
      if (se.dots) se.pts.forEach((p) => { s += '<circle cx="' + r1(X(p.x)) + '" cy="' + r1(Y(p.y)) + '" r="3" fill="' + se.color + '"/>'; });
      if (se.end) { const p = se.pts[se.pts.length - 1]; s += '<circle cx="' + r1(X(p.x)) + '" cy="' + r1(Y(p.y)) + '" r="4.5" fill="var(--card)" stroke="' + se.color + '" stroke-width="2.4"/>'; }
    });
    s += '<line class="marker" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" style="display:none"/>';
    s += "</svg><div class=\"tip\" hidden></div>";
    box.classList.add("chart"); box.innerHTML = s;
    const svg = box.querySelector("svg"), marker = svg.querySelector(".marker");
    const prim = spec.series.find((x) => x.tip) || spec.series[0];
    const move = (ev) => {
      const rect = svg.getBoundingClientRect(), px = ((ev.clientX - rect.left) / rect.width) * W;
      let best = null, bd = 1e9;
      prim.pts.forEach((p) => { const dd = Math.abs(X(p.x) - px); if (dd < bd) { bd = dd; best = p; } });
      if (!best) return;
      marker.setAttribute("x1", X(best.x)); marker.setAttribute("x2", X(best.x)); marker.style.display = "";
      showTip(box, best.tip, (X(best.x) / W) * 100, (Y(best.y) / H) * rect.height);
      if (spec.onPick) spec.onPick(best);
    };
    svg.addEventListener("pointerdown", move); svg.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") move(e); });
  }

  /* spec: { bars:[{label, v, color, tip}], target, fmt, h, tickEvery } */
  function bars(box, spec) {
    const W = 340, H = spec.h || 180, L = 38, R = 8, T = 10, B = 22;
    if (!spec.bars.length) { box.innerHTML = '<p class="empty">Nothing to chart yet.</p>'; return; }
    let hi = Math.max(...spec.bars.map((b) => b.v), spec.target || 0, 1) * 1.1;
    const yt = niceTicks(0, hi, 4); hi = Math.max(hi, yt[yt.length - 1]);
    const n = spec.bars.length, slot = (W - L - R) / n, bw = Math.max(2, Math.min(22, slot * 0.68));
    const Y = (v) => T + (1 - v / hi) * (H - T - B);
    let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(spec.label || "Bar chart") + '">';
    yt.forEach((v) => { s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + r1(Y(v)) + '" y2="' + r1(Y(v)) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (r1(Y(v)) + 3.5) + '" text-anchor="end">' + esc(spec.fmt ? spec.fmt(v) : v) + "</text>"; });
    const every = spec.tickEvery || Math.ceil(n / 7);
    spec.bars.forEach((b, i) => {
      const x = L + slot * i + (slot - bw) / 2, y = Y(b.v);
      s += '<rect class="bar" data-i="' + i + '" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(bw) + '" height="' + Math.max(0, r1(H - B - y)) + '" rx="3" fill="' + b.color + '"/>';
      if (i % every === 0) s += '<text class="ax" x="' + r1(x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(b.label) + "</text>";
      s += '<rect class="hit" data-i="' + i + '" x="' + r1(L + slot * i) + '" y="' + T + '" width="' + r1(slot) + '" height="' + (H - T - B) + '" fill="transparent"/>';
    });
    if (spec.target) s += '<line class="target" x1="' + L + '" x2="' + (W - R) + '" y1="' + r1(Y(spec.target)) + '" y2="' + r1(Y(spec.target)) + '"/>';
    s += "</svg><div class=\"tip\" hidden></div>";
    box.classList.add("chart"); box.innerHTML = s;
    const svg = box.querySelector("svg");
    svg.addEventListener("pointerdown", (ev) => {
      const t = ev.target.closest(".hit"); if (!t) return;
      const i = +t.dataset.i, b = spec.bars[i], rect = svg.getBoundingClientRect();
      svg.querySelectorAll(".bar").forEach((r) => r.classList.toggle("dim", +r.dataset.i !== i));
      showTip(box, b.tip, ((L + slot * i + slot / 2) / W) * 100, (Y(b.v) / H) * rect.height);
      if (spec.onPick) spec.onPick(i, b);
    });
  }

  /* spec: { slices:[{label,v,color,fmt}], center:{title,sub}, unit } */
  function donut(box, spec) {
    const total = spec.slices.reduce((s, x) => s + x.v, 0);
    if (!(total > 0)) { box.innerHTML = '<p class="empty">' + esc(spec.empty || "Nothing logged yet.") + "</p>"; return; }
    const S = 160, c = S / 2, rad = 58, sw = 24, circ = 2 * Math.PI * rad;
    let off = 0, arcs = "";
    spec.slices.forEach((sl, i) => {
      if (sl.v <= 0) return;
      const len = (sl.v / total) * circ;
      arcs += '<circle class="arc" data-i="' + i + '" cx="' + c + '" cy="' + c + '" r="' + rad + '" fill="none" stroke="' + sl.color + '" stroke-width="' + sw + '" stroke-dasharray="' + Math.max(0, len - 1.5).toFixed(2) + " " + (circ - Math.max(0, len - 1.5)).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 ' + c + " " + c + ')"/>';
      off += len;
    });
    const legend = spec.slices.map((sl, i) => '<button type="button" class="lg" data-i="' + i + '"><i style="background:' + sl.color + '"></i><span>' + esc(sl.label) + "</span><b>" + esc(sl.text) + "</b></button>").join("");
    box.innerHTML = '<div class="donut"><svg viewBox="0 0 ' + S + " " + S + '" role="img" aria-label="' + esc(spec.label || "Pie chart") + '">' + arcs +
      '<text class="dc-t" x="' + c + '" y="' + (c - 1) + '" text-anchor="middle" style="font-size:' + Math.min(24, Math.floor(116 / Math.max(1, String(spec.center.title).length))) + 'px">' + esc(spec.center.title) + '</text><text class="dc-s" x="' + c + '" y="' + (c + 15) + '" text-anchor="middle">' + esc(spec.center.sub) + "</text></svg><div class=\"legend\">" + legend + "</div></div>";
    const t = box.querySelector(".dc-t"), s2 = box.querySelector(".dc-s");
    const pick = (i) => {
      const sl = spec.slices[i];
      box.querySelectorAll(".arc").forEach((a) => a.classList.toggle("dim", +a.dataset.i !== i));
      box.querySelectorAll(".lg").forEach((a) => a.classList.toggle("on", +a.dataset.i === i));
      t.textContent = Math.round((sl.v / total) * 100) + "%"; s2.textContent = sl.label;
    };
    box.addEventListener("pointerdown", (ev) => { const el = ev.target.closest("[data-i]"); if (el) pick(+el.dataset.i); });
  }

  /* Progress ring as a string. */
  function ring(frac, color, size, big, small, from) {
    const r = 62, c = 2 * Math.PI * r, f = Math.min(1, Math.max(0, frac)), f0 = Math.min(1, Math.max(0, from || 0));
    return '<svg class="ring" viewBox="0 0 160 160" width="' + size + '" height="' + size + '" role="img" aria-label="' + esc(big + " " + small) + '"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent-2)"/><stop offset="1" style="stop-color:var(--accent)"/></linearGradient></defs><circle cx="80" cy="80" r="' + r + '" fill="none" class="ring-bg" stroke-width="14"/><circle cx="80" cy="80" r="' + r + '" fill="none" class="ring-fg" stroke="' + (color === "var(--accent)" ? "url(#rg)" : color) + '" stroke-width="14" stroke-linecap="round" data-dash="' + (c * f).toFixed(1) + " " + c.toFixed(1) + '" style="stroke-dasharray:' + (c * f0).toFixed(1) + " " + c.toFixed(1) + ';color:' + (color === "var(--accent)" ? "var(--accent)" : color) + '" transform="rotate(-90 80 80)"/><text class="ring-big" x="80" y="82" text-anchor="middle">' + esc(big) + '</text><text class="ring-small" x="80" y="104" text-anchor="middle">' + esc(small) + "</text></svg>";
  }

  /* Concentric progress rings (outer first). Each item: { frac, color, label }. They fill in when the page animates in. */
  function rings(items, size) {
    const w = 12, gap = 4, out = items.map((it, i) => {
      const r = 70 - i * (w + gap), c = 2 * Math.PI * r, f = Math.min(1, Math.max(0, it.frac));
      return '<circle cx="80" cy="80" r="' + r + '" fill="none" class="ring-bg" stroke-width="' + w + '"/><circle cx="80" cy="80" r="' + r + '" fill="none" class="ring-fg' + (f >= 1 ? " full" : "") + '" stroke="' + it.color + '" stroke-width="' + w + '" stroke-linecap="round" data-dash="' + (c * f).toFixed(1) + " " + c.toFixed(1) + '" style="stroke-dasharray:0 ' + c.toFixed(1) + ';color:' + it.color + '" transform="rotate(-90 80 80)"/>';
    }).join("");
    return '<svg class="ring rings" viewBox="0 0 160 160" width="' + size + '" height="' + size + '" role="img" aria-label="' + esc(items.map((it) => it.label).join(", ")) + '">' + out + "</svg>";
  }

  FT.Charts = { line, bars, donut, ring, rings };
})(typeof self !== "undefined" ? self : this);
