/* Data model, local storage, and the Excel export / import mapping. */
(function (root) {
  const FT = root.FT || (root.FT = {});
  const Calc = typeof require !== "undefined" ? require("./calc.js") : FT;
  const X = typeof require !== "undefined" ? require("./xlsx.js") : FT;
  const KEY = "ft.data.v1";

  const emptyData = () => ({
    v: 1, profile: null, plan: null, foods: [], exercise: [], steps: {}, weights: {}, myFoods: [], lastExport: null,
  });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function normalize(d) {
    const e = emptyData();
    const o = Object.assign(e, d || {});
    for (const k of ["foods", "exercise", "myFoods"]) if (!Array.isArray(o[k])) o[k] = [];
    for (const k of ["steps", "weights"]) if (!o[k] || typeof o[k] !== "object") o[k] = {};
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

  // ---- Excel export ----
  function buildWorkbook(data, today) {
    const pr = data.profile || {};
    const dates = new Set([...Object.keys(data.weights), ...Object.keys(data.steps)]);
    data.foods.forEach((x) => dates.add(x.date));
    data.exercise.forEach((x) => dates.add(x.date));
    let first = pr.startDate || today;
    let last = today;
    dates.forEach((d) => { if (d < first) first = d; if (d > last) last = d; });
    const summary = [["Date", "Calories eaten", "Calorie target", "Exercise burn (kcal)", "Calories left", "Protein (g)", "Carbs (g)", "Fat (g)", "Exercise (min)", "Steps", "Weight (kg)"]];
    Calc.rangeDays(first, last).forEach((d, i) => {
      const s = Calc.daySummary(data, d);
      const r = i + 2;
      summary.push([d, s.eaten || null, s.target || null, Math.round(s.burned) || null,
        { f: "C" + r + "+D" + r + "-B" + r, v: s.budget - s.eaten },
        Calc.round(s.p, 1) || null, Calc.round(s.c, 1) || null, Calc.round(s.f, 1) || null,
        s.actMin || null, s.steps || null, s.weight]);
    });
    const sorted = (a) => a.slice().sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    const foods = [["Date", "Meal", "Food", "Quantity", "Unit", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)", "Mode", "Serving size (g)", "Per serving kcal", "Per serving protein", "Per serving carbs", "Per serving fat"]];
    sorted(data.foods).forEach((x) => foods.push([x.date, x.meal, x.name, x.qty, x.unit, x.kcal, x.p, x.c, x.f, x.mode === "g" ? "grams" : "servings", x.sg, x.per.kcal, x.per.p, x.per.c, x.per.f]));
    const ex = [["Date", "Activity", "Minutes", "Calories burned", "Reps / count", "Count unit", "Intensity", "Mode"]];
    sorted(data.exercise).forEach((x) => ex.push([x.date, x.type, x.min, x.kcal, x.count || null, x.unit || null, x.intensity || null, x.mode === "count" ? "count" : "minutes"]));
    const wt = [["Date", "Weight (kg)"]];
    Object.keys(data.weights).sort().forEach((d) => wt.push([d, data.weights[d]]));
    const st = [["Date", "Steps"]];
    Object.keys(data.steps).sort().forEach((d) => st.push([d, data.steps[d]]));
    const mf = [["Food", "Serving", "Serving size (g)", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)"]];
    data.myFoods.forEach((x) => mf.push([x.name, x.unit, x.g, x.kcal, x.p, x.c, x.f]));
    const pl = data.plan || {};
    const prof = [["Setting", "Value"],
      ["units", pr.units], ["sex", pr.sex], ["age", pr.age], ["heightCm", pr.heightCm], ["activity", pr.activity],
      ["startWeightKg", pr.startWeightKg], ["goalWeightKg", pr.goalWeightKg], ["startDate", pr.startDate], ["targetDate", pr.targetDate],
      ["exerciseGoalMin", pr.exerciseGoalMin], ["stepsGoal", pr.stepsGoal],
      ["planKcal", pl.kcal], ["planProtein", pl.protein], ["planCarbs", pl.carbs], ["planFat", pl.fat],
      ["planManual", pl.manual ? 1 : 0], ["planVer", pl.ver], ["planWorkoutKcal", pl.workoutKcal], ["planFinishDate", pl.finishDate], ["planFinishDays", pl.finishDays], ["bmr", pl.bmr], ["tdee", pl.tdee], ["deficit", pl.deficit], ["weeklyKg", pl.weeklyKg], ["planCreated", pl.createdAt],
      ["exportedOn", today]];
    return [
      { name: "Daily Summary", widths: [12, 12, 12, 14, 12, 11, 11, 9, 12, 9, 12], numFmt: [0, 3, 3, 3, 3, 2, 2, 2, 3, 3, 2], rows: summary },
      { name: "Food Log", widths: [12, 11, 34, 10, 12, 10, 11, 10, 9, 10, 14, 14, 16, 16, 14], numFmt: [0, 0, 0, 2, 0, 3, 2, 2, 2, 0, 2, 2, 2, 2, 2], rows: foods },
      { name: "Exercise", widths: [12, 28, 10, 14, 13, 11, 11, 10], numFmt: [0, 0, 3, 3, 3, 0, 0, 0], rows: ex },
      { name: "Weight", widths: [12, 12], numFmt: [0, 2], rows: wt },
      { name: "Steps", widths: [12, 10], numFmt: [0, 3], rows: st },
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
        exerciseGoalMin: num(prof.exerciseGoalMin, 30), stepsGoal: num(prof.stepsGoal, 8000),
      };
      d.plan = {
        kcal: num(prof.planKcal), protein: num(prof.planProtein), carbs: num(prof.planCarbs), fat: num(prof.planFat),
        manual: num(prof.planManual) === 1, ver: num(prof.planVer) || undefined, workoutKcal: num(prof.planWorkoutKcal), finishDate: normDate(prof.planFinishDate), finishDays: num(prof.planFinishDays) || null, bmr: num(prof.bmr), tdee: num(prof.tdee), deficit: num(prof.deficit), weeklyKg: num(prof.weeklyKg),
        createdAt: normDate(prof.planCreated) || d.profile.startDate,
      };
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
        d.exercise.push({ id: uid(), date, type: name, aid: act ? act.id : undefined, mode: isCount ? "count" : "min", min: num(r["Minutes"]), count: isCount ? num(r["Reps / count"]) : 0, unit: isCount ? String(r["Count unit"] || "reps") : null, intensity: r["Intensity"] ? String(r["Intensity"]) : null, kcal: num(r["Calories burned"]) });
      }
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

  const api = { KEY, emptyData, normalize, load, save, uid, factor, scaleEntry, makeEntry, buildWorkbook, exportBytes, dataFromSheets, importBytes, normDate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(FT, { Store: api });
})(typeof self !== "undefined" ? self : this);
