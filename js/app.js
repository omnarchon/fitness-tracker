/* Fitness Tracker: screens and interactions. */
(function () {
  const FT = self.FT, Calc = FT, Store = FT.Store, Charts = FT.Charts, Backup = FT.Backup, Physique = FT.Physique;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const n0 = (n) => Math.round(n).toLocaleString("en-US");
  const n1 = (n) => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
  const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const COMMON = ["Roti / chapati, plain", "White rice, cooked", "Dal tadka", "Paneer butter masala", "Chicken curry", "Egg, boiled", "Idli", "Plain dosa", "Poha", "Curd / dahi, full fat", "Masala chai with sugar", "Banana"];

  let S = Store.load();
  const ui = { ps: (function () { try { return localStorage.getItem("ft.ps") || "overview"; } catch (e) { return "overview"; } })(), tab: "today", date: Calc.todayISO(), range: "30", pm: (function () { try { return localStorage.getItem("ft.pm") || "weight"; } catch (e) { return "weight"; } })(), pd: null, wr: (function () { try { return localStorage.getItem("ft.wr") || "30"; } catch (e) { return "30"; } })(), setup: null, sheet: null, toastTimer: null };
  const today = () => Calc.todayISO();

  // ---------- helpers ----------
  const imperial = () => !!(S.profile && S.profile.units === "imperial");
  const wUnit = () => (imperial() ? "lb" : "kg");
  const wDisp = (kg) => (imperial() ? Calc.kgToLb(kg) : kg);
  const wFmt = (kg) => n1(wDisp(kg)) + " " + wUnit();
  const wIn = (v) => (imperial() ? Calc.lbToKg(v) : v);
  function commit() { ui.bk = null; ui.bkv = (ui.bkv || 0) + 1; if (!Store.save(S)) toast("Could not save on this device. Export to Excel now to keep your data."); }
  function dayLabel(d, long) {
    if (d === today()) return "Today";
    if (d === Calc.addDays(today(), -1)) return "Yesterday";
    return Calc.parseISO(d).toLocaleDateString("en-US", long ? { weekday: "long", month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  }
  const shortDate = (d) => Calc.parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  // `rich` adds small photos in front of the message and one button: { pics: [photo], label, act, id }
  function toast(msg, undo, rich) {
    const t = $("#toast"); ui.undo = undo || null;
    const pics = rich && rich.pics.length ? '<span class="tpics" aria-hidden="true">' + rich.pics.map((p) => photoImg("t:" + p.id, "tp", "")).join("") + "</span>" : "";
    t.innerHTML = pics + "<span>" + esc(msg) + "</span>" + (undo ? '<button type="button" data-act="undo">Undo</button>' : "") + (rich ? '<button type="button" data-act="' + rich.act + '" data-id="' + rich.id + '">' + esc(rich.label) + "</button>" : "");
    t.classList.toggle("has-undo", !!undo || !!rich); t.classList.toggle("rich", !!rich); t.classList.add("show");
    if (rich) hydratePhotos(t);
    clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(() => t.classList.remove("show"), rich ? 7000 : undo ? 5000 : 2600);
  }
  const allFoods = () => [...S.myFoods, ...FT.FOODS];
  function findFood(name) { return allFoods().find((f) => f.name === name); }
  function recentFoods() {
    const seen = new Set(), out = [];
    for (const e of S.foods.slice().reverse()) {
      if (seen.has(e.name)) continue; seen.add(e.name);
      out.push(findFood(e.name) || { id: "r" + e.id, name: e.name, unit: e.unit, g: e.sg, kcal: e.per.kcal, p: e.per.p, c: e.per.c, f: e.per.f });
      if (out.length >= 10) break;
    }
    return out;
  }
  function searchFoods(q) {
    const toks = FT.normQuery(q).split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const scored = [];
    for (const f of allFoods()) {
      const hay = (f.name + " " + (f.alias || "")).toLowerCase();
      if (!toks.every((t) => hay.includes(t))) continue;
      const nm = f.name.toLowerCase();
      scored.push([(f.custom ? -2 : 0) + (nm.startsWith(toks[0]) ? 0 : nm.includes(toks[0]) ? 1 : 2), f]);
    }
    const sorted = scored.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length), out = sorted.slice(0, 40).map((x) => x[1]); out.total = sorted.length; return out;
  }
  const num = (id) => { const el = $("#" + id); const v = el ? parseFloat(String(el.value).replace(",", ".")) : NaN; return isNaN(v) ? null : v; };
  const val = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; };

  // ---------- shell ----------
  const ICON = {
    today: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5l3 2"/>',
    food: '<path d="M6 3v8a2 2 0 0 0 2 2v8M10 3v8M8 3v8"/><path d="M16 3c-2 1.5-3 4-3 7 0 1.5 1 2.5 3 3v8"/>',
    move: '<path d="M13 3 6 14h5l-1 7 8-12h-5z"/>',
    drinks: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.2.8 2 1.6 2.4C10.2 8.6 10.6 5.6 12 3z"/>',
    scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10.2l1.7 2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
  };
  const ico = (k) => '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">' + ICON[k] + "</svg>";

  function render() {
    const app = $("#app");
    if (!S.profile && !ui.setup) ui.setup = { step: "welcome", form: defaultForm() };
    if (ui.setup) { app.className = "setup-mode"; $("#top").innerHTML = ""; $("#main").innerHTML = renderSetup(); $("#tabs").hidden = true; afterSetup(); return; }
    app.className = "";
    const title = { today: "Today", food: "Food log", drinks: "Drinks", move: "Activity", progress: "Progress", settings: "Settings" }[ui.tab];
    const dated = ui.tab === "today" || ui.tab === "food" || ui.tab === "move" || ui.tab === "drinks";
    let head = '<div class="top-row"><h1>' + title + "</h1>" +
      (ui.tab === "settings" ? '<button class="icon-btn" data-act="tab" data-tab="today" aria-label="Close settings">Done</button>' : '<div class="top-btns"><button class="icon-btn" data-act="theme" aria-label="Switch to ' + (FT.Theme.isDark() ? "light" : "dark") + ' theme">' + ico(FT.Theme.isDark() ? "sun" : "moon") + '</button><button class="icon-btn" data-act="tab" data-tab="settings" aria-label="Settings">' + ico("gear") + "</button></div>") + "</div>";
    if (dated) head += '<div class="datebar"><button data-act="day" data-d="-1" aria-label="Previous day">‹</button><label class="dl"><span>' + esc(dayLabel(ui.date, true)) + '</span><input id="dayPick" type="date" max="' + today() + '" value="' + ui.date + '" aria-label="Pick a date"></label><button data-act="day" data-d="1" aria-label="Next day"' + (ui.date >= today() ? " disabled" : "") + ">›</button></div>";
    $("#top").innerHTML = head;
    const views = { today: viewToday, food: viewFood, drinks: viewDrinks, move: viewMove, progress: viewProgress, settings: viewSettings };
    $("#main").className = ui.enter ? "enter " + (ui.dir < 0 ? "back" : "fwd") : ui.sub ? "subswap" : ""; ui.enter = false; ui.sub = false;
    $("#main").innerHTML = views[ui.tab]();
    renderTabs(); decorate(); hydratePhotos($("#main")); prepWeekPic(); prepBackup();
    if (ui.tab === "progress") drawProgress();
    if (ui.tab === "move") drawMoveChart();
    if (ui.tab === "drinks") drawDrinksChart();
    if (ui.tab === "today") drawWeightChart($("#chWeightT"), ui.wr);
    animateIn();
    celebrateStreak();
  }

  // ---------- tab bar, entrance, swipe, flash ----------
  const TABS = ["today", "food", "drinks", "move", "progress"], TAB_LABEL = { today: "Today", food: "Food", drinks: "Drinks", move: "Activity", progress: "Progress" };
  function renderTabs() {
    const bar = $("#tabs");
    if (!bar.querySelector(".tab")) bar.innerHTML = '<i class="tab-ind" aria-hidden="true"></i>' + TABS.map((t) => '<button class="tab" data-act="tab" data-tab="' + t + '">' + ico(t) + "<span>" + TAB_LABEL[t] + "</span></button>").join("");
    bar.hidden = ui.tab === "settings";
    bar.querySelectorAll(".tab").forEach((b) => {
      const on = b.dataset.tab === ui.tab;
      if (on && !b.classList.contains("on")) { b.classList.add("pop"); setTimeout(() => b.classList.remove("pop"), 450); }
      b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    placeInd();
  }
  function placeInd() {
    const bar = $("#tabs"), b = bar.querySelector(".tab.on"), i = bar.querySelector(".tab-ind"); if (!b || !i || bar.hidden) return;
    i.style.transform = "translateX(" + (b.offsetLeft + b.offsetWidth / 2 - 15) + "px)";
    if (!i.classList.contains("ready")) requestAnimationFrame(() => i.classList.add("ready"));
  }
  window.addEventListener("resize", placeInd);
  // Called after every render: stagger the cards in, flash rows that were just added, show the add button once the quick actions scroll away.
  // The floating add button hides while you scroll and stays hidden when it would sit on top of a button or field.
  function fabGuard() {
    const fab = $(".fab"); if (!fab) { document.body.classList.remove("fab-hide"); return; }
    const r = fab.getBoundingClientRect(), pad = 8; let hit = false;
    for (const e of $("#main").querySelectorAll("button, a, input, select, textarea, .swrow, .pill, .chip, .tile, .kv, .item")) {
      if (e === fab) continue; const b = e.getBoundingClientRect();
      if (b.width && b.height && b.bottom > r.top - pad && b.top < r.bottom + pad && b.right > r.left - pad && b.left < r.right + pad) { hit = true; break; }
    }
    document.body.classList.toggle("fab-hide", hit);
  }
  let fabTimer = 0;
  window.addEventListener("scroll", () => { if (!$(".fab")) return; document.body.classList.add("fab-busy"); clearTimeout(fabTimer); fabTimer = setTimeout(() => { document.body.classList.remove("fab-busy"); fabGuard(); }, 220); }, { passive: true });
  window.addEventListener("resize", () => { if ($(".fab")) fabGuard(); });
  function decorate() {
    const main = $("#main"); [...main.children].forEach((el, i) => el.style.setProperty("--i", Math.min(i, 10)));
    const rows = [...main.querySelectorAll(".swrow[data-id]")], key = ui.tab + ui.date;
    if (ui.seenKey !== key || !ui.seen) { ui.seenKey = key; ui.seen = new Set(rows.map((r) => r.dataset.id)); }
    else rows.forEach((r) => { if (!ui.seen.has(r.dataset.id)) { r.classList.add("flash"); ui.seen.add(r.dataset.id); } });
    if (ui.focusMeal) { const el = $("#meal-" + ui.focusMeal); ui.focusMeal = null; if (el) { el.classList.add("pulse"); setTimeout(() => el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }), 60); setTimeout(() => el.classList.remove("pulse"), 1400); } }
    if (ui.io) { ui.io.disconnect(); ui.io = null; }
    const q = $(".qacts");
    if (!q || !("IntersectionObserver" in window)) { document.body.classList.toggle("fab-on", !!$(".fab") && !q); return; }
    ui.io = new IntersectionObserver((es) => { document.body.classList.toggle("fab-on", !es[0].isIntersecting && es[0].boundingClientRect.top < 0); }, { threshold: 0 });
    ui.io.observe(q); document.body.classList.remove("fab-on"); fabGuard();
  }
  // A row you can swipe left to delete. Deleting can be undone.
  const swRow = (kind, id, inner) => '<div class="swrow" data-kind="' + kind + '" data-id="' + id + '"><span class="sw-del" aria-hidden="true">Delete</span>' + inner + "</div>";
  const SW_LIST = { food: ["foods", (e) => e.name], drink: ["drinks", (e) => e.name], act: ["exercise", (e) => e.type] };
  function swipeDelete(row) {
    const [key, label] = SW_LIST[row.dataset.kind], i = S[key].findIndex((x) => x.id === row.dataset.id); if (i < 0) return;
    const e = S[key][i], h = row.offsetHeight; row.style.height = h + "px"; void row.offsetHeight; row.classList.add("gone"); row.style.height = "0px";
    setTimeout(() => { const j = S[key].findIndex((x) => x.id === e.id); if (j >= 0) S[key].splice(j, 1); commit(); render(); toast("Deleted " + label(e), () => { S[key].splice(Math.min(i, S[key].length), 0, e); commit(); render(); }); }, calm() ? 0 : 230);
  }
  // Swipe the page sideways to move between days (Today, Food, Drinks and Activity).
  // On Settings, the jump bar follows the section you are reading.
  (function jumpSpy() {
    let busy = false;
    window.addEventListener("scroll", () => {
      if (busy || ui.tab !== "settings") return; busy = true;
      requestAnimationFrame(() => {
        busy = false; const cards = document.querySelectorAll(".fold-card"); if (!cards.length) return;
        let cur = null; cards.forEach((c) => { if (c.getBoundingClientRect().top <= 120) cur = c; });
        const key = cur ? cur.id.replace(/^f-/, "") : cards[0].id.replace(/^f-/, ""); if (key === ui.jumpK) return; ui.jumpK = key;
        const chip = document.querySelector('.jump .cat[data-k="' + key + '"]'); if (!chip) return;
        document.querySelectorAll(".jump .cat").forEach((b) => b.classList.toggle("on", b === chip)); centerChip(chip);
      });
    }, { passive: true });
  })();
  (function daySwipe() {
    let st = null;
    const ok = (t) => ["today", "food", "drinks", "move"].includes(ui.tab) && !document.body.classList.contains("sheet-open") && !t.closest("input, textarea, select, svg, canvas, .cats, .swrow, .seg, .chart, .scroll-x, [data-noswipe]");
    document.addEventListener("touchstart", (e) => { if (e.touches.length !== 1 || !ok(e.target)) { st = null; return; } const t = e.touches[0]; st = { x: t.clientX, y: t.clientY, t: Date.now() }; }, { passive: true });
    document.addEventListener("touchend", (e) => {
      if (!st) return; const t = e.changedTouches[0], dx = t.clientX - st.x, dy = t.clientY - st.y, dt = Date.now() - st.t; st = null;
      if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5 || dt > 700) return;
      const n = dx > 0 ? -1 : 1, d = Calc.addDays(ui.date, n); if (d > today()) return;
      ui.date = d; ui.enter = true; ui.dir = n; window.scrollTo(0, 0); render();
    }, { passive: true });
  })();
  (function swipeSetup() {
    let st = null;
    document.addEventListener("pointerdown", (e) => {
      const it = e.target.closest(".swrow > .item"); if (!it || (e.pointerType === "mouse" && e.button !== 0)) return;
      st = { it, row: it.parentNode, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
    });
    document.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.on) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4 && dx < 0) { st.on = true; st.row.classList.add("drag"); try { st.it.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } } else if (Math.abs(dy) > 12) { st = null; return; } else return; }
      st.dx = Math.min(0, dx); st.it.style.transition = "none"; st.it.style.transform = "translateX(" + st.dx + "px)";
      st.row.classList.toggle("armed", st.dx < -96);
    });
    const end = () => {
      if (!st) return; const s2 = st; st = null; if (!s2.on) return;
      ui.noClick = Date.now() + 350; s2.row.classList.remove("drag"); s2.it.style.transition = "";
      if (s2.dx < -96) swipeDelete(s2.row); else { s2.it.style.transform = ""; s2.row.classList.remove("armed"); }
    };
    document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  })();

  // ---------- motion ----------
  const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function animateIn() {
    document.querySelectorAll(".ring-fg").forEach((el) => { const d = el.dataset.dash; if (calm()) el.style.strokeDasharray = d; else requestAnimationFrame(() => requestAnimationFrame(() => { el.style.strokeDasharray = d; })); });
    document.querySelectorAll(".gwater").forEach((el) => { const ty = "translateY(" + el.dataset.ty + "px)"; if (calm()) el.style.transform = ty; else requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = ty; })); });
    document.querySelectorAll(".cu").forEach((el) => {
      const to = +el.dataset.to, pre = el.dataset.pre || "";
      if (calm() || !to) return;
      const t0 = performance.now(), dur = 650;
      const tick = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + n0(to * e); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }
  function burst() {
    if (calm()) return;
    const box = document.createElement("div"); box.className = "burst";
    const cols = ["--accent", "--carbs", "--protein", "--fat", "--good"];
    for (let i = 0; i < 24; i++) { const p = document.createElement("i"), a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 120; p.style.cssText = "--dx:" + Math.cos(a) * d + "px;--dy:" + (Math.sin(a) * d - 50) + "px;background:var(" + cols[i % 5] + ");animation-delay:" + Math.random() * 90 + "ms"; box.appendChild(p); }
    document.body.appendChild(box); setTimeout(() => box.remove(), 1400);
  }

  // ---------- Today ----------
  // Cards you can fold away (and the app remembers which). Works on two card shapes:
  //   <section class="card"><h2>Title</h2>...</section>   and   <section class="card x"><div class="meal-h"><h2>Title</h2>...</div>...</section>
  const foldSaved = (function () { try { return JSON.parse(localStorage.getItem("ft.folds") || "{}") || {}; } catch (e) { return {}; } })();
  const slug = (t) => String(t).toLowerCase().replace(/&amp;/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function foldify(html, scope, only) {
    const parts = html.split("<section "); const found = [];
    const out = parts.map((part, i) => {
      if (i === 0) return part;
      const m = part.match(/^class="card((?: [a-z-]+)*)">(<h2>([^<]+)<\/h2>|<div class="meal-h"><h2>([^<]+)<\/h2>)/);
      if (!m) return "<section " + part;
      const title = m[3] || m[4]; if (only && !only.includes(title)) return "<section " + part;
      const key = scope + "-" + slug(title), shut = !!foldSaved[key], end = part.lastIndexOf("</section>"); if (end < 0) return "<section " + part;
      let head, body;
      if (m[3]) { head = '<button type="button" class="fold-h" data-act="foldSet" data-k="' + key + '" aria-expanded="' + !shut + '"><h2>' + m[3] + '</h2><i class="chev"></i></button>'; body = part.slice(m[0].length, end); }
      else { // header row: keep whatever sits to the right of the title, fold the rest
        let depth = 1, j = m[0].length; const re = /<div\b|<\/div>/g; re.lastIndex = j; let mm;
        while ((mm = re.exec(part))) { depth += mm[0] === "</div>" ? -1 : 1; if (!depth) { j = mm.index; break; } }
        const right = part.slice(m[0].length, j);
        head = '<div class="meal-h fold-row"><button type="button" class="fold-h" data-act="foldSet" data-k="' + key + '" aria-expanded="' + !shut + '"><h2>' + m[4] + '</h2><i class="chev"></i></button>' + right + "</div>";
        body = part.slice(j + 6, end);
      }
      found.push({ key, title });
      return '<section class="card' + m[1] + " fold-card" + (shut ? " folded" : "") + '" id="f-' + key + '">' + head + '<div class="mbody"><div class="mbody-in">' + body + "</div></div></section>" + part.slice(end + 10);
    });
    foldify.found = found; return out.join("");
  }
  function viewToday() {
    const s = Calc.daySummary(S, ui.date), pl = S.plan, isToday = ui.date === today();
    const over = s.eaten > s.budget;
    const frac = s.budget > 0 ? s.eaten / s.budget : 0;
    const color = over ? "var(--over)" : frac > 0.9 ? "var(--warn)" : "var(--accent)";
    const big = over ? "+" + n0(s.eaten - s.budget) : n0(Math.max(0, s.left));
    const small = over ? "kcal over" : "kcal left";
    let h = "";
    // 1. things that need you: banners, reminders, the weekly check-in
    if (S.plan.ver !== 2 && !S.plan.manual) h += '<button class="banner" data-act="recalc">Your plan now counts your exercise minutes. Tap to recalculate your daily targets.</button>';
    if (needsBackup()) h += '<button class="banner" data-act="backup">Backup due. Last saved: ' + (savedAt() ? esc(ago(savedAt())) : "never") + ". Tap to save a " + (S.backup.kind === "full" ? "full backup" : "backup to Excel") + ".</button>";
    h += remindCard() + checkInCard() + photoNudge();
    // 2. the day at a glance
    h += '<section class="card hero"><div class="ring-wrap">' + Charts.ring(frac, color, 150, big, small, ui.lastFrac) + '</div><div class="hero-stats">' +
      stat("Eaten", n0(s.eaten)) + stat("Target", n0(pl.kcal)) + stat("Burned", "+" + n0(s.burned)) + "</div>" +
      (s.planned ? '<p class="muted hero-note">Your target already includes about ' + n0(s.planned) + " kcal of daily exercise. Only burn above that adds to your budget" + (s.extra ? " (+" + n0(s.extra) + " today)." : ".") + "</p>" : "") + carryNote(isToday) + "</section>";
    ui.lastFrac = frac;
    if (isToday) h += switchPromo();
    // 3. one tap to the four things you do most
    h += quickActions();
    // 4. alerts that depend on the day: overeating, streak, same-as-yesterday
    if (isBuild()) { /* a surplus is the plan, so there is no burn-it-off card */ }
    else if (isToday) h += burnPlanCard(s);
    else if (s.eaten > s.budget) h += burnCard(s);
    h += streakCard() + copyYesterdayCard();
    // 5. food: macros, meals, usual foods
    h += '<section class="card"><h2>Macros</h2>' + macroBar("Protein", s.p, pl.protein, "var(--protein)") + macroBar("Carbs", s.c, pl.carbs, "var(--carbs)") + macroBar("Fat", s.f, pl.fat, "var(--fat)") + "</section>";
    h += mealsCard(s) + (isBuild() ? mealPlanCard(ui.date) : "");
    const qa = recentFoods().slice(0, 6);
    if (qa.length) h += '<section class="card qa-card"><h2>Quick add</h2><p class="qa-hint">Tap to log one serving of what you eat most</p><div class="qadd">' + qa.map((f) => '<button class="qa" data-act="quickAdd" data-name="' + esc(f.name) + '"><span><i class="qa-plus" aria-hidden="true">+</i>' + esc(f.name) + "</span><small>" + n0(f.kcal) + " kcal</small></button>").join("") + "</div></section>";
    // 6. water and steps side by side, then the workout goal, weight and journey
    h += pairCard(s);
    if (isToday) { const j = Calc.journey(S, today()); h += (isBuild() ? buildDayCard(ui.date) : workoutCard(Calc.workoutToday(S, today(), j))) + weightCard() + journeyCard(j); }
    else h += (isBuild() ? buildDayCard(ui.date) : "") + weightCard();
    h = foldify(h, "today", ["Macros", "Quick add", "Weight", "Goal journey", "Today's workout goal", "Today's meal plan"]);
    h += '<button class="fab" data-act="addFood" data-meal="' + guessMeal() + '" aria-label="Add food">+</button>';
    return h;
  }
  const MEAL_SPLIT = { Breakfast: 0.25, Lunch: 0.35, Dinner: 0.3, Snack: 0.1 };
  function quickActions() {
    const weighed = S.weights[ui.date] != null;
    const b = (act, attrs, icon, label, cls) => '<button type="button" class="qact' + (cls || "") + '" data-act="' + act + '"' + attrs + '><span class="qi">' + ico(icon) + "</span><span>" + label + "</span></button>";
    return '<div class="qacts" role="group" aria-label="Quick actions">' + b("addFood", ' data-meal="' + guessMeal() + '"', "food", "Add food") + b("addWater", ' data-ml="250"', "drinks", "+250 ml") + b("weigh", "", "scale", weighed ? "Weighed ✓" : "Weigh in", weighed ? " done" : "") + b("addActivity", "", "move", "Workout") + "</div>";
  }
  function mealsCard(s) {
    const next = guessMeal(), now = ui.date === today();
    const rows = MEALS.map((m) => {
      const items = s.foods.filter((x) => x.meal === m), kc = Calc.sumFoods(items).kcal, sug = Math.round((S.plan.kcal * MEAL_SPLIT[m]) / 10) * 10, pct = Math.min(100, sug ? (kc / sug) * 100 : 0), isNext = now && !items.length && m === next;
      const note = items.length ? n0(kc) + " kcal · " + items.length + (items.length === 1 ? " item" : " items") : (isNext ? "Up next · " : "") + "about " + n0(sug) + " kcal";
      return '<div class="mrow' + (isNext ? " next" : "") + '"><button type="button" class="mrow-main" data-act="mealOpen" data-meal="' + m + '"><span class="nm">' + m + "<small>" + note + '</small></span><span class="pbar thin"><i style="width:' + pct + "%;background:" + (kc > sug * 1.25 ? "var(--warn)" : "var(--accent)") + '"></i></span></button><button type="button" class="mrow-add" data-act="addFood" data-meal="' + m + '" aria-label="Add to ' + m.toLowerCase() + '">+</button></div>';
    }).join("");
    return '<section class="card meals"><div class="meal-h"><h2>Meals</h2><button type="button" class="link tiny" data-act="tab" data-tab="food">Food log ›</button></div>' + rows + "</section>";
  }
  function pairCard(s) {
    const pr = S.profile, wp = s.waterGoal ? Math.min(100, (s.fluidMl / s.waterGoal) * 100) : 0, sp = pr.stepsGoal ? Math.min(100, (s.steps / pr.stepsGoal) * 100) : 0;
    const vol = (ml) => (ml >= 1000 ? n1(ml / 1000) + " L" : n0(ml) + " ml");
    return '<div class="pair2"><section class="card mcard"><button type="button" class="mc-h" data-act="tab" data-tab="drinks"><h2>Water</h2><em>›</em></button><p class="mc-big"><b>' + vol(s.fluidMl) + "</b><small>of " + vol(s.waterGoal) + '</small></p><div class="pbar"><i style="width:' + wp + '%;background:var(--water)"></i></div><button type="button" class="btn sm" data-act="addWater" data-ml="250">+ Glass</button></section>' +
      '<section class="card mcard"><button type="button" class="mc-h" data-act="tab" data-tab="move"><h2>Steps</h2><em>›</em></button><p class="mc-big"><b>' + n0(s.steps) + "</b><small>of " + n0(pr.stepsGoal) + '</small></p><div class="pbar"><i style="width:' + sp + '%;background:' + fillOf("var(--accent)") + '"></i></div><button type="button" class="btn sm ghost" data-act="editSteps">Set steps</button></section></div>';
  }
  const fillOf = (c) => (c === "var(--accent)" ? "linear-gradient(90deg, var(--accent-2), var(--accent))" : c);
  const stat = (l, v) => { const m = /^(\+?)([\d,]+)$/.exec(v); return '<div class="stat"><b' + (m ? ' class="cu" data-to="' + m[2].replace(/,/g, "") + '" data-pre="' + m[1] + '"' : "") + ">" + v + "</b><span>" + l + "</span></div>"; };
  function macroBar(label, v, t, color) {
    const pct = t ? Math.min(100, (v / t) * 100) : 0, over = t && v > t * 1.1;
    return '<div class="mb"><div class="mb-top"><span>' + label + "</span><span><b>" + n0(v) + "</b> / " + n0(t) + " g" + (over ? ' <em class="over">over</em>' : t - v > 0 ? ' <em class="left">· ' + n0(t - v) + " left</em>" : "") + '</span></div><div class="pbar"><i style="width:' + pct + "%;background:" + fillOf(color) + '"></i></div></div>';
  }
  const prog = (label, text, pct, color) => '<div class="mb"><div class="mb-top"><span>' + label + "</span><span>" + text + '</span></div><div class="pbar"><i style="width:' + pct + "%;background:" + fillOf(color) + '"></i></div></div>';
  function guessMeal() { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 16 ? "Lunch" : h < 21 ? "Dinner" : "Snack"; }
  function goalLine() {
    const pr = S.profile, cur = Calc.latestWeightKg(S, today()), left = cur - pr.goalWeightKg;
    if (Math.abs(left) < 0.05) return "At your goal weight of " + wFmt(pr.goalWeightKg);
    const fin = S.plan && S.plan.finishDate ? " Projected goal date: " + shortDate(S.plan.finishDate) + " (" + Math.max(0, Calc.daysBetween(today(), S.plan.finishDate)) + " days)." : "";
    return n1(Math.abs(wDisp(left))) + " " + wUnit() + (left > 0 ? " to lose" : " to gain") + " to reach " + wFmt(pr.goalWeightKg) + "." + fin;
  }
  // ---------- backup ----------
  const pad2 = (n) => String(n).padStart(2, "0");
  const nowIso = () => new Date().toISOString();
  const hoursSince = (iso) => (Date.now() - Date.parse(iso)) / 36e5;
  function ago(iso) {
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4));
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    if (m < 48 * 60) { const h = Math.round(m / 60); return h + (h === 1 ? " hour ago" : " hours ago"); }
    return Math.round(m / 1440) + " days ago";
  }
  function whenLabel(iso) {
    const d = new Date(iso);
    return dayLabel(d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()), false) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  // When a backup file was last saved to Files: the full backup time, else the day of an older Excel export.
  function savedAt() { return S.backup.saved || (S.lastExport ? new Date(S.lastExport + "T12:00:00").toISOString() : null); }
  const hasData = () => !!(S.profile || S.foods.length || Object.keys(S.weights).length);
  function needsBackup() {
    if (!hasData() || (!S.foods.length && !Object.keys(S.weights).length)) return false;
    const at = savedAt(), b = S.backup;
    if (!b.on) return at ? hoursSince(at) >= 168 : S.foods.length >= 5;
    return !at || hoursSince(at) >= b.hours;
  }
  const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const IMPORT_ACCEPT = ".xlsx,.zip,application/zip," + XLSX_TYPE;
  async function photoBytes(id) { const b = await FT.Photos.get(id); return b ? new Uint8Array(await b.arrayBuffer()) : null; }
  async function backupFile(kind) {
    const t = today(), d = new Date();
    if (kind === "excel") return new File([Store.exportBytes(S, t)], "Fitness-Tracker-" + t + ".xlsx", { type: XLSX_TYPE });
    const r = await Backup.buildFull(S, t, photoBytes, nowIso());
    return new File([r.bytes], "Fitness-Tracker-Full-" + t + "-" + pad2(d.getHours()) + pad2(d.getMinutes()) + ".zip", { type: "application/zip" });
  }
  // Share sheet where the phone offers one (Save to Files), else a normal download. False when the person cancelled.
  async function deliver(file) {
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return true; }
    } catch (e) { if (e && e.name === "AbortError") return false; }
    const url = URL.createObjectURL(file), a = document.createElement("a");
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }
  // Build the file ahead of the tap, so the share sheet opens straight away (iPhone wants it inside the tap).
  function prepBackup() {
    clearTimeout(ui.bkT);
    if (ui.tab === "settings" && ui.snaps === undefined) loadSnaps();
    const want = ui.tab === "settings" || (ui.tab === "today" && S.profile && needsBackup());
    if (!want || (ui.bk && ui.bk.kind === S.backup.kind)) return;
    ui.bkT = setTimeout(async () => {
      const kind = S.backup.kind, v = ui.bkv;
      try { const file = await backupFile(kind); if (v === ui.bkv) ui.bk = { kind, file }; } catch (e) { /* built again on tap */ }
    }, 800);
  }
  async function doBackup(kind) {
    kind = kind === "excel" || kind === "full" ? kind : S.backup.kind;
    let file = ui.bk && ui.bk.kind === kind ? ui.bk.file : null;
    try { file = file || (await backupFile(kind)); } catch (e) { toast("Could not build the backup. " + (e && e.message ? e.message : "")); return; }
    if (!(await deliver(file))) return;
    const at = nowIso();
    if (kind === S.backup.kind) S.backup.saved = at;
    if (kind === "excel") S.lastExport = today();
    commit(); toast("Saved " + file.name); render();
  }
  // Keep a copy of the data inside the app. Every `hours` hours while the app is in use; `force` makes one now.
  async function autoSnap(kind, force) {
    const b = S.backup;
    kind = kind || "auto";
    if (ui.snapBusy && !force) return;
    if (kind === "before-restore" && !hasData()) return; // nothing worth keeping
    if (!force && (!b.on || !hasData() || (b.auto && hoursSince(b.auto) < b.hours))) return;
    ui.snapBusy = true;
    try {
      const at = nowIso();
      await Backup.snapAdd({ id: at, at, kind, xlsx: Store.exportBytes(S, today()), json: JSON.stringify(S), foods: S.foods.length, weights: Object.keys(S.weights).length, photos: S.photos.length });
      if (kind === "auto") { S.backup.auto = at; commit(); }
      ui.snaps = await Backup.snapList();
      if (ui.tab === "settings" && !$("#sheet-root").childElementCount) render();
    } catch (e) { /* storage unavailable: the saved file is still the backup */ }
    finally { ui.snapBusy = false; }
  }
  function loadSnaps() {
    ui.snaps = null;
    Backup.snapList().then((l) => { ui.snaps = l; if (ui.tab === "settings" && !$("#sheet-root").childElementCount) render(); }).catch(() => { ui.snaps = []; });
  }
  function backupCards() {
    const b = S.backup, sa = savedAt(), pc = S.photos.length;
    const seg = (act, key, opts, cur) => '<div class="seg">' + opts.map((o) => '<button class="' + (cur === o[0] ? "on" : "") + '" data-act="' + act + '" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    let h = '<section class="card"><h2>Backup</h2><p class="muted">Your data lives on this phone. A <b>full backup</b> is one file with an Excel workbook (daily summary, food log, exercise, weight, steps, goals) and all your progress photos. Import brings everything back, for example on a new phone.</p>' +
      '<p class="muted">' + (ui.persisted === true ? "Storage is protected on this phone." : "The phone may clear this data if it runs very low on space, so keep a recent backup file in Files or iCloud Drive.") + "</p>" +
      '<div class="kv"><span>Last saved to Files</span><b>' + (sa ? esc(ago(sa)) : "Never") + '</b></div><div class="kv"><span>Photos in a full backup</span><b>' + pc + "</b></div>" +
      '<label class="lbl">Backup reminder saves</label>' + seg("bkKind", "kind", [["full", "Full backup"], ["excel", "Excel only"]], b.kind) +
      '<div class="row-btns"><button class="btn" data-act="backup" data-v="full">Save full backup</button><button class="btn ghost" data-act="backup" data-v="excel">Export to Excel</button><button class="btn ghost" data-act="importPick">Import backup</button></div>' +
      '<input type="file" id="importFile" accept="' + IMPORT_ACCEPT + '" hidden></section>';
    h += '<section class="card"><h2>Automatic backup</h2><p class="muted">When it is on, the app keeps its own copy of your data every ' + (b.hours === 12 ? "12 hours" : b.hours === 24 ? "day" : "week") + " (checked whenever the app is open) and reminds you to save a file to Files. iPhone does not let a web app write files in the background, so saving the file takes one tap on the reminder.</p>" +
      seg("bkOn", "on", [["on", "On"], ["off", "Off"]], b.on ? "on" : "off") +
      '<label class="lbl">Every</label>' + seg("bkHours", "hours", [["12", "12 hours"], ["24", "Day"], ["168", "Week"]], String(b.hours)) +
      '<div class="kv"><span>Last automatic copy</span><b>' + (b.auto ? esc(ago(b.auto)) : "None yet") + "</b></div>";
    const snaps = (ui.snaps || []).slice(0, 4);
    if (snaps.length) {
      h += '<label class="lbl">Restore points in the app</label>' + snaps.map((r) => '<div class="kv bk-row"><span>' + esc(whenLabel(r.at)) + '<small class="muted">' + (r.kind === "before-restore" ? "Before a restore · " + r.foods + " foods" : r.foods + " foods · " + r.weights + " weigh-ins") + '</small></span><b class="bk-btns"><button class="btn sm ghost" data-act="snapRestore" data-id="' + esc(r.id) + '">Restore</button><button class="btn sm ghost" data-act="snapExcel" data-id="' + esc(r.id) + '">Excel</button></b></div>').join("") +
        '<p class="muted">Restore points keep your logs and plan, not photos. They live in the same storage as the app, so they protect against mistakes, not against the phone clearing the app. Save a backup file for that.</p>';
    }
    return h + "</section>";
  }

  // ---------- meal-logging streak ----------
  function streakCard() {
    if (ui.date !== today()) return "";
    const m = Calc.mealStreak(S, today()); if (m.current < 1) return "";
    const sub = m.atRisk ? "Log a meal today to keep it going." : m.next ? m.toNext + (m.toNext === 1 ? " more day" : " more days") + " to the " + m.next + "-day badge." : "You have every streak badge. Keep it going.";
    return '<button type="button" class="card streak' + (m.atRisk ? " risk" : "") + '" data-act="tab" data-tab="progress" aria-label="Meal logging streak: ' + m.current + (m.current === 1 ? " day" : " days") + '. Open progress."><span class="flame">' + ico("flame") + '</span><span class="st-t"><b>' + m.current + "-day" + ' meal streak' + (m.name ? " · " + esc(m.name) : "") + "</b><small>" + sub + "</small></span></button>";
  }
  // Celebrate each new streak badge once.
  function celebrateStreak() {
    if (!S.profile || ui.setup || ui.tab !== "today" || ui.date !== today()) return;
    const m = Calc.mealStreak(S, today());
    if (m.tier > (S.streakSeen || 0)) { S.streakSeen = m.tier; commit(); burst(); toast(m.tier + "-day streak! " + m.name + " badge unlocked."); }
  }

  // ---------- overeating: burn it off today ----------
  /* One line in the hero when extra calories from earlier days are still to be burned. */
  function carryNote(isToday) {
    if (!isToday || isBuild()) return "";
    const ci = Calc.carryIn(S, today()); if (ci.kcal < 5) return "";
    return '<p class="hero-note hero-carry"><b>+' + n0(ci.kcal) + " kcal</b> from " + (ci.since === Calc.addDays(today(), -1) ? "yesterday" : "earlier") + ' still to burn off. See "Burn it off" below.</p>';
  }
  function burnPick(ways) {
    const st = S.dayState && S.dayState.date === today() ? S.dayState : null, want = st && st.burnAid;
    return ways.find((w) => w.aid === want) || ways.find((w) => (S.profile.workoutPrefs || []).includes(w.aid)) || ways.find((w) => w.aid === "brisk") || ways[0];
  }
  function burnPlanCard(s) {
    if (ui.date !== today()) return "";
    const ci = Calc.carryIn(S, today()), bp = Calc.burnPlan(s, 500, ci.kcal); if (!bp) return "";
    const fromWhen = ci.since === Calc.addDays(today(), -1) ? "yesterday" : ci.since ? "since " + shortDate(ci.since) : "earlier";
    const carry = bp.carry > 5 ? "<p class=\"muted\">" + n0(bp.carry) + " more kcal is too much to burn safely in one day. It moves to tomorrow's card, or eat about " + n0(Math.round(bp.carry / 10) * 10) + " kcal less tomorrow.</p>" : "";
    const split = bp.old > 0.5 ? '<div class="burn-from"><span>Left from ' + fromWhen + "<b>" + n0(bp.old) + " kcal</b></span><span>Today's extra<b>" + n0(bp.own) + " kcal</b></span></div>" : "";
    const lead = bp.old > 0.5
      ? (bp.own > 0.5 ? "You are " + n0(bp.own) + " kcal over today's target, on top of " + n0(bp.old) + " kcal left over from " + fromWhen + "." : "You went " + n0(bp.old) + " kcal over your target " + (fromWhen === "yesterday" ? "yesterday" : fromWhen) + " and have not burned it off yet.")
      : "You are " + n0(bp.need) + " kcal over today's target.";
    if (bp.done) {
      return '<section class="card good burn-card"><div class="meal-h"><h2>Burned off</h2><span class="pill ok">Done</span></div>' + split + "<p>" + (bp.old > 0.5 ? "You had " + n0(bp.need) + " kcal of extra to cover" : "You ate " + n0(bp.need) + " kcal over your target") + " and have burned " + n0(bp.burned) + " kcal today. That covers your planned workout and " + (bp.carry > 5 ? "today's share of the extra." : "the extra.") + "</p>" + carry + "</section>";
    }
    const ways = Calc.burnWays(bp.left, s.kg), pick = burnPick(ways);
    const chip = (w) => '<button type="button" class="bchip' + (w.aid === pick.aid ? " on" : "") + '" data-act="burnPick" data-aid="' + w.aid + '" aria-pressed="' + (w.aid === pick.aid) + '"><span>' + esc(w.name) + "</span><b>" + w.minutes + " min</b></button>";
    const detail = pick.extra || (pick.reps ? "about " + n0(pick.reps) + " " + esc(pick.unit) : "at a steady pace");
    const open = !!ui.burnOpen;
    return '<section class="card over-card burn-card' + (open ? "" : " folded") + '"><div class="meal-h"><h2>Burn it off</h2><span class="pill over">' + n0(bp.left) + " kcal to go</span></div>" +
      split + "<p>" + lead + " To balance " + (bp.carry > 5 ? "part of " : "") + "it, burn about " + n0(bp.total) + " kcal in total today" + (bp.planned > 0 ? " (your planned workout is " + n0(bp.planned) + " of that)" : "") + (bp.burned > 0 ? "; you have burned " + n0(bp.burned) + " so far" : "") + ".</p>" +
      '<div class="burn-big" role="status"><b>' + pick.minutes + '</b><span>min of ' + esc(pick.name.toLowerCase()) + " left today</span><small>" + detail + "</small></div>" +
      '<div class="pbar" aria-hidden="true"><i style="width:' + Math.round(bp.pct * 100) + '%;background:var(--accent)"></i></div>' +
      '<button class="btn block" data-act="burnLog">Log ' + esc(pick.name) + '</button><button type="button" class="link burn-tog" data-act="burnToggle" aria-expanded="' + open + '">Other ways to burn it <i class="chev" aria-hidden="true"></i></button>' +
      '<div class="mbody"><div class="mbody-in"><h3 class="bgrp">Outdoors</h3><div class="bchips">' + ways.filter((w) => w.where === "out").map(chip).join("") + '</div><h3 class="bgrp">At home</h3><div class="bchips">' + ways.filter((w) => w.where === "home").map(chip).join("") + "</div></div></div>" + carry +
      '<p class="muted">Estimates for ' + wFmt(s.kg) + ". Anything you log counts toward this, including your planned workout.</p></section>";
  }

  // ---------- reminders ----------
  const REM_MEAL = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };
  function remState() {
    const t = today();
    if (!S.reminderState || S.reminderState.date !== t) S.reminderState = { date: t, dismissed: [], snooze: {} };
    return S.reminderState;
  }
  function dueNow() { const d = new Date(); return Calc.dueReminders(S, today(), d.getHours() * 60 + d.getMinutes(), Date.now(), remState()); }
  const clock = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return (h % 12 || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " am" : " pm"); };
  function remindCard() {
    if (ui.date !== today()) { return ""; }
    const due = dueNow(); ui.dueKey = due.map((r) => r.id).join(",");
    if (!due.length) return "";
    return '<section class="card remind"><div class="meal-h"><h2>Reminders</h2><span class="pill warn">' + due.length + " due</span></div>" +
      due.map((r) => '<div class="rem-row"><span class="rem-t"><b>' + esc(r.label) + "</b><small>" + clock(r.time) + '</small></span><button class="btn sm" data-act="remDo" data-id="' + r.id + '">' + (r.id === "weigh" ? "Weigh in" : "Log it") + '</button><button class="btn sm ghost" data-act="remSkip" data-id="' + r.id + '" aria-label="Skip ' + esc(r.label.toLowerCase()) + ' today">Skip</button></div>').join("") +
      '<button type="button" class="link" data-act="remSnooze">Remind me again in an hour</button></section>';
  }
  function checkReminders() {
    if (!S.profile || ui.setup || ui.tab !== "today" || ui.date !== today() || $("#sheet-root").childElementCount) return;
    const key = dueNow().map((r) => r.id).join(",");
    if (key !== ui.dueKey) render();
  }
  const remLabel = (id) => (id === "photo" ? "Photo · " + Calc.parseISO(S.profile.startDate).toLocaleDateString("en-US", { weekday: "long" }) + "s" : Calc.REMINDER_LABEL[id]);
  function remindersCard() {
    const rem = Calc.remindersOf(S.profile);
    return '<section class="card"><h2>Reminders</h2>' +
      Object.keys(rem).map((id) => '<div class="rem-set"><label class="chk"><input type="checkbox" data-rem="' + id + '" data-k="on"' + (rem[id].on ? " checked" : "") + "> " + esc(remLabel(id)) + '</label><input type="time" class="time-in" data-rem="' + id + '" data-k="time" value="' + rem[id].time + '" aria-label="Time for ' + esc(Calc.REMINDER_LABEL[id].toLowerCase()) + '"></div>').join("") +
      '<p class="muted">While the app is open, a reminder shows on Today at its time until you have logged it. An app on the Home Screen cannot send alerts when it is closed, so to get a banner on your lock screen, add these to your Calendar. The weekly photo repeats once a week, and switching it off also hides the photo card on Today.</p>' +
      '<div class="row-btns"><button class="btn sm" data-act="remCal">Add alerts to Calendar</button></div></section>';
  }
  function remCalSheet() {
    const pr = S.profile, t = today(), until = Calc.addDays(pr.targetDate > t ? pr.targetDate : t, 30);
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname : "";
    const ics = Calc.remindersICS(pr, t, until, stamp, url), n = Object.values(Calc.remindersOf(pr)).filter((r) => r.on).length;
    if (!n) { toast("Switch on at least one reminder first."); return; }
    ui.ics = ics; if (ui.icsUrl) { try { URL.revokeObjectURL(ui.icsUrl); } catch (e) { /* ignore */ } }
    ui.icsUrl = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    ui.sheet = {};
    openSheet("Alerts in Calendar", '<p>This makes a calendar file with ' + n + " repeating " + (n === 1 ? "event" : "events") + ", each with an alert at the time you chose (the weekly photo repeats once a week), until " + esc(shortDate(until)) + ". Your iPhone then sends the alerts itself, even when this app is closed.</p>" +
      '<a class="btn block" data-ics-link href="' + ui.icsUrl + '" download="fitness-tracker-reminders.ics">Open in Calendar</a>' +
      (navigator.canShare && navigator.share ? '<button class="btn ghost block" data-act="remShare">Share the file</button>' : "") +
      '<p class="muted">If you change a time later, delete the old events in Calendar first so you do not get doubles. Calendar alerts also need Calendar notifications to be switched on in iPhone Settings.</p>');
  }
  async function remShare() {
    try {
      const file = new File([ui.ics], "fitness-tracker-reminders.ics", { type: "text/calendar" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: "Fitness Tracker reminders" });
      else toast("Sharing is not available here. Use Open in Calendar.");
    } catch (e) { /* the share sheet was closed */ }
  }

  function burnCard(s) {
    const extra = s.eaten - s.budget;
    const days = extra > 1200 ? 4 : extra > 800 ? 3 : extra > 500 ? 2 : 1;       // a big overage is spread out, not burned in one day
    const part = days === 1 ? extra : Math.round(extra / days / 10) * 10;
    const opts = Calc.burnOptions(part, s.kg);
    const intro = days === 1 ? "Burn it off with any one of these (estimates for " + wFmt(s.kg) + "):"
      : "That is a lot to burn in one day. Spread it over " + days + " days, about " + n0(part) + " kcal a day, with any one of these (estimates for " + wFmt(s.kg) + "):";
    const tail = days === 1 ? "Pick one, not all. Or eat about " + n0(Math.round(extra / 2 / 10) * 10) + " kcal less tomorrow and move a little today."
      : "Pick one a day, not all. Or eat about " + n0(part) + " kcal less on each of the next " + days + " days, or mix both.";
    return '<section class="card over-card"><h2>' + n0(extra) + " kcal over today</h2><p>" + intro + '</p><div class="burn">' +
      opts.map((o) => '<div class="chip"><b>' + n0(o.value) + "</b><span>" + esc(o.unit) + (days > 1 ? " a day" : "") + "</span><small>" + esc(o.label) + (o.extra ? " · " + esc(o.extra) : "") + "</small></div>").join("") +
      '</div><p class="muted">' + tail + " Log what you do under Activity.</p>" +
      '<div class="row-btns"><button class="btn sm" data-act="addActivity">Log activity</button><button class="btn sm ghost" data-act="editSteps">Set steps</button></div></section>';
  }

  // ---------- Food ----------
  function foodFromEntry(e) { return { name: e.name, unit: e.unit, g: e.sg, kcal: e.per.kcal, p: e.per.p, c: e.per.c, f: e.per.f }; }
  // The foods you most often log for a meal, for one-tap adding to an empty meal.
  function mealUsuals(meal, n) {
    const cnt = {}, last = {};
    for (const e of S.foods) if (e.meal === meal) { cnt[e.name] = (cnt[e.name] || 0) + 1; last[e.name] = e; }
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, n).map((k) => last[k]);
  }
  function viewFood() {
    const s = Calc.daySummary(S, ui.date), pl = S.plan, over = s.eaten > s.budget, pct = s.budget ? Math.min(100, (s.eaten / s.budget) * 100) : 0, empty = !s.foods.length;
    let h = '<section class="card fsum"><div class="fs-top"><p class="fs-k"><b class="cu" data-to="' + Math.round(s.eaten) + '">' + n0(s.eaten) + "</b><span> / " + n0(s.budget) + ' kcal</span></p><span class="pill ' + (over ? "over" : "ok") + '">' + (over ? n0(s.eaten - s.budget) + " over" : n0(Math.max(0, s.left)) + " left") + '</span></div>' + (s.extra > 0.5 ? '<p class="fs-note">Includes +' + n0(s.extra) + " kcal from extra exercise</p>" : "") + '<div class="pbar"><i style="width:' + pct + "%;background:" + (over ? "var(--over)" : fillOf("var(--accent)")) + '"></i></div><div class="fs-macros">' +
      [["Protein", s.p, pl.protein, "var(--protein)"], ["Carbs", s.c, pl.carbs, "var(--carbs)"], ["Fat", s.f, pl.fat, "var(--fat)"]].map((m) => '<div class="fsm"><span>' + m[0] + "</span><b>" + n0(m[1]) + "<small> / " + n0(m[2]) + ' g</small></b><span class="pbar thin"><i style="width:' + Math.min(100, m[2] ? (m[1] / m[2]) * 100 : 0) + "%;background:" + m[3] + '"></i></span></div>').join("") + "</div></section>";
    h += '<div class="ftools"><button class="btn sm' + (empty ? "" : " ghost") + '" data-act="copyOpen">' + (ui.date === today() ? "Copy yesterday's meals" : "Copy the day before") + '</button><button class="btn sm ghost" data-act="savedOpen">Saved meals' + (S.savedMeals.length ? " (" + S.savedMeals.length + ")" : "") + "</button></div>";
    const prevDay = Calc.addDays(ui.date, -1);
    for (const meal of MEALS) {
      const items = s.foods.filter((x) => x.meal === meal), t = Calc.sumFoods(items), sug = Math.round((pl.kcal * MEAL_SPLIT[meal]) / 10) * 10, folded = !!(ui.fold && ui.fold[meal]) && items.length > 0;
      h += '<section class="card meal' + (folded ? " folded" : "") + '" id="meal-' + meal + '"><button type="button" class="meal-h tog" data-act="foldMeal" data-meal="' + meal + '" aria-expanded="' + !folded + '"><h2>' + meal + "</h2><span>" + (items.length ? n0(t.kcal) + " kcal" : "about " + n0(sug) + " kcal") + '<i class="chev" aria-hidden="true"></i></span></button>';
      h += '<div class="mbody"><div class="mbody-in">';
      h += items.map((x) => swRow("food", x.id, '<button class="item" data-act="editFood" data-id="' + x.id + '"><span class="nm">' + esc(x.name) + "<small>" + esc(qtyText(x)) + " · P " + n0(x.p) + " C " + n0(x.c) + " F " + n0(x.f) + "</small></span><b>" + n0(x.kcal) + "</b></button>")).join("");
      if (!items.length) {
        const us = mealUsuals(meal, 3), yest = S.foods.filter((x) => x.date === prevDay && x.meal === meal);
        if (yest.length) h += '<button type="button" class="again" data-act="repeatMeal" data-meal="' + meal + '"><b>Repeat yesterday\'s ' + meal.toLowerCase() + '</b><small>' + yest.length + (yest.length === 1 ? " item" : " items") + " · " + n0(Calc.sumFoods(yest).kcal) + " kcal</small></button>";
        if (us.length) h += '<div class="usual"><small>Your usual</small><div class="qadd">' + us.map((e) => '<button type="button" class="qa" data-act="usualAdd" data-meal="' + meal + '" data-id="' + e.id + '"><span>+ ' + esc(e.name) + "</span><small>" + n0(e.kcal) + " kcal</small></button>").join("") + "</div></div>";
      }
      h += '<div class="pair"><button class="add-row" data-act="addFood" data-meal="' + meal + '">+ Add to ' + meal.toLowerCase() + "</button>" +
        (items.length ? '<button class="add-row alt" data-act="saveMeal" data-meal="' + meal + '">Save as meal</button>' : S.savedMeals.length ? '<button class="add-row alt" data-act="savedOpen" data-slot="' + meal + '">Saved meals</button>' : "") + "</div></div></div></section>";
    }
    const dr = s.drinks.filter((d) => d.kind !== "water");
    h += '<section class="card meal"><div class="meal-h"><h2>Drinks</h2><button type="button" class="link tiny" data-act="tab" data-tab="drinks">' + (dr.length ? n0(dr.reduce((a, d) => a + d.kcal, 0)) + " kcal · " : "") + "Drinks tab ›</button></div>" +
      dr.map((d) => swRow("drink", d.id, '<button class="item" data-act="editDrink" data-id="' + d.id + '"><span class="nm">' + esc(d.name) + "<small>" + esc(drinkText(d)) + "</small></span><b>" + n0(d.kcal) + "</b></button>")).join("") +
      '<button class="add-row" data-act="drinkAdd" data-kind="tea">+ Add a drink</button></section>';
    if (s.foods.length || dr.length) h += '<p class="hint center">Swipe a row left to delete it.</p>';
    return h;
  }
  const qtyText = (x) => (x.mode === "g" ? n1(x.qty) + " g" : n1(x.qty) + " × " + x.unit);

  // ---------- Drinks ----------
  const KIND_LABEL = { water: "Water", tea: "Tea", coffee: "Coffee", juice: "Juice", soft: "Soft drinks", milk: "Milk & shakes", lassi: "Lassi & chaas", desi: "Desi coolers", other: "Other" };
  const drinkText = (d) => (d.kind === "water" ? "Water" : n1(d.qty) + " × " + d.unit + " · " + n0(d.kcal) + " kcal" + (d.caf ? " · " + n0(d.caf) + " mg caffeine" : ""));
  const WAVE = "M-120 0q15-8 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V200H-120z";
  function waterGlass(pct, from) {
    const ty = 150 - (140 * Math.min(100, pct)) / 100, ty0 = from === undefined ? 160 : 150 - (140 * Math.min(100, from)) / 100, path = "M18 8h84l-9 132a12 12 0 0 1-12 12H39a12 12 0 0 1-12-12z";
    return '<svg class="glass" viewBox="0 0 120 160" role="img" aria-label="Water at ' + Math.round(pct) + ' percent of your goal"><defs><clipPath id="gclip"><path d="' + path + '"/></clipPath></defs>' +
      '<g clip-path="url(#gclip)"><rect class="gbg" width="120" height="160"/><g class="gwater" data-ty="' + ty.toFixed(1) + '" style="transform:translateY(' + ty0.toFixed(1) + 'px)"><path class="gwave" d="' + WAVE + '"/></g></g><path class="gline" d="' + path + '" fill="none"/></svg>';
  }
  // ---------- weight: daily log, graph on Today ----------
  const W_RANGES = [["7", "Week"], ["30", "Month"], ["90", "Quarter"], ["180", "6 mo"], ["365", "Year"]];
  function drawWeightChart(box, key, opts) {
    const pr = S.profile, t = today(), win = Calc.weightWindow(key, t, pr.startDate, pr.targetDate);
    const idx = (d) => Calc.daysBetween(win.from, d), span = Calc.daysBetween(win.from, win.to);
    const dates = Object.keys(S.weights).filter((d) => d >= pr.startDate && d >= win.from && d <= t).sort();
    if (!dates.length) { box.innerHTML = '<p class="empty">No weigh-ins in this range yet.</p>'; return; }
    const step = Math.max(1, Math.round(span / 4)), ticks = [];
    for (let i = 0; i <= span; i += step) ticks.push({ x: i, label: shortDate(Calc.addDays(win.from, i)) });
    const planPts = [], a = win.from < pr.startDate ? pr.startDate : win.from, b = win.to < pr.targetDate ? win.to : pr.targetDate;
    if (a <= b) planPts.push({ x: idx(a), y: wDisp(Calc.plannedWeight(pr, a)) }, { x: idx(b), y: wDisp(Calc.plannedWeight(pr, b)) });
    const series = [{ name: "Plan", color: "var(--muted)", dash: true, pts: planPts }];
    const trend = dates.length >= 6 && span >= 28;
    if (opts && opts.projection) {
      const jr = Calc.journey(S, t);
      if (jr && !jr.maintain && !jr.reached && jr.projectedFinish) series.unshift({ name: "At your pace", color: "var(--accent-2)", dash: true, pts: [{ x: idx(t), y: wDisp(jr.currentKg) }, { x: idx(jr.projectedFinish), y: wDisp(jr.goalKg) }] });
    }
    if (trend) series.push({ name: "Trend", color: "var(--accent-2)", pts: Calc.trendAverage(S.weights, dates).map((p) => ({ x: idx(p.date), y: wDisp(p.kg) })) });
    series.push({ name: "Weight", color: "var(--accent)", dots: dates.length <= 45, end: true, tip: true, faint: trend, pts: dates.map((d) => ({ date: d, x: idx(d), y: wDisp(S.weights[d]), tip: esc(shortDate(d)) + " · " + wFmt(S.weights[d]) })) });
    const xmax = Math.max(span, ...series.flatMap((s) => s.pts.map((p) => p.x)));
    Charts.line(box, { label: "Weight over time", xmin: 0, xmax, ticks, fmt: (v) => n1(v), series, onPick: opts && opts.onPick });
  }
  function weightCard() {
    const pr = S.profile, t = today(), win = Calc.weightWindow(ui.wr, t, pr.startDate, pr.targetDate);
    const dates = Object.keys(S.weights).filter((d) => d >= pr.startDate && d <= t).sort(), inWin = dates.filter((d) => d >= win.from);
    const latest = Calc.latestWeightKg(S, t), change = inWin.length > 1 ? S.weights[inWin[inWin.length - 1]] - S.weights[inWin[0]] : null;
    const losing = pr.goalWeightKg < pr.startWeightKg - 0.05, toGoal = latest - pr.goalWeightKg;
    const good = change !== null && (losing ? change < 0 : change > 0);
    const missing = Calc.missingWeighDates(S, t, false).length, doneToday = S.weights[t] != null;
    const sgn = (kg) => (kg > 0 ? "+" : kg < 0 ? "−" : "") + n1(Math.abs(wDisp(kg))) + " " + wUnit();
    return '<section class="card wcard"><div class="meal-h"><h2>Weight</h2><button class="btn sm" data-act="weigh">' + (doneToday && ui.date === t ? "Edit today" : "+ Log weight") + "</button></div>" +
      '<div class="seg scroll" role="tablist" aria-label="Graph range">' + W_RANGES.map((r) => '<button type="button" class="' + (ui.wr === r[0] ? "on" : "") + '" data-act="wRange" data-r="' + r[0] + '">' + r[1] + "</button>").join("") + '</div><div id="chWeightT"></div>' +
      '<p class="legend-line"><i class="k solid"></i> Weight' + (dates.length >= 6 && Calc.daysBetween(win.from, win.to) >= 28 ? ' <i class="k trend"></i> 7-day trend' : "") + ' <i class="k dash"></i> Plan</p>' +
      '<div class="tiles"><div class="tile"><span>Latest</span><b>' + wFmt(latest) + '</b></div><div class="tile"><span>Change</span><b class="' + (change === null ? "" : good ? "up" : "down") + '">' + (change === null ? "—" : sgn(change)) + '</b></div><div class="tile"><span>' + (Math.abs(toGoal) < 0.05 ? "Goal" : toGoal > 0 ? "To lose" : "To gain") + "</span><b>" + (Math.abs(toGoal) < 0.05 ? "Reached" : n1(Math.abs(wDisp(toGoal))) + " " + wUnit()) + "</b></div></div>" +
      (!doneToday ? '<p class="muted wnote">Today\'s weight is not logged yet.</p>' : "") +
      (missing ? '<button type="button" class="link" data-act="backfill">' + missing + (missing === 1 ? " day" : " days") + " since you started " + (missing === 1 ? "has" : "have") + " no weigh-in. Add them</button>" : "") + "</section>";
  }
  function weighSheet(date) {
    const pr = S.profile, t = today(), d = date < pr.startDate ? pr.startDate : date > t ? t : date, cur = S.weights[d];
    const prev = Calc.lastWeighInBefore(S.weights, d), seed = cur != null ? cur : prev ? S.weights[prev] : Calc.latestWeightKg(S, d);
    ui.sheet = { wdate: d };
    openSheet("Log weight", '<label class="lbl" for="wd">Date</label><input id="wd" class="date-in" type="date" min="' + pr.startDate + '" max="' + t + '" value="' + d + '">' +
      '<label class="lbl" for="wv">Weight (' + wUnit() + ')</label><div class="stepper"><button type="button" data-act="wstep" data-s="-1" aria-label="Lower">−</button><input id="wv" type="text" inputmode="decimal" value="' + n1(wDisp(seed)) + '" aria-label="Weight"><button type="button" data-act="wstep" data-s="1" aria-label="Higher">+</button></div><p id="wnote" class="muted center"></p>' +
      '<div class="row-btns"><button class="btn block" data-act="saveWeight">Save weigh-in</button>' + (cur != null ? '<button class="btn danger block" data-act="clearWeight">Remove this weigh-in</button>' : "") + "</div>",
      () => { $("#wv").addEventListener("input", wNote); $("#wd").addEventListener("change", () => { if ($("#wd").value) weighSheet($("#wd").value); }); wNote(); const i = $("#wv"); i.focus(); i.select(); });
  }
  function wNote() {
    const d = ui.sheet.wdate, prev = Calc.lastWeighInBefore(S.weights, d), v = num("wv"), el = $("#wnote"); if (!el) return;
    if (!prev || v === null) { el.textContent = "First weigh-in of your journey is a good one to start with."; if (prev === null && Object.keys(S.weights).length) el.textContent = ""; return; }
    const diff = wIn(v) - S.weights[prev];
    el.textContent = "Before: " + wFmt(S.weights[prev]) + " on " + shortDate(prev) + " · " + (Math.abs(diff) < 0.05 ? "no change" : (diff > 0 ? "+" : "−") + n1(Math.abs(wDisp(diff))) + " " + wUnit());
  }
  function backfillSheet() {
    const t = today(), miss = Calc.missingWeighDates(S, t, true, 120);
    if (!miss.length) { toast("Every day since you started has a weigh-in."); return; }
    ui.sheet = {};
    openSheet("Add past weigh-ins", '<p class="muted">Fill in the days you remember and skip the rest. Your journey began on ' + esc(shortDate(S.profile.startDate)) + ".</p>" +
      miss.map((d) => '<div class="bf"><label for="bf_' + d + '">' + esc(dayLabel(d)) + '</label><input id="bf_' + d + '" class="bf-in" data-date="' + d + '" type="text" inputmode="decimal" placeholder="' + wUnit() + '" aria-label="Weight on ' + esc(dayLabel(d)) + '"></div>').join("") + '<button class="btn block" data-act="saveBackfill">Save</button>');
  }

  // ---------- weekly check-in ----------
  function checkInCard() {
    const ci = Calc.checkInDue(S, today()); if (!ci.due || ui.date !== today()) return "";
    return '<section class="card checkin"><div class="meal-h"><h2>Weekly check-in</h2><span class="pill ok">Week ' + ci.weekNo + '</span></div><p class="muted">A week has passed. Review how it went and update your calories and workout minimum from today\'s weight.</p><div class="row-btns"><button class="btn sm" data-act="checkIn">Start check-in</button><button class="btn sm ghost" data-act="ciLater">Tomorrow</button></div></section>';
  }
  function checkInOpen() {
    ui.sheet = { feeling: "ok" };
    openSheet("Weekly check-in", '<div id="ciBody"></div>', renderCheckIn);
  }
  function renderCheckIn() {
    const t = today(), pr = S.profile, pl = S.plan, st = ui.sheet, w = Calc.weekSummary(S, t), j = Calc.journey(S, t), ci = ciPlanOf(t, st.feeling), np = ci.plan, due = Calc.checkInDue(S, t);
    const oldMin = (pl.workout && pl.workout.minutes) || pr.exerciseGoalMin, newMin = np.workout.minutes;
    const sgn = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + n0(Math.abs(v));
    const row = (label, a, b, unit) => '<div class="kv"><span>' + label + "</span><b>" + n0(a) + " → " + n0(b) + (unit || "") + ' <em class="' + (b === a ? "" : b > a ? "up" : "down") + '">' + (b === a ? "no change" : sgn(b - a)) + "</em></b></div>";
    const verdict = j.maintain || j.reached ? "You are at your goal weight, so this check-in sets a plan to stay there."
      : !j.projectedFinish ? "At your current pace the goal is far off. This check-in builds a plan for the days that are left."
      : j.daysEarly > 1 ? "You are on pace to finish about " + j.daysEarly + " days early." : j.daysEarly < -45 ? "At this pace the goal lands around " + shortDate(j.projectedFinish) + ", well after your date. The new plan works with the days that are left." : j.daysEarly < -1 ? "At this pace you finish about " + -j.daysEarly + " days late. The new plan works with the days that are left." : "You are right on schedule.";
    let h = '<p class="muted">Week ' + due.weekNo + " · " + esc(shortDate(Calc.addDays(t, -6))) + " to " + esc(shortDate(t)) + "</p>" +
      '<div class="tiles four"><div class="tile"><span>Calories</span><b>' + (w.avgEaten !== null ? n0(w.avgEaten) : "—") + '</b><small>average · target ' + n0(w.avgTarget) + '</small></div><div class="tile"><span>Within budget</span><b>' + w.within + " / " + w.loggedDays + '</b><small>days logged</small></div>' +
      '<div class="tile"><span>Workouts</span><b>' + w.workoutDays + " / 7</b><small>" + n0(w.workoutMinutes) + ' min in total</small></div><div class="tile"><span>Weight</span><b>' + (w.weightChange === null ? "—" : (w.weightChange > 0 ? "+" : w.weightChange < 0 ? "−" : "") + n1(Math.abs(wDisp(w.weightChange))) + " " + wUnit()) + "</b><small>now " + wFmt(ci.weightKg) + "</small></div></div>" +
      '<p class="verdict">' + esc(verdict + (ci.adj ? " " + ci.adj.note : "")) + (w.loggedDays < 4 ? " Log more days for a sharper read." : "") + "</p>" +
      '<label class="lbl">How did this week feel?</label><div class="seg" id="feelSeg">' + [["easy", "Too easy"], ["ok", "About right"], ["hard", "Too hard"]].map((f) => '<button type="button" class="' + (st.feeling === f[0] ? "on" : "") + '" data-act="ciFeel" data-f="' + f[0] + '">' + f[1] + "</button>").join("") + "</div>" +
      '<label class="lbl">Your updated plan</label><div class="cmp">' + row("Calories", pl.kcal, np.kcal) + row("Protein", pl.protein, np.protein, " g") + row("Carbs", pl.carbs, np.carbs, " g") + row("Fat", pl.fat, np.fat, " g") + row("Daily workout", oldMin, newMin, " min") +
      '<div class="kv"><span>Reach your goal</span><b>' + (np.finishDays ? esc(shortDate(Calc.addDays(t, np.finishDays))) : "Already there") + '</b></div><div class="kv"><span>Target date</span><b>' + esc(shortDate(ci.target)) + "</b></div></div>";
    if (np.workout.short) h += '<p class="note">To meet your date you would need more exercise than your ' + n0(ci.cap) + " min limit, so the finish is a little later.</p>";
    if (ci.moved) h += '<p class="note">Your target date was very close, so it moves to ' + esc(shortDate(ci.target)) + ".</p>";
    if (pl.manual) h += '<p class="note">You set your targets by hand. Updating replaces them with these numbers.</p>';
    h += '<div class="row-btns"><button class="btn block" data-act="ciApply">Update my plan</button><button class="btn ghost block" data-act="ciKeep">Keep my current plan</button><button class="btn ghost block" data-act="ciLater">Remind me tomorrow</button></div>';
    $("#ciBody").innerHTML = h;
  }
  function recordCheckIn(applied) {
    const t = today(), st = ui.sheet, pl = S.plan, ci = ciPlanOf(t, st.feeling), kcalBefore = pl.kcal, minBefore = (pl.workout && pl.workout.minutes) || S.profile.exerciseGoalMin;
    let undo = null;
    if (applied) { undo = Calc.applyCheckIn(S, ci, t, true); if (ci.build) Object.assign(S.plan, buildFields(ci.plan)); }
    else { const was = S.profile.lastCheckIn; S.profile.lastCheckIn = t; undo = () => { S.profile.lastCheckIn = was; }; }
    delete S.profile.checkInSnooze;
    const snap = S.checkIns.length;
    S.checkIns.push({ date: t, weightKg: Calc.round(ci.weightKg, 1), feeling: st.feeling, applied, kcalBefore, kcalAfter: S.plan.kcal, minBefore, minAfter: S.plan.workout ? S.plan.workout.minutes : minBefore, projectedFinish: S.plan.finishDate || null });
    commit(); closeSheet(); render();
    toast(applied ? "Plan updated for the week ahead" : "Plan kept. Next check-in in a week", () => { undo(); S.checkIns.length = snap; commit(); render(); });
  }

  // ---------- goal journey and daily workout goal ----------
  function journeyCard(j) {
    if (!j || j.maintain) return "";
    const pr = S.profile;
    if (j.reached) {
      const e = j.achievedEarly;
      return '<section class="card journey won"><div class="meal-h"><h2>Goal reached</h2><span class="pill ok">' + (e > 0 ? e + " days early" : e < 0 ? -e + " days late" : "On time") + '</span></div><p class="big">' + j.achievedDays + '<small> days</small></p>' +
        '<p class="muted">You reached ' + wFmt(pr.goalWeightKg) + " in <b>" + j.achievedDays + " days</b>. Your target was " + j.totalDays + " days" + (e > 0 ? ", so you finished " + e + " days ahead." : e < 0 ? "." : ", right on time.") + "</p></section>";
    }
    const status = j.projectedFinish ? (j.daysEarly > 1 ? '<span class="pill ok">' + j.daysEarly + " days early</span>" : j.daysEarly < -1 ? '<span class="pill warn">' + -j.daysEarly + " days late</span>" : '<span class="pill ok">On time</span>') : '<span class="pill">Keep logging</span>';
    const note = !j.projectedFinish ? "At your recent pace the goal is more than a year away. Add workouts or eat a little less to bring it closer."
      : j.basis === "recent" ? "Worked out from your food and workouts over the last 7 days. Do more and this date moves closer." : "Based on your plan so far. Log food and workouts for a few days and this adjusts to what you really do.";
    return '<section class="card journey"><div class="meal-h"><h2>Goal journey</h2>' + status + "</div>" +
      '<div class="jbar" aria-label="' + Math.round(j.progress * 100) + ' percent of the way"><i style="width:' + Math.round(j.progress * 100) + '%"></i></div>' +
      '<div class="jline"><span>' + wFmt(j.startKg) + "</span><span>Now " + wFmt(j.currentKg) + "</span><span>" + wFmt(j.goalKg) + "</span></div>" +
      '<div class="jstats"><div><span>Target</span><b>' + esc(shortDate(pr.targetDate)) + "</b><small>" + j.totalDays + ' days</small></div><div><span>Projected</span><b>' + (j.projectedFinish ? esc(shortDate(j.projectedFinish)) : "—") + "</b><small>" + (j.projectedTotal !== null ? j.projectedTotal + " days" : "not yet") +
      '</small></div><div><span>Day</span><b>' + j.dayNo + "/" + j.totalDays + "</b><small>" + j.daysToTarget + " to target</small></div></div><p class=\"muted\">" + note + "</p></section>";
  }
  function workoutCard(w) {
    const pr = S.profile;
    if (!pr.workoutPrefs || !pr.workoutPrefs.length) return '<section class="card"><h2>Daily workout goal</h2><p class="muted">Pick the workouts you like and I will set a daily minimum that moves you toward your goal.</p><div class="row-btns"><button class="btn sm" data-act="editWorkouts">Choose workouts</button></div></section>';
    const right = w.done ? '<span class="pill ok">Done today</span>' : "<span>" + n0(w.leftMin) + " min left</span>";
    const items = w.items.map((it) => {
      const amount = it.unit ? n0(it.reps) + " " + it.unit + (it.sets > 1 ? " (" + it.sets + " × " + it.perSet + ")" : "") : n0(it.minutes) + " min";
      return '<div class="wk-item"><span class="nm">' + esc(it.name) + "<small>" + amount + " · about " + n0(it.kcal) + ' kcal</small><span class="mini"><i style="width:' + Math.round(it.pct * 100) + '%"></i></span></span>' +
        (it.pct >= 1 ? '<span class="pill ok">Done</span>' : '<button class="btn sm ghost" data-act="planLog" data-id="' + it.aid + '">Log</button>') + "</div>";
    }).join("");
    return '<section class="card wk"><div class="meal-h"><h2>Today\'s workout goal</h2>' + right + "</div>" + prog("", n0(w.doneKcal) + " of " + n0(w.goalKcal) + " kcal", w.pct * 100, "var(--accent)") +
      '<p class="muted">' + (w.done ? "Goal complete. Anything extra pulls your finish date closer." : "About " + n0(w.minutes) + " min of your picks burns " + n0(w.goalKcal) + " kcal. " + n0(w.leftKcal) + " kcal to go.") + '</p><div class="wk-items">' + items + "</div>" +
      (w.short ? '<p class="note">To reach your date you would need about ' + n0(w.rawMinutes) + " min a day, more than your " + n0(w.cap) + " min limit. The projected date above shows when you will get there at your pace.</p>" : "") +
      '<div class="row-btns"><button class="btn sm" data-act="addActivity">Log a workout</button><button class="btn sm ghost" data-act="editWorkouts">Change workouts</button></div></section>';
  }
  function timelineCard(j) {
    if (!j || j.maintain) return "";
    const pr = S.profile;
    return '<section class="card"><h2>Goal timeline</h2><div class="tiles"><div class="tile"><span>Target</span><b>' + j.totalDays + ' days</b></div><div class="tile"><span>' + (j.reached ? "Achieved in" : "Projected") + "</span><b>" + (j.reached ? j.achievedDays + " days" : j.projectedTotal !== null ? j.projectedTotal + " days" : "—") +
      '</b></div><div class="tile"><span>' + (j.reached ? "Result" : "Days left") + "</span><b>" + (j.reached ? (j.achievedEarly >= 0 ? j.achievedEarly + " early" : -j.achievedEarly + " late") : j.projectedLeft !== null ? j.projectedLeft : "—") + "</b></div></div>" +
      '<p class="muted">' + (j.reached ? "You reached " + wFmt(pr.goalWeightKg) + " on " + esc(shortDate(j.achievedDate)) + "." : j.projectedFinish ? "At your recent pace you reach " + wFmt(pr.goalWeightKg) + " around " + esc(shortDate(j.projectedFinish)) + " (target " + esc(shortDate(pr.targetDate)) + ")." : "Log food, workouts and weigh-ins to see your projected date.") + "</p></section>";
  }
  function prefsLine(f) {
    const ids = Calc.prefIds(f.prefs), p = ids.slice(0, 3).map((id) => Calc.ACT_BY_ID[id].name).join(", ");
    return p + (ids.length > 3 ? " and " + (ids.length - 3) + " more" : "");
  }

  function usualDrink(kind) { for (let i = S.drinks.length - 1; i >= 0; i--) if (S.drinks[i].kind === kind) return S.drinks[i]; return null; }
  function paceNote(s) {
    if (ui.date !== today() || !s.waterGoal) return "";
    if (s.fluidMl >= s.waterGoal) return '<p class="pace-n ok">Goal reached. Nicely done.</p>';
    const now = new Date(), hr = now.getHours() + now.getMinutes() / 60, frac = Math.min(1, Math.max(0, (hr - 7) / 15)), diff = s.waterGoal * frac - s.fluidMl;
    if (hr < 8) return '<p class="pace-n">A glass now is a good start to the day.</p>';
    if (diff >= 250) { const n = Math.round(diff / 250); return '<p class="pace-n behind">About ' + n + (n === 1 ? " glass" : " glasses") + " behind where you would like to be by now.</p>"; }
    return '<p class="pace-n ok">On track for this time of day.</p>';
  }
  function viewDrinks() {
    const s = Calc.daySummary(S, ui.date), pr = S.profile, goal = s.waterGoal, fluid = s.fluidMl;
    const pct = goal ? Math.min(100, (fluid / goal) * 100) : 0, left = Math.max(0, goal - fluid);
    let h = '<section class="card water"><button type="button" class="glass-btn" data-act="addWater" data-ml="250" aria-label="Add a 250 millilitre glass">' + waterGlass(pct, ui.lastWater) + '<span class="glass-tip">Tap for +250</span></button><div class="water-info"><p class="big"><span class="cu" data-to="' + fluid + '">' + n0(fluid) + "</span><small> ml</small></p><p class=\"muted\">" + (left ? n0(left) + " ml to go of " + n0(goal) + " ml" : "Goal reached: " + n0(goal) + " ml") + "</p>" +
      (pr.countOtherFluids ? '<p class="muted">Includes tea, coffee and juice.</p>' : "") + paceNote(s) +
      '<div class="row-btns tight"><button class="btn sm" data-act="addWater" data-ml="250">+250</button><button class="btn sm" data-act="addWater" data-ml="500">+500</button><button class="btn sm" data-act="addWater" data-ml="1000">+1 L</button></div><button class="link" data-act="drinkAdd" data-kind="water">Enter another amount</button></div></section>';
    ui.lastWater = pct;
    h += '<section class="card"><h2>Tea, coffee, soft drinks and more</h2>' + ["tea", "coffee", "juice", "soft", "milk", "lassi", "desi", "other"].map((k) => {
      const list = s.drinks.filter((d) => d.kind === k), ml = list.reduce((a, d) => a + d.ml, 0), kc = list.reduce((a, d) => a + d.kcal, 0), n = list.reduce((a, d) => a + d.qty, 0), us = usualDrink(k);
      return '<div class="drow"><i class="dot k-' + k + '"></i><span class="nm">' + KIND_LABEL[k] + "<small>" + (list.length ? n1(n) + (n === 1 ? " serving" : " servings") + " · " + n0(ml) + " ml · " + n0(kc) + " kcal" : us ? "Nothing yet · usual: " + esc(us.name) : "Nothing yet") + "</small></span>" +
        (us ? '<button class="btn sm round" data-act="drinkAgain" data-kind="' + k + '" aria-label="Add one more ' + esc(us.name) + '">+1</button>' : "") + '<button class="btn sm ghost" data-act="drinkAdd" data-kind="' + k + '">+ Add</button></div>';
    }).join("") + prog("Caffeine", n0(s.caffeine) + " / 400 mg", Math.min(100, (s.caffeine / 400) * 100), s.caffeine > 400 ? "var(--over)" : "var(--accent)") +
      '<p class="muted">About 400 mg of caffeine a day is the usual upper limit for adults. Calories from these drinks count toward your daily total.</p></section>';
    h += '<section class="card"><div class="meal-h"><h2>Logged</h2><span>' + n0(s.drinkKcal) + " kcal</span></div>" +
      (s.drinks.length ? s.drinks.map((d) => swRow("drink", d.id, '<button class="item" data-act="editDrink" data-id="' + d.id + '"><span class="nm">' + esc(d.name) + "<small>" + esc(drinkText(d)) + "</small></span><b>" + n0(d.ml) + " ml</b></button>")).join("") + '<p class="hint">Swipe a row left to delete it.</p>' : '<p class="muted pad">No drinks logged for this day.</p>') + "</section>";
    return h + '<section class="card"><h2>Water, last 7 days</h2><div id="chWater"></div></section>';
  }
  function drawDrinksChart() {
    const days = Calc.rangeDays(Calc.addDays(ui.date, -6), ui.date), goal = Calc.waterGoalMl(S);
    Charts.bars($("#chWater"), {
      label: "Water per day", target: goal, fmt: (v) => n0(v), tickEvery: 1,
      bars: days.map((d) => { const s = Calc.daySummary(S, d); return { label: Calc.parseISO(d).toLocaleDateString("en-US", { weekday: "short" }), v: s.fluidMl, color: s.fluidMl >= s.waterGoal ? "var(--water)" : "var(--water-soft)", tip: esc(shortDate(d)) + " · " + n0(s.fluidMl) + " ml" }; }),
    });
  }
  function drinkPicker(kind) {
    if (kind === "water") { ui.sheet = { date: ui.date }; drinkDetail(FT.WATER, null); return; }
    ui.sheet = { kind, date: ui.date };
    const chips = ["water", "tea", "coffee", "juice", "soft", "milk", "lassi", "desi", "other"].map((k) => '<button type="button" class="cat' + (k === kind ? " on" : "") + '" data-act="dKind" data-k="' + k + '">' + KIND_LABEL[k] + "</button>").join("");
    openSheet("Add a drink", '<div class="pick-top"><input id="ds" class="search" type="search" placeholder="Search drinks: pepsi, maaza, chai, lassi" autocomplete="off" autocapitalize="off" enterkeyhint="search"><div class="cats" id="dcats">' + chips + '</div></div><div id="dres"></div>', () => { listDrinks(); $("#ds").addEventListener("input", listDrinks); centerChip(document.querySelector("#dcats .cat.on"), true); });
  }
  function listDrinks() {
    const k = ui.sheet.kind, q = (($("#ds") || {}).value || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const row = (d) => '<div class="frow"><button class="item" data-act="pickDrink" data-id="' + d.id + '"><span class="nm">' + esc(d.name) + "<small>" + (q.length ? esc(KIND_LABEL[d.kind]) + " · " : "") + esc(d.unit) + " · " + d.ml + " ml" + (d.caf ? " · " + d.caf + " mg caffeine" : "") + "</small></span><b>" + n0(d.kcal) + '</b></button><button type="button" class="qplus" data-act="quickDrink" data-id="' + d.id + '" aria-label="Add 1 serving of ' + esc(d.name) + '">+</button></div>';
    if (q.length) {
      const list = FT.DRINKS.filter((d) => { const hw = (d.name + " " + KIND_LABEL[d.kind]).toLowerCase().split(/[^a-z0-9]+/); return q.every((w) => hw.some((h) => h.startsWith(w))); });
      $("#dres").innerHTML = list.length ? list.map(row).join("") : '<p class="muted pad">No match. Try another word.</p>'; return;
    }
    $("#dres").innerHTML = FT.DRINKS.filter((d) => d.kind === k).map(row).join("");
  }
  function drinkDetail(base, entry) {
    const isWater = base.kind === "water", qty0 = entry ? entry.qty : isWater ? 250 : 1;
    ui.sheet = { date: (ui.sheet && ui.sheet.date) || ui.date, base, editing: entry || null, isWater };
    const quick = (isWater ? [150, 250, 330, 500, 750, 1000] : [1, 1.5, 2, 3]).map((v) => '<button type="button" data-act="dquick" data-v="' + v + '">' + v + "</button>").join("");
    const body = '<p class="muted">' + (isWater ? "Plain water, no calories." : esc(base.unit) + " = " + base.ml + " ml · " + n0(base.kcal) + " kcal" + (base.caf ? " · " + base.caf + " mg caffeine" : "")) + "</p>" +
      '<div class="stepper"><button type="button" data-act="dstep" data-s="-1" aria-label="Less">−</button><input id="dq" type="text" inputmode="decimal" value="' + qty0 + '" aria-label="Amount"><button type="button" data-act="dstep" data-s="1" aria-label="More">+</button></div>' +
      '<p class="muted center">' + (isWater ? "millilitres" : "× " + esc(base.unit)) + '</p><div class="qk" id="dquick">' + quick + "</div>" +
      '<div class="preview" id="dprev"></div><label class="lbl" for="ddate">Date</label><input id="ddate" class="date-in" type="date" max="' + today() + '" value="' + esc(entry ? entry.date : ui.sheet.date) + '"><div class="row-btns"><button class="btn block" data-act="saveDrink">' + (entry ? "Save changes" : "Add drink") + "</button>" + (entry ? '<button class="btn danger block" data-act="delDrink">Delete</button>' : "") + "</div>";
    openSheet(entry ? "Edit drink" : isWater ? "Add water" : base.name, body, () => { $("#dq").addEventListener("input", updateDrink); updateDrink(); });
  }
  function updateDrink() {
    const st = ui.sheet, b = st.base, q = num("dq") || 0;
    $("#dprev").innerHTML = "<div><b>" + n0(b.ml * q) + "</b><span>ml</span></div><div><b>" + n0(b.kcal * q) + "</b><span>kcal</span></div><div><b>" + n0(b.c * q) + "</b><span>carbs g</span></div><div><b>" + n0((b.caf || 0) * q) + "</b><span>caffeine mg</span></div>";
    document.querySelectorAll("#dquick button").forEach((x) => x.classList.toggle("on", +x.dataset.v === q));
  }
  function goalCheck(before, after) {
    const goal = Calc.waterGoalMl(S);
    if (before < goal && after >= goal) { burst(); return true; }
    return false;
  }

  // ---------- Activity ----------
  function actText(x) {
    if (x.mode === "count" && x.count) return n0(x.count) + " " + (x.unit || "reps") + " · about " + n0(x.min) + " min";
    return n0(x.min) + " min" + (x.intensity && x.intensity !== "moderate" ? " · " + (Calc.INTENSITY[x.intensity] || {}).label.toLowerCase() : "");
  }
  // ---------- Build my body: training plan, today's session, meal plan ----------
  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  function buildProg() { const ph = S.profile.physique || {}; return Physique.program(ph.to || S.plan.to, ph.where || "gym", S.profile.sex); }
  const sessionKcal = (d, kg) => (d.aid && d.min ? Calc.activityKcal(Calc.ACT_BY_ID[d.aid].met, kg, d.min) : 0);
  function buildDone(d, date) { const es = S.exercise.filter((x) => x.date === date); return !!d.min && (es.some((x) => x.aid === d.aid) || es.reduce((a, x) => a + x.min, 0) >= d.min * 0.8); }
  const exRows = (d) => d.items.map((it, i) => '<div class="ex"><i>' + (i + 1) + '</i><span class="nm">' + esc(it.name) + "</span><b>" + (it.sets > 1 ? it.sets + " × " + esc(it.reps) : esc(it.reps)) + "</b></div>").join("");
  function buildDayCard(date) {
    const prog = buildProg(), d = Physique.dayOf(prog, date), kg = Calc.latestWeightKg(S, date), done = buildDone(d, date), ph = Physique.byKey(S.plan.to);
    const head = '<div class="meal-h"><h2>Today\'s workout goal</h2>' + (d.kind === "off" ? '<span class="pill">Rest day</span>' : done ? '<span class="pill ok">Done</span>' : "<span>" + esc(ph.label[S.profile.sex === "female" ? "female" : "male"]) + " plan</span>") + "</div>";
    if (d.kind === "off") return '<section class="card wk build-day">' + head + '<p class="bd-t">Rest day</p><p class="muted">Muscles grow while you rest. Eat your calories, sleep well, and go for an easy 20 minute walk if you feel like it.</p><div class="row-btns"><button class="btn sm ghost" data-act="buildDay" data-d="' + d.dow + '">See the week</button><button class="btn sm ghost" data-act="addActivity">Log a walk</button></div></section>';
    return '<section class="card wk build-day">' + head + '<p class="bd-t">' + esc(d.name) + '</p><p class="muted">' + esc(d.focus) + " · " + d.items.length + " exercises · about " + n0(d.min) + " min · " + n0(sessionKcal(d, kg)) + ' kcal</p><div class="row-btns"><button class="btn sm" data-act="buildDay" data-d="' + d.dow + '">See exercises</button>' +
      (done ? '<span class="pill ok">Logged ✓</span>' : '<button class="btn sm ghost" data-act="buildLog" data-d="' + d.dow + '">Log workout</button>') + "</div></section>";
  }
  function buildDaySheet(dow) {
    const prog = buildProg(), d = prog.days[dow], kg = Calc.latestWeightKg(S, ui.date); ui.sheetDow = dow;
    const seg = '<div class="seg">' + [["gym", "Gym"], ["home", "Home"]].map((o) => '<button type="button" class="' + (prog.where === o[0] ? "on" : "") + '" data-act="buildWhere" data-w="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    openSheet(d.name, '<p class="muted">' + esc(d.focus) + (d.min ? " · about " + n0(d.min) + " min · " + n0(sessionKcal(d, kg)) + " kcal" : "") + "</p>" + (d.kind === "off" ? "" : seg) +
      (d.items.length ? '<div class="exs">' + exRows(d) + "</div>" : '<p class="muted">Nothing to do today. Rest is part of the plan.</p>') +
      (d.kind === "strength" ? '<p class="note">Rest about 60 to 90 seconds between sets. When every set feels easy, add 2.5 kg or 1 rep.' + (prog.where === "home" ? " At home, use a loaded backpack or water bottles." : "") + "</p>" : "") +
      (d.min ? '<button type="button" class="btn block" data-act="buildLog" data-d="' + dow + '">Log this workout for ' + esc(dayLabel(ui.date)) + "</button>" : ""));
  }
  function trainingCard() {
    const prog = buildProg(), now = Physique.dowOf(ui.date), sel = ui.planDay != null ? ui.planDay : now, d = prog.days[sel], kg = Calc.latestWeightKg(S, ui.date), sex = S.profile.sex === "female" ? "female" : "male";
    const strip = '<div class="days7 tap" role="group" aria-label="Training week">' + prog.days.map((x) => '<button type="button" class="d7 ' + x.kind + (x.dow === sel ? " sel" : "") + (x.dow === now ? " now" : "") + '" data-act="planDay" data-d="' + x.dow + '" aria-pressed="' + (x.dow === sel) + '"><b>' + DOW[x.dow][0] + "</b><small>" + esc(x.kind === "off" ? "Rest" : x.name.split(" ")[0]) + "</small></button>").join("") + "</div>";
    const seg = '<div class="seg">' + [["gym", "Gym"], ["home", "Home"]].map((o) => '<button type="button" class="' + (prog.where === o[0] ? "on" : "") + '" data-act="buildWhere" data-w="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    return '<section class="card train"><div class="meal-h"><h2>Training plan</h2><span class="pill ok">' + esc(Physique.label(S.plan.to, sex)) + " · " + prog.trainDays + ' days</span></div>' + strip + seg +
      '<p class="bd-t">' + esc(DOW[sel]) + ": " + esc(d.name) + '</p><p class="muted">' + esc(d.focus) + (d.min ? " · about " + n0(d.min) + " min · " + n0(sessionKcal(d, kg)) + " kcal" : "") + "</p>" +
      (d.items.length ? '<div class="exs">' + exRows(d) + "</div>" : "") +
      (d.min ? '<div class="row-btns"><button class="btn sm" data-act="buildLog" data-d="' + sel + '">Log this workout</button></div>' : "") + "</section>";
  }
  const planSeed = (date) => Calc.daysBetween("2027-01-01", date) + 7;
  // portions in quarters read better as fractions: 1.75 is 1¾
  const fmtQty = (q) => { const w = Math.floor(q + 1e-9), f = Math.round((q - w) * 4) / 4, fr = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[f]; return f === 1 ? String(w + 1) : fr ? (w ? w : "") + fr : String(w); };
  function mealPlanCard(date) {
    const ph = S.profile.physique; if (!ph) return "";
    const mp = Physique.mealPlan(S.plan, ph.diet || "veg", planSeed(date)), label = (i) => (i.qty === 1 ? "" : fmtQty(i.qty) + " × ") + i.name, day = Calc.daySummary(S, date);
    // Breakfast, lunch and dinner each have their own place in the log, so a meal you have already logged shows what you ate
    const logged = (slot) => { if (!/^(Breakfast|Lunch|Dinner)$/.test(slot)) return null; const es = day.foods.filter((x) => x.meal === Physique.MEAL_SLOT[slot]); return es.length ? Object.assign({ n: es.length }, Calc.sumFoods(es)) : null; };
    const rows = mp.meals.map((m, idx) => {
      const lg = logged(m.slot);
      return '<div class="mp-row' + (lg ? " done" : "") + '"><button type="button" class="mp-main" data-act="slotOpen" data-i="' + idx + '" aria-label="See choices for ' + esc(m.slot) + '"><b>' + esc(m.slot) + "</b><small>" + m.items.map((i) => esc(label(i))).join(" + ") + "</small>" +
        (lg ? '<small class="mp-done">✓ You logged ' + lg.n + (lg.n === 1 ? " item" : " items") + " · " + n0(lg.kcal) + " kcal · " + n0(lg.p) + " g protein</small>" : "") + '</button><div class="mp-r"><b>' + n0(m.kcal) + "</b><small>" + n0(m.p) + ' g protein</small></div><button type="button" class="btn sm ghost" data-act="' + (lg ? "slotOpen" : "mealPlanAdd") + '" data-i="' + idx + '" aria-label="' + (lg ? "More for " : "Add ") + esc(m.slot) + '">' + (lg ? "More" : "Add") + "</button></div>";
    }).join("");
    return '<section class="card mplan"><div class="meal-h"><h2>Today\'s meal plan</h2><span>' + n0(mp.kcal) + " kcal</span></div>" + rows +
      '<p class="muted">About ' + n0(mp.p) + " g protein, " + n0(mp.c) + " g carbs and " + n0(mp.f) + ' g fat. <b>Tap a meal</b> to see other choices, top up protein, or add your own foods. You can always eat something different.</p>' +
      '<div class="row-btns"><button class="btn sm" data-act="mealPlanAdd" data-i="all">Add the whole day to my log</button></div></section>';
  }
  // A meal of the plan opened: other choices, protein top-ups, and a way in for any food at all
  function mealSlotSheet(idx) {
    const ph = S.profile.physique, slot = Physique.SLOTS[idx][0], seed = planSeed(ui.date), diet = ph.diet || "veg";
    const cur = Physique.mealPlan(S.plan, diet, seed).meals[idx], sig = (o) => o.items.map((i) => i.name).join("|");
    ui.slot = { idx, slot, date: ui.date, opts: [cur].concat(Physique.slotOptions(S.plan, diet, slot, seed, 10).filter((o) => sig(o) !== sig(cur))).slice(0, 7), tops: [] };
    openSheet(slot, '<div id="slotBody"></div>', renderSlot);
  }
  function renderSlot() {
    const st = ui.slot, body = $("#slotBody"); if (!st || !body) return;
    const ph = S.profile.physique, pl = S.plan, key = Physique.MEAL_SLOT[st.slot], s = Calc.daySummary(S, st.date), diet = ph.diet || "veg";
    const left = { kcal: Math.max(0, s.left), p: Math.max(0, pl.protein - s.p), c: Math.max(0, pl.carbs - s.c), f: Math.max(0, pl.fat - s.f) };
    const label = (i) => (i.qty === 1 ? "" : fmtQty(i.qty) + " × ") + i.name, mine = s.foods.filter((x) => x.meal === key);
    st.tops = left.p >= 5 ? Physique.topUps(diet, left.p).slice(0, 6) : [];
    const tile = (l, v, u) => '<div class="tile"><span>' + l + "</span><b>" + n0(v) + "</b><small>" + u + "</small></div>";
    let h = '<p class="muted">Pick one of these, or add anything you like. Nothing here is required.</p><h4 class="so-h">Left for today</h4><div class="tiles four">' + tile("Calories", left.kcal, "kcal") + tile("Protein", left.p, "g") + tile("Carbs", left.c, "g") + tile("Fat", left.f, "g") + "</div>";
    if (mine.length) h += '<h4 class="so-h">Already in your ' + esc(key.toLowerCase()) + " log</h4><div class=\"so-mine\">" + mine.map((e) => '<div class="so-m"><span>' + esc(e.name) + "</span><b>" + n0(e.kcal) + " kcal</b></div>").join("") + '</div><button type="button" class="link tiny" data-act="slotLog">Edit or remove in the food log ›</button>';
    h += '<h4 class="so-h">Choose a meal (' + st.opts.length + " ideas)</h4>" + st.opts.map((o, i) => '<div class="so-row"><div class="so-t"><b>' + (i === 0 ? "Today\'s suggestion" : "Option " + (i + 1)) + "</b><small>" + o.items.map((x) => esc(label(x))).join(" + ") + '</small></div><div class="so-r"><b>' + n0(o.kcal) + "</b><small>" + n0(o.p) + ' g protein</small></div><button type="button" class="btn sm" data-act="slotAdd" data-o="' + i + '">Add</button></div>').join("");
    if (st.tops.length) h += '<h4 class="so-h">Short on protein? About ' + n0(left.p) + " g to go</h4><div class=\"so-tops\">" + st.tops.map((t, i) => '<button type="button" class="tu" data-act="slotTop" data-t="' + i + '"><b>' + esc(label(t)) + "</b><small>+" + n0(t.p) + " g protein · " + n0(t.kcal) + ' kcal</small><i aria-hidden="true">+</i></button>').join("") + "</div>";
    else h += '<p class="so-ok">✓ You have reached your protein target for today.</p>';
    h += '<div class="so-custom"><b>Add your own foods</b><p class="muted">Search any of the ' + n0(Math.floor(FT.FOODS.length / 100) * 100) + ' foods, pick portions, and add as many as you like, to finish your protein or anything else. Your own foods work too.</p><button type="button" class="btn block" data-act="slotCustom">Search and add foods</button></div>';
    body.innerHTML = h;
  }
  // put the dishes of a suggestion in the log, with Undo; an open meal sheet refreshes to show what is left
  function logPlanItems(items, meal, date, what) {
    const added = [];
    items.forEach((it) => { const f = Physique.food(it.name); if (f) { const e = Store.makeEntry({ date, meal, food: f, mode: "srv", qty: it.qty }); S.foods.push(e); added.push(e.id); } });
    if (!added.length) return;
    commit(); render(); if ($("#slotBody")) renderSlot();
    toast("Added " + what + " to " + meal.toLowerCase(), () => { S.foods = S.foods.filter((x) => !added.includes(x.id)); commit(); render(); if ($("#slotBody")) renderSlot(); });
  }
  // the weekly check-in for a build plan keeps the build fields and nudges calories from the scale
  function ciPlanOf(t, feeling) {
    if (!isBuild()) return Calc.checkInPlan(S, t, feeling);
    const pr = S.profile, pl = S.plan, j = Calc.journey(S, t), kg = j.maintain ? Calc.latestWeightKg(S, t) : j.currentKg, adj = Physique.adjust(pl, S.weights, t);
    const tune = Calc.clamp((pl.tune || 0) + adj.delta, -450, 450);
    const np = Physique.plan({ sex: pr.sex, age: pr.age, heightCm: pr.heightCm, weightKg: kg, activity: pr.activity, to: pl.to, where: (pr.physique || {}).where, tune });
    return { plan: np, weightKg: kg, days: np.days, target: Calc.addDays(t, np.days), moved: false, cap: pr.workoutCapMin || 60, feeling: feeling || "ok", reached: !!j.reached || !!j.maintain, journey: j, adj, build: true };
  }
  function viewMove() {
    const s = Calc.daySummary(S, ui.date), pr = S.profile, isToday = ui.date === today(), t = today();
    const acts = S.exercise.filter((x) => x.date === ui.date), goalMin = (isBuild() && Physique.dayOf(buildProg(), ui.date).min) || pr.exerciseGoalMin || 30, kcalGoal = Math.max(100, s.planned || 0);
    let h = isToday && !isBuild() ? burnPlanCard(s) : "";
    const rings = [{ frac: s.actMin / goalMin, color: "var(--protein)", label: n0(s.actMin) + " of " + n0(goalMin) + " exercise minutes" }, { frac: s.burned / kcalGoal, color: "var(--carbs)", label: n0(s.burned) + " kcal burned" }, { frac: pr.stepsGoal ? s.steps / pr.stepsGoal : 0, color: "var(--fat)", label: n0(s.steps) + " of " + n0(pr.stepsGoal) + " steps" }];
    const rl = (act, color, name, val, done) => '<button type="button" class="rl' + (done ? " done" : "") + '" data-act="' + act + '"><i style="background:' + color + '"></i><span>' + name + "</span><b>" + val + "</b></button>";
    h += '<section class="card rings-card"><div class="rings-wrap">' + Charts.rings(rings, 132) + '</div><div class="rings-legend">' +
      rl("addActivity", "var(--protein)", "Exercise", n0(s.actMin) + " / " + n0(goalMin) + " min", s.actMin >= goalMin) + rl("addActivity", "var(--carbs)", "Burned", n0(s.burned) + " kcal", s.burned >= kcalGoal) + rl("editSteps", "var(--fat)", "Steps", n0(s.steps) + " / " + n0(pr.stepsGoal), pr.stepsGoal && s.steps >= pr.stepsGoal) + "</div></section>";
    if (isBuild()) h += trainingCard();
    else if (isToday) h += workoutCard(Calc.workoutToday(S, today(), Calc.journey(S, today())));
    h += '<section class="card"><div class="meal-h"><h2>Workouts</h2><span>' + n0(s.actMin) + " / " + n0(goalMin) + " min</span></div>" +
      '<button type="button" class="searchbar" data-act="actSearch"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Search ' + Calc.ACTIVITIES.length + ' workouts: chin tucks, bench press…</span></button>' +
      '<div class="cats quick-cats">' + [["Neck & shoulders", "Neck & shoulders"], ["Home workouts", "Home"], ["Gym workouts", "Gym"], ["Indian workouts", "Indian"], ["Yoga", "Yoga"]].map((c) => '<button type="button" class="cat" data-act="actOpenCat" data-c="' + esc(c[0]) + '">' + esc(c[1]) + "</button>").join("") + "</div>";
    h += acts.length ? acts.map((x) => swRow("act", x.id, '<button class="item" data-act="editAct" data-id="' + x.id + '"><span class="nm">' + esc(x.type) + "<small>" + esc(actText(x)) + "</small></span><b>" + n0(x.kcal) + "</b></button>")).join("") + '<p class="hint">Swipe a row left to delete it.</p>' : '<p class="muted pad">No workouts logged for this day.</p>';
    h += '<button class="add-row" data-act="addActivity">+ Log a workout</button></section>';
    const stp = pr.stepsGoal ? Math.min(100, (s.steps / pr.stepsGoal) * 100) : 0;
    h += '<section class="card"><div class="meal-h"><h2>Steps</h2><span>' + n0(s.steps) + " / " + n0(pr.stepsGoal) + '</span></div><div class="pbar"><i style="width:' + stp + '%;background:' + fillOf("var(--accent)") + '"></i></div>' +
      '<p class="muted">Walks and runs you log add steps by themselves' + (s.stepsWalks ? " (" + n0(s.stepsWalks) + " today)" : "") + ". Steps above your usual " + n0(Calc.stepsBaseline(pr.activity)) + " a day count as extra burn (" + n0(s.stepKcal) + ' kcal today).</p><div class="row-btns"><button class="btn sm" data-act="stepsAdd" data-n="1000">+1,000</button><button class="btn sm" data-act="stepsAdd" data-n="2000">+2,000</button><button class="btn sm ghost" data-act="editSteps">Set total</button></div></section>';
    const week = Calc.rangeDays(Calc.addDays(t, -6), t), actDays = week.filter((d) => S.exercise.some((x) => x.date === d)).length;
    h += '<section class="card"><div class="meal-h"><h2>This week</h2><span>' + actDays + " of 7 days active</span></div><div class=\"wdays\">" + week.map((d) => {
      const m = S.exercise.filter((x) => x.date === d).reduce((a, x) => a + x.min, 0);
      return '<button type="button" class="wday' + (d === ui.date ? " now" : "") + '" data-act="goDay" data-d="' + d + '" aria-label="' + esc(dayLabel(d, true)) + ", " + n0(m) + ' minutes"><em>' + Calc.parseISO(d).toLocaleDateString("en-US", { weekday: "narrow" }) + '</em><i class="' + (m >= goalMin ? "on" : m > 0 ? "near" : "none") + '"></i></button>';
    }).join("") + '</div><p class="legend-line"><i class="sw on"></i> Goal met <i class="sw near"></i> Some <i class="sw none"></i> None</p></section>';
    h += '<section class="card"><h2>Exercise minutes, last 14 days</h2><div id="chMove"></div></section>';
    return h;
  }
  function drawMoveChart() {
    const days = Calc.rangeDays(Calc.addDays(today(), -13), today());
    const goal = S.profile.exerciseGoalMin;
    Charts.bars($("#chMove"), {
      label: "Exercise minutes per day", target: goal, fmt: (v) => n0(v),
      bars: days.map((d) => { const m = S.exercise.filter((x) => x.date === d).reduce((a, x) => a + x.min, 0); return { label: shortDate(d), v: m, color: m >= goal ? "var(--accent)" : "var(--accent-soft)", tip: esc(shortDate(d)) + " · " + n0(m) + " min" }; }),
    });
  }

  // ---------- Progress ----------
  function rangeInfo() {
    // every range starts no earlier than the journey's first day, so empty time before it never counts
    const end = today(), pr = S.profile, n = Calc.RANGE_DAYS[ui.range];
    let from = n ? Calc.addDays(end, -(n - 1)) : pr.startDate;
    if (from < pr.startDate) from = pr.startDate;
    return { from, end };
  }
  // ---------- weekly summary (top of Progress) ----------
  const wkDelta = (c, p, unit) => { if (p === null || p === undefined || c === null || c === undefined) return ""; const d = c - p; return Math.abs(d) < 0.5 ? '<small class="wd">same</small>' : '<small class="wd ' + (d > 0 ? "pos" : "neg") + '">' + (d > 0 ? "▲ " : "▼ ") + n0(Math.abs(d)) + (unit || "") + "</small>"; };
  function weekRange() {
    const t = today(), pr = S.profile; let off = ui.wk || 0, end = Calc.addDays(t, -7 * off);
    while (off > 0 && end < pr.startDate) { off--; end = Calc.addDays(t, -7 * off); }
    ui.wk = off; return { off, end };
  }
  // a small then-and-now collage of the week's progress photos, with a button that makes it a picture to save or share
  function weekCollageBox(w) {
    const plan = Calc.weekCollagePlan(S, w.from, w.to); if (!plan.ok) return "";
    const wk = Calc.photoWeekNo(S.profile.startDate, w.to), n = plan.rows.length, ncell = plan.rows[0].cells.length;
    const tag = (p, i) => p ? '<button type="button" class="ph-th" data-act="photoView" data-id="' + p.id + '">' + photoImg("t:" + p.id, "", poseName(plan.rows[i].pose) + " photo, " + shortDate(p.date)) + '<span class="ph-tag">' + esc(shortDate(p.date)) + "</span></button>" : '<div class="ph-th empty">No earlier photo</div>';
    let g = '<span></span>' + plan.rows.map((r) => "<em>" + esc(poseName(r.pose)) + "</em>").join("");
    for (let k = 0; k < ncell; k++) g += "<b>" + (plan.compare ? (k === 0 ? "Before" : "Week " + wk) : "Week " + wk) + "</b>" + plan.rows.map((r, i) => tag(r.cells[k], i)).join("");
    return '<div class="wcol"><div class="meal-h"><h3>Photo collage</h3><span>' + plan.count + (plan.count === 1 ? " photo" : " photos") + '</span></div><div class="wcol-g" style="--n:' + n + '">' + g + "</div>" +
      '<p class="muted">' + (plan.compare ? "Each pose, before and this week." : "This week's photos. Next week's will sit beside them.") + '</p><div class="row-btns"><button type="button" class="btn sm ghost" data-act="wkCollage" data-from="' + w.from + '" data-to="' + w.to + '">Save or share collage</button></div></div>';
  }
  // a photo streak badge opens the photos that earned it: one per week, a row of up to four
  // the goal photo badge: the first photo of that pose beside the one taken at the goal weight
  function goalCollage() {
    const gp = Calc.goalPhotos(S, today()); if (!gp) return false;
    const cells = gp.cells, kgs = cells.map((p) => p.kg).filter((k) => typeof k === "number");
    collageOpen({ rows: [{ pose: gp.after.pose, cells }], blank: true, count: cells.length, kgFirst: kgs.length ? kgs[0] : null, kgLast: kgs.length ? kgs[kgs.length - 1] : null, title: "Goal reached", sub: gp.before ? "Where you started, and your goal photo" : "Your goal photo" }, "goal-photo.jpg", "Your goal photo" + (gp.before ? " beside your earliest photo" : ""), "Goal photo"); return true;
  }
  function streakCollage(n) {
    const sp = Calc.streakPhotos(S, n, today()); if (!sp) return false;
    streakOpen(sp, n + "-week photo streak", "Weeks " + sp.weeks[0] + " to " + sp.weeks[sp.weeks.length - 1] + ", a photo every week", "photo-streak-" + n + "-weeks.jpg"); return true;
  }
  function streakOpen(sp, title, sub, name) {
    const cols = Math.min(sp.cells.length, 4), rows = [];
    for (let i = 0; i < sp.cells.length; i += cols) { const cells = sp.cells.slice(i, i + cols); while (cells.length < cols) cells.push(null); rows.push({ pose: sp.pose, cells }); }
    return collageOpen({ rows, blank: true, count: sp.cells.length, kgFirst: sp.kgFirst, kgLast: sp.kgLast, title, sub }, name, "The weekly photos behind your " + title, title);
  }
  // the streak strip on the Photos tab: the run that is going now, one small photo per week
  function streakNowCollage() {
    const sp = Calc.currentStreakPhotos(S, today(), 8); if (!sp) { toast("Photos from two weeks in a row make a streak collage"); return; }
    const first = sp.weeks[0], last = sp.weeks[sp.weeks.length - 1];
    streakOpen(sp, sp.length + "-week photo streak", (sp.length > sp.weeks.length ? "The latest " + sp.weeks.length + " weeks, " : "Weeks ") + first + " to " + last + (sp.length > sp.weeks.length ? "" : ", a photo every week"), "photo-streak-now-" + today() + ".jpg");
  }
  function weekPlanFor(from, to) {
    const plan = Calc.weekCollagePlan(S, from, to); if (!plan.ok) return null;
    plan.title = shortDate(plan.from) + " – " + shortDate(plan.to); plan.sub = plan.compare ? "Before and this week" : "This week's progress photos"; return plan;
  }
  async function wkCollage(el) {
    const plan = weekPlanFor(el.dataset.from, el.dataset.to); if (!plan) { toast("No photos in that week"); return; }
    return collageOpen(plan, "progress-week-" + el.dataset.to + ".jpg", "Collage of your progress photos for the week of " + shortDate(plan.from));
  }
  // The shared summary carries the week's collage as a picture where the phone can share files. A share must start
  // right after the tap, so the picture is made ahead of time (when the summary is on screen) and kept until the photos,
  // the theme or the unit change.
  const canShareFiles = () => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] })); } catch (e) { return false; } };
  function weekPicKey(plan) { return [plan.from, plan.to, S.profile.units, getComputedStyle(document.documentElement).getPropertyValue("--bg"), plan.rows.map((r) => r.cells.map((c) => (c ? c.id + ":" + c.kg : "-")).join(",")).join("|")].join("#"); }
  async function weekPicFile() {
    if (S.photoOff || !canShareFiles()) return null;
    const { end } = weekRange(), w = Calc.weeklyDigest(S, end), plan = weekPlanFor(w.from, w.to); if (!plan) return null;
    const key = weekPicKey(plan);
    if (!ui.wkPic || ui.wkPic.key !== key) { const job = drawCollage(plan).then((blob) => ({ key, blob })); ui.wkPic = { key, job }; }
    try { const r = await (ui.wkPic.job || Promise.resolve(ui.wkPic)); ui.wkPic = { key, blob: r.blob }; return new File([r.blob], "progress-week-" + w.to + ".jpg", { type: "image/jpeg" }); } catch (e) { ui.wkPic = null; return null; }
  }
  function prepWeekPic() { if (ui.tab === "progress" && (ui.ps || "overview") === "habits") setTimeout(() => { if (ui.tab === "progress" && ui.ps === "habits") weekPicFile().catch(() => {}); }, 600); }
  function weekCard() {
    const pr = S.profile, { off, end } = weekRange(), w = Calc.weeklyDigest(S, end), p = w.prev, c = w.cur;
    const canBack = Calc.addDays(end, -7) >= pr.startDate, label = off === 0 ? "This week" : off === 1 ? "Last week" : off + " weeks ago";
    const dots = w.dots.map((d) => '<span class="wday' + (d.date === today() ? " now" : "") + '"><em>' + Calc.parseISO(d.date).toLocaleDateString("en-US", { weekday: "narrow" }) + '</em><i class="' + (d.food ? d.state : "none") + '" title="' + esc(shortDate(d.date)) + '"></i></span>').join("");
    const row = (l, v, dl) => '<div class="wrow"><span>' + l + "</span><b>" + v + "</b>" + (dl || "") + "</div>";
    const rows = row("Meals logged", c.foodDays + " of " + c.days + " days", wkDelta(c.foodDays, p && p.foodDays, "")) +
      row("Within calories", c.logged ? c.within + " of " + c.logged + " days" : "—", wkDelta(c.within, p && p.within, "")) +
      row("Protein goal", c.protHit + " of " + c.days + " days", wkDelta(c.protHit, p && p.protHit, "")) +
      row("Workouts", c.workoutDays + (c.workoutDays === 1 ? " day" : " days") + " · " + n0(c.workoutMin) + " min", wkDelta(c.workoutMin, p && p.workoutMin, " min")) +
      row("Water goal", c.waterHit + " of " + c.days + " days", wkDelta(c.waterHit, p && p.waterHit, "")) +
      row("Average calories", c.avgEaten !== null ? n0(c.avgEaten) + " kcal" : "—", "") +
      (c.avgSteps !== null ? row("Average steps", n0(c.avgSteps), wkDelta(c.avgSteps, p && p.avgSteps, "")) : "") +
      row("Weight", c.weightChange === null ? (c.weighDays ? "1 weigh-in" : "No weigh-ins") : sgnW(c.weightChange), "") +
      (S.photoOff ? "" : row("Progress photo", w.photo.count ? w.photo.count + (w.photo.count === 1 ? " photo" : " photos") + " · " + w.photo.poses.map((x) => poseName(x).toLowerCase()).join(", ") : "None this week", ""));
    // a reminder on the current week only, when a photo is due (or the goal photo is still to take)
    const ph = w.photo, remind = off === 0 && !S.photoOff && (ph.goal.pending || ph.needed);
    const photoRemind = remind ? '<div class="wphoto"><span><b>' + (ph.goal.pending ? "Take your goal photo" : ph.first ? "Take a starting photo" : "Time for this week's photo") + "</b><small>" + (ph.goal.pending ? "You reached your goal weight. A photo unlocks the Goal photo badge." : ph.first ? "A photo now lets you compare later." : "It has been " + ph.days + " days since your last one.") + '</small></span><button type="button" class="btn sm" data-act="photoAdd">Add photo</button></div>' + lastPhotosStrip("in-wk") : "";
    const sk = w.streak;
    const streak = sk.current ? '<div class="wstreak"><span class="flame">' + ico("flame") + "</span><span><b>" + sk.current + "-day meal streak" + (sk.name ? " · " + esc(sk.name) : "") + "</b><small>Best so far: " + sk.best + (sk.best === 1 ? " day" : " days") + "</small></span></div>" : '<div class="wstreak off"><span class="flame">' + ico("flame") + '</span><span><b>No meal streak right now</b><small>' + (sk.best ? "Best so far: " + sk.best + (sk.best === 1 ? " day" : " days") + ". " : "") + "Log a meal today to start one.</small></span></div>";
    return '<section class="card wsum"><div class="meal-h"><h2>Weekly summary</h2><span class="pill">' + label + '</span></div>' +
      '<div class="datebar wknav"><button type="button" data-act="wkNav" data-d="1" aria-label="Previous week"' + (canBack ? "" : " disabled") + '>‹</button><span class="dl">' + esc(shortDate(w.from)) + " – " + esc(shortDate(w.to)) + '</span><button type="button" data-act="wkNav" data-d="-1" aria-label="Next week"' + (off === 0 ? " disabled" : "") + ">›</button></div>" +
      '<div class="wdays" role="img" aria-label="Days with a meal logged">' + dots + "</div>" + streak + photoRemind +
      (w.badges.length ? '<p class="wbadge"><b>New badges:</b> ' + w.badges.map(esc).join(", ") + "</p>" : "") +
      '<div class="wrows">' + rows + "</div>" + (S.photoOff ? "" : weekCollageBox(w)) +
      (w.best ? '<p class="wnote good-n"><b>Best:</b> ' + esc(w.best.text) + "</p>" : "") + (w.focus ? '<p class="wnote"><b>Next:</b> ' + esc(w.focus.text) + "</p>" : "") +
      (p ? '<p class="muted">Arrows compare with the 7 days before.</p>' : '<p class="muted">' + (w.days < 7 ? "Your journey started partway through this week." : "No earlier week to compare with yet.") + "</p>") +
      '<div class="row-btns"><button class="btn sm ghost" data-act="wkShare">Share summary</button></div></section>';
  }
  function weekText() {
    const { end } = weekRange(), w = Calc.weeklyDigest(S, end), c = w.cur, sk = w.streak;
    return ["My week, " + shortDate(w.from) + " to " + shortDate(w.to),
      "Meal streak: " + sk.current + (sk.current === 1 ? " day" : " days") + " (best " + sk.best + ")",
      "Meals logged: " + c.foodDays + " of " + c.days + " days", "Within calories: " + (c.logged ? c.within + " of " + c.logged + " days" : "n/a"), "Protein goal: " + c.protHit + " of " + c.days + " days",
      "Workouts: " + c.workoutDays + " days, " + n0(c.workoutMin) + " min", "Water goal: " + c.waterHit + " of " + c.days + " days",
      "Weight: " + (c.weightChange === null ? "n/a" : sgnW(c.weightChange))].concat(S.photoOff ? [] : ["Progress photos: " + w.photo.count]).concat(w.badges.length ? ["New badges: " + w.badges.join(", ")] : []).join("\n");
  }

  // ---------- Progress ----------
  const PM = [["weight", "Weight"], ["cal", "Calories"], ["prot", "Protein"], ["water", "Water"], ["work", "Workouts"], ["steps", "Steps"]];
  const tile = (l, v) => '<div class="tile"><span>' + l + "</span><b>" + v + "</b></div>";
  const pdate = () => { const t = today(); if (!ui.pd || ui.pd > t) ui.pd = t; return ui.pd; };
  const sgnW = (kg) => (kg > 0 ? "+" : kg < 0 ? "−" : "") + n1(Math.abs(wDisp(kg))) + " " + wUnit();
  function delta(cur, prev, unit, good) {
    if (cur === null || prev === null || prev === undefined) return "";
    const d = cur - prev; if (Math.abs(d) < 0.5) return '<span class="dlt">same as last period</span>';
    return '<span class="dlt ' + (good ? (d > 0 ? "pos" : "neg") : "") + '">' + (d > 0 ? "▲ " : "▼ ") + n0(Math.abs(d)) + unit + " vs last period</span>";
  }
  function calendarHTML() {
    const t = today(), weeks = 10, dow = (Calc.parseISO(t).getDay() + 6) % 7, startMon = Calc.addDays(t, -dow - (weeks - 1) * 7), sel = pdate();
    let cells = "";
    for (let w = 0; w < weeks; w++) for (let r = 0; r < 7; r++) {
      const d = Calc.addDays(startMon, w * 7 + r);
      if (d > t) { cells += '<i class="cc empty"></i>'; continue; }
      const st = d < S.profile.startDate ? { state: "pre", workout: false } : Calc.dayStatus(S, d);
      cells += '<button type="button" class="cc ' + st.state + (st.workout ? " wk" : "") + (d === sel ? " sel" : "") + (d === t ? " today" : "") + '" data-act="calDay" data-d="' + d + '" aria-label="' + esc(dayLabel(d, true)) + '"></button>';
    }
    return '<div class="cal-wrap"><div class="cal-days"><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span><span></span></div><div class="cal" id="cal">' + cells + '</div></div>' +
      '<p class="legend-line"><i class="sw on"></i> On target <i class="sw near"></i> Slightly over <i class="sw over"></i> Over <i class="sw none"></i> Not logged <i class="sdot"></i> Workout</p>';
  }
  // ---------- Switching between Lose weight and Build my body ----------
  const promoSeen = () => { try { return localStorage.getItem("ft.promo.build") === "1"; } catch (e) { return false; } };
  function switchPromo() {
    if (isBuild() || promoSeen()) return "";
    const sex = S.profile.sex === "female" ? "female" : "male";
    return '<section class="card sw-promo"><span class="sw-new">NEW</span><h3>Want to build muscle?</h3><p class="muted">Pick a physique and get a training week, a meal plan and calories set for it. Your logs and streaks stay.</p><div class="sw-figs">' +
      ["lean", "athletic", "muscular", "bodybuilder"].map((k) => '<div class="studio">' + physImg(k, sex) + "</div>").join("") + '</div><div class="row-btns"><button class="btn sm" data-act="switchOpen" data-to="build">See how it works</button><button class="btn sm ghost" data-act="promoNot">Not now</button></div></section>';
  }
  function goalTypeCard() {
    const b = isBuild(), pl = S.plan, pr = S.profile, cur = Calc.latestWeightKg(S, today()), sex = pr.sex === "female" ? "female" : "male", gap = cur - pr.goalWeightKg;
    const now = b ? "Right now: " + Physique.label(pl.to, sex) + " physique, " + n0(pl.kcal) + " kcal a day and a " + (pl.program ? pl.program.trainDays : "") + "-day training week."
      : "Right now: " + (gap > 0.05 ? "lose " + wFmt(gap) : gap < -0.05 ? "gain " + wFmt(-gap) : "stay at " + wFmt(pr.goalWeightKg)) + " by " + shortDate(pr.targetDate) + ", eating " + n0(pl.kcal) + " kcal a day with a " + n0(pr.exerciseGoalMin) + " min workout minimum.";
    return '<section class="card"><h2>Goal type</h2><div class="seg" role="group" aria-label="Goal type"><button type="button" class="' + (!b ? "on" : "") + '" data-act="' + (b ? "switchOpen" : "none") + '" data-to="lose" aria-pressed="' + !b + '">Lose weight</button><button type="button" class="' + (b ? "on" : "") + '" data-act="' + (b ? "none" : "switchOpen") + '" data-to="build" aria-pressed="' + b + '">Build my body</button></div>' +
      '<p class="muted">' + esc(now) + '</p><div class="row-btns"><button class="btn sm" data-act="switchOpen" data-to="' + (b ? "lose" : "build") + '">' + (b ? "Switch to Lose weight" : "Switch to Build my body") + '</button></div><p class="muted">Your food, workout, weight and photo logs, streaks and backups all stay.</p></section>';
  }
  function whatNextCard(j) {
    if (isBuild() || !j || !j.reached || S.profile.nextSeen) return "";
    return '<section class="card sw-promo"><span class="sw-new">WHAT NEXT?</span><h3>Keep it off, or build muscle</h3><p class="muted">You can hold your weight, or switch to Build my body and turn the weight you lost into shape.</p><div class="row-btns"><button class="btn sm" data-act="switchOpen" data-to="build">Build my body</button><button class="btn sm ghost" data-act="nextMaintain">Maintain ' + wFmt(S.profile.goalWeightKg) + "</button></div></section>";
  }
  function switchSheet(to) {
    const b = to === "build", stays = ["Food, drink and workout logs", "Weigh-ins and photos", "Streaks and badges", "Reminders and backups", "Your height, age and sex"];
    const changes = b ? ["Calories and macros for a muscle-building surplus", "A weekly training plan replaces the daily minimum", "A meal plan on Today", "Goal weight and date come from the physique", "The goal journey restarts from today's weight"]
      : ["Calories and macros for a deficit", "A daily exercise minimum replaces the training week", "The meal plan goes away", "You set a goal weight and date", "The goal journey restarts from today's weight"];
    const li = (a) => a.map((x) => "<li>" + esc(x) + "</li>").join("");
    openSheet(b ? "Switch to Build my body?" : "Switch to Lose weight?", '<p class="muted">' + (b ? "You will pick a physique next." : "You will pick your workouts and a goal next.") + ' Nothing changes until you confirm your new plan.</p><div class="sw-two"><div class="sw-col k"><h4>Stays</h4><ul>' + li(stays) + '</ul></div><div class="sw-col c"><h4>Changes</h4><ul>' + li(changes) + '</ul></div></div>' +
      '<div class="row-btns"><button type="button" class="btn" data-act="switchGo" data-to="' + to + '">Continue</button><button type="button" class="btn ghost" data-act="closeSheet">Keep ' + (b ? "Lose weight" : "Build my body") + '</button></div><p class="muted">You can switch back any time. Right after switching, a message offers Undo.</p>');
  }
  function physiqueCard(j) {
    if (!isBuild() || !j || j.maintain) return "";
    const pr = S.profile, ph = pr.physique || {}, sex = pr.sex === "female" ? "female" : "male", pct = Math.round((j.progress || 0) * 100), fig = (k, cap, kg) => '<figure><div class="studio">' + physImg(k, sex) + "</div><figcaption>" + cap + "<b>" + wFmt(kg) + "</b></figcaption></figure>";
    return '<section class="card phys-card"><h2>Your body goal</h2><div class="pc-row">' + fig(ph.from || "slim", "Start", pr.startWeightKg) +
      '<div class="pc-mid"><b>' + pct + '%</b><small>of the way</small><div class="pbar"><i style="width:' + pct + '%;background:var(--accent)"></i></div><small>' + wFmt(j.currentKg) + " now</small></div>" + fig(S.plan.to, esc(Physique.label(S.plan.to, sex)), S.plan.goalKg || pr.goalWeightKg) + "</div></section>";
  }
  function goalHero(j) {
    if (!j || j.maintain) return "";
    const pr = S.profile, pct = Math.round(j.progress * 100), moved = Math.abs(j.startKg - j.currentKg), left = Math.abs(j.currentKg - j.goalKg), gain = j.goalKg > j.startKg;
    const status = j.reached ? '<span class="pill ok">Goal reached</span>' : j.projectedFinish ? (j.daysEarly > 1 ? '<span class="pill ok">' + j.daysEarly + " days early</span>" : j.daysEarly < -1 ? '<span class="pill warn">' + -j.daysEarly + " days late</span>" : '<span class="pill ok">On time</span>') : '<span class="pill">Keep logging</span>';
    return '<section class="card goalhero"><div class="gh-ring">' + Charts.ring(j.progress, "var(--accent)", 118, pct + "%", "to goal", ui.lastGoal) + '</div><div class="gh-info"><span class="k">Goal</span><b>' + wFmt(pr.goalWeightKg) + "</b><p>" + n1(wDisp(moved)) + " " + wUnit() + (gain ? " gained" : " lost") + " so far" + (j.reached ? "" : ", " + n1(wDisp(left)) + " " + wUnit() + " to go") + ".</p>" + status + "<small>Target " + esc(shortDate(pr.targetDate)) + (j.daysToTarget > 0 ? " · " + j.daysToTarget + " days left" : "") + "</small></div></section>" + (ui.lastGoal = j.progress, "");
  }
  // ---------- weekly progress photos ----------
  // The pictures live in the phone's own database (photos.js); S.photos holds only the date, pose, weight and note.
  const PURL = {}; // photo key -> object URL for display
  const poseName = (p) => (Calc.PHOTO_POSES.find((x) => x[0] === p) || [p, p])[1];
  const photoImg = (key, cls, alt) => '<img class="' + cls + (PURL[key] ? " ready" : "") + '" data-pk="' + key + '" alt="' + esc(alt) + '" decoding="async"' + (PURL[key] ? ' src="' + PURL[key] + '"' : "") + ">";
  function hydratePhotos(root) {
    (root || document).querySelectorAll("img[data-pk]").forEach((im) => {
      const k = im.dataset.pk, box = im.parentElement;
      if (PURL[k]) { if (im.getAttribute("src") !== PURL[k]) im.src = PURL[k]; im.classList.add("ready"); return; }
      FT.Photos.get(k).then((b) => {
        if (!b) { box.classList.add("nopic"); return; }
        PURL[k] = URL.createObjectURL(b); im.onload = () => im.classList.add("ready"); im.src = PURL[k];
      }).catch(() => box.classList.add("nopic"));
    });
  }
  function dropPhotoUrls(id) { [id, "t:" + id].forEach((k) => { if (PURL[k]) { URL.revokeObjectURL(PURL[k]); delete PURL[k]; } }); }
  const photoLine = (p) => "Week " + Calc.photoWeekNo(S.profile.startDate, p.date) + " · " + shortDate(p.date) + (typeof p.kg === "number" ? " · " + wFmt(p.kg) : "");

  // the latest photo of each pose, as a small collage in the photo reminders: a reference for the same pose and light
  function lastPhotosStrip(cls) {
    const ps = Calc.lastPhotos(S, today()); if (!ps.length) return "";
    return '<div class="lastp ' + (cls || "") + '"><div class="lastp-top"><p class="lastp-h">Your last photos</p><button type="button" class="btn sm ghost" data-act="lastCollage">Save or share</button></div><div class="lastp-g" style="--n:' + ps.length + '">' +
      ps.map((p) => '<button type="button" class="ph-th" data-act="photoView" data-id="' + p.id + '">' + photoImg("t:" + p.id, "", poseName(p.pose) + " photo, " + shortDate(p.date)) + '<span class="ph-tag">' + esc(poseName(p.pose)) + " · " + esc(shortDate(p.date)) + "</span></button>").join("") + "</div></div>";
  }
  function lastCollage() {
    const ps = Calc.lastPhotos(S, today()); if (!ps.length) { toast("No photos yet"); return; }
    const plan = { rows: [{ pose: ps[0].pose, cells: ps }], blank: true, count: ps.length, kgFirst: null, kgLast: null, title: "Your last photos", sub: "Latest photo of each pose, to match next time" };
    return collageOpen(plan, "last-photos-" + today() + ".jpg", "Your latest photo of each pose", "Your last photos");
  }
  function photoNudge() {
    const st = Calc.photoStatus(S, today()), gp = Calc.goalPhotoStatus(S, today()), goal = gp.pending && !S.photoOff && !(S.photoSkip && S.photoSkip > today());
    if ((!st.due && !goal) || ui.date !== today()) return "";
    if (goal) return '<section class="card checkin photo-nudge goal-photo"><div class="meal-h"><h2>Goal photo</h2><span class="pill ok">Goal reached</span></div><p class="muted">You reached your goal weight on ' + esc(shortDate(gp.date)) + '. Take a photo to unlock the Goal photo badge and see how far you have come.</p>' + lastPhotosStrip() + '<div class="row-btns"><button class="btn sm" data-act="photoAdd">Add photo</button><button class="btn sm ghost" data-act="photoLater">Tomorrow</button></div></section>';
    return '<section class="card checkin photo-nudge"><div class="meal-h"><h2>' + (st.first ? "Starting photo" : "Weekly photo") + '</h2><span class="pill ok">Week ' + st.week + "</span></div><p class=\"muted\">" +
      (st.first ? "Take a starting photo so you can see the change later. Same spot, same light and same pose each week works best." : "It has been " + st.days + " days since your last photo. Take this week's one so the progress shows." + (Calc.photoStreak(S, today()).current ? " Keep your " + Calc.photoStreak(S, today()).current + "-week photo streak going." : "")) +
      '</p>' + lastPhotosStrip() + '<div class="row-btns"><button class="btn sm" data-act="photoAdd">Add photo</button><button class="btn sm ghost" data-act="photoLater">Tomorrow</button></div></section>';
  }

  function photosView() {
    const t = today(), st = Calc.photoStatus(S, t), weeks = Calc.photoWeeks(S, t);
    const gp = Calc.goalPhotoStatus(S, t);
    const msg = gp.pending ? "You reached your goal weight on " + esc(shortDate(gp.date)) + ". Take a photo to unlock the Goal photo badge."
      : st.first ? "No photos yet. Take a starting photo, then one a week. Same spot, same light and same pose makes the change easy to see."
      : st.days >= 7 ? "It has been " + st.days + " days since your last photo. Time for this week's."
      : "Last photo: " + esc(dayLabel(st.last)) + ". The next one is due around " + esc(shortDate(Calc.addDays(st.last, 7))) + ".";
    const ps = Calc.photoStreak(S, t), nextTier = Calc.PHOTO_STREAK_TIERS.find((x) => x > ps.best);
    const streakStrip = ps.current ? '<div class="wstreak"><span class="flame">' + ico("flame") + "</span><span><b>" + ps.current + "-week photo streak</b><small>" + (ps.atRisk ? "Take this week's photo to keep it going." : "Best so far: " + ps.best + (ps.best === 1 ? " week" : " weeks")) + (nextTier ? " · next badge at " + nextTier + " weeks" : "") + "</small></span></div>"
      : ps.best ? '<div class="wstreak off"><span class="flame">' + ico("flame") + "</span><span><b>No photo streak right now</b><small>Best so far: " + ps.best + (ps.best === 1 ? " week" : " weeks") + ". A photo this week starts a new one.</small></span></div>" : "";
    const sn = Calc.currentStreakPhotos(S, t, 8), streakPics = sn ? '<div class="spc"><div class="spc-top"><p class="lastp-h">' + (sn.length > sn.weeks.length ? "Latest " + sn.weeks.length + " weeks" : "Your " + sn.weeks.length + " weeks") + '</p><button type="button" class="btn sm ghost" data-act="streakNow">Save or share</button></div><div class="spc-g">' + sn.cells.map((p, i) => '<button type="button" class="ph-th" data-act="photoView" data-id="' + p.id + '">' + photoImg("t:" + p.id, "", poseName(p.pose) + " photo, week " + sn.weeks[i]) + '<span class="ph-tag">Wk ' + sn.weeks[i] + "</span></button>").join("") + "</div></div>" : "";
    let h = '<section class="card ph-hero"><div class="meal-h"><h2>Weekly photo</h2><span class="pill ' + (st.due ? "warn" : "ok") + '">Week ' + st.week + "</span></div><p class=\"muted\">" + msg + "</p>" + streakStrip + streakPics + '<div class="row-btns"><button class="btn sm" data-act="photoAdd">Add photo</button></div><p class="hint">Photos stay on this phone. A full backup (Settings) includes them, the Excel-only export does not.</p></section>';
    if (!S.photos.length) return h;
    // compare two photos of the same pose
    const have = Calc.PHOTO_POSES.filter((p) => S.photos.some((x) => x.pose === p[0])), pose = have.some((p) => p[0] === ui.phPose) ? ui.phPose : have.slice().sort((a, b) => S.photos.filter((x) => x.pose === b[0]).length - S.photos.filter((x) => x.pose === a[0]).length)[0][0];
    const list = S.photos.filter((x) => x.pose === pose).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    h += '<section class="card"><div class="meal-h"><h2>Compare</h2><span>' + esc(poseName(pose)) + "</span></div>";
    if (have.length > 1) h += '<div class="cats" role="tablist" aria-label="Pose">' + have.map((p) => '<button type="button" class="cat' + (p[0] === pose ? " on" : "") + '" data-act="photoPose" data-p="' + p[0] + '">' + p[1] + "</button>").join("") + "</div>";
    if (list.length < 2) h += '<p class="muted">Add another ' + esc(poseName(pose).toLowerCase()) + " photo next week and the two will show here side by side.</p>";
    else {
      const A = list.find((x) => x.id === ui.phA) || list[0], B = list.find((x) => x.id === ui.phB) || list[list.length - 1];
      const fig = (p, label) => '<figure class="ph-c"><button type="button" class="ph-th" data-act="photoView" data-id="' + p.id + '">' + photoImg("t:" + p.id, "", label + " photo") + "</button><figcaption><b>" + label + "</b>" + esc(photoLine(p)) + "</figcaption></figure>";
      const opts = (sel) => list.map((x) => '<option value="' + x.id + '"' + (x.id === sel.id ? " selected" : "") + ">Week " + Calc.photoWeekNo(S.profile.startDate, x.date) + " · " + esc(shortDate(x.date)) + "</option>").join("");
      const dd = typeof A.kg === "number" && typeof B.kg === "number" ? B.kg - A.kg : null, span = Math.round(Calc.daysBetween(A.date, B.date) / 7);
      h += '<div class="ph-cmp">' + fig(A, "Before") + fig(B, "After") + "</div>" +
        '<p class="ph-diff">' + (span ? span + (span === 1 ? " week" : " weeks") + " apart" : "Same week") + (dd !== null && Math.abs(dd) >= 0.05 ? " · " + (dd < 0 ? "−" : "+") + n1(Math.abs(wDisp(dd))) + " " + wUnit() : "") + "</p>" +
        '<div class="ph-sel"><label>Before<select data-cmp="A" aria-label="Before photo">' + opts(A) + '</select></label><label>After<select data-cmp="B" aria-label="After photo">' + opts(B) + "</select></label></div>";
    }
    h += "</section>" + collageCard();
    for (const w of weeks) {
      h += '<section class="card ph-week"><div class="meal-h"><h2>Week ' + w.week + "</h2><span>" + esc(shortDate(w.from)) + " – " + esc(shortDate(w.to)) + (w.kg !== null ? " · " + esc(wFmt(w.kg)) : "") + '</span></div><div class="ph-grid">' +
        w.photos.map((p) => '<button type="button" class="ph-th" data-act="photoView" data-id="' + p.id + '">' + photoImg("t:" + p.id, "", poseName(p.pose) + " photo, " + shortDate(p.date)) + '<span class="ph-tag">' + esc(poseName(p.pose)) + " · " + esc(shortDate(p.date)) + "</span></button>").join("") + "</div></section>";
    }
    return h;
  }

  function photoSheet() {
    const t = today(), weekStart = Calc.addDays(t, -6), doneNow = new Set(S.photos.filter((p) => p.date >= weekStart).map((p) => p.pose));
    const pose = (Calc.PHOTO_POSES.find((p) => !doneNow.has(p[0])) || Calc.PHOTO_POSES[0])[0];
    ui.sheet = { photo: true, pose };
    openSheet("Add progress photo",
      '<p class="muted">Same spot, same light and same pose each week makes the change easy to see. The photo stays on this phone.</p>' +
      '<label class="lbl">Pose</label><div class="cats" id="phPoses">' + Calc.PHOTO_POSES.map((p) => '<button type="button" class="cat' + (p[0] === pose ? " on" : "") + '" data-act="photoPick" data-p="' + p[0] + '">' + p[1] + "</button>").join("") + "</div>" +
      '<label class="lbl" for="phd">Date</label><input id="phd" type="date" max="' + t + '" value="' + t + '"><label class="lbl" for="phn">Note (optional)</label><input id="phn" type="text" maxlength="80" placeholder="e.g. morning, before breakfast" autocomplete="off">' +
      '<button type="button" class="btn block" id="phGo" data-act="photoFilePick">Take or choose photo</button><input type="file" id="photoFile" accept="image/*" hidden><p id="phMsg" class="muted center" role="status"></p>');
  }
  async function addPhoto(file) {
    const pose = (ui.sheet && ui.sheet.pose) || "front", date = val("phd") || today(), note = val("phn").slice(0, 80), msg = $("#phMsg"), go = $("#phGo");
    if (date > today()) { toast("Pick today or an earlier date"); return; }
    if (go) go.disabled = true; if (msg) msg.textContent = "Saving…";
    const id = Store.uid();
    try { await FT.Photos.save(id, file); } catch (e) { if (go) go.disabled = false; const m = e && e.message ? e.message : "Could not save the photo."; if (msg) msg.textContent = m; toast(m); return; }
    const kg = S.weights[date] != null ? S.weights[date] : Calc.latestWeightKg(S, date);
    const photoBadges = () => Calc.milestones(S, today()).filter((m) => m.done && (m.id === "goalphoto" || m.id.indexOf("pstreak") === 0)), had = new Set(photoBadges().map((m) => m.id));
    S.photos.push({ id, date, pose, kg: Math.round(kg * 10) / 10, note }); S.photoSkip = null; commit();
    const unlocked = photoBadges().filter((m) => !had.has(m.id));
    ui.ps = "photos"; ui.phPose = pose; try { localStorage.setItem("ft.ps", ui.ps); } catch (e) { /* ignore */ }
    if (ui.tab !== "progress") { ui.enter = true; ui.dir = ui.tab === "settings" ? -1 : 1; ui.tab = "progress"; }
    window.scrollTo(0, 0); closeSheet(); render();
    if (unlocked.length) {
      burst(); const goal = unlocked.find((m) => m.id === "goalphoto"), top = goal || unlocked.filter((m) => /^pstreak\d+$/.test(m.id)).pop();
      const pics = goal ? (Calc.goalPhotos(S, today()) || { cells: [] }).cells : top ? (Calc.streakPhotos(S, +top.id.slice(7), today()) || { cells: [] }).cells.slice(-4) : [];
      toast(unlocked.map((m) => m.title).join(" and ") + (unlocked.length === 1 ? " badge" : " badges") + " unlocked!", null, pics.length ? { pics, label: "See photos", act: "badge", id: top.id } : null);
    } else toast("Photo saved · Week " + Calc.photoWeekNo(S.profile.startDate, date));
  }
  function photoViewSheet(p) {
    ui.sheet = { photoView: p.id };
    openSheet("Week " + Calc.photoWeekNo(S.profile.startDate, p.date) + " · " + poseName(p.pose),
      '<div class="ph-big">' + photoImg(p.id, "", poseName(p.pose) + " photo, " + shortDate(p.date)) + "</div>" +
      '<div class="kv"><span>Date</span><b>' + esc(dayLabel(p.date, true)) + "</b></div>" + (typeof p.kg === "number" ? '<div class="kv"><span>Weight that day</span><b>' + esc(wFmt(p.kg)) + "</b></div>" : "") +
      '<label class="lbl" for="phn2">Note</label><input id="phn2" type="text" maxlength="80" value="' + esc(p.note || "") + '" placeholder="Add a note" autocomplete="off">' +
      '<div class="row-btns"><button class="btn sm" data-act="photoNote" data-id="' + p.id + '">Save note</button><button class="btn sm ghost" data-act="photoShare" data-id="' + p.id + '">Save or share</button><button class="btn sm danger" data-act="photoDel" data-id="' + p.id + '">Delete</button></div>',
      () => hydratePhotos($("#sheet-root")));
  }
  async function photoShare(id) {
    try {
      const blob = await FT.Photos.get(id), p = S.photos.find((x) => x.id === id); if (!blob || !p) { toast("That photo is not on this phone any more"); return; }
      const file = new File([blob], "progress-" + p.date + "-" + p.pose + ".jpg", { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Progress photo" }); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { if (!e || e.name !== "AbortError") toast("Could not save that photo"); }
  }

  // ---------- monthly collage ----------
  // Built on the phone from the stored photos: one column per week with a photo, one row per pose, each dated and weighed.
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const loadImg = (blob) => new Promise((res, rej) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("photo")); }; im.src = u; });
  async function drawCollage(plan) {
    const cs = getComputedStyle(document.documentElement), v = (n, f) => cs.getPropertyValue(n).trim() || f, font = getComputedStyle(document.body).fontFamily || "sans-serif";
    const P = { bg: v("--bg", "#0d0d0d"), ink: v("--ink", "#ffffff"), muted: v("--muted", "#999999"), line: v("--line", "#2b2b2b"), card: v("--card-2", "#1e1e1e") };
    const cols = plan.rows[0].cells.length, rows = plan.rows.length, tw = 360, th = 480, gap = 24, pad = 64, cap = 78, rowGap = 30, head = 200, gridW = cols * tw + (cols - 1) * gap;
    const W = Math.max(1100, gridW + pad * 2), H = head + rows * (th + cap) + (rows - 1) * rowGap + 110, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = P.ink; g.font = "800 68px " + font; g.fillText(plan.title || Calc.parseISO(plan.month + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" }), pad, 96);
    let sub = plan.sub || "Weekly progress photos · " + cols + " weeks";
    if (plan.count > 1 && plan.kgFirst !== null && plan.kgLast !== null) { const d = plan.kgLast - plan.kgFirst; sub += " · " + n1(wDisp(plan.kgFirst)) + " " + wUnit() + " to " + n1(wDisp(plan.kgLast)) + " " + wUnit() + (Math.abs(d) >= 0.05 ? " (" + sgnW(d) + ")" : ""); }
    g.fillStyle = P.muted; g.font = "500 30px " + font; g.fillText(sub, pad, 148);
    const x0 = (W - gridW) / 2;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const p = plan.rows[r].cells[i], x = x0 + i * (tw + gap), y = head + r * (th + cap + rowGap);
      if (!p && plan.blank) continue; // the unused spaces in the last row of a streak collage
      g.save(); rrect(g, x, y, tw, th, 22); g.clip(); g.fillStyle = P.card; g.fillRect(x, y, tw, th);
      if (p) { try { const blob = await FT.Photos.get(p.id); if (blob) { const im = await loadImg(blob), k = Math.max(tw / im.naturalWidth, th / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k; g.drawImage(im, x + (tw - dw) / 2, y + (th - dh) / 2, dw, dh); } } catch (e) { /* leave the cell empty */ } }
      g.restore(); rrect(g, x, y, tw, th, 22); g.strokeStyle = P.line; g.lineWidth = 2; g.stroke();
      if (p) {
        g.fillStyle = "rgba(0,0,0,.6)"; rrect(g, x + 14, y + th - 54, 104, 40, 20); g.fill(); g.fillStyle = "#ffffff"; g.font = "700 22px " + font; g.fillText(poseName(p.pose), x + 38, y + th - 26);
        g.fillStyle = P.ink; g.font = "700 28px " + font; g.fillText("Week " + Calc.photoWeekNo(S.profile.startDate, p.date) + "  ·  " + shortDate(p.date), x, y + th + 40);
        if (typeof p.kg === "number") { g.fillStyle = P.muted; g.font = "500 24px " + font; g.fillText(wFmt(p.kg), x, y + th + 72); }
      } else { g.fillStyle = P.muted; g.font = "500 24px " + font; g.fillText((plan.weeks ? "Week " + plan.weeks[i] + "  ·  no " : "No earlier ") + poseName(plan.rows[r].pose).toLowerCase() + " photo", x, y + th + 40); }
    }
    g.fillStyle = P.muted; g.font = "500 22px " + font; g.fillText("Made with Fitness Tracker", pad, H - 40);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not make the collage."))), "image/jpeg", 0.9));
  }
  async function collageSheet(month) {
    const plan = Calc.collagePlan(S, month); if (!plan.ok) { toast("Add photos from two or more weeks in that month first"); return; }
    return collageOpen(plan, "progress-collage-" + month + ".jpg", "Collage of your progress photos for " + monthLabel(month));
  }
  async function collageOpen(plan, name, alt, title) {
    openSheet(title || "Monthly collage", '<div id="collBox" class="coll-box"><p class="muted center">Making your collage…</p></div><div class="row-btns" id="collBtns" hidden><button class="btn sm" data-act="collageShare">Save or share</button><button class="btn sm ghost" data-act="closeSheet">Close</button></div>');
    try {
      const blob = await drawCollage(plan), box = $("#collBox"); if (!box) return; // the sheet was closed while it was being made
      if (ui.collUrl) URL.revokeObjectURL(ui.collUrl);
      ui.coll = { blob, name }; ui.collUrl = URL.createObjectURL(blob);
      box.innerHTML = '<img class="coll-img" alt="' + esc(alt) + '" src="' + ui.collUrl + '">'; $("#collBtns").hidden = false;
    } catch (e) { const box = $("#collBox"); if (box) box.innerHTML = '<p class="muted center">' + esc((e && e.message) || "Could not make the collage.") + "</p>"; }
  }
  const monthLabel = (m) => Calc.parseISO(m + "-01").toLocaleDateString("en-US", { month: "short", year: "numeric" });
  async function collageShare() {
    if (!ui.coll) return;
    try {
      const file = new File([ui.coll.blob], ui.coll.name, { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Progress collage" }); return; }
      const a = document.createElement("a"); a.href = ui.collUrl; a.download = ui.coll.name; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { if (!e || e.name !== "AbortError") toast("Could not save the collage"); }
  }
  function collageCard() {
    const months = Calc.photoMonths(S); if (S.photos.length < 2 || !months.length) return "";
    const sel = (months.some((m) => m.month === ui.phMonth) ? ui.phMonth : (months.find((m) => Calc.collagePlan(S, m.month).ok) || months[0]).month), plan = Calc.collagePlan(S, sel);
    return '<section class="card"><div class="meal-h"><h2>Monthly collage</h2><span>' + esc(monthLabel(sel)) + "</span></div>" +
      (months.length > 1 ? '<div class="cats" role="tablist" aria-label="Month">' + months.map((m) => '<button type="button" class="cat' + (m.month === sel ? " on" : "") + '" data-act="collageMonth" data-m="' + m.month + '">' + esc(monthLabel(m.month)) + "</button>").join("") + "</div>" : "") +
      '<p class="muted">' + (plan.ok ? plan.weeks.length + " weeks · " + plan.rows.map((r) => poseName(r.pose)).join(", ") + " · " + plan.count + (plan.count === 1 ? " photo" : " photos") + ". One picture of the month to save or share." : "Needs photos from at least two weeks in this month, with the same pose in each.") + "</p>" +
      '<div class="row-btns"><button class="btn sm" data-act="collageMake" data-m="' + sel + '"' + (plan.ok ? "" : " disabled") + ">Make collage</button></div></section>";
  }

  function viewProgress() {
    const pr = S.profile, pl = S.plan, t = today(), { from, end } = rangeInfo(), n = Calc.daysBetween(from, end) + 1;
    const cur = Calc.rangeStats(S, from, end), pf = Calc.addDays(from, -n), pt = Calc.addDays(from, -1);
    const prev = ui.range !== "all" && pf >= pr.startDate ? Calc.rangeStats(S, pf, pt) : null, losing = pr.goalWeightKg < pr.startWeightKg - 0.05;
    const tileBtn = (m, label, big, sub, dl) => '<button type="button" class="ptile' + (ui.pm === m ? " on" : "") + '" data-act="pm" data-m="' + m + '"><span>' + label + "</span><b>" + big + "</b><small>" + sub + "</small>" + dl + "</button>";
    const C = {}; let h = "";
    const rangeSeg = '<div class="seg scroll" role="tablist" aria-label="Range">' + [["7", "Week"], ["30", "Month"], ["90", "Quarter"], ["180", "6 mo"], ["365", "Year"], ["all", "Plan"]].map((r) => '<button type="button" class="' + (ui.range === r[0] ? "on" : "") + '" data-act="range" data-r="' + r[0] + '">' + r[1] + "</button>").join("") + "</div>";
    C.tiles = '<div class="ptiles">' +
      tileBtn("cal", "Calories", cur.avgEaten !== null ? n0(cur.avgEaten) : "—", "avg a day · target " + n0(pl.kcal), delta(cur.avgEaten, prev && prev.avgEaten, " kcal", false)) +
      tileBtn("prot", "Protein", cur.avgProtein !== null ? n0(cur.avgProtein) + " g" : "—", "avg a day · goal " + n0(pl.protein) + " g", delta(cur.avgProtein, prev && prev.avgProtein, " g", true)) +
      tileBtn("work", "Workouts", n0(cur.workoutMinutes) + " min", cur.workoutDays + (cur.workoutDays === 1 ? " day" : " days") + " · " + n0(cur.workoutKcal) + " kcal", delta(cur.workoutMinutes, prev && prev.workoutMinutes, " min", true)) +
      tileBtn("weight", "Weight", cur.weightChange === null ? "—" : sgnW(cur.weightChange), cur.weighIns + (cur.weighIns === 1 ? " weigh-in" : " weigh-ins") + " · now " + wFmt(Calc.latestWeightKg(S, t)), "") + "</div>";
    const row = (m, color, text) => '<button type="button" class="ins" data-act="pm" data-m="' + m + '"><i style="background:' + color + '"></i><span>' + text + "</span><em>›</em></button>";
    let ins = "";
    if (cur.logged) ins += row("cal", "var(--good)", "Within budget on <b>" + cur.within + " of " + cur.logged + "</b> logged days.") + row("prot", "var(--protein)", "Protein goal met on <b>" + cur.protHit + " of " + cur.logged + "</b> days.");
    else ins += row("cal", "var(--good)", "Log food to see how you are tracking against your calories.");
    ins += row("work", "var(--accent-2)", cur.workoutDays ? "Worked out on <b>" + cur.workoutDays + " of " + cur.days + "</b> days." : "No workouts logged in this range yet.") + row("water", "var(--water)", "Water goal reached on <b>" + cur.waterHit + " of " + cur.days + "</b> days.");
    if (cur.weightChange !== null) ins += row("weight", "var(--accent)", "Weight is " + (cur.weightChange < 0 ? "down " : "up ") + "<b>" + n1(Math.abs(wDisp(cur.weightChange))) + " " + wUnit() + "</b>, " + ((losing ? cur.weightChange < 0 : cur.weightChange > 0) ? "toward your goal." : "away from your goal."));
    C.stands = '<section class="card"><h2>What stands out</h2><div class="inss">' + ins + "</div></section>";
    C.trend = '<section class="card pchart"><div class="meal-h"><h2>Trends</h2></div><div class="seg scroll" id="pmSeg" role="tablist" aria-label="Metric">' + PM.map((m) => '<button type="button" class="' + (ui.pm === m[0] ? "on" : "") + '" data-act="pm" data-m="' + m[0] + '">' + m[1] + '</button>').join("") + '</div><div id="pChart"></div><p class="legend-line" id="pLegend"></p><p class="hint">Tap a bar or point to see that day.</p><div id="pdDay" class="dd"></div></section>';
    C.timeline = timelineCard(Calc.journey(S, t));
    C.cal = '<section class="card"><div class="meal-h"><h2>Consistency</h2><span>last 10 weeks</span></div>' + calendarHTML() + "</section>" + '<section class="card"><h2>Day detail</h2><p class="hint">Tap a day above to see it here.</p><div id="pdDay" class="dd"></div></section>';
    const sk = Calc.streaks(S, t), ms = Calc.milestones(S, t), unlocked = ms.filter((m) => m.done).length;
    const stile = (l, v) => '<div class="tile"><span>' + l + "</span><b>" + v.current + ' <small class="u">' + (v.current === 1 ? "day" : "days") + "</small></b><small>best " + v.best + "</small></div>";
    C.streaks = '<section class="card"><h2>Streaks</h2><div class="tiles">' + stile("Food log", sk.food) + stile("Workouts", sk.workout) + stile("Water goal", sk.water) + "</div>" +
      '<div class="meal-h sub"><h2>Milestones</h2><span>' + unlocked + " of " + ms.length + " unlocked</span></div><div class=\"badges\">" +
      ms.map((m) => '<button type="button" class="badge' + (m.done ? " done" : "") + '" data-act="badge" data-id="' + m.id + '"><i class="bico" aria-hidden="true"></i><b>' + esc(m.title) + "</b><small>" + (m.done ? (m.id.indexOf("pstreak") === 0 || m.id === "goalphoto" ? "Unlocked · see photos" : "Unlocked") : n0(m.value) + " of " + n0(m.target) + (m.unit ? " " + m.unit : "")) + '</small><span class="mini"><i style="width:' + Math.round(m.pct * 100) + '%"></i></span></button>').join("") + "</div></section>";
    C.macro = '<section class="card"><h2>Where your calories come from</h2><div id="chMacro"></div></section>';
    C.meal = '<section class="card"><h2>Calories by meal</h2><div id="chMeal"></div></section>';
    const subs = [["overview", "Overview"], ["trends", "Trends"], ["habits", "Habits"], ["photos", "Photos"]], ps = ui.ps || "overview";
    h = '<div class="seg psub" role="tablist" aria-label="Progress sections">' + subs.map((x) => '<button type="button" role="tab" aria-selected="' + (ps === x[0]) + '" class="' + (ps === x[0] ? "on" : "") + '" data-act="psub" data-s="' + x[0] + '">' + x[1] + "</button>").join("") + "</div>";
    if (ps === "overview") h += physiqueCard(Calc.journey(S, t)) + goalHero(Calc.journey(S, t)) + whatNextCard(Calc.journey(S, t)) + rangeSeg + C.tiles + C.stands + C.timeline;
    else if (ps === "trends") h += rangeSeg + C.trend + C.macro + C.meal;
    else if (ps === "photos") h += photosView();
    else h += weekCard() + C.streaks + C.cal;
    return h;
  }

  // the chart for the chosen metric: weight as a line, everything else as bars (weekly averages on long ranges)
  function drawTrend() {
    const box = $("#pChart"), legend = $("#pLegend"); if (!box) return;
    const pr = S.profile, pl = S.plan, end = today(), all = Calc.rangeDays(Calc.weightWindow(ui.range, end, pr.startDate, pr.targetDate).from, end), pickDay = (d) => selectDay(d, false);
    if (ui.pm === "weight") {
      drawWeightChart(box, ui.range, { projection: ui.range === "all", onPick: (pt) => { if (pt.date) selectDay(pt.date, false); } });
      legend.innerHTML = '<i class="k solid"></i> Weight <i class="k dash"></i> Plan' + (ui.range === "all" ? ' <i class="k dash2"></i> At your pace' : ""); return;
    }
    const M = {
      cal: { target: pl.kcal, val: (s) => (s.logged ? s.eaten : null), unit: " kcal", col: (v, tg) => (v === null ? "var(--grid)" : v <= tg ? "var(--good)" : v <= tg * 1.1 ? "var(--warn)" : "var(--over)"), legend: '<i class="k g"></i> On target <i class="k a"></i> Up to 10% over <i class="k r"></i> Over' },
      prot: { target: pl.protein, val: (s) => (s.logged ? s.p : null), unit: " g", col: (v, tg) => (v === null ? "var(--grid)" : v >= 0.9 * tg ? "var(--good)" : "var(--protein)"), legend: '<i class="k g"></i> Goal reached <i class="k pr"></i> Below goal' },
      water: { target: Calc.waterGoalMl(S), val: (s) => s.fluidMl, unit: " ml", col: (v, tg) => (v >= tg ? "var(--water)" : "var(--water-soft)"), legend: '<i class="k w"></i> Goal reached <i class="k ws"></i> Below goal' },
      work: { target: pr.exerciseGoalMin, val: (s) => s.actMin, unit: " min", col: (v, tg) => (v >= tg ? "var(--good)" : v > 0 ? "var(--accent)" : "var(--grid)"), legend: '<i class="k g"></i> Reached your minimum <i class="k ac"></i> Some activity' },
      steps: { target: pr.stepsGoal, val: (s) => s.steps, unit: " steps", col: (v, tg) => (v >= tg ? "var(--good)" : v > 0 ? "var(--accent)" : "var(--grid)"), legend: '<i class="k g"></i> Goal reached <i class="k ac"></i> Some steps' },
    }[ui.pm];
    const size = all.length > 84 ? 7 : 1, groups = []; for (let i = 0; i < all.length; i += size) groups.push(all.slice(i, i + size));
    const bars = groups.map((g) => {
      const vals = g.map((d) => M.val(Calc.daySummary(S, d))).filter((v) => v !== null), v = vals.length ? vals.reduce((a, x) => a + x, 0) / vals.length : null, last = g[g.length - 1];
      return { label: shortDate(g[0]), v: v || 0, color: M.col(v, M.target), date: last, tip: esc(size > 1 ? "Week of " + shortDate(g[0]) + " · avg " : shortDate(g[0]) + " · ") + (v === null ? "nothing logged" : n0(v) + M.unit) };
    });
    Charts.bars(box, { label: PM.find((m) => m[0] === ui.pm)[1] + " per day", target: M.target, fmt: (v) => n0(v), bars, onPick: (i, b) => pickDay(b.date) });
    legend.innerHTML = M.legend + (size > 1 ? " · weekly averages" : "");
  }
  function renderDayDetail() {
    const el = $("#pdDay"); if (!el) return;
    const d = pdate(), t = today(), s = Calc.daySummary(S, d), acts = S.exercise.filter((x) => x.date === d), w = S.weights[d];
    const cell = (l, v, sub) => '<div class="ddc"><span>' + l + "</span><b>" + v + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>";
    el.innerHTML = '<div class="dd-head"><button type="button" data-act="pdStep" data-s="-1" aria-label="Previous day">‹</button><b>' + esc(dayLabel(d, true)) + '</b><button type="button" data-act="pdStep" data-s="1" aria-label="Next day"' + (d >= t ? " disabled" : "") + ">›</button></div>" +
      '<div class="ddg">' + cell("Calories", s.logged ? n0(s.eaten) : "—", "of " + n0(s.budget)) + cell("Protein", s.logged ? n0(s.p) + " g" : "—", "goal " + n0(S.plan.protein) + " g") + cell("Carbs · Fat", s.logged ? n0(s.c) + " · " + n0(s.f) + " g" : "—", "") +
      cell("Water", n0(s.fluidMl) + " ml", "of " + n0(s.waterGoal)) + cell("Steps", s.steps ? n0(s.steps) : "—", "goal " + n0(S.profile.stepsGoal)) + cell("Weight", w != null ? wFmt(w) : "—", "") + "</div>" +
      '<p class="muted">' + (acts.length ? "Workouts: " + acts.map((x) => esc(x.type) + " (" + n0(x.kcal) + " kcal)").join(", ") : "No workouts logged.") + '</p><div class="row-btns"><button type="button" class="btn sm" data-act="openDay" data-d="' + d + '">Open this day</button><button type="button" class="btn sm ghost" data-act="openFood" data-d="' + d + '">Food log</button></div>';
  }
  function selectDay(d, scroll) {
    ui.pd = d; renderDayDetail();
    document.querySelectorAll("#cal .cc").forEach((c) => c.classList.toggle("sel", c.dataset.d === d));
    if (scroll) { const el = $("#pdDay"); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" }); }
  }

  function drawProgress() {
    const { from, end } = rangeInfo(), days = Calc.rangeDays(from, end);
    drawTrend(); renderDayDetail();
    // donuts over logged days in range
    let p = 0, c = 0, f = 0, logged = 0; const meal = { Breakfast: 0, Lunch: 0, Dinner: 0, Snack: 0, Drinks: 0 }; let kc = 0;
    for (const d of days) { const s = Calc.daySummary(S, d); if (!s.logged) continue; logged++; p += s.p; c += s.c; f += s.f; for (const x of s.foods) meal[x.meal] = (meal[x.meal] || 0) + x.kcal; meal.Drinks += s.drinkKcal; kc += s.eaten; }
    const mk = p * 4 + c * 4 + f * 9, per = (g) => (logged ? n0(g / logged) : "0");
    if (!$("#chMacro")) return;
    Charts.donut($("#chMacro"), {
      label: "Calories from protein, carbs and fat", empty: "Log some food to see your protein, carbs and fat split.", center: { title: logged ? n0(kc / logged) : "0", sub: "kcal / day" },
      slices: [
        { label: "Protein", v: p * 4, color: "var(--protein)", text: Math.round((p * 4 / (mk || 1)) * 100) + "% · " + per(p) + " g/day" },
        { label: "Carbs", v: c * 4, color: "var(--carbs)", text: Math.round((c * 4 / (mk || 1)) * 100) + "% · " + per(c) + " g/day" },
        { label: "Fat", v: f * 9, color: "var(--fat)", text: Math.round((f * 9 / (mk || 1)) * 100) + "% · " + per(f) + " g/day" },
      ],
    });
    const mcol = { Breakfast: "var(--m1)", Lunch: "var(--m2)", Dinner: "var(--m3)", Snack: "var(--m4)", Drinks: "var(--water)" };
    Charts.donut($("#chMeal"), { label: "Calories by meal", empty: "Log some food to see calories by meal.", center: { title: n0(kc), sub: "kcal total" }, slices: MEALS.concat("Drinks").map((m) => ({ label: m, v: meal[m], color: mcol[m], text: n0(meal[m]) + " kcal" })) });
  }

  // ---------- Settings ----------
  function trainSettingsCard() {
    const pr = S.profile, ph = pr.physique || {}, pl = S.plan, sex = pr.sex === "female" ? "female" : "male", d = Physique.DIETS.find((x) => x[0] === ph.diet) || ["veg", "Veg"];
    return '<section class="card"><h2>Body goal</h2><div class="kv"><span>Physique</span><b>' + esc(Physique.label(pl.to, sex)) + '</b></div><div class="kv"><span>Goal weight</span><b>' + wFmt(pl.goalKg || pr.goalWeightKg) + '</b></div><div class="kv"><span>Training</span><b>' + (pl.program ? pl.program.trainDays : "") + ' days a week</b></div>' +
      '<label class="lbl">Where I train</label><div class="seg">' + [["gym", "Gym"], ["home", "Home"]].map((o) => '<button type="button" class="' + (ph.where === o[0] ? "on" : "") + '" data-act="buildWhere" data-w="' + o[0] + '">' + o[1] + "</button>").join("") + '</div>' +
      '<label class="lbl">What I eat</label><div class="opt-chips">' + Physique.DIETS.map((x) => '<button type="button" class="opt-chip' + (ph.diet === x[0] ? " on" : "") + '" data-act="physDiet" data-d="' + x[0] + '">' + x[1] + "</button>").join("") + '</div><p class="muted">Diet: ' + esc(d[1]) + '. The meal plan on Today follows it. To pick a different physique, use Change goal or profile above.</p></section>';
  }
  function viewSettings() {
    const pr = S.profile, pl = S.plan;
    let h = goalTypeCard() + '<section class="card"><h2>Your daily plan</h2><div class="tiles four">' + tile("Calories", n0(pl.kcal)) + tile("Protein", n0(pl.protein) + " g") + tile("Carbs", n0(pl.carbs) + " g") + tile("Fat", n0(pl.fat) + " g") + "</div>" +
      (pl.finishDate ? '<div class="kv"><span>Projected goal date</span><b>' + esc(shortDate(pl.finishDate)) + " (" + Math.max(0, Calc.daysBetween(today(), pl.finishDate)) + " days)</b></div>" : "") +
      (pl.workoutKcal ? '<div class="kv"><span>Daily exercise in plan</span><b class="nw">' + n0(pr.exerciseGoalMin) + " min (about " + n0(pl.workoutKcal) + " kcal)</b></div>" : "") +
      '<p class="muted">Goal: ' + wFmt(pr.startWeightKg) + " to " + wFmt(pr.goalWeightKg) + " by " + esc(shortDate(pr.targetDate)) + (pl.manual ? ". Targets set by hand." : ".") + "</p>" +
      '<div class="row-btns"><button class="btn sm" data-act="recalc">Recalculate from latest weight</button><button class="btn sm ghost" data-act="editProfile">Change goal or profile</button><button class="btn sm ghost" data-act="editTargets">Set targets by hand</button></div></section>';
    const cid = Calc.checkInDue(S, today()), last = S.checkIns.slice(-3).reverse();
    h += '<section class="card"><h2>Weekly check-in</h2><div class="kv"><span>Last check-in</span><b>' + (pr.lastCheckIn ? esc(dayLabel(pr.lastCheckIn)) : "Not yet") + '</b></div><div class="kv"><span>Next one</span><b>' + (cid.due ? "Due now" : esc(shortDate(Calc.addDays(pr.lastCheckIn || pr.startDate, 7)))) + "</b></div>" +
      last.map((c) => '<div class="kv"><span>' + esc(shortDate(c.date)) + " · " + (c.applied ? "updated" : "kept") + "</span><b>" + n0(c.kcalBefore) + (c.applied && c.kcalAfter !== c.kcalBefore ? " → " + n0(c.kcalAfter) : "") + " kcal</b></div>").join("") +
      '<p class="muted">Every week, check in to see how it went and re-work your calories and workout minimum from your latest weight. Your journey and history stay as they are.</p><div class="row-btns"><button class="btn sm" data-act="checkIn">Check in now</button></div></section>';
    h += remindersCard();
    h += isBuild() ? trainSettingsCard() : '<section class="card"><h2>Workout plan</h2><div class="kv"><span>Your workouts</span><b>' + esc(prefsLine({ prefs: pr.workoutPrefs })) + '</b></div><div class="kv"><span>Most time a day</span><b>' + n0(pr.workoutCapMin || 45) + ' min</b></div><p class="muted">Your daily minimum is re-worked every day from your weight, your goal date and what you have done so far.</p><div class="row-btns"><button class="btn sm" data-act="editWorkouts">Change workouts</button></div></section>';
    h += '<section class="card"><h2>Daily goals</h2><div class="kv"><span>Daily workout minimum</span><b>' + n0(pr.exerciseGoalMin) + ' min</b></div><div class="kv"><span>Steps</span><b>' + n0(pr.stepsGoal) + '</b></div><div class="kv"><span>Water</span><b>' + n0(Calc.waterGoalMl(S)) + " ml" + (pr.countOtherFluids ? " (incl. other drinks)" : "") + '</b></div><div class="row-btns"><button class="btn sm ghost" data-act="editGoals">Change goals</button></div></section>';
    h += '<section class="card"><h2>My foods and meals</h2><div class="kv"><span>Custom foods</span><b>' + S.myFoods.length + '</b></div><div class="kv"><span>Saved meals</span><b>' + S.savedMeals.length + '</b></div><div class="row-btns"><button class="btn sm ghost" data-act="myFoodsOpen">Manage my foods</button><button class="btn sm ghost" data-act="savedOpen">Saved meals</button></div></section>';
    h += '<section class="card"><h2>Progress photos</h2><div class="kv"><span>Photos on this phone</span><b>' + S.photos.length + '</b></div><label class="lbl">Weekly photo card on Today</label><div class="seg">' + [["on", "On"], ["off", "Off"]].map((o) => '<button class="' + ((o[0] === "off") === !!S.photoOff ? "on" : "") + '" data-act="photoNudgeSet" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + '</div><p class="muted">One photo a week shows change the scale can miss. Photos stay on this phone and are never uploaded.</p><div class="row-btns"><button class="btn sm" data-act="photosOpen">Open photo log</button></div></section>';
    h += backupCards();
    const th = FT.Theme.get();
    h += '<section class="card"><h2>Appearance</h2><div class="seg">' + [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].map((t) => '<button class="' + (th === t[0] ? "on" : "") + '" data-act="setTheme" data-t="' + t[0] + '">' + t[1] + "</button>").join("") + '</div><p class="muted">Auto follows your iPhone setting.</p></section>';
    h += '<section class="card"><h2>Units</h2><div class="seg"><button class="' + (!imperial() ? "on" : "") + '" data-act="units" data-u="metric">kg</button><button class="' + (imperial() ? "on" : "") + '" data-act="units" data-u="imperial">lb</button></div></section>';
    h += '<section class="card"><h2>About the numbers</h2><p class="muted">Calories come from the Mifflin-St Jeor equation and your activity level. Weight change uses about 7,700 kcal per kg. Food values are typical estimates, so portions and recipes will differ. Activity burn uses MET values and your weight. This is general guidance, not medical advice.</p></section>';
    const reset = '<section class="card"><button class="btn danger" data-act="reset">Erase all data on this phone</button></section>';
    h = foldify(h, "set");
    const SHORT = { "goal-type": "Goal", "your-daily-plan": "Plan", "weekly-check-in": "Check-in", reminders: "Reminders", "workout-plan": "Workouts", "daily-goals": "Goals", "my-foods-and-meals": "My foods", "progress-photos": "Photos", backup: "Backup", "automatic-backup": "Auto backup", appearance: "Look", units: "Units", "about-the-numbers": "About" };
    const chips = foldify.found.map((f) => '<button type="button" class="cat' + (ui.jumpK === f.key ? " on" : "") + '" data-act="jumpSet" data-k="' + f.key + '">' + esc(SHORT[f.key.replace(/^set-/, "")] || f.title) + "</button>").join("");
    return '<nav class="jump" aria-label="Jump to a section"><div class="cats">' + chips + "</div></nav>" + h + reset;
  }

  // ---------- Sheets ----------
  function openSheet(title, body, after) {
    closeSheet(true);
    const r = $("#sheet-root");
    r.innerHTML = '<div class="scrim" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="grab"></div><div class="sheet-h"><h2>' + esc(title) + '</h2><button class="icon-btn" data-act="closeSheet" aria-label="Close">Close</button></div><div class="sheet-b">' + body + "</div></div>";
    document.body.classList.add("sheet-open");
    requestAnimationFrame(() => r.classList.add("show"));
    enableDrag(r);
    if (after) after();
  }
  function enableDrag(root) {
    const sheet = root.querySelector(".sheet"); let y0 = null, dy = 0;
    const start = (e) => { if (e.target.closest("button")) return; y0 = e.clientY; dy = 0; sheet.style.transition = "none"; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
    const move = (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = "translateY(" + dy + "px)"; };
    const end = () => { if (y0 === null) return; y0 = null; sheet.style.transition = ""; if (dy > 110) closeSheet(); else sheet.style.transform = ""; };
    root.querySelectorAll(".grab, .sheet-h").forEach((el) => { el.addEventListener("pointerdown", start); el.addEventListener("pointermove", move); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); });
  }
  function closeSheet(quick) {
    if (!quick) ui.swapId = null; const r = $("#sheet-root"); r.classList.remove("show"); r.innerHTML = ""; document.body.classList.remove("sheet-open"); }

  // --- add / edit food ---
  function foodSheet(meal) {
    ui.sheet = { meal, date: ui.date, fcat: "all" };
    const cnt = (c) => FT.FOODS.filter((f) => f.cat === c).length;
    const chips = '<div class="cats" id="fcats"><button type="button" class="cat on" data-act="foodCat" data-c="all">All</button>' + FT.FOOD_CATS.map((c) => '<button type="button" class="cat" data-act="foodCat" data-c="' + c[0] + '">' + esc(c[1]) + " " + cnt(c[0]) + "</button>").join("") + "</div>";
    const body = '<div class="pick-top"><input id="fs" class="search" type="search" placeholder="Search foods, e.g. dal, mango, carrot" autocomplete="off" autocapitalize="off" enterkeyhint="search">' + chips + '</div><div id="fres"></div><button class="btn ghost block" data-act="customFood">Create a custom food</button><button class="btn ghost block" data-act="savedOpen" data-slot="' + esc(meal) + '">Saved meals</button>';
    openSheet("Add to " + meal.toLowerCase(), body, () => { listFoods(""); $("#fs").addEventListener("input", (e) => listFoods(e.target.value)); });
  }
  function listFoods(q) {
    let list, head = "";
    const fcat = ui.sheet && ui.sheet.fcat;
    if (!q.trim() && fcat && fcat !== "all") {
      const items = FT.FOODS.filter((f) => f.cat === fcat).sort((a, b) => a.name.localeCompare(b.name));
      $("#fres").innerHTML = items.map((f) => foodRow(f)).join(""); return;
    }
    if (q.trim()) {
      list = searchFoods(q);
      if (!list.length) { const nm = q.trim().slice(0, 40); $("#fres").innerHTML = '<p class="muted pad">Nothing found for “' + esc(nm) + '”. Try another spelling, or add it yourself.</p><button class="btn block" data-act="customFood" data-name="' + esc(nm) + '">Create “' + esc(nm) + '” as a custom food</button>'; return; }
      $("#fres").innerHTML = list.map((f) => foodRow(f, f.custom ? "My food" : catLabel(f.cat))).join("") + (list.total > list.length ? '<p class="muted pad cut">Showing the best ' + list.length + " of " + list.total + " matches. Type more letters or pick a filter to narrow them down.</p>" : ""); return;
    }
    else {
      const rec = recentFoods(), common = COMMON.map((n) => FT.FOODS.find((f) => f.name === n)).filter(Boolean);
      list = []; const seen = new Set();
      const sec = (t, arr) => { const a = arr.filter((f) => !seen.has(f.name)); a.forEach((f) => seen.add(f.name)); return a.length ? '<h3>' + t + "</h3>" + a.map((f) => foodRow(f)).join("") : ""; };
      $("#fres").innerHTML = sec("My foods", S.myFoods) + sec("Recent", rec) + sec("Common", common);
      return;
    }
    $("#fres").innerHTML = list.map((f) => foodRow(f)).join("");
  }
  // Keep the chosen chip in view when the row of filters is wider than the screen.
  function centerChip(el, instant) {
    const box = el && el.parentElement; if (!box) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollBy({ left: r.left - b.left - (b.width - r.width) / 2, behavior: instant || calm ? "auto" : "smooth" });
  }
  const catLabel = (c) => { const x = FT.FOOD_CATS.find((k) => k[0] === c); return x ? x[1] : ""; };
  // "3 added" counter in the sheet header while adding several things with the + buttons.
  function updateAddedPill() {
    const h = document.querySelector(".sheet-h h2"); if (!h) return;
    const n = (ui.sheet && ui.sheet.added) || 0; let p = h.querySelector(".added-pill");
    if (!n) { if (p) p.remove(); } else { if (!p) { p = document.createElement("span"); p.className = "added-pill"; h.appendChild(p); } p.textContent = n + " added"; p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); }
    const cb = document.querySelector(".sheet-h .icon-btn"); if (cb) cb.textContent = n ? "Done" : "Close";
  }
  function flashAdd(el) { if (!el) return; el.classList.add("done"); el.textContent = "✓"; setTimeout(() => { el.classList.remove("done"); el.textContent = "+"; }, 1000); }
  function foodRow(f, tag) {
    const nm = esc(f.name);
    return '<div class="frow"><button class="item" data-act="pickFood" data-name="' + nm + '"><span class="nm">' + nm + "<small>" + (tag ? esc(tag) + " · " : "") + esc(f.unit) + " · P " + n0(f.p) + " C " + n0(f.c) + " F " + n0(f.f) + "</small></span><b>" + n0(f.kcal) + "</b></button>" +
      (ui.swapId ? "" : '<button type="button" class="qplus" data-act="quickFood" data-name="' + nm + '" aria-label="Add 1 serving of ' + nm + '">+</button>') + "</div>";
  }

  function detailSheet(food, opts) {
    const e = opts.entry;
    ui.sheet = Object.assign({}, ui.sheet, { food, mode: e ? e.mode : "srv", editing: e || null });
    const meal = e ? e.meal : ui.sheet.meal;
    const qty0 = e ? e.qty : 1;
    const body = '<p class="muted">' + esc(food.unit) + " = " + n0(food.kcal) + " kcal · P " + n1(food.p) + " C " + n1(food.c) + " F " + n1(food.f) + "</p>" +
      '<div class="seg"><button id="mSrv" class="' + (ui.sheet.mode === "srv" ? "on" : "") + '" data-act="mode" data-m="srv">Servings</button><button id="mG" class="' + (ui.sheet.mode === "g" ? "on" : "") + '" data-act="mode" data-m="g">Grams</button></div>' +
      '<div class="stepper"><button data-act="step" data-s="-1" aria-label="Less">−</button><input id="qty" type="text" inputmode="decimal" value="' + qty0 + '" aria-label="Quantity"><button data-act="step" data-s="1" aria-label="More">+</button></div><div class="qchips" id="qchips"></div><p id="qlabel" class="muted center"></p>' +
      '<div class="preview" id="prev"></div>' +
      '<label class="lbl">Meal</label><div class="seg" id="mealSeg">' + MEALS.map((m) => '<button class="' + (m === meal ? "on" : "") + '" data-act="mealPick" data-m="' + m + '">' + m + "</button>").join("") + "</div>" +
      foodExtras(food, e) + '<div class="row-btns"><button class="btn block" data-act="saveFood">' + (e ? "Save changes" : "Add to log") + "</button>" + (e ? '<button class="btn danger block" data-act="delFood">Delete</button>' : "") + "</div>";
    openSheet(e ? "Edit entry" : food.name, body, () => { ui.sheet.meal = meal; $("#qty").addEventListener("input", updatePreview); document.querySelectorAll('[id^="adj_"]').forEach((i) => i.addEventListener("input", updatePreview)); updatePreview(); });
  }
  function curQty() { const v = parseFloat(String(val("qty")).replace(",", ".")); return isNaN(v) || v <= 0 ? 0 : v; }
  function updatePreview() {
    const st = ui.sheet, f = adjFood(st.food), q = curQty(), k = st.mode === "g" ? q / (f.g || 100) : q;
    const qc = $("#qchips");
    if (qc) {
      if (qc.dataset.m !== st.mode) { qc.dataset.m = st.mode; qc.innerHTML = (st.mode === "g" ? [50, 100, 150, 200, 250] : [0.5, 1, 1.5, 2, 3]).map((v) => '<button type="button" data-act="qset" data-v="' + v + '">' + (st.mode === "g" ? v + " g" : v === 0.5 ? "½" : v === 1.5 ? "1½" : v) + "</button>").join(""); }
      qc.querySelectorAll("button").forEach((b) => b.classList.toggle("on", Math.abs(parseFloat(b.dataset.v) - q) < 1e-6));
    }
    $("#qlabel").textContent = st.mode === "g" ? "grams (a serving is about " + n0(f.g || 100) + " g)" : "× " + f.unit;
    $("#prev").innerHTML = '<div><b>' + n0(f.kcal * k) + "</b><span>kcal</span></div><div><b>" + n0(f.p * k) + "</b><span>protein g</span></div><div><b>" + n0(f.c * k) + "</b><span>carbs g</span></div><div><b>" + n0(f.f * k) + "</b><span>fat g</span></div>";
  }
  function customSheet(prefill) {
    const body = '<label class="lbl" for="cn">Food name</label><input id="cn" type="text" placeholder="e.g. Mom\'s rajma" autocomplete="off" value="' + esc(prefill || "") + '">' +
      '<div class="two"><div><label class="lbl" for="cu">Serving</label><input id="cu" type="text" placeholder="1 katori" value="1 serving"></div><div><label class="lbl" for="cg">Serving grams</label><input id="cg" type="text" inputmode="decimal" placeholder="optional"></div></div>' +
      '<div class="two"><div><label class="lbl" for="ck">Calories</label><input id="ck" type="text" inputmode="decimal" placeholder="per serving"></div><div><label class="lbl" for="cp">Protein g</label><input id="cp" type="text" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="two"><div><label class="lbl" for="cc">Carbs g</label><input id="cc" type="text" inputmode="decimal" placeholder="0"></div><div><label class="lbl" for="cf">Fat g</label><input id="cf" type="text" inputmode="decimal" placeholder="0"></div></div>' +
      '<label class="chk"><input id="csave" type="checkbox" checked> Save to My foods</label><p id="cerr" class="err" hidden></p><button class="btn block" data-act="customNext">Continue</button>';
    openSheet("Custom food", body, () => { const c = $("#cn"); c.focus(); if (prefill) { const k = $("#ck"); if (k) k.focus(); } });
  }
  function addEntryFromSheet() {
    const st = ui.sheet, q = curQty(), date = val("edate") || st.date, oldDate = st.editing ? st.editing.date : null;
    if (!q) { toast("Enter a quantity above zero."); return; }
    if (date > today()) { toast("Pick today or an earlier day."); return; }
    if (st.editing) {
      const e = S.foods.find((x) => x.id === st.editing.id);
      if (e) { const f = adjFood(st.food); e.per = { kcal: f.kcal, p: f.p, c: f.c, f: f.f }; e.mode = st.mode; e.qty = q; e.meal = st.meal; e.date = date; Store.scaleEntry(e); }
      commit(); closeSheet(); render(); toast(date !== oldDate ? "Moved to " + dayLabel(date) : "Updated");
      return;
    }
    const e = Store.makeEntry({ date, meal: st.meal, food: st.food, mode: st.mode, qty: q });
    S.foods.push(e); commit(); closeSheet(); render();
    toast("Added " + st.food.name + (date !== ui.date ? " to " + dayLabel(date) : ""), () => { S.foods = S.foods.filter((x) => x.id !== e.id); commit(); render(); });
  }

  // ---------- copy days, saved meals, corrections ----------
  const entryLine = (e) => e.name + (e.qty !== 1 || e.mode === "g" ? " (" + qtyText(e) + ")" : "");
  const kcalOf = (list) => list.reduce((a, x) => a + x.kcal, 0);
  const adjFood = (food) => (!$("#adj_k") ? food : Object.assign({}, food, { kcal: num("adj_k") ?? food.kcal, p: num("adj_p") ?? food.p, c: num("adj_c") ?? food.c, f: num("adj_f") ?? food.f }));
  function foodExtras(food, e) {
    const dateIn = '<label class="lbl" for="edate">Date</label><input id="edate" class="date-in" type="date" max="' + today() + '" value="' + esc(e ? e.date : ui.sheet.date) + '">';
    if (!e) return dateIn;
    const f = (id, lab, v) => '<div><label class="lbl" for="' + id + '">' + lab + '</label><input id="' + id + '" type="text" inputmode="decimal" value="' + n1(v) + '"></div>';
    return dateIn + '<div class="row-btns"><button type="button" class="btn sm ghost" data-act="swapFood">Change food</button></div>' +
      '<details class="adj"><summary>Fix the numbers</summary><p class="muted">Per ' + esc(food.unit) + ". Use this when a label or recipe differs from the list.</p>" +
      '<div class="two">' + f("adj_k", "Calories", food.kcal) + f("adj_p", "Protein g", food.p) + '</div><div class="two">' + f("adj_c", "Carbs g", food.c) + f("adj_f", "Fat g", food.f) + "</div></details>";
  }
  function applySwap(food) {
    const e = S.foods.find((x) => x.id === ui.swapId); ui.swapId = null; if (!e) return;
    e.name = food.name; e.unit = food.unit; e.sg = food.g || 100; e.per = { kcal: food.kcal, p: food.p, c: food.c, f: food.f };
    Store.scaleEntry(e); commit(); render(); ACT.editFood({ dataset: { id: e.id } }); toast("Food changed. Check the amount.");
  }

  // copy from another day
  function copyGroups(d) {
    const g = MEALS.map((m) => ({ key: m, label: m, foods: S.foods.filter((x) => x.date === d && x.meal === m), drinks: [] }));
    g.push({ key: "Drinks", label: "Drinks (tea, coffee, juice)", foods: [], drinks: S.drinks.filter((x) => x.date === d && x.kind !== "water") });
    return g.filter((x) => x.foods.length || x.drinks.length);
  }
  function copyOpen() {
    ui.sheet = { copyDate: Calc.addDays(ui.date, -1), target: ui.date };
    openSheet("Copy from another day", '<div class="datebar mini"><button type="button" data-act="cpDay" data-d="-1" aria-label="Earlier day">‹</button><span class="dl" id="cpLabel"></span><button type="button" data-act="cpDay" data-d="1" aria-label="Later day">›</button></div><div id="cpList"></div>', renderCopy);
  }
  function renderCopy() {
    const st = ui.sheet, d = st.copyDate, groups = copyGroups(d);
    $("#cpLabel").textContent = dayLabel(d, true);
    let h;
    if (d === st.target) h = '<p class="muted pad">Pick a different day than the one you are logging.</p>';
    else if (!groups.length) h = '<p class="muted pad">Nothing logged on this day.</p>';
    else h = groups.map((g) => {
      const items = g.foods.map(entryLine).concat(g.drinks.map((x) => x.name + " (" + n1(x.qty) + " × " + x.unit + ")"));
      return '<label class="cp"><input type="checkbox" class="cpk" data-g="' + esc(g.key) + '" checked><span class="nm"><b>' + esc(g.label) + "</b><small>" + esc(items.join(", ")) + "</small></span><b>" + n0(kcalOf(g.foods) + kcalOf(g.drinks)) + "</b></label>";
    }).join("") + '<button class="btn block" data-act="doCopy">Copy to ' + esc(dayLabel(st.target)) + "</button>";
    $("#cpList").innerHTML = h;
  }
  // copy the chosen meal groups (all of them when keys is null) from one day to another, with undo
  function performCopy(fromDate, targetDate, keys) {
    const addedF = [], addedD = [];
    for (const g of copyGroups(fromDate)) {
      if (keys && !keys.includes(g.key)) continue;
      g.foods.forEach((e) => { const c = Store.cloneEntry(e, targetDate); S.foods.push(c); addedF.push(c.id); });
      g.drinks.forEach((e) => { const c = Store.cloneDrink(e, targetDate); S.drinks.push(c); addedD.push(c.id); });
    }
    commit(); closeSheet(); render();
    toast("Copied " + (addedF.length + addedD.length) + " items", () => { S.foods = S.foods.filter((x) => !addedF.includes(x.id)); S.drinks = S.drinks.filter((x) => !addedD.includes(x.id)); commit(); render(); });
  }
  function doCopy() {
    const st = ui.sheet, keys = [...document.querySelectorAll(".cpk:checked")].map((c) => c.dataset.g);
    if (!keys.length) { toast("Tick at least one meal."); return; }
    performCopy(st.copyDate, st.target, keys);
  }
  // Today: a one-tap shortcut when today is still empty and yesterday has meals
  function copyYesterdayCard() {
    const t = today(); if (ui.date !== t || S.foods.some((x) => x.date === t)) return "";
    const y = Calc.addDays(t, -1), g = copyGroups(y); if (!g.length) return "";
    const items = g.reduce((a, x) => a + x.foods.length + x.drinks.length, 0), kcal = g.reduce((a, x) => a + kcalOf(x.foods) + kcalOf(x.drinks), 0);
    return '<section class="card copyy"><div class="meal-h"><h2>Same as yesterday?</h2><span>' + n0(kcal) + ' kcal</span></div><p class="muted">Yesterday you logged ' + items + (items === 1 ? " item" : " items") + '. Add them to today in one tap, or pick which meals.</p><div class="row-btns"><button class="btn sm" data-act="copyAll">Copy all</button><button class="btn sm ghost" data-act="copyOpen">Choose meals</button></div></section>';
  }

  // saved meals
  function saveMealOpen(slot) {
    const items = S.foods.filter((x) => x.date === ui.date && x.meal === slot);
    if (!items.length) { toast("Nothing in " + slot.toLowerCase() + " to save."); return; }
    ui.sheet = { slot };
    openSheet("Save as meal", '<p class="muted">Saves these items so you can add them again in one tap.</p>' + items.map((e) => '<div class="kv"><span>' + esc(entryLine(e)) + "</span><b>" + n0(e.kcal) + "</b></div>").join("") +
      '<label class="lbl" for="smn">Name</label><input id="smn" type="text" value="' + esc("My " + slot.toLowerCase()) + '" maxlength="40" autocomplete="off"><button class="btn block" data-act="saveMealDo">Save meal</button>', () => { const i = $("#smn"); i.focus(); i.select(); });
  }
  function savedOpen(slot) {
    ui.sheet = { slot: slot || null };
    const body = S.savedMeals.length ? S.savedMeals.map((m) => { const t = Store.mealTotals(m); return '<button class="item" data-act="savedPick" data-id="' + m.id + '"><span class="nm">' + esc(m.name) + "<small>" + esc(m.slot) + " · " + m.items.length + " items · P " + n0(t.p) + " C " + n0(t.c) + " F " + n0(t.f) + "</small></span><b>" + n0(t.kcal) + "</b></button>"; }).join("")
      : '<p class="muted pad">No saved meals yet. In the Food tab, tap Save as meal under a meal you eat often.</p>';
    openSheet("Saved meals", body);
  }
  function savedDetail(id) {
    const m = S.savedMeals.find((x) => x.id === id); if (!m) return;
    const slot = (ui.sheet && ui.sheet.slot) || m.slot; ui.sheet = { slot, savedId: id };
    const t = Store.mealTotals(m), es = Store.mealEntries(m, "", slot);
    openSheet(m.name, '<label class="lbl" for="smr">Name</label><input id="smr" type="text" value="' + esc(m.name) + '" maxlength="40" autocomplete="off">' +
      '<div class="spaced">' + es.map((e) => '<div class="kv"><span>' + esc(entryLine(e)) + "</span><b>" + n0(e.kcal) + "</b></div>").join("") + "</div>" +
      '<p class="muted">Total ' + n0(t.kcal) + " kcal · P " + n0(t.p) + " C " + n0(t.c) + " F " + n0(t.f) + '</p><label class="lbl">Add to</label><div class="seg" id="slotSeg">' + MEALS.map((x) => '<button type="button" class="' + (x === slot ? "on" : "") + '" data-act="slotPick" data-m="' + x + '">' + x + "</button>").join("") + "</div>" +
      '<p class="muted">Goes into ' + esc(dayLabel(ui.date).toLowerCase()) + '.</p><div class="row-btns"><button class="btn block" data-act="savedAdd">Add to log</button><button class="btn ghost block" data-act="savedRename">Save new name</button><button class="btn danger block" data-act="savedDelete">Delete this meal</button></div>');
  }

  // my foods
  function myFoodsOpen() {
    const body = S.myFoods.length ? S.myFoods.map((f) => '<button class="item" data-act="myFoodEdit" data-id="' + f.id + '"><span class="nm">' + esc(f.name) + "<small>" + esc(f.unit) + " · P " + n0(f.p) + " C " + n0(f.c) + " F " + n0(f.f) + "</small></span><b>" + n0(f.kcal) + "</b></button>").join("")
      : '<p class="muted pad">No custom foods yet. Create one while adding food and keep Save to My foods ticked.</p>';
    openSheet("My foods", body);
  }
  function myFoodEdit(id) {
    const f = S.myFoods.find((x) => x.id === id); if (!f) return;
    ui.sheet = { myId: id };
    const fld = (i, lab, v, im) => '<div><label class="lbl" for="' + i + '">' + lab + '</label><input id="' + i + '" type="text"' + (im ? ' inputmode="decimal"' : "") + ' value="' + esc(v) + '"></div>';
    openSheet("Edit food", '<p class="muted">Changes apply to new entries. Meals you already logged keep their numbers.</p>' + fld("mf_n", "Name", f.name) + '<div class="two">' + fld("mf_u", "Serving", f.unit) + fld("mf_g", "Serving grams", f.g, true) + '</div><div class="two">' + fld("mf_k", "Calories", f.kcal, true) + fld("mf_p", "Protein g", f.p, true) + '</div><div class="two">' + fld("mf_c", "Carbs g", f.c, true) + fld("mf_f", "Fat g", f.f, true) + '</div><div class="row-btns"><button class="btn block" data-act="myFoodSave">Save changes</button><button class="btn danger block" data-act="myFoodDelete">Delete food</button></div>');
  }

  // --- activity ---
  const UNIT_DEFAULT = { reps: 20, jumps: 100, flights: 10, laps: 8, rounds: 12 };
  const UNIT_STEP = { reps: 5, jumps: 50, flights: 2, laps: 2, rounds: 1 };
  const UNIT_QUICK = { reps: [10, 15, 20, 30, 50], jumps: [50, 100, 200, 300, 500], flights: [5, 10, 15, 20, 30], laps: [4, 8, 12, 16, 20], rounds: [5, 10, 12, 24, 36] };
  const MIN_QUICK = [10, 15, 20, 30, 45, 60];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const actFor = (x) => Calc.ACT_BY_ID[x.aid] || Calc.ACTIVITIES.find((a) => a.name === x.type) || Calc.ACT_BY_ID.other;

  // opts: { cat: start on this filter, focus: open the keyboard on the search box }
  function activityPicker(entry, opts) {
    opts = opts || {};
    ui.sheet = { editing: entry || null, cat: opts.cat || "All" };
    const body = '<div class="pick-top"><input id="as" class="search" type="search" placeholder="Search: chin tucks, bench press, treadmill, yoga" autocomplete="off" autocapitalize="off" enterkeyhint="search">' +
      '<div class="cats" id="acats">' + ["All"].concat(Calc.ACT_GROUPS, Calc.ACT_CATS).map((c) => '<button type="button" class="cat' + (c === ui.sheet.cat ? " on" : "") + '" data-act="actCat" data-c="' + esc(c) + '">' + esc(c) + "</button>").join("") + '</div></div><div id="ares"></div>';
    openSheet("Choose a workout", body, () => {
      listActs(); $("#as").addEventListener("input", listActs);
      centerChip(document.querySelector("#acats .cat.on"), true);
      if (opts.focus) $("#as").focus();
    });
  }
  function actRow(a, kg) {
    const k30 = Calc.workoutCalc(a, kg, { mode: "min", min: 30 }).kcal;
    return '<button class="item" data-act="pickAct" data-id="' + a.id + '"><span class="nm">' + esc(a.name) + "<small>" + esc(a.cat) + " · 30 min is about " + n0(k30) + " kcal" + (a.unit ? " · or log " + a.unit : "") + "</small></span><b>›</b></button>";
  }
  function listActs() {
    const q = val("as").trim(), cat = ui.sheet.cat, kg = Calc.latestWeightKg(S, ui.date);
    const isGroup = Calc.ACT_GROUPS.includes(cat);
    const inCat = (a) => cat === "All" || (isGroup ? Calc.actInGroup(cat, a) : a.cat === cat);
    let h = "";
    if (q) {
      const list = Calc.actSearch(q);
      if (!list.length) { $("#ares").innerHTML = '<p class="muted pad">No match for "' + esc(q) + '". Try one word, like neck, chest, leg, yoga or treadmill.</p>'; return; }
      $("#ares").innerHTML = '<p class="hint">' + list.length + (list.length === 1 ? " workout" : " workouts") + "</p>" + list.map((a) => actRow(a, kg)).join(""); return;
    }
    if (cat === "All" || cat === "Home workouts") {
      const seen = new Set(), rec = [];
      for (const e of S.exercise.slice().reverse()) { const a = actFor(e); if (!seen.has(a.id)) { seen.add(a.id); rec.push(a); } if (rec.length >= 5) break; }
      if (rec.length) h += "<h3>Recent</h3>" + rec.map((a) => actRow(a, kg)).join("");
    }
    const list = Calc.ACTIVITIES.filter(inCat);
    if (cat === "Neck & shoulders") list.sort((x, y) => (y.cat === "Home: neck & posture") - (x.cat === "Home: neck & posture")); // neck moves first
    let last = "";
    for (const a of list) { if (a.cat !== last) { last = a.cat; if (cat === "All" || isGroup) h += "<h3>" + esc(a.cat) + "</h3>"; } h += actRow(a, kg); }
    $("#ares").innerHTML = h;
  }
  function activityDetail(act, entry, preset) {
    const kg = Calc.latestWeightKg(S, ui.date);
    const mode = entry ? (entry.mode === "count" && act.unit ? "count" : "min") : preset ? preset.mode : (act.unit ? "count" : "min");
    ui.sheet = { act, editing: entry || null, kg, mode, intensity: (entry && entry.intensity) || "moderate" };
    const amt = entry ? (mode === "count" ? entry.count : entry.min) : preset ? preset.amount : (mode === "count" ? UNIT_DEFAULT[act.unit] : 30);
    const body = '<p class="muted">' + esc(act.cat) + "</p>" +
      (act.unit ? '<div class="seg"><button type="button" id="mMin" data-act="amode" data-m="min">Minutes</button><button type="button" id="mCnt" data-act="amode" data-m="count">' + cap(act.unit) + "</button></div>" : "") +
      '<div class="stepper"><button type="button" data-act="astep" data-s="-1" aria-label="Less">−</button><input id="aq" type="text" inputmode="decimal" value="' + amt + '" aria-label="Amount"><button type="button" data-act="astep" data-s="1" aria-label="More">+</button></div>' +
      '<p id="aunit" class="muted center"></p><div class="qk" id="aquick"></div>' +
      '<div id="aint"><label class="lbl">Intensity</label><div class="seg" id="intSeg">' + Object.keys(Calc.INTENSITY).map((k) => '<button type="button" data-act="aint" data-i="' + k + '">' + Calc.INTENSITY[k].label + "</button>").join("") + "</div></div>" +
      '<div class="kcal-card"><b id="akcal">0</b><span>kcal burned</span><small id="amins"></small></div>' +
      '<p class="muted">Estimate for ' + wFmt(kg) + ". Steady pace; use Easy if you rest a lot.</p>" +
      '<label class="lbl" for="adate">Date</label><input id="adate" class="date-in" type="date" max="' + today() + '" value="' + esc(entry ? entry.date : ui.date) + '">' +
      '<div class="row-btns"><button class="btn block" data-act="saveAct">' + (entry ? "Save changes" : "Log workout") + "</button>" + (entry ? '<button class="btn danger block" data-act="delAct">Delete</button>' : "") + "</div>";
    openSheet(entry ? "Edit workout" : act.name, body, () => { $("#aq").addEventListener("input", updateAct); refreshAct(); });
  }
  function refreshAct() {
    const st = ui.sheet, a = st.act, cnt = st.mode === "count";
    if ($("#mMin")) { $("#mMin").classList.toggle("on", !cnt); $("#mCnt").classList.toggle("on", cnt); }
    $("#aunit").textContent = cnt ? a.unit + " (a steady pace)" : "minutes";
    $("#aquick").innerHTML = (cnt ? UNIT_QUICK[a.unit] : MIN_QUICK).map((v) => '<button type="button" data-act="aquick" data-v="' + v + '">' + v + "</button>").join("");
    $("#aint").hidden = cnt;
    document.querySelectorAll("#intSeg button").forEach((b) => b.classList.toggle("on", b.dataset.i === st.intensity));
    updateAct();
  }
  function updateAct() {
    const st = ui.sheet, amt = num("aq") || 0;
    const r = Calc.workoutCalc(st.act, st.kg, { mode: st.mode, min: amt, count: amt, intensity: st.intensity });
    const el = $("#akcal"); el.textContent = n0(r.kcal); el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    const sp = st.mode === "count" ? 0 : Calc.activitySteps(st.act, r.min, st.intensity);
    $("#amins").textContent = (st.mode === "count" ? "about " + n0(r.min) + " min of work" : n0(r.min) + " min, " + Calc.INTENSITY[st.intensity].label.toLowerCase()) + (sp ? " · about " + n0(sp) + " steps" : "");
    document.querySelectorAll("#aquick button").forEach((b) => b.classList.toggle("on", +b.dataset.v === amt));
  }
  function simpleNumberSheet(title, label, value, act, extra) {
    openSheet(title, '<label class="lbl" for="nv">' + esc(label) + '</label><input id="nv" type="text" inputmode="decimal" value="' + esc(value) + '">' + (extra || "") + '<button class="btn block" data-act="' + act + '">Save</button>', () => { const el = $("#nv"); el.focus(); el.select(); });
  }

  // ---------- Setup wizard ----------
  const STEPS_LOSE = ["about", "body", "activity", "workouts", "goal"], STEPS_BUILD = ["about", "body", "activity", "physique"];
  // new users (and "Change goal type") start with the goal choice; everyone else goes straight to the questions
  // switching goal type from Settings, Today or Progress asks only what the new goal needs: the person's details are already known
  const stepsOf = (st) => (st.switching ? (st.switching === "build" ? ["physique"] : ["workouts", "goal"]) : (st.withMode ? ["mode"] : []).concat(st.form.mode === "build" ? STEPS_BUILD : STEPS_LOSE));
  const isBuild = () => Physique.isBuild(S);
  const CAP_CHIPS = [20, 30, 45, 60, 90];

  function defaultForm() {
    const pr = S.profile, t = today(), cur = pr ? Calc.latestWeightKg(S, t) : null;
    return {
      units: pr ? pr.units : "metric", sex: pr ? pr.sex : "", age: pr ? pr.age : 30, heightCm: pr ? pr.heightCm : 170,
      weightKg: cur || 70, goalKg: pr ? pr.goalWeightKg : 65, target: pr ? pr.targetDate : (t < "2027-03-20" ? "2027-03-20" : Calc.addDays(t, 84)),
      activity: pr ? pr.activity : "light", prefs: pr && pr.workoutPrefs && pr.workoutPrefs.length ? pr.workoutPrefs.slice() : ["brisk"], capMin: pr && pr.workoutCapMin ? pr.workoutCapMin : 45, steps: pr ? pr.stepsGoal : 8000,
      mode: pr && pr.goalMode === "build" ? "build" : "lose", from: pr && pr.physique ? pr.physique.from : "", to: pr && pr.physique ? pr.physique.to : "athletic", where: pr && pr.physique ? pr.physique.where : "gym", diet: pr && pr.physique ? pr.physique.diet : "veg",
    };
  }
  function planFromForm(f) {
    if (f.mode === "build") {
      const p = Physique.plan({ sex: f.sex || "male", age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, activity: f.activity, to: f.to, where: f.where });
      f.goalKg = p.goalKg; f.target = Calc.addDays(today(), p.days); return p;
    }
    return Calc.buildPlan({ sex: f.sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goalKg: f.goalKg, activity: f.activity, prefs: f.prefs, capMin: f.capMin, days: Calc.daysBetween(today(), f.target) });
  }
  const fmtKg = (f) => (kg) => n1(f.units === "imperial" ? Calc.kgToLb(kg) : kg) + (f.units === "imperial" ? " lb" : " kg");

  // number field config: slider range, step, how the stored value maps to what is shown
  function nfCfg(name, f) {
    const im = f.units === "imperial";
    if (name === "age") return { min: 14, max: 90, step: 1, dec: 0, unit: "years", get: () => f.age, set: (v) => { f.age = v; } };
    if (name === "steps") return { min: 1000, max: 30000, step: 500, dec: 0, unit: "steps a day", get: () => f.steps, set: (v) => { f.steps = v; } };
    if (name === "height") {
      return im ? { min: 48, max: 87, step: 1, dec: 0, unit: "", ro: true, get: () => f.heightCm / 2.54, set: (v) => { f.heightCm = v * 2.54; }, fmt: (v) => Math.floor(Math.round(v) / 12) + " ft " + (Math.round(v) % 12) + " in" }
        : { min: 120, max: 220, step: 1, dec: 0, unit: "cm", get: () => f.heightCm, set: (v) => { f.heightCm = v; } };
    }
    const key = name === "weight" ? "weightKg" : "goalKg";
    return im ? { min: 66, max: 440, step: 1, dec: 0, unit: "lb", get: () => Calc.kgToLb(f[key]), set: (v) => { f[key] = Calc.lbToKg(v); } }
      : { min: 30, max: 200, step: 0.5, dec: 1, unit: "kg", get: () => f[key], set: (v) => { f[key] = v; } };
  }
  const nfShow = (c, v) => (c.fmt ? c.fmt(v) : c.dec ? v.toFixed(c.dec) : String(Math.round(v)));
  function numField(name, label, f) {
    const c = nfCfg(name, f), v = Calc.clamp(c.get(), c.min, c.max);
    return '<div class="nf" data-name="' + name + '"><label class="lbl" for="nf_' + name + '">' + esc(label) + '</label><div class="nf-row">' +
      '<button type="button" class="nf-btn" data-act="nfStep" data-name="' + name + '" data-s="-1" aria-label="Decrease ' + esc(label) + '">−</button>' +
      '<div class="nf-val"><input id="nf_' + name + '" class="nf-input" data-nf="' + name + '" type="text" inputmode="decimal" value="' + nfShow(c, v) + '"' + (c.ro ? " readonly" : "") + ' aria-label="' + esc(label) + '"><span class="nf-unit">' + esc(c.unit) + "</span></div>" +
      '<button type="button" class="nf-btn" data-act="nfStep" data-name="' + name + '" data-s="1" aria-label="Increase ' + esc(label) + '">+</button></div>' +
      '<input class="nf-range" data-nf="' + name + '" type="range" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + v + '" style="--p:' + (((v - c.min) / (c.max - c.min)) * 100).toFixed(1) + '%" aria-label="' + esc(label) + ' slider"></div>';
  }
  const fillRange = (r) => r.style.setProperty("--p", (((r.value - r.min) / (r.max - r.min)) * 100).toFixed(1) + "%");
  function onNF(el) {
    const st = ui.setup; if (!st) return;
    const name = el.dataset.nf, f = st.form, c = nfCfg(name, f), range = el.type === "range";
    const v = parseFloat(String(el.value).replace(",", "."));
    if (isNaN(v)) return;
    if (!range && (v < c.min || v > c.max)) { el.classList.add("bad"); return; }
    el.classList.remove("bad");
    c.set(Calc.clamp(v, c.min, c.max));
    if (range) fillRange(el);
    syncNF(name, range ? "text" : "range"); refreshLive();
  }
  function syncNF(name, which) {
    const f = ui.setup.form, c = nfCfg(name, f), v = Calc.clamp(c.get(), c.min, c.max), box = document.querySelector('.nf[data-name="' + name + '"]');
    if (!box) return;
    if (which === "text") box.querySelector(".nf-input").value = nfShow(c, v); else { const r = box.querySelector(".nf-range"); r.value = v; fillRange(r); }
  }

  // live feedback boxes
  const bmiClass = (b) => (b < 18.5 ? ["Underweight", "over"] : b < 25 ? ["Healthy", "ok"] : b < 30 ? ["Overweight", "warn"] : ["Obese", "over"]);
  function bmiBox(f, kg) {
    const b = Calc.bmi(kg, f.heightCm), cat = bmiClass(b), W = fmtKg(f), hi = Math.floor(24.9 * Math.pow(f.heightCm / 100, 2) * 10) / 10;
    return '<span class="pill ' + cat[1] + '">BMI ' + b.toFixed(1) + " · " + cat[0] + '</span><p class="muted">Healthy weight for your height: ' + W(Calc.minGoalKg(f.heightCm)) + " to " + W(hi) + ".</p>";
  }
  function prefCount(f) {
    const n = f.prefs.length;
    if (!n) return '<p class="err">Pick at least one workout.</p>';
    const avgMet = f.prefs.reduce((a, id) => a + Calc.ACT_BY_ID[id].met, 0) / n;
    return '<span class="pill ok">' + n + " picked</span><p class=\"muted\">" + esc(prefsLine(f)) + ".</p>" + (avgMet < 4 ? '<p class="note">These burn little per minute. Add a walk, jog or cycle to reach your goal in less time.</p>' : "");
  }
  function goalLive(f) {
    const W = fmtKg(f), days = Calc.daysBetween(today(), f.target), diff = f.weightKg - f.goalKg;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.target) || days < 7) return '<p class="err">Pick a date at least a week from today.</p>';
    const p = planFromForm(f), problems = Calc.goalProblems({ age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goalKg: f.goalKg }, W);
    const head = p.goal === "maintain" ? "Stay at " + W(f.goalKg) : (p.goal === "lose" ? "Lose " : "Gain ") + W(Math.abs(diff));
    let h = '<div class="gl-head"><b>' + head + "</b>";
    if (p.goal !== "maintain") {
      const rate = Math.abs(diff) / (days / 7), pct = (rate / f.weightKg) * 100;
      const lvl = pct <= 0.5 ? ["Gentle pace", "ok"] : pct <= 0.75 ? ["Steady pace", "ok"] : pct <= 1 ? ["Fast pace", "warn"] : ["Too fast", "over"];
      h += '<span class="pill ' + lvl[1] + '">' + lvl[0] + "</span></div>" +
        '<p class="muted">You would need ' + W(rate) + ' a week over ' + Math.round(days / 7) + ' weeks.</p><div class="pace" aria-hidden="true"><i style="left:' + Math.min(100, (pct / 1.25) * 100).toFixed(0) + '%"></i></div><div class="pace-l"><span>Gentle</span><span>Steady</span><span>Fast</span><span>Too fast</span></div>';
    } else h += "</div>";
    h += '<p class="gl-kcal">About <b>' + n0(p.kcal) + "</b> kcal a day" + (p.finishDays ? ", reaching it around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b>" : "") + ".</p>";
    h += '<p class="gl-kcal">Daily workout: <b>' + n0(p.workout.minutes) + " min</b> from your picks, about " + n0(p.workout.kcal) + " kcal.</p>";
    if (p.workout.short) h += '<p class="note">Your date needs more exercise than your ' + n0(f.capMin) + " min limit, so the finish moves later. Raise your time limit or pick a later date.</p>";
    if (p.goal === "lose" && p.capped) h += '<p class="note">That date is faster than a safe pace, so the plan uses the safe limit and finishes a bit later.</p>';
    problems.forEach((m) => { h += '<p class="err">' + esc(m) + "</p>"; });
    return h;
  }
  function dateChips(f) {
    const t = today(), opts = [4, 8, 12, 16].map((w) => ({ label: w + " weeks", d: Calc.addDays(t, w * 7) }));
    const dflt = t < "2027-03-20" ? "2027-03-20" : null;
    if (dflt && !opts.some((o) => o.d === dflt)) opts.push({ label: shortDate(dflt), d: dflt });
    return opts.map((o) => '<button type="button" class="opt-chip' + (f.target === o.d ? " on" : "") + '" data-act="setDate" data-d="' + o.d + '">' + esc(o.label) + "</button>").join("");
  }
  function refreshLive() {
    const st = ui.setup; if (!st) return; const f = st.form;
    const set = (id, html) => { const el = $("#" + id); if (el) el.innerHTML = html; };
    set("bmiBox", bmiBox(f, f.weightKg)); set("goalBmi", bmiBox(f, f.goalKg)); set("prefCount", prefCount(f)); document.querySelectorAll(".grp .cnt").forEach((c) => { const list = Calc.ACTIVITIES.filter((a) => a.cat === c.dataset.cat), n = list.filter((a) => f.prefs.includes(a.id)).length; c.textContent = n ? n + " picked" : list.length; c.classList.toggle("has", n > 0); });  set("goalLive", goalLive(f)); set("dateChips", dateChips(f)); refreshPhys();
  }

  // steps
  const stepHead = (title, sub) => "<h1>" + title + '</h1><p class="muted lead">' + sub + "</p>";
  function unitSeg(f) {
    return '<div class="seg"><button type="button" class="' + (f.units !== "imperial" ? "on" : "") + '" data-act="setUnits" data-u="metric">Metric (kg, cm)</button><button type="button" class="' + (f.units === "imperial" ? "on" : "") + '" data-act="setUnits" data-u="imperial">Imperial (lb, ft)</button></div>';
  }
  function stepAbout(f) {
    return stepHead("About you", "Your body uses a different amount of energy depending on sex and age. This stays on your phone.") +
      '<label class="lbl">Sex</label><div class="opts"><button type="button" class="opt' + (f.sex === "male" ? " on" : "") + '" data-act="setSex" data-s="male"><b>Male</b><small>Used in the calorie formula</small></button><button type="button" class="opt' + (f.sex === "female" ? " on" : "") + '" data-act="setSex" data-s="female"><b>Female</b><small>Used in the calorie formula</small></button></div>' +
      numField("age", "Age", f);
  }
  function stepBody(f) {
    return stepHead("Your body", "Slide, tap plus and minus, or type a number.") + unitSeg(f) + numField("height", "Height", f) + numField("weight", "Current weight", f) + '<div id="bmiBox" class="live"></div>';
  }
  function stepActivity(f) {
    const keys = Object.keys(Calc.ACTIVITY);
    return stepHead("Your day", "How active is a normal day when you are not working out? You will pick workouts next.") +
      '<label class="lbl">A normal day</label><div class="lvls">' + keys.map((k, i) => '<button type="button" class="lvl' + (f.activity === k ? " on" : "") + '" data-act="setLevel" data-k="' + k + '"><span class="meter" aria-hidden="true">' + keys.map((_, j) => '<i class="' + (j <= i ? "f" : "") + '"></i>').join("") + '</span><span class="nm"><b>' + Calc.ACTIVITY[k].label + "</b><small>" + Calc.ACTIVITY[k].hint + "</small></span></button>").join("") + "</div>" +
      numField("steps", "Daily steps goal", f);
  }
  function stepWorkouts(f) {
    const sel = new Set(f.prefs), chip = (a) => '<button type="button" class="opt-chip pref' + (sel.has(a.id) ? " on" : "") + '" data-act="togglePref" data-id="' + a.id + '">' + esc(a.name) + "</button>";
    const popular = Calc.POPULAR_PREFS.map((id) => Calc.ACT_BY_ID[id]).filter(Boolean);
    const groups = Calc.ACT_CATS.filter((c) => c !== "Water").map((c) => { const list = Calc.ACTIVITIES.filter((a) => a.cat === c), n = list.filter((a) => sel.has(a.id)).length;
      return '<details class="grp"' + (c === "Home: legs & glutes" ? " open" : "") + "><summary><span>" + esc(c) + '</span><span class="cnt' + (n ? " has" : "") + '" data-cat="' + esc(c) + '">' + (n ? n + " picked" : list.length) + '</span></summary><div class="opt-chips">' + list.map(chip).join("") + "</div></details>"; }).join("");
    return stepHead("Your workouts", "Pick everything you are happy to do. Your daily minimum is built from these, so choose what you will really enjoy.") + '<div id="prefCount" class="live"></div><label class="lbl">Popular</label><div class="opt-chips">' + popular.map(chip).join("") + "</div>" + groups +
      '<label class="lbl">Most time I can give on a day</label><div class="opt-chips" id="capChips">' + CAP_CHIPS.map((m) => '<button type="button" class="opt-chip' + (f.capMin === m ? " on" : "") + '" data-act="setCap" data-m="' + m + '">' + m + " min</button>").join("") + "</div>";
  }
  function stepGoal(f) {
    return stepHead("Your goal", "Pick the weight you want and when. I will check the pace is safe.") +
      numField("goal", "Goal weight", f) + '<div id="goalBmi" class="live"></div>' +
      '<label class="lbl">Reach it by</label><div class="opt-chips" id="dateChips"></div><input id="su_t" class="date-in" type="date" value="' + esc(f.target) + '" min="' + Calc.addDays(today(), 7) + '" aria-label="Target date">' +
      '<div id="goalLive" class="card gl"></div>';
  }
  function stepMode(f) {
    const card = (m, ic, t, sub) => '<button type="button" class="mode-card' + (f.mode === m ? " on" : "") + '" data-act="setMode" data-m="' + m + '"><span class="mode-ic" aria-hidden="true">' + ic + '</span><span class="mode-tx"><b>' + t + "</b><small>" + sub + '</small></span><span class="mode-radio" aria-hidden="true"></span></button>';
    return stepHead("What do you want to do?", "Pick one. You can change it later in Settings.") + '<div class="modes">' +
      card("lose", "🔥", "Lose weight", "Set a goal weight and a date. You get daily calories, macros and a daily exercise minimum.") +
      card("build", "💪", "Build my body", "Choose the physique you want. You get a calorie surplus, a meal plan and a weekly training plan.") + "</div>" +
      '<p class="mode-foot">You can switch between them any time in Settings.</p>';
  }
  const physImg = (key, sex, cls) => { const fem = sex === "female"; return '<img class="' + (cls || "") + '" src="img/physique/' + (fem ? "female-" : "male-") + key + '.webp" alt="' + esc(Physique.label(key, sex) + " physique") + '" width="360" height="720" decoding="async">'; };
  const physDots = (n) => '<span class="dots" aria-label="Difficulty ' + n + ' of 5">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= n ? "f" : "") + '"></i>').join("") + "</span>";
  function stepPhysique(f) {
    const sw = ui.setup && ui.setup.switching === "build";
    const hh = f.units === "imperial" ? Math.floor(Math.round(f.heightCm / 2.54) / 12) + " ft " + (Math.round(f.heightCm / 2.54) % 12) + " in" : n0(f.heightCm) + " cm";
    const det = sw ? '<div class="det"><div><small class="muted">Using your details</small><b>' + (f.sex === "female" ? "Female" : "Male") + " · " + f.age + " · " + hh + " · " + fmtKg(f)(f.weightKg) + '</b><small class="muted">Latest weigh-in · ' + esc((Calc.ACTIVITY[f.activity] || Calc.ACTIVITY.light).label.toLowerCase()) + '</small></div><button type="button" class="link tiny" data-act="switchEdit">Edit</button></div>' : "";
    return stepHead("Your body goal", "Pick where you are now and the body you want. I will work out the food and the training.") + det +
      '<label class="lbl">Closest to how I look today</label><div class="phys-from" id="physFrom"></div>' +
      '<label class="lbl">The body I want</label><div id="physTo"></div>' +
      '<label class="lbl">Where I train</label><div class="seg" id="physWhere"></div>' +
      '<label class="lbl">What I eat</label><div class="opt-chips" id="dietChips"></div>' +
      '<p class="muted">General guidance, not medical advice. Results depend on sleep, consistency and genetics.</p>';
  }
  function refreshPhys() {
    const st = ui.setup; if (!st || st.step !== "physique") return; const f = st.form, sex = f.sex || "male", set = (id, html) => { const el = $("#" + id); if (el) el.innerHTML = html; };
    if (!f.from) f.from = Physique.guessFrom(sex, f.heightCm, f.weightKg);
    const opts = Physique.targetsFor(f.age); if (!opts.some((o) => o.key === f.to)) f.to = opts[Math.min(1, opts.length - 1)].key;
    const thumb = (k) => '<button type="button" class="pf' + (f.from === k ? " on" : "") + '" data-act="setFrom" data-k="' + k + '" aria-pressed="' + (f.from === k) + '"><span class="studio">' + physImg(k, sex) + "</span><b>" + esc(Physique.label(k, sex)) + "</b></button>";
    set("physFrom", Physique.fromGroups(sex === "female" ? "female" : "male").map((g) => '<div class="pf-group"><h4>' + esc(g.title) + '</h4><div class="pf-row' + (g.keys.length > 4 ? " scroll" : "") + '">' + g.keys.map(thumb).join("") + "</div></div>").join(""));
    const on = $("#physFrom .pf.on"); if (on && on.parentElement.classList.contains("scroll")) { const row = on.parentElement; row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2); }
    const p = Physique.plan({ sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, activity: f.activity, to: f.to, where: f.where }), ph = Physique.byKey(f.to), W = fmtKg(f);
    const time = p.buildMode === "recomp" ? "about " + p.months + " months" : p.months >= 12 ? (Math.round((p.months / 12) * 10) / 10) + " years" : p.months + " months";
    const effort = ["", "Very light", "Light", "Moderate", "Hard", "Very hard"][ph.level] || "";
    set("physTo", '<div class="chips-h" role="group" aria-label="The body I want">' + opts.map((o) => '<button type="button" class="pch' + (o.key === f.to ? " on" : "") + '" data-act="setTo" data-k="' + o.key + '" aria-pressed="' + (o.key === f.to) + '">' + esc(o.label[sex]) + "</button>").join("") + "</div>" +
      '<div class="phys-to"><div class="studio tall">' + physImg(f.to, sex) + '</div><div class="phys-info"><p class="phys-name">' + esc(ph.label[sex]) + '</p><p class="phys-blurb">' + esc(ph.blurb) + '</p><div class="phys-effort"><span>Effort</span>' + physDots(ph.level) + "<b>" + effort + "</b></div></div></div>" +
      '<div class="phys-grid"><div class="pstat"><small>Goal weight</small><b>' + W(p.goalKg) + '</b></div><div class="pstat"><small>Time</small><b>' + time + '</b></div><div class="pstat"><small>Body fat</small><b>about ' + Math.round(ph.bf[sex] * 100) + '%</b></div><div class="pstat"><small>Training</small><b>' + p.program.trainDays + ' days a week</b></div></div>' +
      p.notes.map((n) => '<p class="phys-note">' + esc(n) + "</p>").join("") + (f.age < 18 ? '<p class="phys-note">Under 18, the biggest two physiques are hidden. Talk to a coach or doctor before heavy lifting.</p>' : ""));
    set("physWhere", [["gym", "Gym"], ["home", "Home"]].map((o) => '<button type="button" class="' + (f.where === o[0] ? "on" : "") + '" data-act="setWhere" data-w="' + o[0] + '">' + o[1] + "</button>").join(""));
    set("dietChips", Physique.DIETS.map((d) => '<button type="button" class="opt-chip' + (f.diet === d[0] ? " on" : "") + '" data-act="setDiet" data-d="' + d[0] + '">' + d[1] + "</button>").join(""));
  }
  function renderWelcome() {
    const feat = (k, t, s) => '<li><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">' + ICON[k] + "</svg><span><b>" + t + "</b><small>" + s + "</small></span></li>";
    return '<div class="welcome enter"><img class="logo" src="icons/icon-192.png" width="88" height="88" alt=""><h1>Fitness Tracker</h1><p class="lead">Set your goal and get daily calories, protein, carbs and fat. Then log meals, drinks and workouts in a few taps.</p>' +
      '<ul class="feats">' + feat("food", "Indian foods, fruits and vegetables", "About " + Math.floor(FT.FOODS.length / 10) * 10 + " foods, snacks and sweets, counted for you") + feat("drinks", "Water, tea, coffee and juice", "Calories and caffeine included") + feat("move", Calc.ACTIVITIES.length + " workouts", "Home, gym and outdoor, by minutes or reps") + feat("progress", "Charts and Excel backup", "Your data stays on this phone") + "</ul>" +
      '<button class="btn block" data-act="begin">Get started</button><button class="link center" data-act="importPick">I already have a backup</button><input type="file" id="importFile" accept="' + IMPORT_ACCEPT + '" hidden><p class="muted center fine">Takes about a minute.</p></div>';
  }
  function renderSetup() {
    const st = ui.setup;
    if (st.step === "welcome") return renderWelcome();
    if (st.step === "plan") return renderPlan(st);
    const f = st.form, L = stepsOf(st), i = L.indexOf(st.step), edit = !!S.profile, total = L.length + (st.switching ? 1 : 0);
    const body = { mode: stepMode, about: stepAbout, body: stepBody, activity: stepActivity, workouts: stepWorkouts, goal: stepGoal, physique: stepPhysique }[st.step](f), cls = st.dir ? " slide-" + st.dir : "";
    st.dir = null;
    return '<div class="wiz"><div class="wiz-head"><button type="button" class="icon-btn" data-act="' + (i === 0 ? (edit ? "cancelSetup" : "toWelcome") : "back") + '" aria-label="' + (i === 0 && edit ? "Cancel" : "Back") + '">' + (i === 0 && edit ? "Cancel" : "‹") + "</button>" +
      '<div class="wiz-progress" role="progressbar" aria-valuemin="1" aria-valuemax="' + total + '" aria-valuenow="' + (i + 1) + '" aria-label="Step ' + (i + 1) + " of " + total + '"><i style="width:' + ((i + 1) / total) * 100 + '%"></i></div><span class="wiz-step">' + (i + 1) + " / " + total + "</span></div>" +
      '<div class="wiz-body' + cls + '">' + body + '</div><div class="wiz-foot"><p id="wizErr" class="err" hidden></p><button type="button" class="btn block" data-act="next">' + (i === L.length - 1 ? (f.mode === "build" ? "See my plan" : "Build my plan") : "Continue") + "</button></div></div>";
  }
  // what changes when someone switches goal type: the old plan and the new one side by side
  function switchCompare(st) {
    const f = st.form, p = st.plan, pr = S.profile, pl = S.plan, cur = Calc.latestWeightKg(S, today()), W = (kg) => n1(wDisp(kg)) + " " + wUnit();
    const goalOf = (b, mode, goalKg, gap) => (b ? (mode === "gain" ? "Gain " + W(gap) : mode === "cut" ? "Lose fat, then build" : "Hold and build") : goalKg === null ? "" : (gap < -0.05 ? "Gain " + W(-gap) : gap > 0.05 ? "Lose " + W(gap) : "Hold " + W(goalKg)));
    const oldGoal = isBuild() ? goalOf(true, pl.buildMode, null, (pl.goalKg || pr.goalWeightKg) - cur) : goalOf(false, null, pr.goalWeightKg, cur - pr.goalWeightKg);
    const newGoal = p.mode === "build" ? goalOf(true, p.buildMode, null, p.goalKg - cur) : goalOf(false, null, f.goalKg, f.weightKg - f.goalKg);
    const ex = (plan) => (plan.mode === "build" ? (plan.program ? plan.program.trainDays : "") + " training days" : n0(plan.workout ? plan.workout.minutes : 0) + " min a day");
    const row = (l, a, b) => '<div class="kv"><span>' + l + "</span><b>" + esc(a) + " → " + esc(b) + "</b></div>";
    return '<section class="card"><h2>Compared with your current plan</h2>' + row("Goal", oldGoal, newGoal) + row("Calories", n0(pl.kcal), n0(p.kcal)) + row("Protein", n0(pl.protein) + " g", n0(p.protein) + " g") + row("Exercise", ex(pl), ex(p)) + "</section>";
  }
  function renderBuildPlan(st) {
    const f = st.form, p = st.plan, W = fmtKg(f), sex = f.sex || "male", ph = Physique.byKey(p.to), prog = Physique.program(p.to, f.where, sex), L = stepsOf(st);
    const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], sgn = p.surplus >= 0 ? "+" : "−";
    const week = '<div class="days7">' + prog.days.map((d) => '<div class="d7 ' + d.kind + '"><b>' + dow[d.dow][0] + "</b><small>" + esc(d.kind === "off" ? "Rest" : d.name.split(" ")[0]) + "</small></div>").join("") + "</div>";
    const road = p.buildMode === "recomp" ? "" : '<div class="tl" aria-hidden="false">' + [{ kg: f.weightKg, m: 0 }].concat(p.milestones.map((m) => ({ kg: m.kg, m: m.month }))).map((m, i) => '<div class="' + (i === 0 ? "now" : "") + '"><i></i><b>' + n1(wDisp(m.kg)) + "</b>" + (i === 0 ? "Now" : "Mo " + m.m) + "</div>").join("") + "</div>";
    const how = "<li>Your body burns about <b>" + n0(p.bmr) + "</b> kcal at rest and about <b>" + n0(p.maintenance) + "</b> kcal on a normal day with your training.</li>" +
      (p.buildMode === "gain" ? "<li>You eat about <b>" + n0(p.surplus) + "</b> kcal above that, a slow surplus that builds muscle with little extra fat.</li>" : p.buildMode === "cut" ? "<li>You eat about <b>" + n0(-p.surplus) + "</b> kcal below that to lose fat first, with extra protein to keep your muscle.</li>" : "<li>You eat close to what you burn, and slowly build muscle while your weight holds steady.</li>") +
      "<li>Protein is about " + n1(p.protein / f.weightKg) + " g per kg, fat about 25% of calories, and carbs fill the rest.</li>" +
      "<li>Every week the check-in looks at your scale and moves calories by 150 when your weight is off the planned pace.</li>";
    return '<div class="wiz"><div class="wiz-head"><button type="button" class="icon-btn" data-act="back" aria-label="Back">‹</button><div class="wiz-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="Setup complete"><i style="width:100%"></i></div><span class="wiz-step">Done</span></div>' +
      '<div class="wiz-body slide-fwd"><h1>Your ' + esc(ph.label[sex]) + ' plan</h1><p class="muted lead">Here is what to eat and how to train. You can change anything later in Settings.</p>' +
      '<section class="card plan build-hero"><div class="bh-fig studio">' + physImg(p.to, sex) + '</div><div class="bh-tx"><small>Eat every day</small><div class="plan-kcal"><b class="cu" data-to="' + p.kcal + '">' + n0(p.kcal) + "</b><span>calories</span></div><p class=\"muted\">" + (p.buildMode === "recomp" ? "About what you burn" : sgn + n0(Math.abs(p.surplus)) + " kcal " + (p.surplus >= 0 ? "above" : "below") + " your " + n0(p.maintenance) + " kcal maintenance") + "</p></div></section>" +
      (st.switching ? switchCompare(st) : "") + '<section class="card"><h2>Daily macros</h2><div id="planDonut"></div></section>' +
      (p.buildMode === "recomp" ? "" : '<section class="card"><h2>Your road to ' + W(p.goalKg) + '</h2><div id="planLine"></div>' + road + '<p class="finish">About <b>' + p.months + (p.months === 1 ? " month" : " months") + "</b> at a steady pace (by " + esc(shortDate(f.target)) + ").</p></section>") +
      '<section class="card"><h2>Your training week</h2>' + week + '<p class="muted">' + prog.trainDays + " training days, about " + n0(prog.weeklyMin) + " minutes a week, at the " + (f.where === "home" ? "home (bodyweight and a backpack)" : "gym") + ". Exercises for every day are on the Activity tab.</p></section>" +
      '<section class="card"><h2>Your meals</h2><p class="muted">A daily menu from the Indian food list (' + esc((Physique.DIETS.find((d) => d[0] === f.diet) || ["", "Veg"])[1]) + "), scaled to " + n0(p.kcal) + ' kcal and about ' + n0(p.protein) + " g protein. It shows on the Today tab.</p></section>" +
      '<section class="card"><details><summary>How this is worked out</summary><ul class="how">' + how + "</ul></details>" + p.notes.map((w) => '<p class="note">' + esc(w) + "</p>").join("") + '<p class="muted">General guidance, not medical advice. Talk to a doctor before big changes, especially with a health condition.</p></section></div>' +
      '<div class="wiz-foot"><button type="button" class="btn block" data-act="startTracking">' + (st.switching ? "Switch to this plan" : S.profile ? "Save this plan" : "Start this plan") + "</button></div></div>";
  }
  function renderPlan(st) {
    if (st.form.mode === "build") return renderBuildPlan(st);
    const f = st.form, p = st.plan, W = fmtKg(f), warns = [];
    if (p.goal === "lose" && p.capped) warns.push("Reaching " + W(f.goalKg) + " by " + shortDate(f.target) + " would need a bigger daily deficit than is safe, so your calories are held at the safe limit and moving this date earlier will not change them. At this pace you would get there around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b>.");
    if (p.workout.short) warns.push("Your date needs more exercise than the " + n0(f.capMin) + " minutes a day you can give, so the finish is later. Go back to raise your time limit or pick a later date.");
    if (p.floored) warns.push("Your calories are held at a minimum of " + n0(p.kcal) + " a day. Going lower is not recommended without a doctor.");
    if (p.goal === "gain" && p.capped) warns.push("Gaining that fast would mostly add fat. The plan uses a steady surplus instead, finishing around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b>.");
    const how = "<li>Your body burns about <b>" + n0(p.bmr) + "</b> kcal at rest and about <b>" + n0(p.tdee) + "</b> kcal a day with your activity.</li>" +
      (p.goal === "maintain" ? "<li>You are at your goal weight, so the plan matches what you burn.</li>" : "<li>Going from " + W(f.weightKg) + " to " + W(f.goalKg) + " by " + esc(shortDate(f.target)) + " means " + (p.goal === "lose" ? "eating about <b>" + n0(Math.abs(p.deficit)) + "</b> kcal less than you burn" : "eating about <b>" + n0(Math.abs(p.deficit)) + "</b> kcal more than you burn") + ", roughly " + n1(Math.abs(f.units === "imperial" ? Calc.kgToLb(p.weeklyKg) : p.weeklyKg)) + (f.units === "imperial" ? " lb" : " kg") + " a week.</li>") +
      "<li>Your daily minimum is <b>" + n0(p.workout.minutes) + " min</b> of the workouts you picked, about <b>" + n0(p.workout.kcal) + "</b> kcal. It is already counted in your calories, and the app re-works it every day from what you do.</li>" +
      "<li>Protein is set near 1.8 g per kg of body weight, fat at about 27% of calories, and carbs fill the rest.</li>";
    const finish = p.finishDays ? '<p class="finish">Projected to reach ' + W(f.goalKg) + " around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b> (" + p.finishDays + " days)</p>" : "";
    return '<div class="wiz"><div class="wiz-head"><button type="button" class="icon-btn" data-act="back" aria-label="Back">‹</button><div class="wiz-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="Setup complete"><i style="width:100%"></i></div><span class="wiz-step">Done</span></div>' +
      '<div class="wiz-body slide-fwd"><h1>Your plan is ready</h1><p class="muted lead">Here is what to eat each day. You can change anything later in Settings.</p>' +
      '<section class="card plan"><div class="plan-kcal"><b class="cu" data-to="' + p.kcal + '">' + n0(p.kcal) + "</b><span>calories a day</span></div><div id=\"planDonut\"></div></section>" + (st.switching ? switchCompare(st) : "") +
      (function () { const its = Calc.workoutItems(p.workout.prefs, p.workout.minutes, f.weightKg); return '<section class="card"><h2>Your daily minimum workout</h2><div class="wk-total"><b class="cu" data-to="' + p.workout.minutes + '">' + p.workout.minutes + "</b><span>min a day</span></div>" + its.map((it) => '<div class="kv"><span>' + esc(it.name) + "</span><b>" + (it.unit ? n0(it.reps) + " " + it.unit + (it.sets > 1 ? " (" + it.sets + " × " + it.perSet + ")" : "") : n0(it.minutes) + " min") + "</b></div>").join("") + '<p class="muted">Do these, or anything else that adds up to about ' + n0(its.reduce((a, x) => a + x.kcal, 0)) + " kcal. Extra effort brings your finish date closer.</p></section>"; })() +
      (p.goal !== "maintain" ? '<section class="card"><h2>Your path</h2><div id="planLine"></div>' + finish + "</section>" : '<section class="card"><p class="finish">You are already at your goal weight. This plan helps you stay there.</p></section>') +
      '<section class="card"><details><summary>How this is worked out</summary><ul class="how">' + how + "</ul></details>" + warns.map((w) => '<p class="note">' + w + "</p>").join("") + '<p class="muted">General guidance, not medical advice. Talk to a doctor before big changes, especially with a health condition.</p></section></div>' +
      '<div class="wiz-foot"><button type="button" class="btn block" data-act="startTracking">' + (st.switching ? "Switch to this plan" : S.profile ? "Save this plan" : "Start tracking") + "</button>" +
      (p.capped && p.finishDays && p.goal !== "maintain" ? '<button type="button" class="btn ghost block" data-act="useRealistic">Use ' + esc(shortDate(Calc.addDays(today(), p.finishDays))) + " as my goal date</button>" : "") + "</div></div>";
  }
  function afterSetup() {
    window.scrollTo(0, 0);
    const st = ui.setup; if (!st) return;
    if (st.step === "plan") {
      const f = st.form, p = st.plan, W = fmtKg(f), tot = p.protein * 4 + p.carbs * 4 + p.fat * 9 || 1;
      Charts.donut($("#planDonut"), {
        label: "Daily calories split into protein, carbs and fat", center: { title: "Macros", sub: "tap to explore" },
        slices: [["Protein", p.protein, 4, "var(--protein)"], ["Carbs", p.carbs, 4, "var(--carbs)"], ["Fat", p.fat, 9, "var(--fat)"]].map((x) => ({ label: x[0], v: x[1] * x[2], color: x[3], text: n0(x[1]) + " g · " + Math.round((x[1] * x[2] / tot) * 100) + "%" })),
      });
      if (p.goal !== "maintain" && $("#planLine")) {
        const end = p.finishDays || Calc.daysBetween(today(), f.target), disp = (kg) => (f.units === "imperial" ? Calc.kgToLb(kg) : kg), series = [];
        const toTarget = Calc.daysBetween(today(), f.target);
        if (p.capped && toTarget < end) series.push({ name: "Your date", color: "var(--muted)", dash: true, pts: [{ x: 0, y: disp(f.weightKg) }, { x: toTarget, y: disp(f.goalKg) }] });
        series.push({ name: "Plan", color: "var(--accent)", end: true, tip: true, pts: [{ x: 0, y: disp(f.weightKg), tip: "Today · " + W(f.weightKg) }, { x: end, y: disp(f.goalKg), tip: shortDate(Calc.addDays(today(), end)) + " · " + W(f.goalKg) }] });
        const ticks = [0, 1, 2, 3].map((k) => { const x = Math.round((end * k) / 3); return { x, label: shortDate(Calc.addDays(today(), x)) }; });
        Charts.line($("#planLine"), { label: "Projected weight", xmin: 0, xmax: Math.max(end, toTarget), ticks, fmt: (v) => n1(v), series });
      }
    } else if (st.step !== "welcome") refreshLive();
    animateIn();
  }

  // the extra plan fields that mark a Build my body plan
  const buildFields = (p) => ({ mode: "build", buildMode: p.buildMode, to: p.to, goalKg: p.goalKg, months: p.months, days: p.days, surplus: p.surplus, maintenance: p.maintenance, program: p.program, milestones: p.milestones, tune: p.tune || 0 });
  function applyPlan(st) {
    const f = st.form, p = st.plan, t = today();
    const was = S.profile, snap = st.switching ? JSON.stringify({ profile: S.profile, plan: S.plan, planHistory: S.planHistory || [] }) : null;
    // the old plan stays in the history so past days keep the targets they had
    if (snap && S.plan) { S.planHistory = S.planHistory || []; S.planHistory.push({ from: S.plan.createdAt || was.startDate, plan: JSON.parse(JSON.stringify(S.plan)) }); }
    S.profile = Object.assign({}, was || {}, { units: f.units, sex: f.sex, age: f.age, heightCm: f.heightCm, activity: f.activity, startWeightKg: f.weightKg, goalWeightKg: f.goalKg, startDate: t, targetDate: f.target, exerciseGoalMin: p.workout.minutes, stepsGoal: f.steps, workoutPrefs: p.workout.prefs, workoutCapMin: f.capMin, waterGoalMl: was ? was.waterGoalMl : undefined, countOtherFluids: was ? was.countOtherFluids : undefined });
    S.plan = { ver: 2, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, bmr: p.bmr, tdee: p.tdee, baseTdee: p.baseTdee, workoutKcal: p.workoutKcal, workout: p.workout, deficit: p.deficit, weeklyKg: p.weeklyKg, finishDays: p.finishDays, finishDate: p.finishDays ? Calc.addDays(t, p.finishDays) : null, manual: false, createdAt: t };
    S.profile.goalMode = f.mode === "build" ? "build" : "lose";
    if (f.mode === "build") {
      S.profile.physique = { from: f.from || Physique.guessFrom(f.sex, f.heightCm, f.weightKg), to: f.to, where: f.where, diet: f.diet };
      S.profile.workoutCapMin = 60; S.profile.goalWeightKg = p.goalKg; S.profile.targetDate = f.target;
      Object.assign(S.plan, buildFields(p));
    } else delete S.profile.physique;
    if (!st.switching && (!st.recalc || S.weights[t] == null)) S.weights[t] = Calc.round(f.weightKg, 1);
    if (st.switching && f.mode === "build") S.profile.nextSeen = true;
    commit(); ui.setup = null; ui.tab = "today"; ui.date = t; render();
    if (snap) {
      const back = JSON.parse(snap);
      toast("Switched to " + (f.mode === "build" ? "Build my body" : "Lose weight"), () => { S.profile = back.profile; S.plan = back.plan; S.planHistory = back.planHistory; commit(); render(); });
    } else toast(was ? "Plan updated" : "You are set. Add your first meal.");
  }

  // ---------- Export / import ----------
  async function doImport(file) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const full = await Backup.readFull(bytes);
      if (full) {
        const d = full.data;
        openSheet("Restore this full backup?", "<p>" + (full.createdAt ? "Saved " + esc(whenLabel(full.createdAt)) + ". " : "") + "Found <b>" + d.foods.length + "</b> food entries, <b>" + d.exercise.length + "</b> workouts, <b>" + Object.keys(d.weights).length + "</b> weigh-ins and <b>" + full.photos.length + "</b> photos" + (d.profile ? " plus your goal and daily plan" : "") + ".</p>" + (full.missing ? '<p class="muted">' + full.missing + " photos listed in the backup were not in the file.</p>" : "") + '<p class="muted">This replaces everything on this phone, including your photos. A copy of what you have now is kept first, so you can undo it from Settings.</p><button class="btn block" data-act="confirmFull">Replace everything</button><button class="btn ghost block" data-act="closeSheet">Cancel</button>');
        ui.pendingFull = full; return;
      }
      const data = await Store.dataFromSheets(await FT.readXlsx(bytes));
      openSheet("Import this workbook?", "<p>Found <b>" + data.foods.length + "</b> food entries, <b>" + data.exercise.length + "</b> workouts and <b>" + Object.keys(data.weights).length + "</b> weigh-ins" + (data.profile ? " plus your goal and daily plan" : "") + ".</p><p class=\"muted\">This replaces everything currently on this phone except your progress photos. A copy of what you have now is kept first.</p><button class=\"btn block\" data-act=\"confirmImport\">Replace my data</button><button class=\"btn ghost block\" data-act=\"closeSheet\">Cancel</button>");
      ui.pendingImport = data;
    } catch (e) { toast(e.message || "Could not read that file."); }
  }

  // ---------- actions ----------
  const ACT = {
    tab(el) { const to = el.dataset.tab; if (ui.tab !== to) { ui.enter = true; ui.dir = TABS.indexOf(to) - TABS.indexOf(ui.tab); if (to === "settings") ui.dir = 1; else if (ui.tab === "settings") ui.dir = -1; } ui.tab = to; window.scrollTo(0, 0); render(); },
    burnToggle(el) { ui.burnOpen = !ui.burnOpen; const c = el.closest(".burn-card"); c.classList.toggle("folded", !ui.burnOpen); el.setAttribute("aria-expanded", String(ui.burnOpen)); },
    mealOpen(el) { ui.enter = true; ui.dir = 1; ui.tab = "food"; ui.focusMeal = el.dataset.meal; window.scrollTo(0, 0); render(); },
    foldSet(el) {
      const sec = el.closest(".fold-card"), k = el.dataset.k, shut = !sec.classList.contains("folded");
      sec.classList.toggle("folded", shut); el.setAttribute("aria-expanded", String(!shut)); foldSaved[k] = shut; if (!shut) delete foldSaved[k];
      try { localStorage.setItem("ft.folds", JSON.stringify(foldSaved)); } catch (e) { /* ignore */ }
    },
    jumpSet(el) {
      const sec = document.getElementById("f-" + el.dataset.k); if (!sec) return;
      if (sec.classList.contains("folded")) { sec.classList.remove("folded"); const b = sec.querySelector(".fold-h"); if (b) b.setAttribute("aria-expanded", "true"); delete foldSaved[el.dataset.k]; try { localStorage.setItem("ft.folds", JSON.stringify(foldSaved)); } catch (e) { /* ignore */ } }
      const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      sec.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); sec.classList.remove("flash"); void sec.offsetWidth; sec.classList.add("flash");
      ui.jumpK = el.dataset.k; document.querySelectorAll(".jump .cat").forEach((b) => b.classList.toggle("on", b === el)); centerChip(el);
    },
    foldMeal(el) { const sec = el.closest(".meal"), m = el.dataset.meal; ui.fold = ui.fold || {}; ui.fold[m] = !ui.fold[m]; sec.classList.toggle("folded", ui.fold[m]); el.setAttribute("aria-expanded", String(!ui.fold[m])); },
    day(el) { const n = +el.dataset.d, d = Calc.addDays(ui.date, n); if (d <= today()) { ui.date = d; ui.enter = true; ui.dir = n; render(); } },
    addFood(el) { foodSheet(el.dataset.meal || guessMeal()); },
    foodCat(el) { ui.sheet.fcat = el.dataset.c; document.querySelectorAll("#fcats .cat").forEach((b) => b.classList.toggle("on", b === el)); const q = $("#fs"); if (q) q.value = ""; listFoods(""); centerChip(el); const sb = document.querySelector(".sheet-b"); if (sb) sb.scrollTop = 0; },
    quickFood(el) {
      const f = findFood(el.dataset.name) || recentFoods().find((x) => x.name === el.dataset.name); if (!f || !ui.sheet) return;
      const st = ui.sheet, e = Store.makeEntry({ date: st.date || ui.date, meal: st.meal, food: f, mode: "srv", qty: 1 });
      S.foods.push(e); commit(); render(); st.added = (st.added || 0) + 1; updateAddedPill(); flashAdd(el);
      toast("Added " + f.name + " · " + n0(e.kcal) + " kcal", () => { S.foods = S.foods.filter((x) => x.id !== e.id); commit(); render(); st.added = Math.max(0, (st.added || 1) - 1); updateAddedPill(); });
    },
    quickDrink(el) {
      const d = FT.DRINKS.find((x) => x.id === el.dataset.id); if (!d || !ui.sheet) return;
      const st = ui.sheet, e = Store.makeDrink({ date: st.date || ui.date, base: d, qty: 1 });
      S.drinks.push(e); commit(); render(); st.added = (st.added || 0) + 1; updateAddedPill(); flashAdd(el);
      toast("Added " + d.name + " · " + n0(e.kcal) + " kcal", () => { S.drinks = S.drinks.filter((x) => x.id !== e.id); commit(); render(); st.added = Math.max(0, (st.added || 1) - 1); updateAddedPill(); });
    },
    qset(el) { const v = el.dataset.v; $("#qty").value = v; updatePreview(); },
    pickFood(el) { const f = findFood(el.dataset.name) || recentFoods().find((x) => x.name === el.dataset.name); if (!f) return; if (ui.swapId) { applySwap(f); return; } detailSheet(f, {}); },
    editFood(el) { const e = S.foods.find((x) => x.id === el.dataset.id); if (!e) return; ui.sheet = { meal: e.meal, date: e.date }; detailSheet({ name: e.name, unit: e.unit, g: e.sg, kcal: e.per.kcal, p: e.per.p, c: e.per.c, f: e.per.f }, { entry: e }); },
    mode(el) {
      const st = ui.sheet, m = el.dataset.m; if (st.mode === m) return;
      const q = curQty(); st.mode = m;
      $("#qty").value = m === "g" ? Math.round(q * (st.food.g || 100)) : Calc.round(q / (st.food.g || 100), 2) || 1;
      $("#mSrv").classList.toggle("on", m === "srv"); $("#mG").classList.toggle("on", m === "g"); updatePreview();
    },
    step(el) { const st = ui.sheet, d = +el.dataset.s, inc = st.mode === "g" ? 10 : 0.5, v = Math.max(inc, Calc.round(curQty() + d * inc, 2)); $("#qty").value = v; updatePreview(); },
    mealPick(el) { ui.sheet.meal = el.dataset.m; document.querySelectorAll("#mealSeg button").forEach((b) => b.classList.toggle("on", b === el)); },
    saveFood: addEntryFromSheet,
    delFood() {
      const id = ui.sheet.editing.id, i = S.foods.findIndex((x) => x.id === id), e = S.foods[i];
      S.foods.splice(i, 1); commit(); closeSheet(); render();
      toast("Deleted " + e.name, () => { S.foods.splice(Math.min(i, S.foods.length), 0, e); commit(); render(); });
    },
    swapFood() { const id = ui.sheet.editing.id, meal = ui.sheet.meal; foodSheet(meal); ui.swapId = id; $(".sheet-h h2").textContent = "Change food"; },
    copyOpen, cpDay(el) { ui.sheet.copyDate = Calc.addDays(ui.sheet.copyDate, +el.dataset.d); renderCopy(); }, doCopy,
    saveMeal(el) { saveMealOpen(el.dataset.meal); },
    saveMealDo() {
      const name = val("smn"), slot = ui.sheet.slot; if (!name) { toast("Give the meal a name."); return; }
      const items = S.foods.filter((x) => x.date === ui.date && x.meal === slot), m = Store.snapshotMeal(name, slot, items), i = S.savedMeals.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
      if (i >= 0) { m.id = S.savedMeals[i].id; S.savedMeals[i] = m; } else S.savedMeals.unshift(m);
      commit(); closeSheet(); render(); toast(i >= 0 ? "Updated " + name : "Saved " + name);
    },
    savedOpen(el) { savedOpen(el && el.dataset ? el.dataset.slot : null); },
    savedPick(el) { savedDetail(el.dataset.id); },
    slotPick(el) { ui.sheet.slot = el.dataset.m; document.querySelectorAll("#slotSeg button").forEach((b) => b.classList.toggle("on", b === el)); },
    savedAdd() {
      const m = S.savedMeals.find((x) => x.id === ui.sheet.savedId); if (!m) return;
      const es = Store.mealEntries(m, ui.date, ui.sheet.slot), ids = es.map((e) => e.id);
      S.foods.push(...es); commit(); closeSheet(); render();
      toast("Added " + m.name + " to " + ui.sheet.slot.toLowerCase(), () => { S.foods = S.foods.filter((x) => !ids.includes(x.id)); commit(); render(); });
    },
    savedRename() {
      const name = val("smr"), m = S.savedMeals.find((x) => x.id === ui.sheet.savedId); if (!m) return;
      if (!name) { toast("Give the meal a name."); return; }
      if (S.savedMeals.some((x) => x.id !== m.id && x.name.toLowerCase() === name.toLowerCase())) { toast("You already have a meal with that name."); return; }
      m.name = name; commit(); closeSheet(); render(); toast("Renamed");
    },
    savedDelete() {
      const i = S.savedMeals.findIndex((x) => x.id === ui.sheet.savedId), m = S.savedMeals[i]; if (!m) return;
      S.savedMeals.splice(i, 1); commit(); closeSheet(); render();
      toast("Deleted " + m.name, () => { S.savedMeals.splice(Math.min(i, S.savedMeals.length), 0, m); commit(); render(); });
    },
    myFoodsOpen, myFoodEdit(el) { myFoodEdit(el.dataset.id); },
    myFoodSave() {
      const f = S.myFoods.find((x) => x.id === ui.sheet.myId); if (!f) return;
      const name = val("mf_n"), k = num("mf_k"); if (!name || k === null || k < 0) { toast("Enter a name and calories."); return; }
      Object.assign(f, { name, unit: val("mf_u") || "1 serving", g: num("mf_g") || 100, kcal: k, p: num("mf_p") || 0, c: num("mf_c") || 0, f: num("mf_f") || 0 }); commit(); closeSheet(); render(); toast("Saved");
    },
    myFoodDelete() {
      const i = S.myFoods.findIndex((x) => x.id === ui.sheet.myId), f = S.myFoods[i]; if (!f) return;
      S.myFoods.splice(i, 1); commit(); closeSheet(); render(); toast("Deleted " + f.name, () => { S.myFoods.splice(Math.min(i, S.myFoods.length), 0, f); commit(); render(); });
    },
    customFood(el) { customSheet(el && el.dataset ? el.dataset.name : ""); },
    customNext() {
      const name = val("cn"), kcal = num("ck"), err = $("#cerr");
      if (!name || kcal === null || kcal < 0) { err.textContent = "Enter a name and the calories per serving."; err.hidden = false; return; }
      const food = { id: "c" + Store.uid(), name, unit: val("cu") || "1 serving", g: num("cg") || 100, kcal, p: num("cp") || 0, c: num("cc") || 0, f: num("cf") || 0, custom: true };
      if ($("#csave").checked) { S.myFoods = S.myFoods.filter((x) => x.name !== name); S.myFoods.unshift(food); commit(); }
      if (ui.swapId) { applySwap(food); return; }
      detailSheet(food, {});
    },
    addWater(el) {
      const ml = +el.dataset.ml, before = Calc.daySummary(S, ui.date).fluidMl;
      const e = Store.makeDrink({ date: ui.date, base: FT.WATER, qty: ml }); S.drinks.push(e); commit(); render();
      if (goalCheck(before, Calc.daySummary(S, ui.date).fluidMl)) toast("Water goal reached for the day");
      else toast("Added " + n0(ml) + " ml of water", () => { S.drinks = S.drinks.filter((x) => x.id !== e.id); commit(); render(); });
    },
    drinkAdd(el) { drinkPicker(el.dataset.kind || "tea"); },
    dKind(el) { const k = el.dataset.k; if (k === "water") { drinkDetail(FT.WATER, null); return; } ui.sheet.kind = k; if ($("#ds")) $("#ds").value = ""; document.querySelectorAll("#dcats .cat").forEach((b) => b.classList.toggle("on", b === el)); listDrinks(); },
    pickDrink(el) { const d = FT.DRINKS.find((x) => x.id === el.dataset.id); if (d) drinkDetail(d, null); },
    editDrink(el) { const e = S.drinks.find((x) => x.id === el.dataset.id); if (!e) return; ui.sheet = { date: e.date }; drinkDetail({ kind: e.kind, name: e.name, unit: e.unit, ml: e.per.ml, kcal: e.per.kcal, p: e.per.p, c: e.per.c, f: e.per.f, caf: e.per.caf }, e); },
    dstep(el) { const st = ui.sheet, step = st.isWater ? 50 : 0.5, v = Math.max(step, Calc.round((num("dq") || 0) + (+el.dataset.s) * step, 2)); $("#dq").value = v; updateDrink(); },
    dquick(el) { $("#dq").value = el.dataset.v; updateDrink(); },
    saveDrink() {
      const st = ui.sheet, q = num("dq"), date = val("ddate") || st.date, oldDate = st.editing ? st.editing.date : null;
      if (!q || q <= 0) { toast("Enter an amount above zero."); return; }
      if (date > today()) { toast("Pick today or an earlier day."); return; }
      const before = Calc.daySummary(S, date).fluidMl; let added = null;
      if (st.editing) { const e = S.drinks.find((x) => x.id === st.editing.id); e.qty = q; e.date = date; Store.scaleDrink(e); }
      else { added = Store.makeDrink({ date, base: st.base, qty: q }); S.drinks.push(added); }
      commit(); closeSheet(); render();
      if (goalCheck(before, Calc.daySummary(S, date).fluidMl)) toast("Water goal reached for the day");
      else if (st.editing) toast(date !== oldDate ? "Moved to " + dayLabel(date) : "Updated");
      else toast("Added " + (st.isWater ? n0(q) + " ml of water" : st.base.name), () => { S.drinks = S.drinks.filter((x) => x.id !== added.id); commit(); render(); });
    },
    delDrink() {
      const id = ui.sheet.editing.id, i = S.drinks.findIndex((x) => x.id === id), e = S.drinks[i];
      S.drinks.splice(i, 1); commit(); closeSheet(); render();
      toast("Deleted " + e.name, () => { S.drinks.splice(Math.min(i, S.drinks.length), 0, e); commit(); render(); });
    },
    addActivity() { activityPicker(null); },
    actSearch() { activityPicker(null, { focus: true }); },
    actOpenCat(el) { activityPicker(null, { cat: el.dataset.c }); },
    actCat(el) { ui.sheet.cat = el.dataset.c; document.querySelectorAll("#acats .cat").forEach((b) => b.classList.toggle("on", b === el)); listActs(); centerChip(el); const sb = document.querySelector(".sheet-b"); if (sb) sb.scrollTop = 0; },
    pickAct(el) { const a = Calc.ACT_BY_ID[el.dataset.id]; if (a) activityDetail(a, null); },
    editAct(el) { const e = S.exercise.find((x) => x.id === el.dataset.id); if (e) activityDetail(actFor(e), e); },
    amode(el) { const st = ui.sheet, m = el.dataset.m; if (st.mode === m) return; st.mode = m; $("#aq").value = m === "count" ? UNIT_DEFAULT[st.act.unit] : 30; refreshAct(); },
    astep(el) { const st = ui.sheet, step = st.mode === "count" ? UNIT_STEP[st.act.unit] : 5, v = Math.max(step, Calc.round((num("aq") || 0) + (+el.dataset.s) * step, 1)); $("#aq").value = v; updateAct(); },
    aquick(el) { $("#aq").value = el.dataset.v; updateAct(); },
    aint(el) { ui.sheet.intensity = el.dataset.i; document.querySelectorAll("#intSeg button").forEach((b) => b.classList.toggle("on", b === el)); updateAct(); },
    saveAct() {
      const st = ui.sheet, a = st.act, amt = num("aq");
      if (!amt || amt <= 0) { toast("Enter an amount above zero."); return; }
      const r = Calc.workoutCalc(a, st.kg, { mode: st.mode, min: amt, count: amt, intensity: st.intensity });
      const fields = { type: a.name, aid: a.id, mode: st.mode === "count" ? "count" : "min", min: r.min, count: r.count, unit: st.mode === "count" ? a.unit : null, intensity: st.mode === "count" ? null : st.intensity, kcal: r.kcal, steps: st.mode === "count" ? 0 : Calc.activitySteps(a, r.min, st.intensity) };
      const adate = val("adate") || ui.date, oldDate = st.editing ? st.editing.date : null;
      if (adate > today()) { toast("Pick today or an earlier day."); return; }
      const before = Calc.daySummary(S, adate).actMin, goal = S.profile.exerciseGoalMin; let added = null;
      if (st.editing) Object.assign(S.exercise.find((x) => x.id === st.editing.id), fields, { date: adate });
      else { added = Object.assign({ id: Store.uid(), date: adate }, fields); S.exercise.push(added); }
      const after = Calc.daySummary(S, adate).actMin;
      commit(); closeSheet(); render();
      if (before < goal && after >= goal) { burst(); toast("Exercise goal reached for the day"); }
      else if (st.editing) toast(adate !== oldDate ? "Moved to " + dayLabel(adate) : "Updated");
      else toast("Logged " + a.name + ", " + n0(r.kcal) + " kcal", () => { S.exercise = S.exercise.filter((x) => x.id !== added.id); commit(); render(); });
    },
    delAct() {
      const id = ui.sheet.editing.id, i = S.exercise.findIndex((x) => x.id === id), e = S.exercise[i];
      S.exercise.splice(i, 1); commit(); closeSheet(); render();
      toast("Deleted " + e.type, () => { S.exercise.splice(Math.min(i, S.exercise.length), 0, e); commit(); render(); });
    },
    goDay(el) { ui.date = el.dataset.d; ui.sub = true; render(); },
    stepsAdd(el) { const n = +el.dataset.n, before = S.steps[ui.date] || 0, now = Calc.daySummary(S, ui.date).steps; S.steps[ui.date] = now + n; commit(); render(); toast("Added " + n0(n) + " steps", () => { if (before) S.steps[ui.date] = before; else delete S.steps[ui.date]; commit(); render(); }); },
    drinkAgain(el) {
      const u = usualDrink(el.dataset.kind); if (!u) return;
      const e = Store.makeDrink({ date: ui.date, base: { kind: u.kind, name: u.name, unit: u.unit, ml: u.per.ml, kcal: u.per.kcal, p: u.per.p, c: u.per.c, f: u.per.f, caf: u.per.caf }, qty: 1 }); S.drinks.push(e); commit(); render();
      toast("Added " + u.name, () => { S.drinks = S.drinks.filter((x) => x.id !== e.id); commit(); render(); });
    },
    usualAdd(el) {
      const src = S.foods.find((x) => x.id === el.dataset.id); if (!src) return;
      const c = Store.cloneEntry(src, ui.date, el.dataset.meal); S.foods.push(c); commit(); render();
      toast("Added " + c.name + " to " + c.meal.toLowerCase(), () => { S.foods = S.foods.filter((x) => x.id !== c.id); commit(); render(); });
    },
    repeatMeal(el) {
      const meal = el.dataset.meal, src = S.foods.filter((x) => x.date === Calc.addDays(ui.date, -1) && x.meal === meal); if (!src.length) return;
      const added = src.map((e) => Store.cloneEntry(e, ui.date, meal)); S.foods.push(...added); commit(); render();
      toast("Repeated " + added.length + (added.length === 1 ? " item" : " items") + " in " + meal.toLowerCase(), () => { const ids = added.map((x) => x.id); S.foods = S.foods.filter((x) => !ids.includes(x.id)); commit(); render(); });
    },
    quickAdd(el) {
      const f = findFood(el.dataset.name) || recentFoods().find((x) => x.name === el.dataset.name); if (!f) return;
      const e = Store.makeEntry({ date: ui.date, meal: guessMeal(), food: f, mode: "srv", qty: 1 });
      S.foods.push(e); commit(); render();
      toast("Added " + f.name + " to " + e.meal.toLowerCase(), () => { S.foods = S.foods.filter((x) => x.id !== e.id); commit(); render(); });
    },
    undo() { const u = ui.undo; ui.undo = null; $("#toast").classList.remove("show"); if (u) u(); },
    theme() { FT.Theme.set(FT.Theme.isDark() ? "light" : "dark"); render(); },
    setTheme(el) { FT.Theme.set(el.dataset.t); render(); },
    editSteps() { simpleNumberSheet("Steps for " + dayLabel(ui.date).toLowerCase(), "Total steps (walks you logged are included)", Calc.daySummary(S, ui.date).steps || "", "saveSteps"); },
    saveSteps() { const v = num("nv"); if (v === null || v < 0) { toast("Enter a number."); return; } if (v === 0) delete S.steps[ui.date]; else S.steps[ui.date] = Math.round(v); commit(); closeSheet(); render(); },
    weigh() { weighSheet(ui.date); },
    wstep(el) { const v = num("wv"), cur = v === null ? wDisp(Calc.latestWeightKg(S, ui.sheet.wdate)) : v; $("#wv").value = n1(Math.max(1, cur + (+el.dataset.s) * 0.1)); wNote(); },
    saveWeight() {
      const date = val("wd") || ui.sheet.wdate, v = num("wv"), kg = v === null ? null : wIn(v), pr = S.profile;
      if (kg === null || kg < 30 || kg > 300) { toast("Enter a realistic weight."); return; }
      if (date > today()) { toast("Pick today or an earlier day."); return; }
      if (date < pr.startDate) { toast("Weigh-ins start from your first day, " + shortDate(pr.startDate) + "."); return; }
      const wasReached = (Calc.journey(S, today()) || {}).reached; S.weights[date] = Calc.round(kg, 2); const jn = Calc.journey(S, today()); commit(); closeSheet(); render();
      if (jn && jn.reached && !wasReached) { burst(); toast("Goal reached in " + jn.achievedDays + " days" + (jn.achievedEarly > 0 ? ", " + jn.achievedEarly + " days early" : "")); } else toast(date === today() ? "Weight saved" : "Weight saved for " + shortDate(date));
    },
    clearWeight() { const date = val("wd") || ui.sheet.wdate; delete S.weights[date]; commit(); closeSheet(); render(); toast("Removed"); },
    wRange(el) { ui.wr = el.dataset.r; try { localStorage.setItem("ft.wr", ui.wr); } catch (e) { /* ignore */ } render(); },
    backfill: backfillSheet,
    psub(el) { ui.ps = el.dataset.s; try { localStorage.setItem("ft.ps", ui.ps); } catch (e) { /* ignore */ } ui.sub = true; window.scrollTo(0, 0); render(); },
    pm(el) {
      if (ui.tab === "progress" && (ui.ps || "overview") !== "trends") { ui.pm = el.dataset.m; try { localStorage.setItem("ft.pm", ui.pm); } catch (e) { /* ignore */ } ui.ps = "trends"; ui.sub = true; window.scrollTo(0, 0); render(); return; }
      ui.pm = el.dataset.m; try { localStorage.setItem("ft.pm", ui.pm); } catch (e) { /* ignore */ }
      document.querySelectorAll("#pmSeg button").forEach((b) => b.classList.toggle("on", b.dataset.m === ui.pm)); document.querySelectorAll(".ptile").forEach((b) => b.classList.toggle("on", b.dataset.m === ui.pm));
      drawTrend(); const seg = $("#pmSeg"); if (seg && !el.closest("#pmSeg") && seg.scrollIntoView) seg.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
    },
    calDay(el) { selectDay(el.dataset.d, true); },
    pdStep(el) { const d = Calc.addDays(pdate(), +el.dataset.s); if (d <= today()) selectDay(d, false); },
    openDay(el) { ui.date = el.dataset.d; ui.tab = "today"; ui.enter = true; window.scrollTo(0, 0); render(); },
    openFood(el) { ui.date = el.dataset.d; ui.tab = "food"; ui.enter = true; window.scrollTo(0, 0); render(); },
    badge(el) { if (el.closest("#toast")) $("#toast").classList.remove("show"); const m = Calc.milestones(S, today()).find((x) => x.id === el.dataset.id); if (m && m.done && ((/^pstreak\d+$/.test(m.id) && streakCollage(+m.id.slice(7))) || (m.id === "goalphoto" && goalCollage()))) return; if (m) toast(m.desc + (m.done ? ". Unlocked." : ". " + n0(m.value) + " of " + n0(m.target) + (m.unit ? " " + m.unit : "") + " so far.")); },
    checkIn: checkInOpen,
    copyAll() { performCopy(Calc.addDays(today(), -1), today(), null); },
    ciFeel(el) { ui.sheet.feeling = el.dataset.f; renderCheckIn(); },
    ciApply() { recordCheckIn(true); },
    ciKeep() { recordCheckIn(false); },
    ciLater() { S.profile.checkInSnooze = Calc.addDays(today(), 1); commit(); if (ui.sheet && ui.sheet.feeling) closeSheet(); render(); toast("I will remind you tomorrow"); },
    saveBackfill() {
      const inputs = [...document.querySelectorAll(".bf-in")].filter((i) => i.value.trim() !== ""), parsed = [];
      document.querySelectorAll(".bf-in.bad").forEach((i) => i.classList.remove("bad"));
      for (const i of inputs) { const v = parseFloat(i.value.replace(",", ".")), kg = isNaN(v) ? null : wIn(v); if (kg === null || kg < 30 || kg > 300) i.classList.add("bad"); else parsed.push([i.dataset.date, kg]); }
      const bad = document.querySelectorAll(".bf-in.bad"); if (bad.length) { bad[0].focus(); toast("Fix the " + bad.length + " weight" + (bad.length === 1 ? "" : "s") + " in red. Nothing was saved yet."); return; }
      if (!parsed.length) { toast("Type at least one weight."); return; }
      const wasReached = (Calc.journey(S, today()) || {}).reached;
      parsed.forEach(([d, kg]) => { S.weights[d] = Calc.round(kg, 2); });
      commit(); closeSheet(); render(); const jn = Calc.journey(S, today());
      if (jn && jn.reached && !wasReached) { burst(); toast("Goal reached in " + jn.achievedDays + " days"); } else toast("Added " + parsed.length + " weigh-in" + (parsed.length === 1 ? "" : "s"));
    },
    closeSheet() { closeSheet(); },
    range(el) { ui.range = el.dataset.r; render(); },
    wkNav(el) { ui.wk = Math.max(0, (ui.wk || 0) + (+el.dataset.d)); render(); },
    async wkShare() {
      const text = weekText(), file = await weekPicFile();
      const copy = async () => { try { await navigator.clipboard.writeText(text); toast("Summary copied."); } catch (x) { toast("Could not share the summary."); } };
      try { if (navigator.share) await navigator.share(file ? { text, title: "My week", files: [file] } : { text, title: "My week" }); else await copy(); }
      catch (e) {
        if (e && e.name === "AbortError") return;
        if (file) { try { await navigator.share({ text, title: "My week" }); return; } catch (x) { if (x && x.name === "AbortError") return; } } // the picture was refused: send the text alone
        await copy();
      }
    },
    units(el) { S.profile.units = el.dataset.u; commit(); render(); },
    // setup wizard
    begin() { ui.setup.step = "mode"; ui.setup.withMode = true; ui.setup.dir = "fwd"; render(); },
    none() {},
    switchOpen(el) { switchSheet(el.dataset.to); },
    switchGo(el) {
      closeSheet(); const f = defaultForm(), w = Calc.latestWeightKg(S, today()); f.weightKg = w;
      if (el.dataset.to === "build") { f.mode = "build"; f.from = ""; f.to = "athletic"; ui.setup = { step: "physique", form: f, switching: "build" }; }
      else { f.mode = "lose"; f.prefs = ["brisk"]; f.capMin = 45; f.goalKg = Math.max(Calc.minGoalKg(f.heightCm), Math.round(w * 0.93 * 2) / 2); f.target = Calc.addDays(today(), 84); ui.setup = { step: "workouts", form: f, switching: "lose" }; }
      render();
    },
    switchEdit() { const st = ui.setup; st.switching = false; st.step = "about"; st.dir = "back"; render(); },
    promoNot() { try { localStorage.setItem("ft.promo.build", "1"); } catch (e) { /* ignore */ } render(); toast("Moved to Settings › Goal type"); },
    nextMaintain() {
      const t = today(), ci = Calc.checkInPlan(S, t, "ok"); S.profile.nextSeen = true;
      if (ci && ci.reached) { const undo = Calc.applyCheckIn(S, ci, t, false); commit(); render(); toast("Plan set to hold " + wFmt(ci.weightKg), () => { undo(); delete S.profile.nextSeen; commit(); render(); }); }
      else { commit(); render(); }
    },
    setMode(el) { ui.setup.form.mode = el.dataset.m; document.querySelectorAll(".mode-card").forEach((b) => b.classList.toggle("on", b === el)); },
    setFrom(el) { ui.setup.form.from = el.dataset.k; refreshPhys(); },
    setTo(el) { ui.setup.form.to = el.dataset.k; refreshPhys(); },
    setWhere(el) { ui.setup.form.where = el.dataset.w; refreshPhys(); },
    setDiet(el) { ui.setup.form.diet = el.dataset.d; refreshPhys(); },
    toWelcome() { ui.setup.step = "welcome"; render(); },
    setUnits(el) { ui.setup.form.units = el.dataset.u; render(); },
    setSex(el) { ui.setup.form.sex = el.dataset.s; document.querySelectorAll(".opt").forEach((b) => b.classList.toggle("on", b === el)); const e = $("#wizErr"); if (e) e.hidden = true; },
    setLevel(el) { ui.setup.form.activity = el.dataset.k; document.querySelectorAll(".lvl").forEach((b) => b.classList.toggle("on", b === el)); },
    togglePref(el) {
      const f = ui.setup.form, id = el.dataset.id, i = f.prefs.indexOf(id);
      if (i >= 0) f.prefs.splice(i, 1); else f.prefs.push(id);
      document.querySelectorAll('[data-act=togglePref][data-id="' + id + '"]').forEach((b) => b.classList.toggle("on", i < 0)); refreshLive();
    },
    setCap(el) { ui.setup.form.capMin = +el.dataset.m; document.querySelectorAll("#capChips .opt-chip").forEach((b) => b.classList.toggle("on", b === el)); refreshLive(); },
    editWorkouts() { ui.setup = { step: "workouts", form: defaultForm() }; render(); },
    planDay(el) { ui.planDay = +el.dataset.d; render(); },
    buildDay(el) { buildDaySheet(+el.dataset.d); },
    buildWhere(el) { if (!S.profile.physique) return; S.profile.physique.where = el.dataset.w; commit(); const open = ui.sheetDow; render(); if (open != null && $(".sheet")) buildDaySheet(open); },
    buildLog(el) {
      const d = buildProg().days[+el.dataset.d]; if (!d || !d.aid) return; closeSheet(); ui.sheetDow = null;
      activityDetail(Calc.ACT_BY_ID[d.aid], null, { mode: "min", amount: d.min });
    },
    physDiet(el) { S.profile.physique.diet = el.dataset.d; commit(); render(); },
    slotOpen(el) { mealSlotSheet(+el.dataset.i); },
    slotAdd(el) { const st = ui.slot, o = st && st.opts[+el.dataset.o]; if (o) logPlanItems(o.items, Physique.MEAL_SLOT[st.slot], st.date, st.slot.toLowerCase() + " choice"); },
    slotTop(el) { const st = ui.slot, t = st && st.tops[+el.dataset.t]; if (t) logPlanItems([t], Physique.MEAL_SLOT[st.slot], st.date, t.name); },
    slotCustom() { const st = ui.slot; if (!st) return; const key = Physique.MEAL_SLOT[st.slot]; closeSheet(); ui.date = st.date; foodSheet(key); },
    slotLog() { const st = ui.slot; if (!st) return; const key = Physique.MEAL_SLOT[st.slot]; closeSheet(); ACT.mealOpen({ dataset: { meal: key } }); },
    mealPlanAdd(el) {
      const ph = S.profile.physique; if (!ph) return;
      const mp = Physique.mealPlan(S.plan, ph.diet || "veg", Calc.daysBetween("2027-01-01", ui.date) + 7), pick = el.dataset.i === "all" ? mp.meals : [mp.meals[+el.dataset.i]], added = [];
      pick.forEach((m) => m && m.items.forEach((it) => { const f = Physique.food(it.name); if (f) { const e = Store.makeEntry({ date: ui.date, meal: Physique.MEAL_SLOT[m.slot] || "Snack", food: f, mode: "srv", qty: it.qty }); S.foods.push(e); added.push(e.id); } }));
      if (!added.length) return; commit(); render();
      toast("Added " + added.length + (added.length === 1 ? " item" : " items") + " to your log", () => { S.foods = S.foods.filter((x) => !added.includes(x.id)); commit(); render(); });
    },
    planLog(el) {
      const j = Calc.journey(S, today()), w = Calc.workoutToday(S, today(), j), it = w && w.items.find((x) => x.aid === el.dataset.id), a = Calc.ACT_BY_ID[el.dataset.id]; if (!it || !a) return;
      const left = Math.max(0.2, 1 - it.pct); ui.date = today();
      activityDetail(a, null, a.unit ? { mode: "count", amount: Math.max(1, Math.round(it.reps * left)) } : { mode: "min", amount: Math.max(1, Math.round(it.minutes * left)) });
    },
    setDate(el) { ui.setup.form.target = el.dataset.d; const i = $("#su_t"); if (i) i.value = el.dataset.d; refreshLive(); },
    nfStep(el) {
      const f = ui.setup.form, name = el.dataset.name, c = nfCfg(name, f), dec = c.dec || 0;
      c.set(Calc.clamp(Calc.round(Math.round(c.get() / c.step) * c.step + (+el.dataset.s) * c.step, dec + 1), c.min, c.max));
      syncNF(name, "text"); syncNF(name, "range"); refreshLive();
    },
    next() {
      const st = ui.setup, f = st.form, errs = [];
      if (st.step === "workouts" && !f.prefs.length) errs.push("Pick at least one workout so I can build your daily plan.");
      if (st.step === "about" && !f.sex) errs.push("Choose male or female. It is used in the calorie formula.");
      if (st.step === "goal") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f.target) || Calc.daysBetween(today(), f.target) < 7) errs.push("Pick a date at least a week from today.");
        Calc.goalProblems({ age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goalKg: f.goalKg }, fmtKg(f)).forEach((m) => errs.push(m));
      }
      if (errs.length) { const box = $("#wizErr"); box.innerHTML = errs.map(esc).join("<br>"); box.hidden = false; box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); return; }
      const L = stepsOf(st), i = L.indexOf(st.step);
      if (i < L.length - 1) st.step = L[i + 1]; else { st.plan = planFromForm(f); st.step = "plan"; }
      st.dir = "fwd"; render();
    },
    back() { const st = ui.setup, L = stepsOf(st); st.step = st.step === "plan" ? L[L.length - 1] : L[Math.max(0, L.indexOf(st.step) - 1)]; st.dir = "back"; render(); },
    useRealistic() { const f = ui.setup.form; f.target = Calc.addDays(today(), ui.setup.plan.finishDays); ui.setup.plan = planFromForm(f); render(); },
    startTracking() { applyPlan(ui.setup); },
    cancelSetup() { ui.setup = null; render(); },
    editProfile() { ui.setup = { step: "about", form: defaultForm() }; render(); },
    recalc() {
      const f = defaultForm(); f.weightKg = Calc.latestWeightKg(S, today());
      if (Calc.daysBetween(today(), f.target) < 7) f.target = Calc.addDays(today(), 28);
      ui.setup = { step: "plan", form: f, recalc: true, plan: planFromForm(f) }; render();
    },
    editTargets() {
      const pl = S.plan;
      openSheet("Set targets by hand", '<div class="two"><div><label class="lbl" for="tk">Calories</label><input id="tk" type="text" inputmode="numeric" value="' + pl.kcal + '"></div><div><label class="lbl" for="tp">Protein g</label><input id="tp" type="text" inputmode="numeric" value="' + pl.protein + '"></div></div><div class="two"><div><label class="lbl" for="tc">Carbs g</label><input id="tc" type="text" inputmode="numeric" value="' + pl.carbs + '"></div><div><label class="lbl" for="tf">Fat g</label><input id="tf" type="text" inputmode="numeric" value="' + pl.fat + '"></div></div><button class="btn block" data-act="saveTargets">Save</button>');
    },
    saveTargets() {
      const k = num("tk"), p = num("tp"), c = num("tc"), f = num("tf");
      if ([k, p, c, f].some((v) => v === null || v < 0) || k < 800) { toast("Enter all four numbers (calories at least 800)."); return; }
      Object.assign(S.plan, { kcal: Math.round(k), protein: Math.round(p), carbs: Math.round(c), fat: Math.round(f), manual: true }); commit(); closeSheet(); render();
    },
    editGoals() {
      const pr = S.profile;
      openSheet("Daily goals", '<label class="lbl" for="gs">Steps a day</label><input id="gs" type="text" inputmode="numeric" value="' + pr.stepsGoal + '"><label class="lbl" for="gw">Water goal (ml a day)</label><input id="gw" type="text" inputmode="numeric" value="' + Calc.waterGoalMl(S) + '"><label class="chk"><input id="gcf" type="checkbox"' + (pr.countOtherFluids ? " checked" : "") + '> Count tea, coffee and juice toward my water goal</label><p class="muted">Your workout minimum is worked out for you. Change your workouts under Workout plan.</p><button class="btn block" data-act="saveGoals">Save</button>');
    },
    saveGoals() {
      const s = num("gs"); if (!s) { toast("Enter a steps goal."); return; }
      const w = num("gw"); if (w === null || w < 500 || w > 8000) { toast("Enter a water goal between 500 and 8000 ml."); return; }
      S.profile.waterGoalMl = Math.round(w / 50) * 50; S.profile.countOtherFluids = $("#gcf").checked; S.profile.stepsGoal = Math.round(s); commit(); closeSheet(); render();
    },
    burnPick(el) { if (!S.dayState || S.dayState.date !== today()) S.dayState = { date: today(), burnAid: null }; S.dayState.burnAid = el.dataset.aid; commit(); render(); },
    burnLog() {
      const bp = Calc.burnPlan(Calc.daySummary(S, today()), 500, Calc.carryIn(S, today()).kcal); if (!bp || bp.done) return;
      const w = burnPick(Calc.burnWays(bp.left, Calc.daySummary(S, today()).kg)); ui.date = today();
      activityDetail(Calc.ACT_BY_ID[w.aid], null, { mode: "min", amount: w.minutes });
    },
    remDo(el) { const id = el.dataset.id; if (id === "weigh") weighSheet(today()); else { ui.date = today(); foodSheet(REM_MEAL[id]); } },
    remSkip(el) { const st = remState(); if (!st.dismissed.includes(el.dataset.id)) st.dismissed.push(el.dataset.id); commit(); render(); },
    remSnooze() { const st = remState(), until = Date.now() + 3600000; dueNow().forEach((r) => { st.snooze[r.id] = until; }); commit(); render(); toast("I will remind you again in an hour."); },
    remCal: remCalSheet, remShare,
    export() { doBackup("excel"); },
    backup(el) { doBackup(el && el.dataset.v); },
    bkKind(el) { S.backup.kind = el.dataset.v === "excel" ? "excel" : "full"; commit(); render(); },
    bkOn(el) { S.backup.on = el.dataset.v === "on"; commit(); render(); if (S.backup.on) autoSnap(); },
    bkHours(el) { S.backup.hours = +el.dataset.v; commit(); render(); },
    snapRestore(el) {
      const r = (ui.snaps || []).find((x) => x.id === el.dataset.id); if (!r) return;
      ui.pendingSnap = r;
      openSheet("Restore this copy?", "<p>Copy from <b>" + esc(whenLabel(r.at)) + "</b>: " + r.foods + " food entries and " + r.weights + ' weigh-ins.</p><p class="muted">This replaces your current logs and plan with that copy. Your photos stay. A copy of what you have now is kept first, so you can undo it.</p><button class="btn block" data-act="confirmSnap">Restore this copy</button><button class="btn ghost block" data-act="closeSheet">Cancel</button>');
    },
    async confirmSnap() {
      const r = ui.pendingSnap; ui.pendingSnap = null; if (!r) return;
      closeSheet(); await autoSnap("before-restore", true);
      const keep = { photos: S.photos, photoSkip: S.photoSkip, photoOff: S.photoOff, backup: S.backup };
      S = Store.normalize(Object.assign(JSON.parse(r.json), keep)); commit(); ui.date = today(); render(); toast("Restored the copy from " + whenLabel(r.at));
    },
    async snapExcel(el) {
      const r = (ui.snaps || []).find((x) => x.id === el.dataset.id); if (!r) return;
      await deliver(new File([r.xlsx], "Fitness-Tracker-" + r.at.slice(0, 10) + ".xlsx", { type: XLSX_TYPE }));
    },
    async confirmFull() {
      const f = ui.pendingFull; ui.pendingFull = null; if (!f) return;
      closeSheet(); toast("Restoring your photos…");
      await autoSnap("before-restore", true);
      let failed = 0;
      for (const p of f.photos) { try { await FT.Photos.restore(p.id, new Blob([p.bytes], { type: "image/jpeg" })); } catch (e) { failed++; } }
      if (!failed) {
        try {
          const keep = new Set(); f.data.photos.forEach((p) => { keep.add(p.id); keep.add("t:" + p.id); });
          const extra = (await FT.Photos.keys()).filter((k) => !keep.has(k));
          if (extra.length) await FT.Photos.del(extra);
        } catch (e) { /* leftover pictures are harmless */ }
      }
      Object.keys(PURL).forEach((k) => { URL.revokeObjectURL(PURL[k]); delete PURL[k]; });
      f.data.backup = Object.assign({}, f.data.backup, { saved: nowIso() });
      S = Store.normalize(f.data); commit(); ui.setup = null; ui.date = today(); render();
      toast(failed ? "Data restored. " + failed + " photos could not be restored." : "Full backup restored");
    },
    importPick() { $("#importFile").click(); },
    async confirmImport() { await autoSnap("before-restore", true); S = Store.normalize(Object.assign(ui.pendingImport, { photos: S.photos, photoSkip: S.photoSkip, photoOff: S.photoOff, backup: S.backup })); ui.pendingImport = null; commit(); closeSheet(); ui.setup = null; ui.tab = S.profile ? "today" : "today"; ui.date = today(); render(); toast("Data imported"); },
    reset() { openSheet("Erase everything?", '<p>This deletes your goal, food log, workouts, weight history and progress photos from this phone. This also deletes the automatic backup copies kept in the app. Save a backup file first if you want a copy.</p><button class="btn danger block" data-act="confirmReset">Erase everything</button><button class="btn ghost block" data-act="closeSheet">Keep my data</button>'); },
    photoAdd: photoSheet,
    photoPick(el) { if (ui.sheet) ui.sheet.pose = el.dataset.p; document.querySelectorAll("#phPoses .cat").forEach((b) => b.classList.toggle("on", b === el)); },
    photoFilePick() { $("#photoFile").click(); },
    photoPose(el) { ui.phPose = el.dataset.p; ui.phA = ui.phB = null; ui.sub = true; render(); },
    photoView(el) { const p = S.photos.find((x) => x.id === el.dataset.id); if (p) photoViewSheet(p); },
    photoNote(el) { const p = S.photos.find((x) => x.id === el.dataset.id); if (!p) return; p.note = val("phn2").slice(0, 80); commit(); toast("Note saved"); },
    photoShare(el) { photoShare(el.dataset.id); },
    photoDel(el) { openSheet("Delete this photo?", '<p>The photo is removed from this phone. This cannot be undone.</p><button class="btn danger block" data-act="photoDelGo" data-id="' + esc(el.dataset.id) + '">Delete photo</button><button class="btn ghost block" data-act="closeSheet">Keep it</button>'); },
    photoDelGo(el) { const id = el.dataset.id; S.photos = S.photos.filter((x) => x.id !== id); FT.Photos.remove(id).catch(() => {}); dropPhotoUrls(id); commit(); closeSheet(); render(); toast("Photo deleted"); },
    collageMonth(el) { ui.phMonth = el.dataset.m; ui.sub = true; render(); },
    collageMake(el) { collageSheet(el.dataset.m); },
    wkCollage(el) { wkCollage(el); },
    lastCollage() { lastCollage(); },
    streakNow() { streakNowCollage(); },
    collageShare,
    photoLater() { S.photoSkip = Calc.addDays(today(), 1); commit(); render(); toast("I will ask again tomorrow"); },
    photoNudgeSet(el) { S.photoOff = el.dataset.v === "off"; const rem = Calc.remindersOf(S.profile); rem.photo.on = !S.photoOff; S.profile.reminders = rem; commit(); render(); },
    photosOpen() { ui.ps = "photos"; try { localStorage.setItem("ft.ps", ui.ps); } catch (e) { /* ignore */ } ui.enter = true; ui.dir = -1; ui.tab = "progress"; window.scrollTo(0, 0); render(); },
    confirmReset() { S = Store.emptyData(); FT.Photos.clear().catch(() => {}); Backup.snapClear().catch(() => {}); ui.snaps = []; Object.keys(PURL).forEach((k) => { URL.revokeObjectURL(PURL[k]); delete PURL[k]; }); commit(); closeSheet(); ui.setup = null; ui.tab = "today"; ui.date = today(); render(); },
  };

  document.addEventListener("click", (e) => {
    if (ui.noClick && Date.now() < ui.noClick) { e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target.closest("[data-act]");
    if (el && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); }
  });
  document.addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.nf) onNF(e.target); });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.classList && e.target.classList.contains("nf-input") && ui.setup) { e.preventDefault(); e.target.blur(); ACT.next(); } });
  document.addEventListener("change", (e) => {
    const rd = e.target.dataset && e.target.dataset.rem;
    if (rd && S.profile) {
      const rem = Calc.remindersOf(S.profile), k = e.target.dataset.k;
      if (k === "on") { rem[rd].on = e.target.checked; if (rd === "photo") S.photoOff = !e.target.checked; } else if (/^\d{2}:\d{2}$/.test(e.target.value)) rem[rd].time = e.target.value; else { e.target.value = rem[rd].time; return; }
      S.profile.reminders = rem; commit(); toast(rem[rd].on ? Calc.REMINDER_LABEL[rd] + " at " + clock(rem[rd].time) : Calc.REMINDER_LABEL[rd] + " is off"); return;
    }
    if (e.target.dataset && e.target.dataset.cmp) { if (e.target.dataset.cmp === "A") ui.phA = e.target.value; else ui.phB = e.target.value; render(); return; }
    if (e.target.id === "photoFile") { const f = e.target.files[0]; e.target.value = ""; if (f) addPhoto(f); return; }
    if (e.target.id === "su_t" && ui.setup) { ui.setup.form.target = e.target.value; refreshLive(); return; } if (e.target.id === "dayPick") { const v = e.target.value; if (v && v <= today()) { ui.date = v; render(); } return; } if (e.target.id === "importFile" && e.target.files[0]) { doImport(e.target.files[0]); e.target.value = ""; } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ui.sheet) closeSheet(); });
  // When midnight passes while the app is open, move "today" forward instead of logging to yesterday.
  ui.lastToday = today();
  function checkDay() {
    const now = today();
    if (now === ui.lastToday || $("#sheet-root").childElementCount) return; // wait until an open sheet is closed
    ui.date = Calc.rolloverDate(ui.date, ui.lastToday, now); ui.lastToday = now;
    if (S.profile && !ui.setup) { render(); toast("New day started"); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
  window.addEventListener("focus", checkDay);
  setInterval(checkDay, 30000);
  function tick() { checkReminders(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  window.addEventListener("focus", tick);
  setInterval(tick, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) autoSnap(); });
  window.addEventListener("focus", () => autoSnap());
  setInterval(() => autoSnap(), 10 * 60000);
  setTimeout(() => autoSnap(), 3000);
  // Ask the browser to keep this data when the phone is low on space.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().then((ok) => { ui.persisted = ok; }).catch(() => {});
  }

  // test hooks (used by the automated check, harmless in production)
  self.FT.__app = { get S() { return S; }, ui, render, ACT };

  render();
  if ("serviceWorker" in navigator && /^https:|^http:\/\/localhost/.test(location.protocol + "//" + location.hostname) ) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
