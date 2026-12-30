/* Fitness Tracker: screens and interactions. */
(function () {
  const FT = self.FT, Calc = FT, Store = FT.Store, Charts = FT.Charts;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const n0 = (n) => Math.round(n).toLocaleString("en-US");
  const n1 = (n) => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
  const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const COMMON = ["Roti / chapati, plain", "White rice, cooked", "Dal tadka", "Paneer butter masala", "Chicken curry", "Egg, boiled", "Idli", "Plain dosa", "Poha", "Curd / dahi, full fat", "Masala chai with sugar", "Banana"];

  let S = Store.load();
  const ui = { tab: "today", date: Calc.todayISO(), range: "30", setup: null, sheet: null, toastTimer: null };
  const today = () => Calc.todayISO();

  // ---------- helpers ----------
  const imperial = () => !!(S.profile && S.profile.units === "imperial");
  const wUnit = () => (imperial() ? "lb" : "kg");
  const wDisp = (kg) => (imperial() ? Calc.kgToLb(kg) : kg);
  const wFmt = (kg) => n1(wDisp(kg)) + " " + wUnit();
  const wIn = (v) => (imperial() ? Calc.lbToKg(v) : v);
  function commit() { if (!Store.save(S)) toast("Could not save on this device. Export to Excel now to keep your data."); }
  function dayLabel(d, long) {
    if (d === today()) return "Today";
    if (d === Calc.addDays(today(), -1)) return "Yesterday";
    return Calc.parseISO(d).toLocaleDateString("en-US", long ? { weekday: "long", month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  }
  const shortDate = (d) => Calc.parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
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
    const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const scored = [];
    for (const f of allFoods()) {
      const hay = (f.name + " " + (f.alias || "")).toLowerCase();
      if (!toks.every((t) => hay.includes(t))) continue;
      const nm = f.name.toLowerCase();
      scored.push([(f.custom ? -2 : 0) + (nm.startsWith(toks[0]) ? 0 : nm.includes(toks[0]) ? 1 : 2), f]);
    }
    return scored.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, 40).map((x) => x[1]);
  }
  const num = (id) => { const el = $("#" + id); const v = el ? parseFloat(String(el.value).replace(",", ".")) : NaN; return isNaN(v) ? null : v; };
  const val = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; };

  // ---------- shell ----------
  const ICON = {
    today: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5l3 2"/>',
    food: '<path d="M6 3v8a2 2 0 0 0 2 2v8M10 3v8M8 3v8"/><path d="M16 3c-2 1.5-3 4-3 7 0 1.5 1 2.5 3 3v8"/>',
    move: '<path d="M13 3 6 14h5l-1 7 8-12h-5z"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
  };
  const ico = (k) => '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">' + ICON[k] + "</svg>";

  function render() {
    const app = $("#app");
    if (!S.profile || ui.setup) { app.className = "setup-mode"; $("#top").innerHTML = ""; $("#main").innerHTML = renderSetup(); $("#tabs").hidden = true; afterSetup(); return; }
    app.className = "";
    const title = { today: "Today", food: "Food log", move: "Activity", progress: "Progress", settings: "Settings" }[ui.tab];
    const dated = ui.tab === "today" || ui.tab === "food" || ui.tab === "move";
    let head = '<div class="top-row"><h1>' + title + "</h1>" +
      (ui.tab === "settings" ? '<button class="icon-btn" data-act="tab" data-tab="today" aria-label="Close settings">Done</button>' : '<button class="icon-btn" data-act="tab" data-tab="settings" aria-label="Settings">' + ico("gear") + "</button>") + "</div>";
    if (dated) head += '<div class="datebar"><button data-act="day" data-d="-1" aria-label="Previous day">‹</button><label class="dl"><span>' + esc(dayLabel(ui.date, true)) + '</span><input id="dayPick" type="date" max="' + today() + '" value="' + ui.date + '" aria-label="Pick a date"></label><button data-act="day" data-d="1" aria-label="Next day"' + (ui.date >= today() ? " disabled" : "") + ">›</button></div>";
    $("#top").innerHTML = head;
    const views = { today: viewToday, food: viewFood, move: viewMove, progress: viewProgress, settings: viewSettings };
    $("#main").innerHTML = views[ui.tab]();
    $("#tabs").innerHTML = ["today", "food", "move", "progress"].map((t) => '<button class="tab' + (ui.tab === t ? " on" : "") + '" data-act="tab" data-tab="' + t + '">' + ico(t) + "<span>" + { today: "Today", food: "Food", move: "Activity", progress: "Progress" }[t] + "</span></button>").join("");
    $("#tabs").hidden = ui.tab === "settings";
    if (ui.tab === "progress") drawProgress();
    if (ui.tab === "move") drawMoveChart();
  }

  // ---------- Today ----------
  function viewToday() {
    const s = Calc.daySummary(S, ui.date), pl = S.plan, pr = S.profile;
    const over = s.eaten > s.budget;
    const frac = s.budget > 0 ? s.eaten / s.budget : 0;
    const color = over ? "var(--over)" : frac > 0.9 ? "var(--warn)" : "var(--accent)";
    const big = over ? "+" + n0(s.eaten - s.budget) : n0(Math.max(0, s.left));
    const small = over ? "kcal over" : "kcal left";
    let h = "";
    if (S.plan.ver !== 2 && !S.plan.manual) h += '<button class="banner" data-act="recalc">Your plan now counts your exercise minutes. Tap to recalculate your daily targets.</button>';
    if (needsBackup()) h += '<button class="banner" data-act="export">Back up your data to Excel. Last backup: ' + (S.lastExport ? esc(shortDate(S.lastExport)) : "never") + "</button>";
    h += '<section class="card hero"><div class="ring-wrap">' + Charts.ring(frac, color, 150, big, small) + '</div><div class="hero-stats">' +
      stat("Eaten", n0(s.eaten)) + stat("Target", n0(pl.kcal)) + stat("Burned", "+" + n0(s.burned)) + "</div>" +
      (s.planned ? '<p class="muted hero-note">Your target already includes about ' + n0(s.planned) + " kcal of daily exercise. Only burn above that adds to your budget" + (s.extra ? " (+" + n0(s.extra) + " today)." : ".") + "</p>" : "") + "</section>";
    h += '<section class="card"><h2>Macros</h2>' + macroBar("Protein", s.p, pl.protein, "var(--protein)") + macroBar("Carbs", s.c, pl.carbs, "var(--carbs)") + macroBar("Fat", s.f, pl.fat, "var(--fat)") + "</section>";
    if (s.eaten > s.budget) h += burnCard(s);
    else if (s.eaten > pl.kcal) h += '<section class="card good"><h2>Covered by your activity</h2><p>You ate ' + n0(s.eaten - pl.kcal) + " kcal over your target, and today's activity (" + n0(s.burned) + " kcal) balances it.</p></section>";
    const exPct = pr.exerciseGoalMin ? Math.min(100, (s.actMin / pr.exerciseGoalMin) * 100) : 0;
    const stPct = pr.stepsGoal ? Math.min(100, (s.steps / pr.stepsGoal) * 100) : 0;
    h += '<section class="card"><h2>Movement</h2>' + prog("Exercise", n0(s.actMin) + " / " + n0(pr.exerciseGoalMin) + " min", exPct, "var(--accent)") +
      prog("Steps", n0(s.steps) + " / " + n0(pr.stepsGoal), stPct, "var(--accent)") +
      '<div class="row-btns"><button class="btn sm" data-act="addActivity">Log activity</button><button class="btn sm ghost" data-act="editSteps">Set steps</button></div></section>';
    h += '<section class="card weigh"><div><h2>Weight</h2><p class="big">' + (s.weight != null ? wFmt(s.weight) : "Not logged") + '</p><p class="muted">' + goalLine() + '</p></div><button class="btn" data-act="weigh">' + (s.weight != null ? "Edit" : "Weigh in") + "</button></section>";
    h += '<button class="fab" data-act="addFood" data-meal="' + guessMeal() + '">+ Add food</button>';
    return h;
  }
  const stat = (l, v) => '<div class="stat"><b>' + v + "</b><span>" + l + "</span></div>";
  function macroBar(label, v, t, color) {
    const pct = t ? Math.min(100, (v / t) * 100) : 0, over = t && v > t * 1.1;
    return '<div class="mb"><div class="mb-top"><span>' + label + "</span><span><b>" + n0(v) + "</b> / " + n0(t) + " g" + (over ? ' <em class="over">over</em>' : "") + '</span></div><div class="pbar"><i style="width:' + pct + "%;background:" + color + '"></i></div></div>';
  }
  const prog = (label, text, pct, color) => '<div class="mb"><div class="mb-top"><span>' + label + "</span><span>" + text + '</span></div><div class="pbar"><i style="width:' + pct + "%;background:" + color + '"></i></div></div>';
  function guessMeal() { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 16 ? "Lunch" : h < 21 ? "Dinner" : "Snack"; }
  function goalLine() {
    const pr = S.profile, cur = Calc.latestWeightKg(S, today()), left = cur - pr.goalWeightKg;
    if (Math.abs(left) < 0.05) return "At your goal weight of " + wFmt(pr.goalWeightKg);
    const fin = S.plan && S.plan.finishDate ? " Projected goal date: " + shortDate(S.plan.finishDate) + " (" + Math.max(0, Calc.daysBetween(today(), S.plan.finishDate)) + " days)." : "";
    return n1(Math.abs(wDisp(left))) + " " + wUnit() + (left > 0 ? " to lose" : " to gain") + " to reach " + wFmt(pr.goalWeightKg) + "." + fin;
  }
  function needsBackup() {
    if (!S.foods.length && !S.weights[today()]) return false;
    if (!S.lastExport) return S.foods.length >= 5;
    return Calc.daysBetween(S.lastExport, today()) >= 7;
  }

  function burnCard(s) {
    const extra = s.eaten - s.budget;
    const opts = Calc.burnOptions(extra, s.kg);
    return '<section class="card over-card"><h2>' + n0(extra) + " kcal over today</h2><p>Burn it off with any one of these (estimates for " + wFmt(s.kg) + "):</p><div class=\"burn\">" +
      opts.map((o) => '<div class="chip"><b>' + n0(o.value) + "</b><span>" + esc(o.unit) + "</span><small>" + esc(o.label) + (o.extra ? " · " + esc(o.extra) : "") + "</small></div>").join("") +
      '</div><p class="muted">Pick one, not all. Or trim tomorrow by about ' + n0(Math.round(extra / 2 / 10) * 10) + " kcal and move a little today. Log it under Activity once done.</p>" +
      '<div class="row-btns"><button class="btn sm" data-act="addActivity">Log activity</button><button class="btn sm ghost" data-act="editSteps">Set steps</button></div></section>';
  }

  // ---------- Food ----------
  function viewFood() {
    const s = Calc.daySummary(S, ui.date);
    let h = '<section class="card sum"><div><b>' + n0(s.eaten) + '</b><span>kcal</span></div><div><b>' + n0(s.p) + '</b><span>protein g</span></div><div><b>' + n0(s.c) + '</b><span>carbs g</span></div><div><b>' + n0(s.f) + "</b><span>fat g</span></div></section>";
    for (const meal of MEALS) {
      const items = s.foods.filter((x) => x.meal === meal), t = Calc.sumFoods(items);
      h += '<section class="card meal"><div class="meal-h"><h2>' + meal + "</h2><span>" + (items.length ? n0(t.kcal) + " kcal" : "") + '</span></div>';
      h += items.map((x) => '<button class="item" data-act="editFood" data-id="' + x.id + '"><span class="nm">' + esc(x.name) + "<small>" + esc(qtyText(x)) + " · P " + n0(x.p) + " C " + n0(x.c) + " F " + n0(x.f) + "</small></span><b>" + n0(x.kcal) + "</b></button>").join("");
      h += '<button class="add-row" data-act="addFood" data-meal="' + meal + '">+ Add to ' + meal.toLowerCase() + "</button></section>";
    }
    return h;
  }
  const qtyText = (x) => (x.mode === "g" ? n1(x.qty) + " g" : n1(x.qty) + " × " + x.unit);

  // ---------- Activity ----------
  function viewMove() {
    const s = Calc.daySummary(S, ui.date), pr = S.profile;
    const acts = S.exercise.filter((x) => x.date === ui.date);
    let h = '<section class="card"><h2>Steps</h2><div class="steps-row"><p class="big">' + n0(s.steps) + '</p><span class="muted">of ' + n0(pr.stepsGoal) + ' goal</span></div>' +
      prog("", s.steps ? n0(Math.min(100, (s.steps / pr.stepsGoal) * 100)) + "%" : "0%", Math.min(100, (s.steps / pr.stepsGoal) * 100), "var(--accent)") +
      '<p class="muted">Steps above your usual ' + n0(Calc.stepsBaseline(pr.activity)) + " a day count as extra burn (" + n0(s.stepKcal) + ' kcal today).</p><button class="btn sm" data-act="editSteps">Set steps</button></section>';
    h += '<section class="card"><div class="meal-h"><h2>Workouts</h2><span>' + n0(s.actMin) + " / " + n0(pr.exerciseGoalMin) + " min</span></div>";
    h += acts.length ? acts.map((x) => '<button class="item" data-act="editAct" data-id="' + x.id + '"><span class="nm">' + esc(x.type) + "<small>" + n0(x.min) + " min</small></span><b>" + n0(x.kcal) + "</b></button>").join("") : '<p class="muted pad">No workouts logged for this day.</p>';
    h += '<button class="add-row" data-act="addActivity">+ Log a workout</button></section>';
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
    const end = today(), pr = S.profile;
    let from;
    if (ui.range === "7") from = Calc.addDays(end, -6);
    else if (ui.range === "30") from = Calc.addDays(end, -29);
    else from = pr.startDate < end ? pr.startDate : Calc.addDays(end, -29);
    return { from, end };
  }
  function viewProgress() {
    const pr = S.profile, cur = Calc.latestWeightKg(S, today());
    const planned = Calc.plannedWeight(pr, today()), diff = cur - planned;
    const losing = pr.goalWeightKg < pr.startWeightKg;
    const ahead = losing ? diff <= 0.25 : diff >= -0.25;
    const pill = Object.keys(S.weights).length < 2 ? '<span class="pill">Log a few weigh-ins</span>' :
      '<span class="pill ' + (ahead ? "ok" : "warn") + '">' + (Math.abs(diff) < 0.25 ? "On plan" : n1(Math.abs(wDisp(diff))) + " " + wUnit() + (ahead ? " ahead of plan" : " behind plan")) + "</span>";
    let h = '<div class="seg" role="tablist">' + [["7", "7 days"], ["30", "30 days"], ["all", "Whole plan"]].map((r) => '<button class="' + (ui.range === r[0] ? "on" : "") + '" data-act="range" data-r="' + r[0] + '">' + r[1] + "</button>").join("") + "</div>";
    h += '<section class="card"><div class="meal-h"><h2>Weight</h2>' + pill + '</div><div class="tiles">' +
      tile("Start", wFmt(pr.startWeightKg)) + tile("Now", wFmt(cur)) + tile("Goal", wFmt(pr.goalWeightKg)) + '</div><div id="chW"></div><p class="legend-line"><i class="k solid"></i> Your weight <i class="k dash"></i> Plan to ' + esc(shortDate(pr.targetDate)) + "</p></section>";
    h += '<section class="card"><h2>Calories per day</h2><div id="chCal"></div><p class="legend-line"><i class="k g"></i> On target <i class="k a"></i> Up to 10% over <i class="k r"></i> Over</p></section>';
    h += '<section class="card"><h2>Where your calories come from</h2><div id="chMacro"></div></section>';
    h += '<section class="card"><h2>Calories by meal</h2><div id="chMeal"></div></section>';
    h += '<section class="card"><h2>Consistency</h2><div class="tiles" id="streaks"></div></section>';
    return h;
  }
  const tile = (l, v) => '<div class="tile"><span>' + l + "</span><b>" + v + "</b></div>";

  function drawProgress() {
    const pr = S.profile, { from, end } = rangeInfo(), days = Calc.rangeDays(from, end);
    // weight
    const x0 = 0, dayIdx = (d) => Calc.daysBetween(from, d);
    const wd = Object.keys(S.weights).filter((d) => d >= from && d <= end).sort();
    const xmax = ui.range === "all" ? Math.max(dayIdx(pr.targetDate), days.length - 1) : days.length - 1;
    const ticks = []; const stepT = Math.max(1, Math.ceil(xmax / 5));
    for (let i = 0; i <= xmax; i += stepT) ticks.push({ x: i, label: shortDate(Calc.addDays(from, i)) });
    const planPts = [];
    for (let i = 0; i <= xmax; i += Math.max(1, Math.floor(xmax / 24))) { const d = Calc.addDays(from, i); if (d >= pr.startDate && d <= pr.targetDate) planPts.push({ x: i, y: wDisp(Calc.plannedWeight(pr, d)) }); }
    const lastPlan = pr.targetDate >= from && Calc.addDays(from, xmax) >= pr.targetDate;
    if (lastPlan) planPts.push({ x: dayIdx(pr.targetDate), y: wDisp(pr.goalWeightKg) });
    Charts.line($("#chW"), {
      label: "Weight over time", xmin: x0, xmax, ticks, fmt: (v) => n1(v),
      series: [
        { name: "Plan", color: "var(--muted)", dash: true, pts: planPts.filter((p, i, a) => i === 0 || p.x !== a[i - 1].x) },
        { name: "Weight", color: "var(--accent)", dots: true, end: true, tip: true, pts: wd.map((d) => ({ x: dayIdx(d), y: wDisp(S.weights[d]), tip: esc(shortDate(d)) + " · " + wFmt(S.weights[d]) })) },
      ],
    });
    // calories
    const shown = days.length > 84 ? days.slice(-84) : days;
    Charts.bars($("#chCal"), {
      label: "Calories per day", target: S.plan.kcal, fmt: (v) => n0(v),
      bars: shown.map((d) => {
        const s = Calc.daySummary(S, d), has = s.foods.length > 0;
        const col = !has ? "var(--grid)" : s.eaten <= s.budget ? "var(--good)" : s.eaten <= s.budget * 1.1 ? "var(--warn)" : "var(--over)";
        return { label: shortDate(d), v: s.eaten, color: col, tip: esc(shortDate(d)) + " · " + (has ? n0(s.eaten) + " kcal (budget " + n0(s.budget) + ")" : "nothing logged") };
      }),
    });
    // donuts over logged days in range
    let p = 0, c = 0, f = 0, logged = 0; const meal = { Breakfast: 0, Lunch: 0, Dinner: 0, Snack: 0 }; let kc = 0;
    for (const d of days) { const s = Calc.daySummary(S, d); if (!s.foods.length) continue; logged++; p += s.p; c += s.c; f += s.f; for (const x of s.foods) meal[x.meal] = (meal[x.meal] || 0) + x.kcal; kc += s.eaten; }
    const mk = p * 4 + c * 4 + f * 9, per = (g) => (logged ? n0(g / logged) : "0");
    Charts.donut($("#chMacro"), {
      label: "Calories from protein, carbs and fat", empty: "Log some food to see your protein, carbs and fat split.",
      center: { title: logged ? n0(kc / logged) : "0", sub: "kcal / day" },
      slices: [
        { label: "Protein", v: p * 4, color: "var(--protein)", text: Math.round((p * 4 / (mk || 1)) * 100) + "% · " + per(p) + " g/day" },
        { label: "Carbs", v: c * 4, color: "var(--carbs)", text: Math.round((c * 4 / (mk || 1)) * 100) + "% · " + per(c) + " g/day" },
        { label: "Fat", v: f * 9, color: "var(--fat)", text: Math.round((f * 9 / (mk || 1)) * 100) + "% · " + per(f) + " g/day" },
      ],
    });
    const mcol = { Breakfast: "var(--m1)", Lunch: "var(--m2)", Dinner: "var(--m3)", Snack: "var(--m4)" };
    Charts.donut($("#chMeal"), {
      label: "Calories by meal", empty: "Log some food to see calories by meal.", center: { title: n0(kc), sub: "kcal total" },
      slices: MEALS.map((m) => ({ label: m, v: meal[m], color: mcol[m], text: n0(meal[m]) + " kcal" })),
    });
    // streaks
    let foodStreak = 0, exStreak = 0, onTarget = 0, tracked = 0;
    for (let d = today(); ; d = Calc.addDays(d, -1)) { const s = Calc.daySummary(S, d); if (s.foods.length) foodStreak++; else if (d !== today()) break; if (d < pr.startDate) break; }
    for (let d = today(); ; d = Calc.addDays(d, -1)) { const m = S.exercise.filter((x) => x.date === d).reduce((a, x) => a + x.min, 0); if (m >= pr.exerciseGoalMin) exStreak++; else if (d !== today()) break; if (d < pr.startDate) break; }
    for (const d of Calc.rangeDays(pr.startDate, today())) { const s = Calc.daySummary(S, d); if (s.foods.length) { tracked++; if (s.eaten <= s.budget) onTarget++; } }
    $("#streaks").innerHTML = tile("Food logging streak", foodStreak + (foodStreak === 1 ? " day" : " days")) + tile("Exercise goal streak", exStreak + (exStreak === 1 ? " day" : " days")) + tile("Days within budget", onTarget + " / " + tracked);
  }

  // ---------- Settings ----------
  function viewSettings() {
    const pr = S.profile, pl = S.plan;
    let h = '<section class="card"><h2>Your daily plan</h2><div class="tiles four">' + tile("Calories", n0(pl.kcal)) + tile("Protein", n0(pl.protein) + " g") + tile("Carbs", n0(pl.carbs) + " g") + tile("Fat", n0(pl.fat) + " g") + "</div>" +
      (pl.finishDate ? '<div class="kv"><span>Projected goal date</span><b>' + esc(shortDate(pl.finishDate)) + " (" + Math.max(0, Calc.daysBetween(today(), pl.finishDate)) + " days)</b></div>" : "") +
      (pl.workoutKcal ? '<div class="kv"><span>Daily exercise in plan</span><b>' + n0(pr.exerciseGoalMin) + " min (about " + n0(pl.workoutKcal) + " kcal)</b></div>" : "") +
      '<p class="muted">Goal: ' + wFmt(pr.startWeightKg) + " to " + wFmt(pr.goalWeightKg) + " by " + esc(shortDate(pr.targetDate)) + (pl.manual ? ". Targets set by hand." : ".") + "</p>" +
      '<div class="row-btns"><button class="btn sm" data-act="recalc">Recalculate from latest weight</button><button class="btn sm ghost" data-act="editProfile">Change goal or profile</button><button class="btn sm ghost" data-act="editTargets">Set targets by hand</button></div></section>';
    h += '<section class="card"><h2>Daily goals</h2><div class="kv"><span>Exercise</span><b>' + n0(pr.exerciseGoalMin) + ' min</b></div><div class="kv"><span>Steps</span><b>' + n0(pr.stepsGoal) + '</b></div><div class="row-btns"><button class="btn sm ghost" data-act="editGoals">Change goals</button></div></section>';
    h += '<section class="card"><h2>Excel backup</h2><p class="muted">Your data lives on this phone. Export saves everything to an Excel workbook (daily summary, food log, exercise, weight, steps, goals). Import brings it back, for example on a new phone.</p><div class="kv"><span>Last export</span><b>' + (S.lastExport ? esc(dayLabel(S.lastExport, false)) : "Never") + '</b></div><div class="row-btns"><button class="btn" data-act="export">Export to Excel</button><button class="btn ghost" data-act="importPick">Import from Excel</button></div><input type="file" id="importFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></section>';
    h += '<section class="card"><h2>Units</h2><div class="seg"><button class="' + (!imperial() ? "on" : "") + '" data-act="units" data-u="metric">kg</button><button class="' + (imperial() ? "on" : "") + '" data-act="units" data-u="imperial">lb</button></div></section>';
    h += '<section class="card"><h2>About the numbers</h2><p class="muted">Calories come from the Mifflin-St Jeor equation and your activity level. Weight change uses about 7,700 kcal per kg. Food values are typical estimates, so portions and recipes will differ. Activity burn uses MET values and your weight. This is general guidance, not medical advice.</p></section>';
    h += '<section class="card"><button class="btn danger" data-act="reset">Erase all data on this phone</button></section>';
    return h;
  }

  // ---------- Sheets ----------
  function openSheet(title, body, after) {
    closeSheet(true);
    const r = $("#sheet-root");
    r.innerHTML = '<div class="scrim" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="grab"></div><div class="sheet-h"><h2>' + esc(title) + '</h2><button class="icon-btn" data-act="closeSheet" aria-label="Close">Close</button></div><div class="sheet-b">' + body + "</div></div>";
    document.body.classList.add("sheet-open");
    requestAnimationFrame(() => r.classList.add("show"));
    if (after) after();
  }
  function closeSheet(quick) { const r = $("#sheet-root"); r.classList.remove("show"); r.innerHTML = ""; document.body.classList.remove("sheet-open"); }

  // --- add / edit food ---
  function foodSheet(meal) {
    ui.sheet = { meal, date: ui.date };
    const body = '<input id="fs" class="search" type="search" placeholder="Search foods, e.g. dal, roti, paneer" autocomplete="off" autocapitalize="off" enterkeyhint="search"><div id="fres"></div><button class="btn ghost block" data-act="customFood">Create a custom food</button>';
    openSheet("Add to " + meal.toLowerCase(), body, () => { listFoods(""); $("#fs").addEventListener("input", (e) => listFoods(e.target.value)); });
  }
  function listFoods(q) {
    let list, head = "";
    if (q.trim()) { list = searchFoods(q); if (!list.length) { $("#fres").innerHTML = '<p class="muted pad">No match. Try another word, or create a custom food below.</p>'; return; } }
    else {
      const rec = recentFoods(), common = COMMON.map((n) => FT.FOODS.find((f) => f.name === n)).filter(Boolean);
      list = []; const seen = new Set();
      const sec = (t, arr) => { const a = arr.filter((f) => !seen.has(f.name)); a.forEach((f) => seen.add(f.name)); return a.length ? '<h3>' + t + "</h3>" + a.map(foodRow).join("") : ""; };
      $("#fres").innerHTML = sec("My foods", S.myFoods) + sec("Recent", rec) + sec("Common", common);
      return;
    }
    $("#fres").innerHTML = list.map(foodRow).join("");
  }
  function foodRow(f) { return '<button class="item" data-act="pickFood" data-name="' + esc(f.name) + '"><span class="nm">' + esc(f.name) + "<small>" + esc(f.unit) + " · P " + n0(f.p) + " C " + n0(f.c) + " F " + n0(f.f) + "</small></span><b>" + n0(f.kcal) + "</b></button>"; }

  function detailSheet(food, opts) {
    const e = opts.entry;
    ui.sheet = Object.assign({}, ui.sheet, { food, mode: e ? e.mode : "srv", editing: e || null });
    const meal = e ? e.meal : ui.sheet.meal;
    const qty0 = e ? e.qty : 1;
    const body = '<p class="muted">' + esc(food.unit) + " = " + n0(food.kcal) + " kcal · P " + n1(food.p) + " C " + n1(food.c) + " F " + n1(food.f) + "</p>" +
      '<div class="seg"><button id="mSrv" class="' + (ui.sheet.mode === "srv" ? "on" : "") + '" data-act="mode" data-m="srv">Servings</button><button id="mG" class="' + (ui.sheet.mode === "g" ? "on" : "") + '" data-act="mode" data-m="g">Grams</button></div>' +
      '<div class="stepper"><button data-act="step" data-s="-1" aria-label="Less">−</button><input id="qty" type="text" inputmode="decimal" value="' + qty0 + '" aria-label="Quantity"><button data-act="step" data-s="1" aria-label="More">+</button></div><p id="qlabel" class="muted center"></p>' +
      '<div class="preview" id="prev"></div>' +
      '<label class="lbl">Meal</label><div class="seg" id="mealSeg">' + MEALS.map((m) => '<button class="' + (m === meal ? "on" : "") + '" data-act="mealPick" data-m="' + m + '">' + m + "</button>").join("") + "</div>" +
      '<div class="row-btns"><button class="btn block" data-act="saveFood">' + (e ? "Save changes" : "Add to log") + "</button>" + (e ? '<button class="btn danger block" data-act="delFood">Delete</button>' : "") + "</div>";
    openSheet(e ? "Edit entry" : food.name, body, () => { ui.sheet.meal = meal; $("#qty").addEventListener("input", updatePreview); updatePreview(); });
  }
  function curQty() { const v = parseFloat(String(val("qty")).replace(",", ".")); return isNaN(v) || v <= 0 ? 0 : v; }
  function updatePreview() {
    const st = ui.sheet, f = st.food, q = curQty(), k = st.mode === "g" ? q / (f.g || 100) : q;
    $("#qlabel").textContent = st.mode === "g" ? "grams (a serving is about " + n0(f.g || 100) + " g)" : "× " + f.unit;
    $("#prev").innerHTML = '<div><b>' + n0(f.kcal * k) + "</b><span>kcal</span></div><div><b>" + n0(f.p * k) + "</b><span>protein g</span></div><div><b>" + n0(f.c * k) + "</b><span>carbs g</span></div><div><b>" + n0(f.f * k) + "</b><span>fat g</span></div>";
  }
  function customSheet() {
    const body = '<label class="lbl" for="cn">Food name</label><input id="cn" type="text" placeholder="e.g. Mom\'s rajma" autocomplete="off">' +
      '<div class="two"><div><label class="lbl" for="cu">Serving</label><input id="cu" type="text" placeholder="1 katori" value="1 serving"></div><div><label class="lbl" for="cg">Serving grams</label><input id="cg" type="text" inputmode="decimal" placeholder="optional"></div></div>' +
      '<div class="two"><div><label class="lbl" for="ck">Calories</label><input id="ck" type="text" inputmode="decimal" placeholder="per serving"></div><div><label class="lbl" for="cp">Protein g</label><input id="cp" type="text" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="two"><div><label class="lbl" for="cc">Carbs g</label><input id="cc" type="text" inputmode="decimal" placeholder="0"></div><div><label class="lbl" for="cf">Fat g</label><input id="cf" type="text" inputmode="decimal" placeholder="0"></div></div>' +
      '<label class="chk"><input id="csave" type="checkbox" checked> Save to My foods</label><p id="cerr" class="err" hidden></p><button class="btn block" data-act="customNext">Continue</button>';
    openSheet("Custom food", body, () => $("#cn").focus());
  }
  function addEntryFromSheet() {
    const st = ui.sheet, q = curQty();
    if (!q) { toast("Enter a quantity above zero."); return; }
    if (st.editing) {
      const e = S.foods.find((x) => x.id === st.editing.id);
      if (e) { e.mode = st.mode; e.qty = q; e.meal = st.meal; Store.scaleEntry(e); }
    } else {
      S.foods.push(Store.makeEntry({ date: st.date, meal: st.meal, food: st.food, mode: st.mode, qty: q }));
    }
    commit(); closeSheet(); toast(st.editing ? "Updated" : "Added " + st.food.name); render();
  }

  // --- activity ---
  function activitySheet(entry) {
    const kg = Calc.latestWeightKg(S, ui.date);
    ui.sheet = { editing: entry || null, kg };
    const sel = entry ? (Calc.ACTIVITIES.find((a) => a.name === entry.type) || {}).id : "brisk";
    const body = '<label class="lbl" for="at">Activity</label><select id="at">' + Calc.ACTIVITIES.map((a) => '<option value="' + a.id + '"' + (a.id === sel ? " selected" : "") + ">" + esc(a.name) + "</option>").join("") + "</select>" +
      '<label class="lbl" for="am">Minutes</label><input id="am" type="text" inputmode="numeric" value="' + (entry ? entry.min : 30) + '"><div class="preview" id="aprev"></div><p class="muted">Estimated for ' + wFmt(kg) + ".</p>" +
      '<div class="row-btns"><button class="btn block" data-act="saveAct">' + (entry ? "Save changes" : "Log workout") + "</button>" + (entry ? '<button class="btn danger block" data-act="delAct">Delete</button>' : "") + "</div>";
    openSheet(entry ? "Edit workout" : "Log a workout", body, () => { const u = () => { const a = Calc.ACTIVITIES.find((x) => x.id === val("at")), m = num("am") || 0; $("#aprev").innerHTML = "<div><b>" + n0(Calc.activityKcal(a.met, kg, m)) + "</b><span>kcal burned</span></div><div><b>" + n0(m) + "</b><span>minutes</span></div>"; }; $("#at").addEventListener("change", u); $("#am").addEventListener("input", u); u(); });
  }
  function simpleNumberSheet(title, label, value, act, extra) {
    openSheet(title, '<label class="lbl" for="nv">' + esc(label) + '</label><input id="nv" type="text" inputmode="decimal" value="' + esc(value) + '">' + (extra || "") + '<button class="btn block" data-act="' + act + '">Save</button>', () => { const el = $("#nv"); el.focus(); el.select(); });
  }

  // ---------- Setup ----------
  function defaultForm() {
    const pr = S.profile, t = today();
    const cur = pr ? Calc.latestWeightKg(S, t) : null;
    return {
      units: pr ? pr.units : "metric", sex: pr ? pr.sex : "male", age: pr ? pr.age : "", heightCm: pr ? pr.heightCm : "",
      weightKg: cur || "", goalKg: pr ? pr.goalWeightKg : "", target: pr ? pr.targetDate : (t < "2027-03-20" ? "2027-03-20" : Calc.addDays(t, 80)),
      activity: pr ? pr.activity : "light", exMin: pr ? pr.exerciseGoalMin : 30, steps: pr ? pr.stepsGoal : 8000,
    };
  }
  function renderSetup() {
    const st = ui.setup || (ui.setup = { step: "form", form: defaultForm() });
    if (st.step === "plan") return renderPlan(st);
    const f = st.form, im = f.units === "imperial";
    const wv = (kg) => (kg === "" ? "" : n1(im ? Calc.kgToLb(kg) : kg));
    const ftIn = f.heightCm === "" ? ["", ""] : (() => { const tot = f.heightCm / 2.54; return [Math.floor(tot / 12), Math.round(tot % 12)]; })();
    return '<div class="setup"><h1>' + (S.profile ? "Update your goal" : "Set up your goal") + "</h1><p class=\"muted\">Tell me a little about you and your target. I will work out how many calories, protein, carbs and fat to eat each day.</p>" +
      '<div class="seg"><button class="' + (!im ? "on" : "") + '" data-act="setUnits" data-u="metric">Metric (kg, cm)</button><button class="' + (im ? "on" : "") + '" data-act="setUnits" data-u="imperial">Imperial (lb, ft)</button></div>' +
      '<label class="lbl">Sex</label><div class="seg"><button class="' + (f.sex === "male" ? "on" : "") + '" data-act="setSex" data-s="male">Male</button><button class="' + (f.sex === "female" ? "on" : "") + '" data-act="setSex" data-s="female">Female</button></div>' +
      '<div class="two"><div><label class="lbl" for="su_age">Age</label><input id="su_age" type="text" inputmode="numeric" value="' + esc(f.age) + '"></div>' +
      (im ? '<div><label class="lbl">Height</label><div class="two tight"><input id="su_ft" type="text" inputmode="numeric" placeholder="ft" value="' + ftIn[0] + '" aria-label="Feet"><input id="su_in" type="text" inputmode="numeric" placeholder="in" value="' + ftIn[1] + '" aria-label="Inches"></div></div>'
        : '<div><label class="lbl" for="su_cm">Height (cm)</label><input id="su_cm" type="text" inputmode="decimal" value="' + esc(f.heightCm === "" ? "" : Math.round(f.heightCm)) + '"></div>') + "</div>" +
      '<div class="two"><div><label class="lbl" for="su_w">Current weight (' + (im ? "lb" : "kg") + ')</label><input id="su_w" type="text" inputmode="decimal" value="' + wv(f.weightKg) + '"></div>' +
      '<div><label class="lbl" for="su_g">Goal weight (' + (im ? "lb" : "kg") + ')</label><input id="su_g" type="text" inputmode="decimal" value="' + wv(f.goalKg) + '"></div></div>' +
      '<label class="lbl" for="su_t">Reach goal by</label><input id="su_t" type="date" value="' + esc(f.target) + '" min="' + Calc.addDays(today(), 7) + '">' +
      '<label class="lbl" for="su_a">Daily activity level</label><select id="su_a">' + Object.keys(Calc.ACTIVITY).map((k) => '<option value="' + k + '"' + (f.activity === k ? " selected" : "") + ">" + Calc.ACTIVITY[k].label + " - " + Calc.ACTIVITY[k].hint + "</option>").join("") + "</select>" +
      '<div class="two"><div><label class="lbl" for="su_e">Exercise goal (min/day)</label><input id="su_e" type="text" inputmode="numeric" value="' + esc(f.exMin) + '"></div><div><label class="lbl" for="su_s">Steps goal</label><input id="su_s" type="text" inputmode="numeric" value="' + esc(f.steps) + '"></div></div>' +
      '<p id="su_err" class="err" hidden></p><button class="btn block" data-act="buildPlan">Build my plan</button>' + (S.profile ? '<button class="btn ghost block" data-act="cancelSetup">Cancel</button>' : "") + "</div>";
  }
  function readForm() {
    const f = ui.setup.form, im = f.units === "imperial", errs = [];
    const age = num("su_age"); let cm;
    if (im) { const ft = num("su_ft"), inch = num("su_in") || 0; cm = ft === null ? null : (ft * 12 + inch) * 2.54; } else cm = num("su_cm");
    let w = num("su_w"), g = num("su_g");
    if (im) { w = w === null ? null : Calc.lbToKg(w); g = g === null ? null : Calc.lbToKg(g); }
    const target = val("su_t"), exMin = num("su_e"), steps = num("su_s");
    if (age === null || age < 14 || age > 90) errs.push("Enter an age between 14 and 90.");
    if (cm === null || cm < 120 || cm > 230) errs.push("Enter a height between 120 and 230 cm (about 4 ft to 7 ft 6 in).");
    if (w === null || w < 30 || w > 300) errs.push("Enter your current weight.");
    if (g === null || g < 30 || g > 300) errs.push("Enter a goal weight.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(target) || Calc.daysBetween(today(), target) < 7) errs.push("Pick a date at least a week from today.");
    Object.assign(f, { age: age === null ? "" : age, heightCm: cm === null ? "" : cm, weightKg: w === null ? "" : w, goalKg: g === null ? "" : g, target: target || f.target, activity: val("su_a") || f.activity, exMin: exMin === null ? 30 : exMin, steps: steps === null ? 8000 : steps });
    return errs;
  }
  function planFromForm(f) {
    return Calc.makePlan({ sex: f.sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goalKg: f.goalKg, activity: f.activity, exerciseMin: f.exMin, days: Calc.daysBetween(today(), f.target) });
  }
  function renderPlan(st) {
    const f = st.form, p = st.plan, im = f.units === "imperial";
    const W = (kg) => n1(im ? Calc.kgToLb(kg) : kg) + (im ? " lb" : " kg");
    const warns = [];
    if (p.goal === "lose" && p.capped) warns.push("Reaching " + W(f.goalKg) + " by " + shortDate(f.target) + " would need a bigger daily deficit than is safe, so your calories are held at the safe limit and moving this date earlier will not change them. At this pace you would get there around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b>.");
    if (p.floored) warns.push("Your calories are held at a minimum of " + n0(p.kcal) + " a day. Going lower is not recommended without a doctor.");
    if (p.goal === "gain" && p.capped) warns.push("Gaining that fast would mostly add fat. The plan uses a steady surplus instead, finishing around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b>.");
    let h = '<div class="setup"><h1>Your daily plan</h1><section class="card plan"><div class="plan-kcal"><b>' + n0(p.kcal) + "</b><span>calories a day</span></div><div class=\"tiles\">" +
      '<div class="tile p"><span>Protein</span><b>' + n0(p.protein) + " g</b></div><div class=\"tile c\"><span>Carbs</span><b>" + n0(p.carbs) + " g</b></div><div class=\"tile f\"><span>Fat</span><b>" + n0(p.fat) + " g</b></div></div>" +
      (p.finishDays ? '<p class="finish">Projected to reach ' + W(f.goalKg) + " around <b>" + esc(shortDate(Calc.addDays(today(), p.finishDays))) + "</b> (" + p.finishDays + " days)</p>" : "") + "</section>";
    h += '<section class="card"><h2>How this is worked out</h2><ul class="how"><li>Your body burns about <b>' + n0(p.bmr) + "</b> kcal at rest and about <b>" + n0(p.tdee) + "</b> kcal a day with your activity.</li>" +
      (p.goal === "maintain" ? "<li>You are at your goal weight, so the plan matches what you burn.</li>" : "<li>Going from " + W(f.weightKg) + " to " + W(f.goalKg) + " by " + esc(shortDate(f.target)) + " means " + (p.goal === "lose" ? "eating about <b>" + n0(Math.abs(p.deficit)) + "</b> kcal less than you burn" : "eating about <b>" + n0(Math.abs(p.deficit)) + "</b> kcal more than you burn") + ", roughly " + n1(Math.abs(im ? Calc.kgToLb(p.weeklyKg) : p.weeklyKg)) + (im ? " lb" : " kg") + " a week.</li>") +
      (p.workoutKcal ? "<li>Your <b>" + n0(f.exMin) + " min</b> of daily exercise adds about <b>" + n0(p.workoutKcal) + "</b> kcal to what you burn, so it raises your calories and shortens the time to your goal.</li>" : "<li>No daily exercise is counted. Add exercise minutes to eat a little more and reach your goal sooner.</li>") +
      "<li>Protein is set near 1.8 g per kg of body weight, fat at about 27% of calories, and carbs fill the rest.</li></ul>" +
      warns.map((w) => '<p class="note">' + w + "</p>").join("") + '<p class="muted">General guidance, not medical advice. Talk to a doctor before big changes, especially with a health condition.</p></section>';
    h += '<button class="btn block" data-act="startTracking">' + (S.profile ? "Save this plan" : "Start tracking") + '</button><button class="btn ghost block" data-act="backToForm">Change my answers</button>';
    if (p.capped && p.finishDays && p.goal !== "maintain") h += '<button class="btn ghost block" data-act="useRealistic">Use ' + esc(shortDate(Calc.addDays(today(), p.finishDays))) + " as my goal date</button>";
    return h + "</div>";
  }
  function afterSetup() { window.scrollTo(0, 0); }

  function applyPlan(st) {
    const f = st.form, p = st.plan, t = today();
    const was = S.profile;
    S.profile = { units: f.units, sex: f.sex, age: f.age, heightCm: f.heightCm, activity: f.activity, startWeightKg: f.weightKg, goalWeightKg: f.goalKg, startDate: t, targetDate: f.target, exerciseGoalMin: f.exMin, stepsGoal: f.steps };
    S.plan = { ver: 2, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, bmr: p.bmr, tdee: p.tdee, workoutKcal: p.workoutKcal, deficit: p.deficit, weeklyKg: p.weeklyKg, finishDays: p.finishDays, finishDate: p.finishDays ? Calc.addDays(t, p.finishDays) : null, manual: false, createdAt: t };
    if (!st.recalc || S.weights[t] == null) S.weights[t] = Calc.round(f.weightKg, 1);
    commit(); ui.setup = null; ui.tab = "today"; ui.date = t; render();
    toast(was ? "Plan updated" : "You are set. Add your first meal.");
  }

  // ---------- Export / import ----------
  async function doExport() {
    const t = today(), bytes = Store.exportBytes(S, t), name = "Fitness-Tracker-" + t + ".xlsx";
    const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const file = new File([bytes], name, { type });
    const done = () => { S.lastExport = t; commit(); toast("Exported " + name); render(); };
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); done(); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const url = URL.createObjectURL(file), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000); done();
  }
  async function doImport(file) {
    try {
      const data = await Store.importBytes(new Uint8Array(await file.arrayBuffer()));
      openSheet("Import this workbook?", "<p>Found <b>" + data.foods.length + "</b> food entries, <b>" + data.exercise.length + "</b> workouts and <b>" + Object.keys(data.weights).length + "</b> weigh-ins" + (data.profile ? " plus your goal and daily plan" : "") + ".</p><p class=\"muted\">This replaces everything currently on this phone.</p><button class=\"btn block\" data-act=\"confirmImport\">Replace my data</button><button class=\"btn ghost block\" data-act=\"closeSheet\">Cancel</button>");
      ui.pendingImport = data;
    } catch (e) { toast(e.message || "Could not read that file."); }
  }

  // ---------- actions ----------
  const ACT = {
    tab(el) { ui.tab = el.dataset.tab; window.scrollTo(0, 0); render(); },
    day(el) { const d = Calc.addDays(ui.date, +el.dataset.d); if (d <= today()) { ui.date = d; render(); } },
    addFood(el) { foodSheet(el.dataset.meal || guessMeal()); },
    pickFood(el) { const f = findFood(el.dataset.name) || recentFoods().find((x) => x.name === el.dataset.name); if (f) detailSheet(f, {}); },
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
    delFood() { const id = ui.sheet.editing.id; S.foods = S.foods.filter((x) => x.id !== id); commit(); closeSheet(); toast("Deleted"); render(); },
    customFood: customSheet,
    customNext() {
      const name = val("cn"), kcal = num("ck"), err = $("#cerr");
      if (!name || kcal === null || kcal < 0) { err.textContent = "Enter a name and the calories per serving."; err.hidden = false; return; }
      const food = { id: "c" + Store.uid(), name, unit: val("cu") || "1 serving", g: num("cg") || 100, kcal, p: num("cp") || 0, c: num("cc") || 0, f: num("cf") || 0, custom: true };
      if ($("#csave").checked) { S.myFoods = S.myFoods.filter((x) => x.name !== name); S.myFoods.unshift(food); commit(); }
      detailSheet(food, {});
    },
    addActivity() { activitySheet(null); },
    editAct(el) { const e = S.exercise.find((x) => x.id === el.dataset.id); if (e) activitySheet(e); },
    saveAct() {
      const a = Calc.ACTIVITIES.find((x) => x.id === val("at")), m = num("am");
      if (!m || m <= 0) { toast("Enter the minutes."); return; }
      const kcal = Math.round(Calc.activityKcal(a.met, ui.sheet.kg, m)), ed = ui.sheet.editing;
      if (ed) { const e = S.exercise.find((x) => x.id === ed.id); Object.assign(e, { type: a.name, min: m, kcal }); }
      else S.exercise.push({ id: Store.uid(), date: ui.date, type: a.name, min: m, kcal });
      commit(); closeSheet(); toast("Logged " + a.name); render();
    },
    delAct() { const id = ui.sheet.editing.id; S.exercise = S.exercise.filter((x) => x.id !== id); commit(); closeSheet(); render(); },
    editSteps() { simpleNumberSheet("Steps for " + dayLabel(ui.date).toLowerCase(), "Total steps", S.steps[ui.date] || "", "saveSteps"); },
    saveSteps() { const v = num("nv"); if (v === null || v < 0) { toast("Enter a number."); return; } if (v === 0) delete S.steps[ui.date]; else S.steps[ui.date] = Math.round(v); commit(); closeSheet(); render(); },
    weigh() { const cur = S.weights[ui.date]; simpleNumberSheet("Weight for " + dayLabel(ui.date).toLowerCase(), "Weight (" + wUnit() + ")", cur != null ? n1(wDisp(cur)) : n1(wDisp(Calc.latestWeightKg(S, ui.date))), "saveWeight", cur != null ? '<button class="btn ghost block" data-act="clearWeight">Remove this weigh-in</button>' : ""); },
    saveWeight() { const v = num("nv"); const kg = v === null ? null : wIn(v); if (kg === null || kg < 30 || kg > 300) { toast("Enter a realistic weight."); return; } S.weights[ui.date] = Calc.round(kg, 2); commit(); closeSheet(); toast("Weight saved"); render(); },
    clearWeight() { delete S.weights[ui.date]; commit(); closeSheet(); render(); },
    closeSheet() { closeSheet(); },
    range(el) { ui.range = el.dataset.r; render(); },
    units(el) { S.profile.units = el.dataset.u; commit(); render(); },
    // setup
    setUnits(el) { readForm(); ui.setup.form.units = el.dataset.u; render(); },
    setSex(el) { readForm(); ui.setup.form.sex = el.dataset.s; render(); },
    buildPlan() {
      const errs = readForm(), box = $("#su_err");
      if (errs.length) { box.innerHTML = errs.map(esc).join("<br>"); box.hidden = false; return; }
      ui.setup.plan = planFromForm(ui.setup.form); ui.setup.step = "plan"; render();
    },
    backToForm() { ui.setup.step = "form"; render(); },
    useRealistic() { const f = ui.setup.form; f.target = Calc.addDays(today(), ui.setup.plan.finishDays); ui.setup.plan = planFromForm(f); render(); },
    startTracking() { applyPlan(ui.setup); },
    cancelSetup() { ui.setup = null; render(); },
    editProfile() { ui.setup = { step: "form", form: defaultForm() }; render(); },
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
      openSheet("Daily goals", '<div class="two"><div><label class="lbl" for="ge">Exercise min</label><input id="ge" type="text" inputmode="numeric" value="' + pr.exerciseGoalMin + '"></div><div><label class="lbl" for="gs">Steps</label><input id="gs" type="text" inputmode="numeric" value="' + pr.stepsGoal + '"></div></div><button class="btn block" data-act="saveGoals">Save</button>');
    },
    saveGoals() {
      const e = num("ge"), s = num("gs"); if (!e || !s) { toast("Enter both goals."); return; }
      const changed = Math.round(e) !== S.profile.exerciseGoalMin;
      S.profile.exerciseGoalMin = Math.round(e); S.profile.stepsGoal = Math.round(s); commit(); closeSheet();
      if (changed && !S.plan.manual) { ACT.recalc(); toast("Exercise changed, so your plan is recalculated. Review and save it."); } else render();
    },
    export: doExport,
    importPick() { $("#importFile").click(); },
    confirmImport() { S = Store.normalize(ui.pendingImport); ui.pendingImport = null; commit(); closeSheet(); ui.setup = null; ui.tab = S.profile ? "today" : "today"; ui.date = today(); render(); toast("Data imported"); },
    reset() { openSheet("Erase everything?", '<p>This deletes your goal, food log, workouts and weight history from this phone. Export to Excel first if you want a copy.</p><button class="btn danger block" data-act="confirmReset">Erase everything</button><button class="btn ghost block" data-act="closeSheet">Keep my data</button>'); },
    confirmReset() { S = Store.emptyData(); commit(); closeSheet(); ui.setup = null; ui.tab = "today"; ui.date = today(); render(); },
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (el && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "dayPick") { const v = e.target.value; if (v && v <= today()) { ui.date = v; render(); } return; } if (e.target.id === "importFile" && e.target.files[0]) { doImport(e.target.files[0]); e.target.value = ""; } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ui.sheet) closeSheet(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && ui.date !== today() && ui.tab === "today") { /* keep user's chosen day */ } });

  // test hooks (used by the automated check, harmless in production)
  self.FT.__app = { get S() { return S; }, ui, render, ACT };

  render();
  if ("serviceWorker" in navigator && /^https:|^http:\/\/localhost/.test(location.protocol + "//" + location.hostname) ) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
