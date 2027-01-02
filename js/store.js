/* Data model, local storage, and the Excel export / import mapping. */
(function (root) {
  const FT = root.FT || (root.FT = {});
  const Calc = typeof require !== "undefined" ? require("./calc.js") : FT;
  const X = typeof require !== "undefined" ? require("./xlsx.js") : FT;
  const KEY = "ft.data.v1";

  // Backup settings: auto = last automatic copy kept in the app, saved = last time a file was saved to Files (both ISO times).
  function backupPrefs(b) {
    const o = Object.assign({ on: true, hours: 12, kind: "full", auto: null, saved: null }, b && typeof b === "object" ? b : {});
    if (![12, 24, 168].includes(o.hours)) o.hours = 12;
    if (o.kind !== "full" && o.kind !== "excel") o.kind = "full";
    o.on = o.on !== false;
    return o;
  }
  const emptyData = () => ({
    v: 1, profile: null, plan: null, foods: [], exercise: [], drinks: [], savedMeals: [], checkIns: [], planHistory: [], steps: {}, weights: {}, myFoods: [], lastExport: null, reminderState: null, dayState: null, streakSeen: 0, photos: [], photoSkip: null, photoOff: false, backup: backupPrefs(),
  });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function normalize(d) {
    const e = emptyData();
    const o = Object.assign(e, d || {});
    for (const k of ["foods", "exercise", "drinks", "savedMeals", "checkIns", "planHistory", "myFoods", "photos"]) if (!Array.isArray(o[k])) o[k] = [];
    for (const k of ["steps", "weights"]) if (!o[k] || typeof o[k] !== "object") o[k] = {};
    o.backup = backupPrefs(o.backup);
    return o;
  }

  function load() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(KEY);
      return normalize(raw ? JSON.parse(raw) : null);
    } catch (e) { return emptyData(); }
  }
  let saveError = false;
  function save(data) {
    try { root.localStorage.setItem(KEY, JSON.stringify(data)); saveError = false; }
    catch (e) { saveError = true; }
    return !saveError;
  }

  // ---- food entry maths ----
  function factor(entry) { return entry.mode === "g" ? entry.qty / (entry.sg || 100) : entry.qty; }
  function scaleEntry(entry) {
    const k = factor(entry);
    entry.kcal = Math.round(entry.per.kcal * k);
    entry.p = Calc.round(entry.per.p * k, 1);
    entry.c = Calc.round(entry.per.c * k, 1);
    entry.f = Calc.round(entry.per.f * k, 1);
    return entry;
  }
  function makeEntry({ date, meal, food, mode, qty }) {
    return scaleEntry({
      id: uid(), date, meal, name: food.name, mode, qty,
      unit: food.unit || "serving", sg: food.g || 100,
      per: { kcal: food.kcal, p: food.p, c: food.c, f: food.f },
      kcal: 0, p: 0, c: 0, f: 0,
    });
  }

  // ---- copying and saved meals ----
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function cloneEntry(e, date, meal) { const c = clone(e); c.id = uid(); c.date = date; if (meal) c.meal = meal; return c; }
  function cloneDrink(e, date) { const c = clone(e); c.id = uid(); c.date = date; return c; }
  function snapshotMeal(name, slot, entries) {
    return { id: uid(), name, slot, items: entries.map((e) => ({ name: e.name, mode: e.mode, qty: e.qty, unit: e.unit, sg: e.sg, per: clone(e.per) })) };
  }
  function mealEntries(saved, date, slot) {
    return saved.items.map((it) => scaleEntry({ id: uid(), date, meal: slot || saved.slot, name: it.name, mode: it.mode, qty: it.qty, unit: it.unit, sg: it.sg, per: clone(it.per), kcal: 0, p: 0, c: 0, f: 0 }));
  }
  function mealTotals(saved) { return mealEntries(saved, "", "").reduce((t, e) => ({ kcal: t.kcal + e.kcal, p: t.p + e.p, c: t.c + e.c, f: t.f + e.f }), { kcal: 0, p: 0, c: 0, f: 0 }); }

  // ---- drinks ----
  function scaleDrink(e) {
    e.ml = Math.round(e.per.ml * e.qty); e.kcal = Math.round(e.per.kcal * e.qty);
    e.p = Calc.round(e.per.p * e.qty, 1); e.c = Calc.round(e.per.c * e.qty, 1); e.f = Calc.round(e.per.f * e.qty, 1);
    e.caf = Math.round((e.per.caf || 0) * e.qty);
    return e;
  }
  // base: a drink preset; qty: servings (for water: millilitres)
  function makeDrink({ date, base, qty }) {
    return scaleDrink({ id: uid(), date, kind: base.kind, name: base.name, unit: base.unit, qty, per: { ml: base.ml, kcal: base.kcal, p: base.p, c: base.c, f: base.f, caf: base.caf || 0 }, ml: 0, kcal: 0, p: 0, c: 0, f: 0, caf: 0 });
  }

  // ---- Excel export ----
  function buildWorkbook(data, today) {
    const pr = data.profile || {};
    const dates = new Set([...Object.keys(data.weights), ...Object.keys(data.steps)]);
    data.foods.forEach((x) => dates.add(x.date));
    data.exercise.forEach((x) => dates.add(x.date));
    let first = pr.startDate || today;
    let last = today;
    dates.forEach((d) => { if (d < first) first = d; if (d > last) last = d; });
    const summary = [["Date", "Calories eaten", "Calorie target", "Extra burn above plan (kcal)", "Calories left", "Protein (g)", "Carbs (g)", "Fat (g)", "Exercise (min)", "Steps", "Weight (kg)", "Water (ml)", "Other drinks (ml)", "Caffeine (mg)", "Total burn (kcal)"]];
    Calc.rangeDays(first, last).forEach((d, i) => {
      const s = Calc.daySummary(data, d);
      const r = i + 2;
      summary.push([d, s.eaten || null, s.target || null, Math.round(s.extra) || null,
        { f: "C" + r + "+D" + r + "-B" + r, v: s.budget - s.eaten },
        Calc.round(s.p, 1) || null, Calc.round(s.c, 1) || null, Calc.round(s.f, 1) || null,
        s.actMin || null, s.steps || null, s.weight, s.waterMl || null, s.otherMl || null, Math.round(s.caffeine) || null, Math.round(s.burned) || null]);
    });
    const sorted = (a) => a.slice().sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    const foods = [["Date", "Meal", "Food", "Quantity", "Unit", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)", "Mode", "Serving size (g)", "Per serving kcal", "Per serving protein", "Per serving carbs", "Per serving fat"]];
    sorted(data.foods).forEach((x) => foods.push([x.date, x.meal, x.name, x.qty, x.unit, x.kcal, x.p, x.c, x.f, x.mode === "g" ? "grams" : "servings", x.sg, x.per.kcal, x.per.p, x.per.c, x.per.f]));
    const ex = [["Date", "Activity", "Minutes", "Calories burned", "Reps / count", "Count unit", "Intensity", "Mode", "Steps"]];
    sorted(data.exercise).forEach((x) => ex.push([x.date, x.type, x.min, x.kcal, x.count || null, x.unit || null, x.intensity || null, x.mode === "count" ? "count" : "minutes", x.steps || null]));
    const dr = [["Date", "Drink", "Type", "Servings", "Unit", "Volume (ml)", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)", "Caffeine (mg)", "Per serving ml", "Per serving kcal", "Per serving protein", "Per serving carbs", "Per serving fat", "Per serving caffeine"]];
    sorted(data.drinks).forEach((x) => dr.push([x.date, x.name, x.kind, x.qty, x.unit, x.ml, x.kcal, x.p, x.c, x.f, x.caf, x.per.ml, x.per.kcal, x.per.p, x.per.c, x.per.f, x.per.caf]));
    const sm = [["Meal name", "Slot", "Food", "Quantity", "Unit", "Mode", "Serving size (g)", "Per serving kcal", "Per serving protein", "Per serving carbs", "Per serving fat"]];
    data.savedMeals.forEach((m) => m.items.forEach((it) => sm.push([m.name, m.slot, it.name, it.qty, it.unit, it.mode === "g" ? "grams" : "servings", it.sg, it.per.kcal, it.per.p, it.per.c, it.per.f])));
    const ci = [["Date", "Weight (kg)", "Week feeling", "Plan updated", "Calories before", "Calories after", "Workout min before", "Workout min after", "Projected finish"]];
    data.checkIns.forEach((c) => ci.push([c.date, c.weightKg, c.feeling, c.applied ? "yes" : "no", c.kcalBefore, c.kcalAfter, c.minBefore, c.minAfter, c.projectedFinish]));
    const ph = [["From", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)", "Workout kcal", "Base TDEE", "Deficit", "Workout min", "Workout rate", "Workout picks"]];
    data.planHistory.forEach((h) => ph.push([h.from, h.plan.kcal, h.plan.protein, h.plan.carbs, h.plan.fat, h.plan.workoutKcal, h.plan.baseTdee, h.plan.deficit, h.plan.workout && h.plan.workout.minutes, h.plan.workout && h.plan.workout.rate, h.plan.workout && h.plan.workout.prefs ? h.plan.workout.prefs.join(",") : ""]));
    const wt = [["Date", "Weight (kg)"]];
    Object.keys(data.weights).sort().forEach((d) => wt.push([d, data.weights[d]]));
    const st = [["Date", "Steps"]];
    Object.keys(data.steps).sort().forEach((d) => st.push([d, data.steps[d]]));
    const phl = [["Date", "Week", "Pose", "Weight (kg)", "Note"]];
    (data.photos || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((x) => phl.push([x.date, Calc.photoWeekNo(pr.startDate || x.date, x.date), x.pose, x.kg, x.note || ""]));
    const mf = [["Food", "Serving", "Serving size (g)", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)"]];
    data.myFoods.forEach((x) => mf.push([x.name, x.unit, x.g, x.kcal, x.p, x.c, x.f]));
    const pl = data.plan || {};
    const prof = [["Setting", "Value"],
      ["units", pr.units], ["sex", pr.sex], ["age", pr.age], ["heightCm", pr.heightCm], ["activity", pr.activity],
      ["startWeightKg", pr.startWeightKg], ["goalWeightKg", pr.goalWeightKg], ["startDate", pr.startDate], ["targetDate", pr.targetDate],
      ["exerciseGoalMin", pr.exerciseGoalMin], ["stepsGoal", pr.stepsGoal], ["waterGoalMl", pr.waterGoalMl], ["countOtherFluids", pr.countOtherFluids ? 1 : 0], ["workoutPrefs", (pr.workoutPrefs || []).join(",")], ["workoutCapMin", pr.workoutCapMin], ["lastCheckIn", pr.lastCheckIn], ["reminders", pr.reminders ? JSON.stringify(Calc.remindersOf(pr)) : undefined],
      ["planKcal", pl.kcal], ["planProtein", pl.protein], ["planCarbs", pl.carbs], ["planFat", pl.fat],
      ["planManual", pl.manual ? 1 : 0], ["planVer", pl.ver], ["planBaseTdee", pl.baseTdee], ["planWorkoutKcal", pl.workoutKcal], ["planWorkoutMin", pl.workout && pl.workout.minutes], ["planWorkoutRate", pl.workout && pl.workout.rate], ["planFinishDate", pl.finishDate], ["planFinishDays", pl.finishDays], ["bmr", pl.bmr], ["tdee", pl.tdee], ["deficit", pl.deficit], ["weeklyKg", pl.weeklyKg], ["planCreated", pl.createdAt],
      ["goalMode", pr.goalMode || "lose"], ["physique", pr.physique ? JSON.stringify(pr.physique) : ""],
      ["planBuild", pl.mode === "build" ? JSON.stringify({ mode: "build", buildMode: pl.buildMode, to: pl.to, goalKg: pl.goalKg, months: pl.months, days: pl.days, surplus: pl.surplus, maintenance: pl.maintenance, program: pl.program, milestones: pl.milestones, tune: pl.tune || 0 }) : ""],
      ["exportedOn", today]];
    return [
      { name: "Daily Summary", widths: [12, 12, 12, 16, 12, 11, 11, 9, 12, 9, 12, 11, 14, 12, 12], numFmt: [0, 3, 3, 3, 3, 2, 2, 2, 3, 3, 2, 3, 3, 3, 3], rows: summary },
      { name: "Food Log", widths: [12, 11, 34, 10, 12, 10, 11, 10, 9, 10, 14, 14, 16, 16, 14], numFmt: [0, 0, 0, 2, 0, 3, 2, 2, 2, 0, 2, 2, 2, 2, 2], rows: foods },
      { name: "Exercise", widths: [12, 28, 10, 14, 13, 11, 11, 10], numFmt: [0, 0, 3, 3, 3, 0, 0, 0], rows: ex },
      { name: "Drinks", widths: [12, 30, 9, 10, 12, 12, 10, 11, 10, 9, 13, 14, 14, 16, 15, 14, 16], numFmt: [0, 0, 0, 2, 0, 3, 3, 2, 2, 2, 3, 3, 2, 2, 2, 2, 3], rows: dr },
      { name: "Saved Meals", widths: [26, 11, 32, 10, 12, 10, 14, 14, 16, 15, 14], numFmt: [0, 0, 0, 2, 0, 0, 2, 2, 2, 2, 2], rows: sm },
      { name: "Check-ins", widths: [12, 12, 13, 13, 15, 14, 18, 17, 15], numFmt: [0, 2, 0, 0, 3, 3, 3, 3, 0], rows: ci },
      { name: "Plan History", widths: [12, 11, 12, 11, 9, 13, 11, 10, 13, 13, 30], numFmt: [0, 3, 3, 3, 3, 3, 3, 3, 3, 2, 0], rows: ph },
      { name: "Weight", widths: [12, 12], numFmt: [0, 2], rows: wt },
      { name: "Steps", widths: [12, 10], numFmt: [0, 3], rows: st },
      { name: "Photo Log", widths: [12, 8, 10, 12, 40], numFmt: [0, 0, 0, 3, 0], rows: phl },
      { name: "My Foods", widths: [30, 14, 14, 10, 11, 10, 9], numFmt: [0, 0, 2, 3, 2, 2, 2], rows: mf },
      { name: "Profile", widths: [18, 18], rows: prof },
    ];
  }
  function exportBytes(data, today) { return X.buildXlsx(buildWorkbook(data, today)); }

  // ---- Excel import ----
  function normDate(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.toISOString().slice(0, 10); }
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
    return null;
  }
  const num = (v, d = 0) => (typeof v === "number" && isFinite(v) ? v : (parseFloat(v) || d));

  function rowsToObjects(rows) {
    if (!rows || !rows.length) return [];
    const head = (rows[0] || []).map((h) => (h === null ? "" : String(h).trim()));
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r.some((v) => v !== null && v !== undefined && v !== "")) continue;
      const o = {};
      head.forEach((h, j) => { if (h) o[h] = r[j] === undefined ? null : r[j]; });
      out.push(o);
    }
    return out;
  }

  function dataFromSheets(sheets) {
    if (!sheets["Food Log"] && !sheets["Profile"] && !sheets["Daily Summary"]) throw new Error("This workbook was not exported from Fitness Tracker.");
    const d = emptyData();
    const prof = {};
    for (const r of rowsToObjects(sheets["Profile"])) prof[r["Setting"]] = r["Value"];
    if (prof.sex && prof.goalWeightKg != null) {
      d.profile = {
        units: prof.units === "imperial" ? "imperial" : "metric", sex: prof.sex === "male" ? "male" : "female", age: num(prof.age, 30),
        heightCm: num(prof.heightCm, 170), activity: Calc.ACTIVITY[prof.activity] ? prof.activity : "light",
        startWeightKg: num(prof.startWeightKg), goalWeightKg: num(prof.goalWeightKg),
        startDate: normDate(prof.startDate) || Calc.todayISO(), targetDate: normDate(prof.targetDate) || Calc.todayISO(),
        exerciseGoalMin: num(prof.exerciseGoalMin, 30), stepsGoal: num(prof.stepsGoal, 8000), waterGoalMl: num(prof.waterGoalMl) || undefined, countOtherFluids: num(prof.countOtherFluids) === 1, workoutPrefs: prof.workoutPrefs ? String(prof.workoutPrefs).split(",").filter((id) => Calc.ACT_BY_ID[id]) : ["brisk"], workoutCapMin: num(prof.workoutCapMin) || 45, lastCheckIn: normDate(prof.lastCheckIn) || undefined,
      };
      if (prof.reminders) { try { d.profile.reminders = Calc.remindersOf({ reminders: JSON.parse(prof.reminders) }); } catch (e) { /* ignore a bad value */ } }
      d.plan = {
        kcal: num(prof.planKcal), protein: num(prof.planProtein), carbs: num(prof.planCarbs), fat: num(prof.planFat),
        manual: num(prof.planManual) === 1, ver: num(prof.planVer) || undefined, baseTdee: num(prof.planBaseTdee) || undefined, workout: prof.planWorkoutMin ? { minutes: num(prof.planWorkoutMin), rate: num(prof.planWorkoutRate), kcal: num(prof.planWorkoutKcal), short: false, prefs: prof.workoutPrefs ? String(prof.workoutPrefs).split(",") : ["brisk"] } : undefined, workoutKcal: num(prof.planWorkoutKcal), finishDate: normDate(prof.planFinishDate), finishDays: num(prof.planFinishDays) || null, bmr: num(prof.bmr), tdee: num(prof.tdee), deficit: num(prof.deficit), weeklyKg: num(prof.weeklyKg),
        createdAt: normDate(prof.planCreated) || d.profile.startDate,
      };
      if (prof.goalMode === "build" && prof.physique && prof.planBuild) { try { const ph = JSON.parse(prof.physique), pb = JSON.parse(prof.planBuild); d.profile.goalMode = "build"; d.profile.physique = ph; Object.assign(d.plan, pb); } catch (e) { /* a bad value: keep the plain plan */ } }
    }
    for (const r of rowsToObjects(sheets["Food Log"])) {
      const date = normDate(r["Date"]);
      if (!date || !r["Food"]) continue;
      const qty = num(r["Quantity"], 1) || 1;
      const mode = String(r["Mode"] || "").toLowerCase() === "grams" ? "g" : "srv";
      const sg = num(r["Serving size (g)"], 100) || 100;
      const kcal = num(r["Calories"]), p = num(r["Protein (g)"]), c = num(r["Carbs (g)"]), f = num(r["Fat (g)"]);
      const k = mode === "g" ? qty / sg : qty;
      const per = r["Per serving kcal"] != null
        ? { kcal: num(r["Per serving kcal"]), p: num(r["Per serving protein"]), c: num(r["Per serving carbs"]), f: num(r["Per serving fat"]) }
        : { kcal: kcal / k, p: p / k, c: c / k, f: f / k };
      d.foods.push(scaleEntry({ id: uid(), date, meal: String(r["Meal"] || "Snack"), name: String(r["Food"]), mode, qty, unit: String(r["Unit"] || "serving"), sg, per, kcal, p, c, f }));
    }
    for (const r of rowsToObjects(sheets["Exercise"])) {
      const date = normDate(r["Date"]);
      if (date && r["Activity"]) {
        const name = String(r["Activity"]), act = Calc.ACTIVITIES.find((a) => a.name === name), isCount = String(r["Mode"] || "").toLowerCase() === "count" && num(r["Reps / count"]) > 0;
        d.exercise.push({ id: uid(), date, type: name, aid: act ? act.id : undefined, mode: isCount ? "count" : "min", min: num(r["Minutes"]), count: isCount ? num(r["Reps / count"]) : 0, unit: isCount ? String(r["Count unit"] || "reps") : null, intensity: r["Intensity"] ? String(r["Intensity"]) : null, kcal: num(r["Calories burned"]), steps: r["Steps"] != null ? num(r["Steps"]) : 0 });
      }
    }
    for (const r of rowsToObjects(sheets["Drinks"])) {
      const date = normDate(r["Date"]);
      if (!date || !r["Drink"]) continue;
      const qty = num(r["Servings"], 1) || 1, ml = num(r["Volume (ml)"]);
      const per = r["Per serving ml"] != null
        ? { ml: num(r["Per serving ml"]), kcal: num(r["Per serving kcal"]), p: num(r["Per serving protein"]), c: num(r["Per serving carbs"]), f: num(r["Per serving fat"]), caf: num(r["Per serving caffeine"]) }
        : { ml: ml / qty, kcal: num(r["Calories"]) / qty, p: num(r["Protein (g)"]) / qty, c: num(r["Carbs (g)"]) / qty, f: num(r["Fat (g)"]) / qty, caf: num(r["Caffeine (mg)"]) / qty };
      d.drinks.push(scaleDrink({ id: uid(), date, kind: String(r["Type"] || "other"), name: String(r["Drink"]), unit: String(r["Unit"] || "serving"), qty, per, ml: 0, kcal: 0, p: 0, c: 0, f: 0, caf: 0 }));
    }
    const byMeal = new Map();
    for (const r of rowsToObjects(sheets["Saved Meals"])) {
      if (!r["Meal name"] || !r["Food"]) continue;
      const key = String(r["Meal name"]);
      if (!byMeal.has(key)) { const m = { id: uid(), name: key, slot: String(r["Slot"] || "Lunch"), items: [] }; byMeal.set(key, m); d.savedMeals.push(m); }
      byMeal.get(key).items.push({ name: String(r["Food"]), mode: String(r["Mode"] || "").toLowerCase() === "grams" ? "g" : "srv", qty: num(r["Quantity"], 1) || 1, unit: String(r["Unit"] || "serving"), sg: num(r["Serving size (g)"], 100) || 100,
        per: { kcal: num(r["Per serving kcal"]), p: num(r["Per serving protein"]), c: num(r["Per serving carbs"]), f: num(r["Per serving fat"]) } });
    }
    for (const r of rowsToObjects(sheets["Check-ins"])) {
      const date = normDate(r["Date"]); if (!date) continue;
      d.checkIns.push({ date, weightKg: num(r["Weight (kg)"]), feeling: String(r["Week feeling"] || "ok"), applied: String(r["Plan updated"]).toLowerCase() === "yes", kcalBefore: num(r["Calories before"]), kcalAfter: num(r["Calories after"]), minBefore: num(r["Workout min before"]), minAfter: num(r["Workout min after"]), projectedFinish: normDate(r["Projected finish"]) || null });
    }
    for (const r of rowsToObjects(sheets["Plan History"])) {
      const from = normDate(r["From"]); if (!from) continue;
      const prefs = r["Workout picks"] ? String(r["Workout picks"]).split(",").filter((id) => Calc.ACT_BY_ID[id]) : ["brisk"];
      d.planHistory.push({ from, plan: { ver: 2, kcal: num(r["Calories"]), protein: num(r["Protein (g)"]), carbs: num(r["Carbs (g)"]), fat: num(r["Fat (g)"]), workoutKcal: num(r["Workout kcal"]), baseTdee: num(r["Base TDEE"]) || undefined, deficit: num(r["Deficit"]), createdAt: from, workout: r["Workout min"] ? { minutes: num(r["Workout min"]), rate: num(r["Workout rate"]), kcal: num(r["Workout kcal"]), short: false, prefs } : undefined } });
    }
    for (const r of rowsToObjects(sheets["Weight"])) { const date = normDate(r["Date"]); if (date && r["Weight (kg)"] != null) d.weights[date] = num(r["Weight (kg)"]); }
    for (const r of rowsToObjects(sheets["Steps"])) { const date = normDate(r["Date"]); if (date && r["Steps"] != null) d.steps[date] = num(r["Steps"]); }
    for (const r of rowsToObjects(sheets["My Foods"])) {
      if (r["Food"]) d.myFoods.push({ id: uid(), name: String(r["Food"]), unit: String(r["Serving"] || "serving"), g: num(r["Serving size (g)"], 100), kcal: num(r["Calories"]), p: num(r["Protein (g)"]), c: num(r["Carbs (g)"]), f: num(r["Fat (g)"]), custom: true });
    }
    d.lastExport = normDate(prof.exportedOn);
    return d;
  }
  async function importBytes(bytes) { return dataFromSheets(await X.readXlsx(bytes)); }

  const api = { KEY, backupPrefs, emptyData, normalize, load, save, uid, factor, scaleEntry, makeEntry, scaleDrink, makeDrink, cloneEntry, cloneDrink, snapshotMeal, mealEntries, mealTotals, buildWorkbook, exportBytes, dataFromSheets, importBytes, normDate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(FT, { Store: api });
})(typeof self !== "undefined" ? self : this);
