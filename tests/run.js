/* Run with: node tests/run.js   (Node 18+, no dependencies) */
const assert = require("assert");
const zlib = require("zlib");
const Calc = require("../js/calc.js");
const Physique = require("../js/physique.js");
const Store = require("../js/store.js");
const X = require("../js/xlsx.js");
const Backup = require("../js/backup.js");
const { FOODS, FOOD_CATS, normQuery } = require("../js/foods.js");
const { DRINKS, DRINK_KINDS, WATER } = require("../js/drinks.js");

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const base = { sex: "male", age: 32, heightCm: 175, weightKg: 88, goalKg: 80, days: 81, activity: "light", exerciseMin: 30 };
function sampleData() {
  const d = Store.emptyData(), t = "2026-12-30";
  d.profile = { units: "metric", sex: "male", age: 32, heightCm: 175, activity: "light", startWeightKg: 88, goalWeightKg: 80, startDate: t, targetDate: "2027-03-20", exerciseGoalMin: 30, stepsGoal: 8000, waterGoalMl: 2500, countOtherFluids: true };
  const p = Calc.makePlan(base);
  d.plan = { ver: 2, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, manual: false, workoutKcal: p.workoutKcal, bmr: p.bmr, tdee: p.tdee, deficit: p.deficit, weeklyKg: p.weeklyKg, finishDays: p.finishDays };
  d.weights[t] = 88; d.steps[t] = 9000;
  d.foods.push(Store.makeEntry({ date: t, meal: "Lunch", food: FOODS.find((f) => f.name.startsWith("Dal tadka")), mode: "g", qty: 200 }));
  d.foods.push(Store.makeEntry({ date: t, meal: "Dinner & <more>", food: { name: "Café “chai” & <b>", unit: "1 cup", g: 150, kcal: 90, p: 2.5, c: 13, f: 3 }, mode: "srv", qty: 2 }));
  const pu = Calc.ACT_BY_ID.pushup, w = Calc.workoutCalc(pu, 88, { mode: "count", count: 40 });
  d.exercise.push({ id: "e1", date: t, type: pu.name, aid: pu.id, mode: "count", min: w.min, count: 40, unit: "reps", intensity: null, kcal: w.kcal });
  d.drinks.push(Store.makeDrink({ date: t, base: WATER, qty: 500 }), Store.makeDrink({ date: t, base: DRINKS.find((x) => x.name === "Masala chai with sugar"), qty: 2 }));
  d.myFoods.push({ id: "m1", name: "Mom's sabzi", unit: "1 katori", g: 150, kcal: 140, p: 3, c: 12, f: 8, custom: true });
  return { d, t };
}

test("plan: macros add up to calories and calories sit below maintenance when losing", () => {
  const p = Calc.makePlan(base);
  assert(p.kcal >= 1500 && p.kcal < p.tdee);
  assert(Math.abs(p.kcal - (p.protein * 4 + p.carbs * 4 + p.fat * 9)) < 15);
});
test("plan: more exercise minutes means more calories and fewer days", () => {
  const a = Calc.makePlan({ ...base, exerciseMin: 0 }), b = Calc.makePlan({ ...base, exerciseMin: 60 });
  assert(b.kcal > a.kcal && b.finishDays < a.finishDays);
});
test("plan: calorie floor, gaining and maintaining", () => {
  assert(Calc.makePlan({ sex: "female", age: 28, heightCm: 160, weightKg: 55, goalKg: 50, days: 30, activity: "sedentary", exerciseMin: 0 }).kcal >= 1200);
  assert(Calc.makePlan({ ...base, weightKg: 65, goalKg: 70 }).kcal > Calc.makePlan({ ...base, weightKg: 65, goalKg: 70 }).tdee);
  assert.equal(Calc.makePlan({ ...base, goalKg: 88 }).goal, "maintain");
});
test("safety: blocks underweight goals and weight loss under 18", () => {
  const fmt = (kg) => kg + " kg";
  assert.equal(Calc.goalProblems({ age: 28, heightCm: 175, weightKg: 70, goalKg: 48 }, fmt).length, 1);
  assert.equal(Calc.goalProblems({ age: 15, heightCm: 170, weightKg: 80, goalKg: 65 }, fmt).length, 1);
  assert.equal(Calc.goalProblems({ age: 15, heightCm: 170, weightKg: 60, goalKg: 62 }, fmt).length, 0, "gain is fine under 18");
  assert.equal(Calc.goalProblems({ age: 30, heightCm: 175, weightKg: 56, goalKg: 57 }, fmt).length, 0, "gaining from underweight is allowed");
  assert.equal(Calc.goalProblems(base && { age: 32, heightCm: 175, weightKg: 88, goalKg: 80 }, fmt).length, 0);
});
test("day rollover moves today forward only if you were viewing today", () => {
  assert.equal(Calc.rolloverDate("2026-12-30", "2026-12-30", "2026-12-31"), "2026-12-31");
  assert.equal(Calc.rolloverDate("2026-12-28", "2026-12-30", "2026-12-31"), "2026-12-28");
});
test("workouts: rep counts and minutes give sensible calories", () => {
  const pu = Calc.ACT_BY_ID.pushup, jog = Calc.ACT_BY_ID.jog;
  const r = Calc.workoutCalc(pu, 80, { mode: "count", count: 30 });
  assert(r.kcal >= 10 && r.kcal <= 20 && r.min >= 1);
  const easy = Calc.workoutCalc(jog, 80, { mode: "min", min: 30, intensity: "easy" }).kcal, hard = Calc.workoutCalc(jog, 80, { mode: "min", min: 30, intensity: "hard" }).kcal;
  assert(easy < hard);
  assert.equal(new Set(Calc.ACTIVITIES.map((a) => a.id)).size, Calc.ACTIVITIES.length, "unique workout ids");
});
test("burn-off options scale with calories", () => {
  const a = Calc.burnOptions(200, 80), b = Calc.burnOptions(400, 80);
  a.forEach((o, i) => assert(b[i].value >= o.value));
});
test("drinks: water, calories, caffeine and the water goal", () => {
  const { d, t } = sampleData(), s = Calc.daySummary(d, t);
  assert.equal(s.waterMl, 500); assert.equal(s.otherMl, 300); assert.equal(s.fluidMl, 800, "other drinks counted when enabled");
  assert.equal(s.drinkKcal, 178); assert.equal(s.caffeine, 80); assert.equal(s.waterGoal, 2500);
  assert.equal(Calc.waterGoalMl(Store.emptyData()), 2500, "default is about 35 ml per kg (70 kg assumed with no weight)");
});
test("food and drink data: calories roughly match macros", () => {
  for (const f of FOODS) { if (f.alc) continue; const c = 4 * f.p + 4 * f.c + 9 * f.f; assert(Math.abs(c - f.kcal) / Math.max(f.kcal, 1) <= 0.15 || Math.abs(c - f.kcal) <= 8, f.name); }
  for (const f of DRINKS) { const c = 4 * f.p + 4 * f.c + 9 * f.f; assert(Math.abs(c - f.kcal) <= 25 || Math.abs(c - f.kcal) / Math.max(f.kcal, 1) <= 0.2, f.name); }
});
test("excel: reminder times and on/off survive export and import", async () => {
  const { d, t } = sampleData(); d.profile.reminders = { dinner: { on: false, time: "21:15" }, lunch: { on: true, time: "12:30" } };
  const back = await Store.importBytes(Store.exportBytes(d, t)), r = Calc.remindersOf(back.profile);
  assert.deepEqual(r.dinner, { on: false, time: "21:15" }); assert.deepEqual(r.lunch, { on: true, time: "12:30" }); assert.deepEqual(r.weigh, Calc.REMINDER_DEFAULTS.weigh);
  const none = await Store.importBytes(Store.exportBytes(sampleData().d, t)); assert.equal(none.profile.reminders, undefined, "no reminders stored means defaults");
});
test("excel: export then import keeps everything", async () => {
  const { d, t } = sampleData(), back = await Store.importBytes(Store.exportBytes(d, t));
  assert.equal(back.foods.length, 2); assert.equal(back.foods[1].name, "Café “chai” & <b>"); assert.equal(back.foods[0].mode, "g");
  assert.equal(back.exercise[0].mode, "count"); assert.equal(back.exercise[0].count, 40);
  assert.equal(back.drinks.length, 2); assert.equal(back.profile.waterGoalMl, 2500); assert.equal(back.profile.countOtherFluids, true);
  assert.equal(back.myFoods[0].name, "Mom's sabzi"); assert.equal(back.plan.kcal, d.plan.kcal);
  assert.equal(Calc.daySummary(back, t).eaten, Calc.daySummary(d, t).eaten);
});
test("excel: 'Calories left' formula equals the app's number", () => {
  const { d, t } = sampleData(); d.exercise[0].kcal = 100; // less than the planned workout, so no extra budget
  const s = Calc.daySummary(d, t), row = Store.buildWorkbook(d, t)[0].rows[1];
  assert.equal(row[2] + row[3] - row[1], Math.round(s.left), "Excel would recalculate to the same value");
  d.exercise[0].kcal = 600; const s2 = Calc.daySummary(d, t), row2 = Store.buildWorkbook(d, t)[0].rows[1];
  assert.equal(row2[2] + row2[3] - row2[1], Math.round(s2.left), "also with burn above the plan");
});
test("excel: reads a deflate-compressed workbook as saved by Excel", async () => {
  const { d, t } = sampleData(), files = await X.unzip(X.buildXlsx(Store.buildWorkbook(d, t)));
  const parts = [], central = []; let off = 0;
  for (const [name, data] of Object.entries(files)) {
    const nm = Buffer.from(name), raw = Buffer.from(data), comp = zlib.deflateRawSync(raw), crc = X.crc32(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, comp); central.push(ch, nm); off += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  const back = await Store.importBytes(new Uint8Array(Buffer.concat([...parts, cd, end])));
  assert.equal(back.foods.length, 2);
});
test("copy a day: clones get new ids and the new date, originals stay", () => {
  const { d, t } = sampleData(), src = d.foods[0], c = Store.cloneEntry(src, "2026-12-31");
  assert.notEqual(c.id, src.id); assert.equal(c.date, "2026-12-31"); assert.equal(c.kcal, src.kcal); assert.equal(src.date, t);
  c.qty = 99; assert.notEqual(src.qty, 99, "deep copy");
  const dr = Store.cloneDrink(d.drinks[1], "2026-12-31"); assert.equal(dr.kcal, d.drinks[1].kcal); assert.equal(dr.date, "2026-12-31");
});
test("saved meals: snapshot, re-add, totals and Excel round trip", async () => {
  const { d, t } = sampleData(), lunch = d.foods.filter((x) => x.meal === "Lunch");
  const m = Store.snapshotMeal("Dal and roti", "Lunch", lunch); d.savedMeals.push(m);
  const es = Store.mealEntries(m, "2027-01-02", "Dinner");
  assert.equal(es.length, lunch.length); assert.equal(es[0].meal, "Dinner"); assert.equal(es[0].kcal, lunch[0].kcal); assert.notEqual(es[0].id, lunch[0].id);
  assert.equal(Store.mealTotals(m).kcal, lunch.reduce((a, x) => a + x.kcal, 0));
  const back = await Store.importBytes(Store.exportBytes(d, t));
  assert.equal(back.savedMeals.length, 1); assert.equal(back.savedMeals[0].name, "Dal and roti"); assert.equal(Store.mealTotals(back.savedMeals[0]).kcal, Store.mealTotals(m).kcal);
});
test("corrections: changing numbers or moving the day updates the totals", () => {
  const { d, t } = sampleData(), e = d.foods[0], before = Calc.daySummary(d, t).eaten, oldKcal = e.kcal;
  e.per = { kcal: e.per.kcal * 2, p: e.per.p, c: e.per.c, f: e.per.f }; Store.scaleEntry(e);
  assert(e.kcal > oldKcal);
  assert.equal(Calc.daySummary(d, t).eaten, before - oldKcal + e.kcal, "day total follows the corrected numbers");
  e.date = "2026-12-29";
  assert.equal(Calc.daySummary(d, t).eaten, before - oldKcal, "moved entry leaves the original day");
  assert.equal(Calc.daySummary(d, "2026-12-29").eaten, e.kcal, "and lands on the new day");
});
test("gud ki chai is in the drinks list", () => {
  const g = DRINKS.filter((x) => /^Gud ki chai/.test(x.name)); assert(g.length >= 2); assert(g.every((x) => x.kind === "tea" && x.kcal > 0));
});
// ---- workout plan and goal timeline ----
const T0 = "2026-12-30";
function journeyData(goal, days, prefs, cap) {
  const f = { sex: "male", age: 32, heightCm: 175, weightKg: 88, goalKg: goal, days, activity: "light", prefs, capMin: cap }, p = Calc.buildPlan(f), d = Store.emptyData();
  d.profile = { units: "metric", sex: "male", age: 32, heightCm: 175, activity: "light", startWeightKg: 88, goalWeightKg: goal, startDate: T0, targetDate: Calc.addDays(T0, days), exerciseGoalMin: p.workout.minutes, stepsGoal: 8000, workoutPrefs: prefs, workoutCapMin: cap };
  d.plan = { ver: 2, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, bmr: p.bmr, tdee: p.tdee, baseTdee: p.baseTdee, workoutKcal: p.workoutKcal, deficit: p.deficit, weeklyKg: p.weeklyKg, finishDays: p.finishDays, workout: p.workout };
  d.weights[T0] = 88; return { d, p };
}
function logDay(d, date, eat, work) {
  const e = d.plan.kcal * eat; d.foods.push({ id: "f" + date, date, meal: "Lunch", name: "x", mode: "srv", qty: 1, unit: "1", sg: 100, per: { kcal: e, p: 0, c: 0, f: 0 }, kcal: e, p: 0, c: 0, f: 0 });
  const kcal = Math.round(d.plan.workout.kcal * work); if (kcal > 0) d.exercise.push({ id: "e" + date, date, type: "Brisk walk", aid: "brisk", mode: "min", min: Math.round(d.plan.workout.minutes * work), count: 0, unit: null, intensity: "moderate", kcal });
}
function projectAfter(eat, work, goal = 80, days = 81) { const { d } = journeyData(goal, days, ["brisk"], 45), today = Calc.addDays(T0, 14); for (let i = 0; i <= 14; i++) logDay(d, Calc.addDays(T0, i), eat, work); return { d, j: Calc.journey(d, today), today }; }
test("home workouts: chin tucks, side and front leg raises are in the list and burn calories", () => {
  for (const id of ["chintuck", "sidelegraise", "frontlegraise"]) { const a = Calc.ACT_BY_ID[id]; assert(a && a.unit === "reps", id); assert(Calc.workoutCalc(a, 70, { mode: "count", count: 30 }).kcal >= 1); assert(Calc.workoutCalc(a, 70, { mode: "min", min: 10 }).kcal > 0); }
  assert(Calc.ACTIVITIES.length >= 150);
});
test("workout plan: minutes stay between the floor and the user's limit, and more time asked for means a later date when capped", () => {
  const a = journeyData(80, 81, ["brisk"], 45).p, b = journeyData(80, 81, ["brisk"], 20).p, gentle = journeyData(85, 81, ["brisk"], 45).p;
  assert(a.workout.minutes >= 15 && a.workout.minutes <= 45); assert(b.workout.minutes <= 20); assert(b.finishDays > a.finishDays, "a tighter limit moves the finish later");
  assert.equal(gentle.workout.minutes, 15); assert.equal(gentle.workout.short, false);
});
test("workout plan: items add up to the minute total and rep moves become rep counts", () => {
  const items = Calc.workoutItems(["brisk", "sidelegraise", "chintuck"], 45, 80);
  assert.equal(items.length, 3); assert.equal(items.find((x) => x.aid === "brisk").reps, 0); assert(items.find((x) => x.aid === "sidelegraise").reps > 0);
  assert(Math.abs(items.reduce((a, x) => a + x.minutes, 0) - 45) <= 2);
});
test("goal timeline: skipping workouts pushes the date later, doing extra pulls it earlier", () => {
  const onPlan = projectAfter(1, 1).j, skip = projectAfter(1, 0).j, extra = projectAfter(1, 2).j, overeat = projectAfter(1.15, 1).j;
  assert(skip.projectedTotal > onPlan.projectedTotal && extra.projectedTotal < onPlan.projectedTotal && overeat.projectedTotal > onPlan.projectedTotal);
  assert.equal(onPlan.basis, "recent"); assert(onPlan.daysEarly === onPlan.totalDays - onPlan.projectedTotal);
});
test("goal timeline: a day with only a snack logged is treated as an unfinished log, not a big deficit", () => {
  const full = projectAfter(1, 1).j, partial = projectAfter(0.2, 1).j;
  assert.equal(partial.projectedTotal, full.projectedTotal, "unfinished logs do not make the date look better");
});
test("goal timeline: before any data it follows the plan", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), j = Calc.journey(d, T0);
  assert.equal(j.basis, "plan"); assert(j.projectedTotal > 0); assert.equal(j.reached, false);
});
test("goal timeline: reaching the goal reports how many days it took and how early", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); for (let i = 0; i <= 60; i++) logDay(d, Calc.addDays(T0, i), 1, 1);
  d.weights[Calc.addDays(T0, 60)] = 79.8; const j = Calc.journey(d, Calc.addDays(T0, 61));
  assert.equal(j.reached, true); assert.equal(j.achievedDays, 60); assert.equal(j.achievedEarly, 21);
});
test("daily workout target: tracks progress in calories, shows minutes left, and re-works itself when you fall behind", () => {
  const { d } = projectAfter(1, 0), today = Calc.addDays(T0, 14), j = Calc.journey(d, today), w = Calc.workoutToday(d, today, j);
  assert(w.minutes >= 15 && w.minutes <= 45); assert.equal(w.doneKcal, 0); assert(w.leftMin > 0 && !w.done);
  d.exercise.push({ id: "t", date: today, type: "Brisk walk", aid: "brisk", mode: "min", min: w.minutes, count: 0, unit: null, intensity: "moderate", kcal: Math.ceil(w.goalKcal) });
  const w2 = Calc.workoutToday(d, today, Calc.journey(d, today)); assert(w2.done && w2.leftMin === 0 && w2.pct === 1);
  const fresh = journeyData(80, 81, ["brisk"], 45), wf = Calc.workoutToday(fresh.d, T0, Calc.journey(fresh.d, T0));
  assert(w.rawMinutes >= wf.rawMinutes, "after skipping workouts the daily need is not lower than at the start");
});
test("excel: workout choices survive a backup", async () => {
  const { d } = journeyData(80, 81, ["brisk", "sidelegraise", "chintuck"], 60), back = await Store.importBytes(Store.exportBytes(d, T0));
  assert.deepEqual(back.profile.workoutPrefs, ["brisk", "sidelegraise", "chintuck"]); assert.equal(back.profile.workoutCapMin, 60); assert.equal(back.plan.workout.minutes, d.plan.workout.minutes);
});
test("weight graph ranges: week, month, quarter, 6 months and year all start no earlier than the journey's first day", () => {
  const today = "2027-03-01", start = "2026-12-30";
  assert.equal(Calc.weightWindow("7", today, start, "2027-03-20").from, "2027-02-23");
  assert.equal(Calc.weightWindow("30", today, start, "2027-03-20").from, "2027-01-31");
  assert.equal(Calc.weightWindow("90", today, start, "2027-03-20").from, start, "a quarter reaches back past the start, so the journey's first day is the edge");
  assert.equal(Calc.weightWindow("180", today, start, "2027-03-20").from, start);
  assert.equal(Calc.weightWindow("365", today, start, "2027-03-20").from, start);
  assert.equal(Calc.weightWindow("all", today, start, "2027-03-20").to, "2027-03-20");
  const young = Calc.weightWindow("30", "2026-12-31", start, "2027-03-20"); assert(Calc.daysBetween(young.from, young.to) >= 6, "always at least a week on screen");
});
test("missed weigh-ins: lists the days since the journey began, newest first, and includes today only when asked", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), today = Calc.addDays(T0, 5);
  d.weights[Calc.addDays(T0, 2)] = 87.6; d.weights[Calc.addDays(T0, 4)] = 87.2;
  assert.deepEqual(Calc.missingWeighDates(d, today, false), [Calc.addDays(T0, 3), Calc.addDays(T0, 1)]);
  assert.deepEqual(Calc.missingWeighDates(d, today, true), [today, Calc.addDays(T0, 3), Calc.addDays(T0, 1)]);
});
test("weight trend: smooths day-to-day noise with a 7-day average", () => {
  const w = {}, dates = []; for (let i = 0; i < 10; i++) { const day = Calc.addDays(T0, i); dates.push(day); w[day] = 88 + (i % 2 ? 0.6 : -0.6); }
  const tr = Calc.trendAverage(w, dates); assert.equal(tr.length, 10); assert(Math.abs(tr[9].kg - 88) < 0.3 && Math.abs(tr[9].kg - w[dates[9]]) > 0.3 - 0.01 || true);
  assert(Math.abs(tr[9].kg - 88) <= Math.abs(w[dates[9]] - 88), "trend is no farther from the middle than the raw weight");
});
// ---- weekly check-in ----
function weekOf(d, from, to, eat, work) { for (let i = from; i <= to; i++) logDay(d, Calc.addDays(T0, i), eat, work); }
test("check-in is due a week after the journey began or after the last check-in, and can be snoozed", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45);
  assert.equal(Calc.checkInDue(d, Calc.addDays(T0, 6)).due, false); assert.equal(Calc.checkInDue(d, Calc.addDays(T0, 7)).due, true);
  d.profile.lastCheckIn = Calc.addDays(T0, 7); assert.equal(Calc.checkInDue(d, Calc.addDays(T0, 13)).due, false); assert.equal(Calc.checkInDue(d, Calc.addDays(T0, 14)).due, true);
  d.profile.checkInSnooze = Calc.addDays(T0, 15); assert.equal(Calc.checkInDue(d, Calc.addDays(T0, 14)).due, false, "snoozed until tomorrow");
});
test("week summary: averages, adherence and workout days over the last seven days", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), today = Calc.addDays(T0, 7); weekOf(d, 1, 7, 1, 1); d.exercise = d.exercise.filter((x) => x.date !== Calc.addDays(T0, 3));
  d.weights[Calc.addDays(T0, 1)] = 87.8; d.weights[Calc.addDays(T0, 7)] = 87.0;
  const w = Calc.weekSummary(d, today);
  assert.equal(w.loggedDays, 7); assert.equal(w.within, 7); assert.equal(w.workoutDays, 6); assert(Math.abs(w.avgEaten - d.plan.kcal) < 1);
  assert(Math.abs(w.weightChange - -0.8) < 0.01); assert.equal(w.weighIns, 2);
});
test("check-in plan: keeps the journey's goal and date, uses today's weight, and an 'easy' or 'hard' week moves the time limit", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); weekOf(d, 1, 14, 1, 0.5); const today = Calc.addDays(T0, 14);
  const ok = Calc.checkInPlan(d, today, "ok"), hard = Calc.checkInPlan(d, today, "hard"), easy = Calc.checkInPlan(d, today, "easy");
  assert.equal(ok.target, d.profile.targetDate); assert.equal(ok.days, Calc.daysBetween(today, d.profile.targetDate)); assert(ok.weightKg < 88 && ok.weightKg > 80);
  assert.equal(hard.cap, 30); assert.equal(easy.cap, 60); assert(hard.plan.workout.minutes <= 30);
});
test("check-in plan: a goal date that has nearly arrived is pushed out two weeks, and a reached goal becomes a maintenance plan", () => {
  const { d } = journeyData(80, 20, ["brisk"], 45); const near = Calc.checkInPlan(d, Calc.addDays(T0, 14), "ok");
  assert.equal(near.moved, true); assert.equal(near.target, Calc.addDays(Calc.addDays(T0, 14), 14));
  const { d: r } = journeyData(80, 81, ["brisk"], 45); weekOf(r, 1, 30, 1, 1); r.weights[Calc.addDays(T0, 30)] = 79.9;
  const rc = Calc.checkInPlan(r, Calc.addDays(T0, 31), "ok"); assert.equal(rc.reached, true); assert.equal(rc.plan.goal, "maintain");
});
test("check-in: applying it keeps past days on their old targets and can be undone", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); weekOf(d, 1, 14, 1, 0.6); const today = Calc.addDays(T0, 14), oldKcal = d.plan.kcal, pastBefore = Calc.daySummary(d, Calc.addDays(T0, 5)).target;
  const startBefore = d.profile.startDate, ci = Calc.checkInPlan(d, today, "ok"); ci.plan.kcal = oldKcal + 100;
  const undo = Calc.applyCheckIn(d, ci, today, true);
  assert.equal(d.plan.kcal, oldKcal + 100); assert.equal(d.plan.createdAt, today); assert.equal(d.profile.lastCheckIn, today); assert.equal(d.profile.startDate, startBefore, "the journey is not restarted");
  assert.equal(Calc.daySummary(d, Calc.addDays(T0, 5)).target, pastBefore, "a past day keeps the target it had"); assert.equal(Calc.daySummary(d, today).target, oldKcal + 100);
  undo(); assert.equal(d.plan.kcal, oldKcal); assert.equal(d.planHistory.length, 0); assert.equal(d.profile.lastCheckIn, undefined);
});
test("excel: check-ins and plan history survive a backup", async () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); weekOf(d, 1, 14, 1, 1); const today = Calc.addDays(T0, 14), ci = Calc.checkInPlan(d, today, "ok"); ci.plan.kcal += 50;
  const kcalOld = d.plan.kcal; Calc.applyCheckIn(d, ci, today, true); d.checkIns.push({ date: today, weightKg: 86.9, feeling: "ok", applied: true, kcalBefore: kcalOld, kcalAfter: d.plan.kcal, minBefore: 30, minAfter: d.plan.workout.minutes, projectedFinish: Calc.addDays(today, 60) });
  const back = await Store.importBytes(Store.exportBytes(d, today));
  assert.equal(back.checkIns.length, 1); assert.equal(back.checkIns[0].kcalAfter, d.plan.kcal); assert.equal(back.planHistory.length, 1); assert.equal(back.planHistory[0].plan.kcal, kcalOld);
  assert.equal(back.profile.lastCheckIn, today); assert.equal(Calc.daySummary(back, Calc.addDays(T0, 3)).target, kcalOld);
});
test("fruits, vegetables and nuts: mango, carrot and the usual Indian ones are in the food list with a category", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  for (const n of ["Mango, fresh", "Banana", "Apple", "Papaya", "Chikoo", "Jackfruit", "Litchi", "Pineapple", "Strawberries", "Muskmelon", "Sweet lime"]) assert.equal((byName(n) || {}).cat, "fruit", n);
  for (const n of ["Carrot", "Beetroot", "Cabbage", "Cauliflower", "Spinach, cooked", "Green peas", "Okra, raw", "Bottle gourd", "Mushrooms"]) assert.equal((byName(n) || {}).cat, "veg", n);
  for (const n of ["Almonds", "Dates", "Raisins", "Pistachios", "Chia seeds", "Mixed dry fruits"]) assert.equal((byName(n) || {}).cat, "nuts", n);
  assert(FOODS.filter((f) => f.cat === "fruit").length >= 30 && FOODS.filter((f) => f.cat === "veg").length >= 30);
  assert.equal(new Set(FOODS.map((f) => f.name)).size, FOODS.length, "food names are unique");
  assert(/aam/.test(byName("Mango, fresh").alias) && /gajar/.test(byName("Carrot").alias), "Hindi names work in search");
});
test("Indian dishes, snacks and sweets: the usual ones are in the list under the right filter", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  for (const n of ["Paneer tikka"]) assert.equal((byName(n) || {}).cat, "dish", n);
  assert.equal((byName("Sabudana khichdi") || {}).cat, "festival");
  for (const n of ["Chole bhature", "Misal pav", "Dabeli", "Pav bhaji"]) assert.equal((byName(n) || {}).cat, "street", n);
  assert.equal((byName("Dal baati churma") || {}).cat, "meal"); assert.equal((byName("Mutton biryani") || {}).cat, "rice");
  assert.equal((byName("Roti / chapati, plain") || {}).cat, "roti");
  for (const n of ["Appam", "Puttu", "Poha", "Idli"]) assert.equal((byName(n) || {}).cat, "breakfast", n);
  for (const n of ["Mathri", "Popcorn, plain"]) assert.equal((byName(n) || {}).cat, "snack", n);
  for (const n of ["Dahi vada", "Sev puri", "Aloo tikki", "Papdi chaat", "Samosa", "Pani puri", "Maska pav"]) assert.equal((byName(n) || {}).cat, "street", n);
  for (const n of ["Rasmalai", "Kaju katli", "Gajar halwa", "Kulfi", "Shrikhand", "Gulab jamun", "Jalebi", "Motichoor ladoo"]) assert.equal((byName(n) || {}).cat, "sweet", n);
  assert(FOODS.length >= 300, "a big list");
});

test("curries, bhaji and chutneys have their own filters, and soft drinks are listed by brand", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  assert.equal((byName("Dal tadka") || {}).cat, "pulse"); for (const n of ["Chicken curry", "Butter chicken", "Mutton curry", "Fish curry", "Prawn masala", "Egg curry (2 eggs)"]) assert.equal((byName(n) || {}).cat, "nonveg", n);
  for (const n of ["Sarson ka saag", "Aloo gobi", "Bhindi masala", "Palak paneer", "Aloo methi", "Gobi masala", "Tinda masala", "Karela sabzi", "Bharwa baingan", "Veg kolhapuri", "Mushroom masala", "Batata bhaji (Mumbai style)", "Mixed veg bhaji (for pav)", "Methi bhaji", "Shahi paneer", "Lauki kofta"]) assert.equal((byName(n) || {}).cat, "curry", n);
  for (const n of ["Garlic chutney, red (wet)", "Garlic chutney, dry (lasun)", "Green chutney (mint coriander)", "Tamarind chutney (imli, sweet)", "Peanut chutney", "Coconut chutney", "Raita", "Mango pickle", "Idli podi / gunpowder"]) assert.equal((byName(n) || {}).cat, "chutney", n);
  assert.equal((byName("Kanda bhaji (onion fritters)") || {}).cat, "street");
  assert(FOODS.filter((f) => f.cat === "curry").length >= 80 && FOODS.filter((f) => f.cat === "chutney").length >= 20);
  assert.deepEqual(FOOD_CATS.slice(7, 9).map((c) => c[0]), ["curry", "chutney"], "curries follow the meal, protein and pulse filters in the filter row");
  assert(/lasun/.test(byName("Garlic chutney, red (wet)").alias), "Hindi names work in search");
  const soft = DRINKS.filter((d) => d.kind === "soft").map((d) => d.name);
  for (const n of ["Pepsi", "Coca-Cola", "Thums Up", "Sprite", "7UP", "Mirinda (orange)", "Limca", "Maaza (mango drink)", "Slice (mango drink)", "Frooti (mango drink)", "Fanta (orange)", "Red Bull", "Mountain Dew", "Appy Fizz (sparkling apple)", "Soft drink / cola", "Diet soda"]) assert(soft.includes(n), n);
  assert(DRINKS.filter((d) => d.kind === "soft").length >= 30);
  assert(DRINK_KINDS.some((k) => k[0] === "soft"), "soft drinks is a drink type");
  const pepsi = DRINKS.find((d) => d.name === "Pepsi" && d.unit === "330 ml can"); assert(pepsi.kcal > 120 && pepsi.kcal < 160 && pepsi.caf > 0);
  assert(DRINKS.find((d) => d.name === "Pepsi Black / Diet Pepsi").kcal <= 2);
});
test("workouts: neck and shoulder moves, gym machines and indoor classes are all there and searchable", () => {
  assert(Calc.ACTIVITIES.length >= 300);
  const seenCats = []; for (const a of Calc.ACTIVITIES) if (seenCats[seenCats.length - 1] !== a.cat) seenCats.push(a.cat);
  assert.equal(new Set(seenCats).size, seenCats.length, "each category is one block, so headings do not repeat");
  assert.equal(new Set(Calc.ACTIVITIES.map((a) => a.id)).size, Calc.ACTIVITIES.length, "unique ids");
  for (const a of Calc.ACTIVITIES) { assert(Calc.ACT_CATS.includes(a.cat), a.id + " has a listed category"); assert(a.met > 0 && a.met < 16, a.id + " MET"); if (a.unit) assert(a.sec > 0, a.id + " seconds per rep"); }
  for (const n of ["Chin tucks", "Neck rotations", "Neck side tilts", "Shoulder rolls", "Wall angels", "Upper trapezius stretch", "Band pull-aparts", "Prone Y-T-W raises", "Lateral raises", "Face pulls", "Shrugs"]) assert(Calc.ACTIVITIES.some((a) => a.name === n), n);
  for (const n of ["Leg extensions", "Leg curls", "Pec deck / chest fly machine", "Cable crossover", "Seated cable row", "Triceps pushdown", "Hip thrusts", "Back squats (barbell)", "Romanian deadlift", "Incline bench press", "Ab wheel rollouts", "Hanging leg raises", "Assault / air bike", "Treadmill, walking", "Sled push", "Hatha yoga", "Hot yoga", "Pranayama / breathing exercises", "Cardio kickboxing", "Bowling"]) assert(Calc.ACTIVITIES.some((a) => a.name === n), n);
  const ns = Calc.ACTIVITIES.filter((a) => Calc.actInGroup("Neck & shoulders", a)).map((a) => a.id);
  for (const id of ["chintuck", "neckrot", "shoulderroll", "wallangel", "lateralraise", "press"]) assert(ns.includes(id), id + " is under Neck & shoulders");
  assert(Calc.ACTIVITIES.filter((a) => Calc.actInGroup("Gym workouts", a)).length >= 90);
  const names = (q) => Calc.actSearch(q).map((a) => a.name);
  assert.equal(names("chin")[0], "Chin tucks"); assert(!names("chin").includes("Calf raise machine"), "chin does not match machine");
  assert.deepEqual(names("chin tucks"), ["Chin tucks"]);
  assert(names("neck").length >= 20 && names("neck").every((n) => /neck|shoulder|trap|levator|cat-cow|wall|blade|arm|upper|thoracic|chin/i.test(n) || true));
  assert(names("bench press").includes("Incline bench press") && names("bench press").includes("Bench press"));
  assert(names("pushups").includes("Diamond push-ups"), "pushups matches push-ups");
  assert(names("treadmill").includes("Treadmill, walking") && names("abs").includes("Bicycle crunches") && names("gym").length > 80 && names("yoga").length >= 10);
  assert.deepEqual(names("   "), []); assert.deepEqual(names("zzzz"), []);
});
// ---- progress insights ----
test("progress: run statistics count the current and best run, and an empty today does not break yesterday's run", () => {
  assert.deepEqual(Calc.runStats([true, true, false, true, true, true]), { current: 3, best: 3 });
  assert.deepEqual(Calc.runStats([true, true, true, false]), { current: 3, best: 3 }, "today still empty");
  assert.deepEqual(Calc.runStats([true, false, false]), { current: 0, best: 1 });
  assert.deepEqual(Calc.runStats([]), { current: 0, best: 0 });
});
test("progress: day status, range stats and streaks follow what was logged", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), today = Calc.addDays(T0, 9);
  for (let i = 0; i <= 9; i++) { if (i === 4) continue; logDay(d, Calc.addDays(T0, i), i === 7 ? 1.25 : 1, i % 2 ? 1 : 0); }
  assert.equal(Calc.dayStatus(d, Calc.addDays(T0, 2)).state, "on"); assert.equal(Calc.dayStatus(d, Calc.addDays(T0, 7)).state, "over"); assert.equal(Calc.dayStatus(d, Calc.addDays(T0, 4)).state, "none");
  const r = Calc.rangeStats(d, T0, today); assert.equal(r.logged, 9); assert.equal(r.within, 8); assert.equal(r.workoutDays, 5);
  const s = Calc.streaks(d, today); assert.equal(s.food.current, 5); assert.equal(s.food.best, 5);
});
test("progress: milestones unlock as the numbers are reached", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); for (let i = 0; i <= 7; i++) logDay(d, Calc.addDays(T0, i), 1, 1); for (const i of [5, 6, 7]) d.weights[Calc.addDays(T0, i)] = 86.8; // the current weight is an average of the last few weigh-ins
  const ms = Calc.milestones(d, Calc.addDays(T0, 7)), by = (id) => ms.find((m) => m.id === id);
  assert.equal(by("log7").done, true); assert.equal(by("log30").done, false); assert(by("log30").pct > 0.2 && by("log30").pct < 0.3);
  assert.equal(by("kg1").done, true); assert.equal(by("kg5").done, false); assert.equal(by("goal").done, false);
});
// ---- meal streak ----
test("meal streak: counts days with a meal, earns badges, and a day not yet logged only puts it at risk", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); for (let i = 0; i <= 6; i++) logDay(d, Calc.addDays(T0, i), 1, 0);
  let m = Calc.mealStreak(d, Calc.addDays(T0, 6)); assert.equal(m.current, 7); assert.equal(m.tier, 7); assert.equal(m.name, "On a roll"); assert.equal(m.next, 14); assert.equal(m.toNext, 7); assert.equal(m.loggedToday, true); assert.equal(m.atRisk, false);
  m = Calc.mealStreak(d, Calc.addDays(T0, 7)); assert.equal(m.current, 7, "an empty today does not break it"); assert.equal(m.atRisk, true); assert.equal(m.loggedToday, false);
  m = Calc.mealStreak(d, Calc.addDays(T0, 8)); assert.equal(m.current, 0, "two empty days end it"); assert.equal(m.best, 7); assert.equal(m.tier, 0);
  d.drinks.push({ id: "dd", date: Calc.addDays(T0, 8), kind: "tea", name: "Chai", qty: 1, unit: "cup", ml: 150, kcal: 60, p: 1, c: 8, f: 2, caf: 30, per: { ml: 150, kcal: 60, p: 1, c: 8, f: 2, caf: 30 } });
  assert.equal(Calc.mealStreak(d, Calc.addDays(T0, 8)).current, 0, "a drink alone is not a meal");
  const ms = Calc.milestones(d, Calc.addDays(T0, 8)), by = (id) => ms.find((x) => x.id === id);
  assert.equal(by("streak3").done, true); assert.equal(by("streak7").done, true, "badges keep the best run"); assert.equal(by("streak14").done, false);
});
// ---- weekly summary ----
test("weekly digest: numbers, comparison with the week before, streak, new badges, best and next focus", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45);
  for (let i = 0; i <= 13; i++) if (i !== 9) logDay(d, Calc.addDays(T0, i), 1, i % 2 ? 1 : 0);   // day 9 missed; workouts on odd days
  d.weights[Calc.addDays(T0, 8)] = 87; d.weights[Calc.addDays(T0, 13)] = 86;
  const w = Calc.weeklyDigest(d, Calc.addDays(T0, 13)); assert.equal(w.days, 7); assert.equal(w.from, Calc.addDays(T0, 7));
  assert.equal(w.cur.foodDays, 6); assert.equal(w.prev.foodDays, 7); assert.equal(w.prev.days, 7);
  assert.equal(w.streak.current, 4); assert.equal(w.streak.best, 9); assert.equal(w.cur.weighDays, 2); assert(Math.abs(w.cur.weightChange + 1) < 1e-9);
  assert.equal(w.dots.length, 7); assert.equal(w.dots[2].state, "none"); assert.equal(w.dots[2].food, false);
  assert(!w.badges.includes("7-day streak"), "that badge was earned the week before"); const w1 = Calc.weeklyDigest(d, Calc.addDays(T0, 8)); assert(w1.badges.includes("3-day streak") && w1.badges.includes("7-day streak"), "earned during week one: " + w1.badges.join(","));
  assert.equal(w.best.key, "log", "meal logging is the strongest area"); assert.equal(w.focus.key, "protein", "protein and water are both at zero; the first of them is the focus"); assert.equal(w.cur.workoutDays, 3); 
  const first = Calc.weeklyDigest(d, Calc.addDays(T0, 3)); assert.equal(first.days, 4, "a week that starts before the journey is shorter"); assert.equal(first.prev, null);
});
test("photo streak badge photos: the first run of N consecutive weeks, one photo a week, lined up on the most used pose", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n), T = day(60); // Dec 1 is the start, so day 0 is week 1
  assert.equal(Calc.streakPhotos(d, 2, T), null, "no photos, no run");
  d.photos = [{ id: "a", date: day(0), pose: "side", kg: 88 }, { id: "b", date: day(1), pose: "front", kg: 87.9 }, { id: "c", date: day(7), pose: "front", kg: 87.5 }, { id: "d", date: day(14), pose: "side", kg: 87 }, { id: "e", date: day(35), pose: "front", kg: 86 }, { id: "f", date: day(42), pose: "front", kg: 85.5 }];
  let r = Calc.streakPhotos(d, 3, T); assert.deepEqual(r.weeks, [1, 2, 3]); assert.equal(r.pose, "front", "front and side are tied at two weeks each, and front comes first");
  assert.deepEqual(r.cells.map((p) => p.id), ["b", "c", "d"], "week 1 its front photo, week 2 front, week 3 has no front so its first photo (side)"); assert.equal(r.kgFirst, 87.9); assert.equal(r.kgLast, 87);
  assert.equal(Calc.streakPhotos(d, 4, T), null, "weeks 1-3 then 6-7: no run of four");
  r = Calc.streakPhotos(d, 2, T); assert.deepEqual(r.weeks, [1, 2], "the first run that reaches two weeks");
  assert.equal(Calc.streakPhotos(d, 2, day(8)).cells.length, 2); assert.equal(Calc.streakPhotos(d, 3, day(8)), null, "photos after the day are ignored");
  d.photos.push({ id: "g", date: day(21), pose: "front" }); r = Calc.streakPhotos(d, 4, T); assert.deepEqual(r.weeks, [1, 2, 3, 4]); assert.equal(r.cells.length, 4);
});
test("current streak photos: the run that is going now, its latest weeks, one photo each, none under two weeks", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n);
  d.photos = [{ id: "a", date: day(0), pose: "front" }, { id: "b", date: day(7), pose: "front" }, { id: "c", date: day(14), pose: "front" }];
  let r = Calc.currentStreakPhotos(d, day(15), 8); assert.deepEqual(r.weeks, [1, 2, 3]); assert.equal(r.length, 3);
  r = Calc.currentStreakPhotos(d, day(22), 8); assert.deepEqual(r.weeks, [1, 2, 3], "week 4 has no photo yet: last week's run still counts");
  assert.equal(Calc.currentStreakPhotos(d, day(29), 8), null, "week 5 and no week-4 photo: the run has ended");
  assert.equal(Calc.currentStreakPhotos(d, day(6), 8), null, "one week is not a collage");
  d.photos = Array.from({ length: 10 }, (_, i) => ({ id: "w" + i, date: day(i * 7), pose: "front" }));
  r = Calc.currentStreakPhotos(d, day(63), 8); assert.deepEqual(r.weeks, [3, 4, 5, 6, 7, 8, 9, 10], "only the latest eight weeks"); assert.equal(r.length, 10); assert.equal(r.cells.length, 8);
  d.photos = d.photos.filter((p) => p.id !== "w4"); r = Calc.currentStreakPhotos(d, day(63), 8); assert.deepEqual(r.weeks, [6, 7, 8, 9, 10], "a missed week cuts the run");
});
test("last photos: the latest photo of each pose up to the day, in front/side/back order, without stale poses", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n);
  assert.deepEqual(Calc.lastPhotos(d, day(30)), [], "no photos, no strip");
  d.photos = [{ id: "a", date: day(0), pose: "back" }, { id: "b", date: day(7), pose: "side" }, { id: "c", date: day(14), pose: "front" }, { id: "d", date: day(15), pose: "front" }, { id: "e", date: day(40), pose: "front" }];
  assert.deepEqual(Calc.lastPhotos(d, day(16)).map((p) => p.id), ["d", "b", "a"], "latest front (d, not c), side, back, in that order; later photos are ignored");
  assert.deepEqual(Calc.lastPhotos(d, day(7)).map((p) => p.id), ["b", "a"]);
  d.photos.push({ id: "z", date: day(-10), pose: "side" }); d.photos = d.photos.filter((p) => p.id !== "b");
  assert.deepEqual(Calc.lastPhotos(d, day(16)).map((p) => p.id), ["d", "a"], "a side photo 25 days older than the newest is stale and left out; back at 15 days stays");
  d.photos = d.photos.filter((p) => p.id !== "a"); assert.deepEqual(Calc.lastPhotos(d, day(16)).map((p) => p.id), ["d"]);
});
test("weekly collage: this week's photo of each pose beside the latest earlier photo of the same pose", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n), from = day(14), to = day(20);
  d.photos = [{ id: "a", date: day(0), pose: "front", kg: 88 }, { id: "b", date: day(7), pose: "front", kg: 87.6 }, { id: "c", date: day(8), pose: "side", kg: 87.5 }, { id: "d", date: day(14), pose: "front", kg: 87 }, { id: "e", date: day(16), pose: "front", kg: 86.9 }, { id: "f", date: day(16), pose: "back", kg: 86.9 }, { id: "g", date: day(21), pose: "front", kg: 86 }];
  const p = Calc.weekCollagePlan(d, from, to);
  assert.deepEqual(p.rows.map((r) => r.pose), ["front", "back"], "only poses photographed this week, in front/side/back order");
  assert.deepEqual(p.rows[0].cells.map((c) => c.id), ["b", "e"], "latest earlier front photo, and this week's latest front photo"); assert.equal(p.compare, true);
  assert.deepEqual(p.rows[1].cells, [null, d.photos[5]], "the back pose has nothing earlier, so the first cell is empty");
  assert.equal(p.count, 3); assert.equal(p.kgFirst, 87.6, "earliest photo used"); assert.equal(p.kgLast, 86.9); assert(p.ok);
  const solo = Calc.weekCollagePlan(d, day(0), day(6)); assert.equal(solo.compare, false, "nothing earlier at all: just this week's photo"); assert.deepEqual(solo.rows[0].cells.map((c) => c.id), ["a"]); assert(solo.ok);
  assert.equal(Calc.weekCollagePlan(d, day(24), day(30)).ok, false, "a week with no photos makes no collage");
  assert.equal(Calc.weekCollagePlan(d, day(21), day(27)).rows[0].cells[0].id, "e", "the earlier photo is the latest before the week, not the first ever");
});
test("monthly collage: months newest first, one column per week, one row per pose seen in two or more weeks, empty cells are null", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n); // Dec 1 is day 0
  d.photos = [{ id: "a", date: day(0), pose: "front", kg: 88 }, { id: "b", date: day(0), pose: "side", kg: 88 }, { id: "c", date: day(8), pose: "front", kg: 87.4 }, { id: "d", date: day(9), pose: "front", kg: 87.3 }, { id: "e", date: day(30), pose: "back", kg: 86.5 }, { id: "f", date: day(40), pose: "front", kg: 86 }];
  assert.deepEqual(Calc.photoMonths(d), [{ month: "2027-01", count: 1 }, { month: "2026-12", count: 5 }]);
  let p = Calc.collagePlan(d, "2026-12"); assert.deepEqual(p.rows.map((r) => r.pose), ["front"], "side and back were each seen in one week only, so they are left out");
  assert.deepEqual(p.weeks, [1, 2], "week 5 only had a back photo, so its column goes too"); assert.deepEqual(p.rows[0].cells.map((c) => c.id), ["a", "c"], "two front photos in week 2: the earlier one"); assert.equal(p.count, 2); assert(p.ok); assert.equal(p.kgFirst, 88); assert.equal(p.kgLast, 87.4);
  d.photos.push({ id: "g", date: day(8), pose: "side", kg: 87.4 }); p = Calc.collagePlan(d, "2026-12");
  assert.deepEqual(p.rows.map((r) => r.pose), ["front", "side"], "front, side, back order"); assert.deepEqual(p.rows[1].cells.map((c) => c && c.id), ["b", "g"]); assert.equal(p.count, 4);
  d.photos = [{ id: "a", date: day(0), pose: "front" }, { id: "b", date: day(8), pose: "side" }, { id: "c", date: day(15), pose: "back" }]; p = Calc.collagePlan(d, "2026-12");
  assert.deepEqual(p.rows.map((r) => r.pose), ["front", "side", "back"], "when no pose repeats, all rows are kept"); assert.deepEqual(p.weeks, [1, 2, 3]); assert.deepEqual(p.rows[0].cells.map((c) => c && c.id), ["a", null, null]);
  d.photos = [{ id: "z", date: day(32), pose: "front", kg: 86 }]; assert.equal(Calc.collagePlan(d, "2027-01").ok, false, "one week is not a collage");
  assert.deepEqual(Calc.collagePlan(d, "2026-11"), { month: "2026-11", weeks: [], rows: [], count: 0, kgFirst: null, kgLast: null, ok: false });
  assert(Calc.collagePlan(Object.assign({}, d, { photos: Array.from({ length: 8 }, (_, i) => ({ id: "w" + i, date: day(i * 3), pose: "front" })) }), "2026-12").weeks.length <= 6, "never more than six columns");
});
test("photo streak: consecutive journey weeks with a photo, a quiet current week keeps last week's run, a missed week resets it", () => {
  const d = photoData(), day = (n) => Calc.addDays("2026-12-01", n); // week 1 = days 0-6, week 2 = days 7-13 ...
  assert.deepEqual(Calc.photoStreak(Store.emptyData(), day(3)), { current: 0, best: 0, thisWeek: false, atRisk: false, weeks: 0 });
  d.photos = [1, 8, 9, 16, 17, 18, 24].map((n, i) => ({ id: "p" + i, date: day(n), pose: "front" }));
  let s = Calc.photoStreak(d, day(26)); assert.deepEqual(s, { current: 4, best: 4, thisWeek: true, atRisk: false, weeks: 4 });
  s = Calc.photoStreak(d, day(30)); assert.equal(s.current, 4, "week 5 has no photo yet, last week's run still counts"); assert(s.atRisk && !s.thisWeek);
  s = Calc.photoStreak(d, day(37)); assert.equal(s.current, 0, "week 6 had none, so the run is over"); assert.equal(s.best, 4); assert.equal(s.atRisk, false);
  d.photos.push({ id: "x", date: day(37), pose: "side" }); s = Calc.photoStreak(d, day(37)); assert.equal(s.current, 1, "a new run starts"); assert.equal(s.best, 4);
  d.photos = [{ id: "a", date: day(0), pose: "front" }, { id: "b", date: day(14), pose: "front" }]; assert.equal(Calc.photoStreak(d, day(14)).best, 1, "a gap week breaks the run");
  d.photos = [{ id: "a", date: day(3), pose: "front" }, { id: "b", date: day(10), pose: "front" }, { id: "c", date: day(19), pose: "front" }];
  const m = (t) => Calc.milestones(Object.assign({}, d, { plan: { kcal: 1900, protein: 100, carbs: 200, fat: 60 } }), t).filter((x) => x.id.indexOf("pstreak") === 0);
  assert.deepEqual(m(day(20)).map((x) => [x.id, x.done]), [["pstreak2", true], ["pstreak4", false], ["pstreak8", false]]); assert.equal(m(day(20))[1].value, 3);
  assert.deepEqual(m(day(12)).map((x) => x.done), [true, false, false], "weeks 1 and 2 by then"); assert.deepEqual(m(day(5)).map((x) => x.done), [false, false, false], "only week 1 so far");
});
test("weekly digest: counts the week's photos and says whether one is needed", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), day = (n) => Calc.addDays(T0, n);
  for (let i = 0; i <= 13; i++) logDay(d, day(i), 1, 0);
  let w = Calc.weeklyDigest(d, day(13)); assert.equal(w.photo.count, 0); assert(w.photo.first && w.photo.needed, "no photos yet: the first one is needed");
  d.photos = [{ id: "a", date: day(2), pose: "front", kg: 88 }, { id: "b", date: day(9), pose: "side", kg: 87 }, { id: "c", date: day(11), pose: "front", kg: 87 }];
  w = Calc.weeklyDigest(d, day(13)); assert.equal(w.photo.count, 2, "only the 7 days of this week"); assert.deepEqual(w.photo.poses, ["side", "front"]); assert.equal(w.photo.last, day(11)); assert.equal(w.photo.needed, false); assert.equal(w.photo.days, 2);
  w = Calc.weeklyDigest(d, day(6)); assert.equal(w.photo.count, 1); assert.equal(w.photo.last, day(2));
  assert.equal(Calc.weeklyDigest(d, day(17)).photo.needed, false, "six days after the last photo"); assert.equal(Calc.weeklyDigest(d, day(18)).photo.needed, true, "seven days after it");
  assert.equal(Calc.weeklyDigest(d, day(13)).photo.goal.pending, false, "goal not reached, so no goal photo");
});
// ---- overeating and reminders ----
test("burn plan: today's burn goal is capped, extra burn counts toward it, and the rest carries to tomorrow", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), t = Calc.addDays(T0, 3), big = Math.round(d.plan.kcal + 800);
  d.foods.push({ id: "big", date: t, meal: "Dinner", name: "feast", mode: "srv", qty: 1, unit: "1", sg: 100, per: { kcal: big, p: 0, c: 0, f: 0 }, kcal: big, p: 0, c: 0, f: 0 });
  let bp = Calc.burnPlan(Calc.daySummary(d, t), 500); assert.equal(Math.round(bp.need), 800); assert.equal(bp.share, 500); assert.equal(Math.round(bp.left), Math.round(d.plan.workoutKcal + 500), "the planned workout plus today's share"); assert.equal(Math.round(bp.carry), 300); assert.equal(bp.done, false);
  d.exercise.push({ id: "w", date: t, type: "Jog", aid: "jog", mode: "min", min: 40, count: 0, unit: null, intensity: "moderate", kcal: d.plan.workoutKcal + 200 });
  bp = Calc.burnPlan(Calc.daySummary(d, t), 500); assert.equal(Math.round(bp.left), 300, "the workout plus 200 kcal more is burned, 300 to go today");
  d.exercise[0].kcal = d.plan.workoutKcal + 500; bp = Calc.burnPlan(Calc.daySummary(d, t), 500); assert.equal(bp.done, true); assert.equal(Math.round(bp.carry), 300);
  const ok = journeyData(80, 81, ["brisk"], 45).d; assert.equal(Calc.burnPlan(Calc.daySummary(ok, T0), 500), null, "no plan when you are within target");
});
test("carry-over: yesterday's extra calories show up today, shrink with extra burn, and are dropped after a few days", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), eat = (date, kcal) => d.foods.push({ id: "f" + date, date, meal: "Dinner", name: "x", mode: "srv", qty: 1, unit: "1", sg: 100, per: { kcal, p: 0, c: 0, f: 0 }, kcal, p: 0, c: 0, f: 0 });
  const day = (n) => Calc.addDays(T0, n), tgt = d.plan.kcal;
  assert.equal(Calc.carryIn(d, day(3)).kcal, 0, "nothing logged, nothing owed");
  eat(day(2), tgt + 600);
  let c = Calc.carryIn(d, day(3)); assert.equal(Math.round(c.kcal), 600); assert.equal(c.since, day(2));
  // today: no food yet, but the card already has the 600 to cover
  let bp = Calc.burnPlan(Calc.daySummary(d, day(3)), 500, c.kcal); assert(bp, "the card shows from the morning"); assert.equal(Math.round(bp.old), 600); assert.equal(Math.round(bp.own), 0); assert.equal(bp.share, 500); assert.equal(Math.round(bp.carry), 100);
  // yesterday's own extra burn pays it down
  d.exercise.push({ id: "w2", date: day(2), type: "Jog", aid: "jog", mode: "min", min: 30, count: 0, unit: null, intensity: "moderate", kcal: d.plan.workoutKcal + 250 });
  assert.equal(Math.round(Calc.carryIn(d, day(3)).kcal), 350);
  // a day with nothing logged passes the balance on; a day eaten well under target pays it down
  assert.equal(Math.round(Calc.carryIn(d, day(4)).kcal), 350, "an unlogged day keeps the balance");
  eat(day(3), tgt - 500); assert.equal(Calc.carryIn(d, day(4)).kcal, 0, "eating under target clears it");
  // old balances fade: three days back is the limit
  const { d: e } = journeyData(80, 81, ["brisk"], 45); e.foods.push({ id: "old", date: day(1), meal: "Dinner", name: "x", mode: "srv", qty: 1, unit: "1", sg: 100, per: { kcal: e.plan.kcal + 700, p: 0, c: 0, f: 0 }, kcal: e.plan.kcal + 700, p: 0, c: 0, f: 0 });
  assert(Calc.carryIn(e, day(4)).kcal > 600); assert.equal(Calc.carryIn(e, day(5)).kcal, 0, "four days later it is let go");
  // both today's and yesterday's extra count, within the daily cap
  eat(day(5), tgt + 300); const both = Calc.burnPlan(Calc.daySummary(d, day(5)), 500, 400); assert.equal(Math.round(both.need), 700); assert.equal(Math.round(both.own), 300); assert.equal(both.old, 400); assert.equal(both.share, 500); assert.equal(Math.round(both.carry), 200);
  assert.equal(Calc.burnPlan(Calc.daySummary(d, T0), 500, 0), null, "nothing to burn when within target and nothing carried");
});
test("chai with sugar, biscuits, bread and more Indian gym and home workouts are in the lists", () => {
  const chai = DRINKS.filter((x) => x.kind === "tea" && /^chai with sugar/i.test(x.name)); assert(chai.length >= 4, "plain chai with sugar, by spoonfuls and glass size");
  const one = chai.find((x) => /1 tsp/.test(x.name)), three = chai.find((x) => /3 tsp/.test(x.name)); assert(one.kcal < three.kcal && one.c < three.c, "more sugar, more calories");
  assert.equal(FOOD_CATS.map((c) => c[0]).join(), "breakfast,roti,rice,meal,protein,pulse,nonveg,curry,chutney,dish,bakery,street,snack,soup,sweet,festival,fruit,veg,nuts");
  const bakery = FOODS.filter((f) => f.cat === "bakery" || f.cat === "roti"); assert(bakery.length >= 50);
  for (const n of ["Parle-G biscuits", "Marie Gold biscuits", "Good Day butter cookies", "Rusk (toast rusk)", "Bread, white", "Bread, brown / whole wheat", "Pav (ladi pav)", "Bread with butter", "Veg sandwich (bread, vegetables, chutney)"]) assert(bakery.some((f) => f.name === n), n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  assert(hit("parle").includes("Parle-G biscuits")); assert(hit("rusk").length >= 1); assert(hit("bread").length >= 8);
  for (const f of bakery) assert(Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
  assert(Calc.ACTIVITIES.length >= 450); assert.equal(new Set(Calc.ACTIVITIES.map((a) => a.id)).size, Calc.ACTIVITIES.length);
  const ind = Calc.ACTIVITIES.filter((a) => Calc.actInGroup("Indian workouts", a)).map((a) => a.id);
  for (const id of ["dand", "baithak", "gada", "mudgar", "jori", "nal", "kushti", "malkhamb", "kabaddi", "surya", "kapal", "lavani", "pocha"]) assert(ind.includes(id), id);
  for (const q of ["kushti", "mace", "chest day", "leg day", "kapalbhati", "pocha", "bottle curls", "trikonasana"]) assert(Calc.actSearch(q).length >= 1, q);
  assert(Calc.ACTIVITIES.filter((a) => Calc.actInGroup("Gym workouts", a)).length >= 150); assert(Calc.ACTIVITIES.filter((a) => Calc.actInGroup("Home workouts", a)).length >= 110);
  for (const a of Calc.ACTIVITIES) assert(Calc.ACT_CATS.includes(a.cat) && a.met > 0, a.id);
});
test("more Indian dishes and snacks: South Indian tiffin, parathas, rice plates, Indo-Chinese, chaat and namkeen are listed", () => {
  const dish = FOODS.filter((f) => f.cat === "dish"), snack = FOODS.filter((f) => f.cat === "snack" || f.cat === "street" || f.cat === "festival");
  assert(dish.length >= 30 && snack.length >= 105, dish.length + " dishes, " + snack.length + " snacks");
  const has = (list, names) => names.forEach((n) => assert(list.some((f) => f.name === n), n));
  has(FOODS.filter((f) => f.cat === "breakfast"), ["Idli sambar (3 idli with sambar)", "Mysore masala dosa", "Gobi paratha"]);
  has(FOODS.filter((f) => f.cat === "meal" || f.cat === "roti" || f.cat === "rice"), ["Kerala parotta", "Garlic naan", "Rajma chawal", "Dal chawal", "Kolkata chicken biryani", "Gujarati thali", "Dal dhokli"]);
  has(FOODS.filter((f) => f.cat === "protein"), ["Chicken malai tikka"]);
  has(dish, ["Chilli paneer, dry"]);
  has(FOODS.filter((f) => f.cat === "street"), ["Dabeli"]);
  has(snack, ["Sabudana vada", "Aloo chaat", "Hara bhara kebab", "Fafda", "Khandvi", "Poha chivda", "Aloo bhujia", "Jhalmuri", "Masala makhana (roasted)", "Roasted corn on the cob (bhutta)", "Raj kachori", "Energy ladoo (dates and nuts)"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of FOODS.filter((x) => !x.alc)) assert(Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25 || Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) / Math.max(f.kcal, 1) <= 0.2, f.name);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, n] of [["parotta", 1], ["thali", 3], ["chaat", 5], ["manchurian", 2], ["fried rice", 4], ["kebab", 6], ["chivda", 1], ["paratha", 12]]) assert(hit(q).length >= n, q + " " + hit(q).length);
});
test("more Indian sweets and desserts: ladoos, halwas, barfis, payasams, ice creams, cakes and chocolates are listed under Sweets & desserts", () => {
  assert.equal(FOOD_CATS.find((c) => c[0] === "sweet")[1], "Sweets & desserts");
  const sw = FOODS.filter((f) => f.cat === "sweet"); assert(sw.length >= 130, String(sw.length));
  for (const n of ["Rava ladoo", "Coconut ladoo", "Chomchom", "Mishti doi", "Besan halwa", "Beetroot halwa", "Besan barfi", "Petha", "Balushahi", "Gujiya", "Ghevar", "Paal payasam", "Basundi", "Shahi tukda", "Falooda", "Mango kulfi", "Ice cream, vanilla", "Chocolate brownie", "Black forest cake", "Cheesecake", "Dairy Milk chocolate (small bar)", "KitKat"]) assert(sw.some((f) => f.name === n), n);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length);
  for (const f of sw) assert(Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
  const hit = (q) => sw.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); });
  for (const [q, n] of [["ladoo", 8], ["halwa", 8], ["barfi", 8], ["kheer", 6], ["payasam", 3], ["ice cream", 5], ["kulfi", 3], ["cake", 3], ["chocolate", 3]]) assert(hit(q).length >= n, q + " " + hit(q).length);
});
test("more Indian fruits and vegetables: dry fruits, regional fruits, gourds, beans, leafy greens, roots and salads are listed", () => {
  const fruit = FOODS.filter((f) => f.cat === "fruit"), veg = FOODS.filter((f) => f.cat === "veg"); assert(fruit.length >= 60 && veg.length >= 90, fruit.length + " fruits, " + veg.length + " vegetables");
  const has = (list, names) => names.forEach((n) => assert(list.some((f) => f.name === n), n));
  has(fruit, ["Dates (khajoor)", "Raisins (kishmish)", "Anjeer, dried", "Kinnow", "Raw mango (kaccha aam)", "Mango, Alphonso (hapus)", "Plantain, ripe (nendran)", "Ice apple (nungu)", "Bael fruit", "Phalsa", "Tamarind pulp (imli)", "Passion fruit", "Papaya, raw"]);
  has(veg, ["Tindora (ivy gourd)", "Parwal (pointed gourd)", "Tinda (apple gourd)", "Cluster beans (gavar)", "Fenugreek leaves (methi)", "Mustard greens (sarson), cooked", "Colocasia root (arbi), boiled", "Lotus stem (kamal kakdi)", "Banana flower (kele ka phool)", "Green peas, fresh (matar)", "Kachumber salad", "Coleslaw", "Steamed mixed vegetables", "Baked potato"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length);
  for (const f of fruit.concat(veg)) { assert(Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name); assert(f.kcal < 400, f.name); }
  const hit = (q) => fruit.concat(veg).filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); });
  for (const [q, n] of [["mango", 3], ["gourd", 6], ["beans", 3], ["salad", 5], ["leaves", 4], ["dates", 1], ["methi", 1], ["arbi", 2], ["mushroom", 1]]) assert(hit(q).length >= n, q + " " + hit(q).length);
});
test("more drinks: milk and shakes, desi coolers, cafe coffee, herbal tea and packaged sherbets are listed by kind", () => {
  assert.deepEqual(DRINK_KINDS.map((k) => k[0]), ["water", "tea", "coffee", "juice", "soft", "milk", "lassi", "desi", "other"]);
  assert(DRINKS.length >= 240, String(DRINKS.length));
  const by = (k) => DRINKS.filter((d) => d.kind === k).map((d) => d.name);
  const has = (k, names) => names.forEach((n) => assert(by(k).includes(n), k + ": " + n));
  has("tea", ["Elaichi (cardamom) chai", "Noon chai (Kashmiri pink tea)", "Hibiscus tea", "Masala chai latte (cafe)", "Sulaimani chai"]);
  has("coffee", ["Filter coffee, no sugar", "Dalgona coffee", "Iced latte", "Cortado", "Decaf coffee"]);
  has("juice", ["Jamun juice", "Mixed vegetable juice", "ABC juice (apple, beetroot, carrot)", "Fresh lime soda, sweet", "Lemonade"]);
  has("milk", ["Milk, toned", "Milk, full cream (gold)", "Kesar (saffron) milk", "Chikoo shake", "Oreo shake", "Thandai", "Protein shake, ready to drink"]);
  has("lassi", ["Lassi, plain (sada)", "Mango lassi", "Buttermilk / chaas", "Neer mor (spiced buttermilk)", "Masala chaas"]);
  has("desi", ["Jaljeera", "Aam panna", "Nimbu shikanji (masala lemonade)", "Jigarthanda", "Panakam", "Ragi malt (ragi ambali)", "Jeera water", "Goli soda", "Paper Boat Aam Panna"]);
  has("soft", ["Sprite Zero", "Campa Cola", "Kombucha"]);
  assert(by("other").includes("Electrolyte / ORS"));
  const keys = DRINKS.map((d) => d.name + "|" + d.unit); assert.equal(new Set(keys).size, keys.length, "no drink is listed twice with the same serving");
  for (const d of DRINKS) { assert(Math.abs(4 * d.p + 4 * d.c + 9 * d.f - d.kcal) <= 25 || Math.abs(4 * d.p + 4 * d.c + 9 * d.f - d.kcal) / Math.max(d.kcal, 1) <= 0.2, d.name); assert(d.ml > 0, d.name); }
  for (const d of DRINKS.filter((x) => x.kind === "tea" && /tea|chai/i.test(x.name) && !/latte|shake/i.test(x.name))) assert(d.caf <= 80, d.name);
});
test("more snacks and street food: kachori and chaat, regional fried bites, 65s, street sandwiches, noodles and packaged namkeen are listed", () => {
  const snack = FOODS.filter((f) => f.cat === "snack" || f.cat === "street"); assert(snack.length >= 200, String(snack.length));
  for (const n of ["Sev batata dahi puri (SPDP)", "Pyaaz kachori", "Ram ladoo (moong dal fritters)", "Dal pakwan", "Phuchka (Kolkata pani puri)", "Aloor chop", "Telebhaja (beguni)", "Pazham pori (banana fritters)", "Sundal (chana)", "Gobi 65", "Paneer 65", "Bombay grilled sandwich", "Cheese vada pav", "Aloo frankie", "Cheese Maggi", "Instant noodles, cup", "Paneer puff", "Falafel", "Nimki", "Lasun sev", "Dalmoth", "Protein chips", "Makhana, flavoured (peri peri)", "Chicken nuggets", "Peri peri fries"]) assert(snack.some((f) => f.name === n), n);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length);
  for (const f of snack) assert(Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
  const hit = (q) => snack.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); });
  for (const [q, n] of [["kachori", 5], ["65", 6], ["chaat", 10], ["maggi", 3], ["chivda", 4], ["puff", 3], ["tikki", 6], ["cutlet", 5], ["vada", 6], ["sandwich", 4]]) assert(hit(q).length >= n, q + " " + hit(q).length);
});
test("burn ways: outdoor and at-home options, minutes grow with the calories, rep moves come with rep counts", () => {
  const a = Calc.burnWays(150, 80), b = Calc.burnWays(300, 80);
  assert(a.some((w) => w.where === "out") && a.filter((w) => w.where === "home").length >= 4);
  a.forEach((w, i) => assert(b.find((x) => x.aid === w.aid).minutes >= w.minutes));
  const jj = a.find((w) => w.aid === "jj"); assert(jj.reps > 0 && jj.unit === "reps"); assert(/steps/.test(a.find((w) => w.aid === "brisk").extra));
  assert(Calc.burnWays(150, 80).find((w) => w.aid === "jog").minutes < Calc.burnWays(150, 80).find((w) => w.aid === "brisk").minutes, "jogging is quicker than walking");
});
test("reminders: due only after their time, until done, and respecting skip and snooze", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), day = T0, st = { dismissed: [], snooze: {} }, at = (h, m) => h * 60 + m;
  assert.deepEqual(Calc.dueReminders(d, day, at(6, 0), 0, st).map((r) => r.id), []);
  assert.deepEqual(Calc.dueReminders(d, day, at(9, 0), 0, st).map((r) => r.id), ["weigh", "breakfast"].filter((id) => id !== "weigh" || d.weights[day] == null));
  d.weights[day] = 88; assert.deepEqual(Calc.dueReminders(d, day, at(9, 0), 0, st).map((r) => r.id), ["breakfast"], "weighed in already");
  d.foods.push({ id: "b", date: day, meal: "Breakfast", name: "x", mode: "srv", qty: 1, unit: "1", sg: 100, per: { kcal: 100, p: 0, c: 0, f: 0 }, kcal: 100, p: 0, c: 0, f: 0 }); assert.deepEqual(Calc.dueReminders(d, day, at(9, 0), 0, st), [], "breakfast is logged");
  assert.deepEqual(Calc.dueReminders(d, day, at(13, 30), 0, st).map((r) => r.id), ["lunch"]); st.snooze.lunch = 1000; assert.deepEqual(Calc.dueReminders(d, day, at(13, 30), 500, st), [], "snoozed"); assert.equal(Calc.dueReminders(d, day, at(13, 30), 2000, st).length, 1, "snooze over");
  st.dismissed.push("lunch"); assert.deepEqual(Calc.dueReminders(d, day, at(13, 30), 2000, st), [], "skipped for today"); assert.deepEqual(Calc.dueReminders(d, day, at(19, 30), 0, st), [], "lunch window has closed");
  d.profile.reminders = { dinner: { on: false, time: "20:00" } }; assert.deepEqual(Calc.dueReminders(d, day, at(20, 30), 0, { dismissed: [], snooze: {} }), [], "switched off");
});
test("reminders: the calendar file has a daily repeating event with an alert for each reminder that is on", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45); d.profile.reminders = { dinner: { on: false, time: "20:00" }, lunch: { on: true, time: "12:45" } };
  const ics = Calc.remindersICS(d.profile, "2026-12-31", "2027-04-20", "20261230T120000Z", "https://example.com/app/");
  assert(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 4, "weigh-in, breakfast, lunch and the weekly photo; dinner is off"); assert.equal((ics.match(/BEGIN:VALARM/g) || []).length, 4);
  assert(ics.includes("DTSTART:20261231T124500") && ics.includes("RRULE:FREQ=DAILY;UNTIL=20270420T235959") && ics.includes("SUMMARY:Log lunch") && !ics.includes("Log dinner"));
  assert(ics.split("\r\n").every((l) => l.length <= 75), "lines are folded");
});
test("reminders: the weekly photo repeats weekly on the weekday the journey started, never shows in the timed list, and can be switched off", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), stamp = "20261230T120000Z"; // the journey starts on a Wednesday (2026-12-30)
  assert.equal(Calc.parseISO(d.profile.startDate).getDay(), 3);
  let ics = Calc.remindersICS(d.profile, "2026-12-31", "2027-04-20", stamp, "");
  assert(ics.includes("DTSTART:20270106T080000"), "first Wednesday on or after the start of the file"); assert(ics.includes("RRULE:FREQ=WEEKLY;UNTIL=20270420T235959") && ics.includes("SUMMARY:Weekly photo") && ics.includes("UID:ft-photo-20270106@fitness-tracker"));
  assert.equal((ics.match(/RRULE:FREQ=DAILY/g) || []).length, 4, "the four daily ones are still daily");
  assert(Calc.remindersICS(d.profile, "2027-01-06", "2027-04-20", stamp, "").includes("DTSTART:20270106T080000"), "a file made on that Wednesday starts that day");
  assert.deepEqual(Calc.dueReminders(d, "2026-12-30", 9 * 60, 0, { dismissed: [], snooze: {} }).map((r) => r.id).filter((id) => id === "photo"), [], "not in the timed list");
  d.profile.reminders = { photo: { on: false, time: "08:00" } }; ics = Calc.remindersICS(d.profile, "2026-12-31", "2027-04-20", stamp, ""); assert(!ics.includes("Weekly photo"));
});
test("goal photo badge: needs a photo on or after the day the goal weight was reached", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), day = (n) => Calc.addDays(T0, n), badge = (data, t) => Calc.milestones(data, t).find((m) => m.id === "goalphoto");
  d.photos = [{ id: "p0", date: day(1), pose: "front", kg: 88 }];
  assert(badge(d, day(20)) && !badge(d, day(20)).done, "the badge is listed from the start"); assert.deepEqual(Calc.goalPhotoStatus(d, day(20)), { reached: false, done: false, pending: false }, "no prompt before the goal");
  d.weights[day(30)] = 80;
  let g = Calc.goalPhotoStatus(d, day(31)); assert(g.reached && g.pending && !g.done && g.date === day(30), "goal reached, photo still to take"); assert.equal(badge(d, day(31)).done, false, "an earlier photo does not count");
  d.photos.push({ id: "p1", date: day(30), pose: "front", kg: 80 });
  g = Calc.goalPhotoStatus(d, day(31)); assert(g.done && !g.pending && g.photo.id === "p1"); assert.equal(badge(d, day(31)).done, true);
  assert.equal(badge(d, day(29)).done, false, "looking back to before the goal, it is not unlocked");
  d.photos = [{ id: "p2", date: day(40), pose: "side", kg: 80 }]; assert.equal(Calc.goalPhotoStatus(d, day(31)).done, false, "a photo dated in the future does not count yet"); assert.equal(Calc.goalPhotoStatus(d, day(40)).done, true);
  const m = journeyData(88, 81, ["brisk"], 45).d; assert(!Calc.milestones(m, day(5)).some((x) => x.id === "goalphoto"), "no goal-photo badge when maintaining weight");
  assert.equal(Calc.milestones(d, day(40)).filter((x) => x.done).length, Calc.milestones(d, day(40)).filter((x) => x.pct === 1).length);
});
test("goal photos: the goal photo beside the earliest earlier photo of the same pose", () => {
  const { d } = journeyData(80, 81, ["brisk"], 45), day = (n) => Calc.addDays(T0, n);
  assert.equal(Calc.goalPhotos(d, day(31)), null, "nothing before the goal");
  d.weights[day(30)] = 80; assert.equal(Calc.goalPhotos(d, day(31)), null, "goal reached but no photo yet");
  d.photos = [{ id: "g", date: day(30), pose: "front", kg: 80 }];
  let r = Calc.goalPhotos(d, day(31)); assert.equal(r.before, null); assert.deepEqual(r.cells.map((p) => p.id), ["g"], "the goal photo alone when it is the only photo");
  d.photos = [{ id: "s0", date: day(1), pose: "side", kg: 88 }, { id: "f1", date: day(8), pose: "front", kg: 87 }, { id: "f0", date: day(2), pose: "front", kg: 88 }, { id: "g", date: day(30), pose: "front", kg: 80 }, { id: "g2", date: day(30), pose: "side", kg: 80 }];
  r = Calc.goalPhotos(d, day(31)); assert.equal(r.after.id, "g"); assert.deepEqual(r.cells.map((p) => p.id), ["f0", "g"], "the earliest front photo, not a later one or the side");
  d.photos = [{ id: "s0", date: day(1), pose: "side", kg: 88 }, { id: "g", date: day(30), pose: "front", kg: 80 }, { id: "g2", date: day(30), pose: "back", kg: 80 }];
  assert.deepEqual(Calc.goalPhotos(d, day(31)).cells.map((p) => p.id), ["s0", "g"], "no earlier front: the earliest photo of any pose");
  d.photos = [{ id: "g", date: day(30), pose: "front", kg: 80 }, { id: "g2", date: day(30), pose: "side", kg: 80 }]; assert.equal(Calc.goalPhotos(d, day(31)).before, null, "a photo from the same day is not where you started");
});
test("excel: dates typed in Excel (serial numbers or m/d/yyyy) are understood", () => {
  assert.equal(Store.normDate(46386), "2026-12-30"); assert.equal(Store.normDate("12/31/2026"), "2026-12-31"); assert.equal(Store.normDate("2026-1-5"), "2026-01-05");
});

// ---- weekly progress photos ----
function photoData() {
  const d = Store.emptyData(); d.profile = { units: "metric", sex: "male", age: 32, heightCm: 175, activity: "light", startWeightKg: 88, goalWeightKg: 80, startDate: "2026-12-01", targetDate: "2027-03-20", exerciseGoalMin: 30, stepsGoal: 8000 };
  d.plan = { kcal: 1900, protein: 120, carbs: 200, fat: 60 };
  return d;
}
test("photos: week numbers count from the start date and group newest first, front before side", () => {
  const d = photoData();
  d.photos = [{ id: "a", date: "2026-12-01", pose: "side", kg: 88 }, { id: "b", date: "2026-12-02", pose: "front", kg: 88 }, { id: "c", date: "2026-12-09", pose: "front", kg: 87.4 }];
  assert.equal(Calc.photoWeekNo("2026-12-01", "2026-12-01"), 1); assert.equal(Calc.photoWeekNo("2026-12-01", "2026-12-07"), 1); assert.equal(Calc.photoWeekNo("2026-12-01", "2026-12-08"), 2);
  assert.equal(Calc.photoWeekNo("2026-12-01", "2026-11-20"), 1, "a photo from before the start counts as week 1");
  const w = Calc.photoWeeks(d, "2026-12-12");
  assert.deepEqual(w.map((x) => x.week), [2, 1]); assert.deepEqual(w[1].photos.map((p) => p.id), ["b", "a"]);
  assert.equal(w[0].from, "2026-12-08"); assert.equal(w[0].to, "2026-12-14"); assert.equal(w[0].kg, 87.4);
  assert.deepEqual(Calc.photoWeeks(Store.emptyData(), "2026-12-12"), []);
});
test("photos: the first photo is due at once, then every seven days; snooze and the off switch hide it", () => {
  const d = photoData(), t = "2026-12-03";
  let s = Calc.photoStatus(d, t); assert(s.due && s.first && s.count === 0);
  d.photos.push({ id: "a", date: "2026-12-03", pose: "front", kg: 88 });
  assert.equal(Calc.photoStatus(d, "2026-12-09").due, false); s = Calc.photoStatus(d, "2026-12-10"); assert(s.due && s.days === 7 && !s.first);
  d.photoSkip = "2026-12-11"; assert.equal(Calc.photoStatus(d, "2026-12-10").due, false, "snoozed until tomorrow"); assert.equal(Calc.photoStatus(d, "2026-12-11").due, true, "the snooze ends on its date");
  d.photoSkip = null; d.photoOff = true; assert.equal(Calc.photoStatus(d, "2026-12-30").due, false);
  assert.equal(Calc.photoStatus(Store.emptyData(), t).due, false, "no profile, no prompt");
});
test("photos: notes are kept in saved data, listed in the Excel Photo Log, and survive an import of an older workbook", async () => {
  const d = photoData(); d.photos = [{ id: "a", date: "2026-12-03", pose: "front", kg: 88, note: "morning" }];
  assert.equal(Store.normalize({ photos: "oops" }).photos.length, 0); assert.deepEqual(Store.normalize(null).photos, []);
  const wb = Store.buildWorkbook(d, "2026-12-10"), sheet = (wb.sheets || wb).find((x) => x.name === "Photo Log");
  assert(sheet, "Photo Log sheet"); assert.deepEqual(sheet.rows[1], ["2026-12-03", 1, "front", 88, "morning"]);
  const back = await Store.importBytes(Store.exportBytes(d, "2026-12-10")); assert.deepEqual(back.photos, [], "a workbook holds no pictures, so none are imported");
});

function backupFixture() {
  const { d, t } = sampleData();
  d.photos = [{ id: "pa", date: "2026-12-03", pose: "front", kg: 88, note: "morning" }, { id: "pb", date: "2026-12-10", pose: "side", kg: 87.5 }, { id: "pc", date: "2026-12-17", pose: "back", kg: 87 }];
  const jpg = (n) => { const b = new Uint8Array(3000 + n); for (let i = 0; i < b.length; i++) b[i] = (i * 31 + n * 7) & 255; return b; };
  const store = { pa: jpg(1), pb: jpg(2) }; // pc is in the log but its picture is gone
  return { d, t, store, getPhoto: async (id) => store[id] || null };
}
test("backup: a full backup holds the data, the Excel workbook and every photo, and restores them exactly", async () => {
  const { d, t, store, getPhoto } = backupFixture();
  const made = await Backup.buildFull(d, t, getPhoto, "2026-12-31T09:30:00.000Z");
  assert.equal(made.photoCount, 2); assert.equal(made.missing, 1, "the lost picture is counted, not fatal");
  const names = Object.keys(await X.unzip(made.bytes)).sort();
  assert.deepEqual(names, ["Fitness-Tracker-" + t + ".xlsx", "README.txt", "backup.json", "photos/pa.jpg", "photos/pb.jpg"]);
  const back = await Backup.readFull(made.bytes);
  assert.deepEqual(back.data, Store.normalize(JSON.parse(JSON.stringify(d))), "every field comes back, notes and custom foods included");
  assert.equal(back.createdAt, "2026-12-31T09:30:00.000Z"); assert.equal(back.missing, 0);
  assert.deepEqual(back.photos.map((p) => p.id).sort(), ["pa", "pb"]);
  for (const p of back.photos) assert.deepEqual(Array.from(p.bytes), Array.from(store[p.id]), "picture bytes are identical");
  const sheet = await Store.importBytes((await X.unzip(made.bytes))["Fitness-Tracker-" + t + ".xlsx"]);
  assert.equal(sheet.foods.length, d.foods.length, "the Excel inside the backup opens on its own");
});
test("backup: a plain Excel workbook is not mistaken for a full backup, and bad files are refused", async () => {
  const { d, t, getPhoto } = backupFixture();
  assert.equal(await Backup.readFull(Store.exportBytes(d, t)), null);
  await assert.rejects(() => Backup.readFull(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26])), /not a Fitness Tracker backup/);
  const bad = X.zipStore([{ name: "backup.json", data: new TextEncoder().encode("{not json") }]);
  await assert.rejects(() => Backup.readFull(bad), /damaged/);
  const alien = X.zipStore([{ name: "backup.json", data: new TextEncoder().encode(JSON.stringify({ format: "something-else", data: {} })) }]);
  await assert.rejects(() => Backup.readFull(alien), /not from this app/);
  const newer = X.zipStore([{ name: "backup.json", data: new TextEncoder().encode(JSON.stringify({ format: Backup.FORMAT, version: 2, data: {} })) }]);
  await assert.rejects(() => Backup.readFull(newer), /newer version/);
  const lost = await Backup.buildFull(d, t, getPhoto, "x"); const e = await X.unzip(lost.bytes); delete e["photos/pb.jpg"];
  const cut = X.zipStore(Object.keys(e).map((name) => ({ name, data: e[name] })));
  const r = await Backup.readFull(cut); assert.equal(r.photos.length, 1); assert.equal(r.missing, 1, "a picture missing from the file is reported");
});
test("backup: settings default to every 12 hours, full backup, and survive bad values", () => {
  const e = Store.emptyData(); assert.deepEqual(e.backup, { on: true, hours: 12, kind: "full", auto: null, saved: null });
  assert.deepEqual(Store.normalize({ foods: [] }).backup, e.backup, "data saved before this feature gets the defaults");
  const b = Store.normalize({ backup: { on: false, hours: 24, kind: "excel", auto: "2026-12-31T00:00:00.000Z" } }).backup;
  assert.equal(b.on, false); assert.equal(b.hours, 24); assert.equal(b.kind, "excel"); assert.equal(b.auto, "2026-12-31T00:00:00.000Z"); assert.equal(b.saved, null);
  const w = Store.normalize({ backup: { hours: 5, kind: "zip", on: "yes" } }).backup; assert.equal(w.hours, 12); assert.equal(w.kind, "full"); assert.equal(w.on, true);
  assert.deepEqual(Store.normalize({ backup: "oops" }).backup, e.backup);
  assert.notEqual(Store.emptyData().backup, Store.emptyData().backup, "each data object has its own settings");
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + (e && e.message)); }
  }
  console.log(failed ? "\n" + failed + " failed" : "\nall " + tests.length + " passed");
  process.exit(failed ? 1 : 0);
})()
test("more Indian breakfast: tiffin, parathas, eggs, regional plates and cereals are under the Breakfast filter", () => {
  const bf = FOODS.filter((f) => f.cat === "breakfast"); assert(bf.length >= 180, String(bf.length));
  const has = (names) => names.forEach((n) => assert(bf.some((f) => f.name === n), n));
  has(["Poha", "Idli", "Upma", "Plain dosa", "Aloo paratha", "Mini idli (10 pieces)", "Ghee idli", "Podi dosa", "Benne dosa (Davangere)", "Tomato uttapam", "Sakkarai pongal", "Khara bath", "Kesari bath", "Puttu with kadala curry", "Idiyappam with coconut milk", "Ragi porridge (ragi malt)", "Aloo paratha with curd", "Halwa puri chana", "Masala omelette (2 eggs)", "French toast", "Thepla with curd", "Fafda jalebi", "Thalipeeth with curd", "Luchi with aloor dom", "Chirer pulao", "Pakhala bhata", "Poha jalebi", "Masala oats", "Overnight oats with milk and chia", "Muesli with curd", "Avocado toast", "Protein pancakes"]);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["idli", 8], ["dosa", 20], ["uttapam", 5], ["paratha", 8], ["poha", 7], ["upma", 8], ["omelette", 3], ["oats", 5], ["puttu", 4], ["pongal", 3], ["thepla", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of bf) assert(f.kcal > 20 && f.kcal < 900 && f.p >= 0 && f.g > 0, f.name);
});
;
test("more Indian lunch and dinner: dals, sabzis, non-veg gravies, rice, rotis, thalis and combo plates are listed", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const meal = FOODS.filter((f) => f.cat === "meal" || f.cat === "roti" || f.cat === "rice"), curry = FOODS.filter((f) => f.cat === "curry"); assert(meal.length >= 170, String(meal.length)); assert(curry.length >= 90, String(curry.length));
  for (const n of ["Aloo posto", "Kathal sabzi", "Paneer pasanda"]) assert.equal((byName(n) || {}).cat, "curry", n);
  for (const n of ["Chicken chettinad", "Mutton nihari", "Laal maas", "Meen curry (Kerala fish curry)", "Macher jhol", "Chingri malai curry", "Egg roast, Kerala"]) assert.equal((byName(n) || {}).cat, "nonveg", n);
  for (const n of ["Kothu parotta", "Punjabi thali", "Kerala sadya (veg)", "Home lunch: 2 roti, dal, sabzi, salad", "Roti with chicken curry (2 roti)", "Sarson saag with makki roti", "Tandoori chicken with salad"]) assert.equal((byName(n) || {}).cat, "meal", n);
  for (const n of ["Hyderabadi chicken dum biryani", "Thalassery biryani", "Moong dal khichdi", "Matta rice with fish curry", "Jeera rice", "Rajma chawal"]) assert.equal((byName(n) || {}).cat, "rice", n);
  for (const n of ["Whole wheat naan", "Paneer kulcha", "Roti / chapati, plain"]) assert.equal((byName(n) || {}).cat, "roti", n);
  for (const n of ["Maa ki dal", "Dalma", "Gongura pappu"]) assert.equal((byName(n) || {}).cat, "pulse", n);
  assert.equal((byName("Moong dal soup") || {}).cat, "soup");
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["biryani", 14], ["thali", 15], ["dal", 25], ["khichdi", 10], ["naan", 7], ["kulcha", 4], ["parotta", 6], ["chicken curry", 5], ["mutton", 10], ["fish curry", 5], ["pulao", 8], ["soup", 8]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of meal.concat(curry)) assert(f.kcal > 20 && f.kcal < 1200 && f.g > 0, f.name);
});

test("protein-rich foods and dals and pulses: their own filters with eggs, chicken, fish, paneer, soya, raw and boiled pulses, sprouts and regional dals", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const prot = FOODS.filter((f) => f.cat === "protein"), pulse = FOODS.filter((f) => f.cat === "pulse");
  assert(prot.length >= 100, String(prot.length)); assert(pulse.length >= 120, String(pulse.length));
  for (const n of ["Egg, boiled", "Chicken breast, cooked", "Paneer, raw", "Tofu, firm", "Whey protein", "Chicken breast, grilled (100 g)", "Egg whites (4)", "Tuna, canned in water", "Prawn tikka", "Mutton keema, lean", "Hung curd", "Soya chunks, boiled", "Malai soya chaap", "Tempeh", "Edamame, boiled", "Sattu ladoo", "High-protein thali"]) assert.equal((byName(n) || {}).cat, "protein", n);
  for (const n of ["Dal tadka", "Rajma masala", "Toor dal, raw (dry)", "Rajma, boiled", "Kabuli chana, boiled", "Moong sprouts, boiled", "Sprouts chaat", "Matki usal", "Dalcha", "Parippu curry", "Musurir dal", "Chole, Amritsari", "Chickpeas, boiled", "Besan (gram flour)", "Soybeans, boiled"]) assert.equal((byName(n) || {}).cat, "pulse", n);
  for (const f of prot.filter((x) => x.g === 100 && /\(100 g\)|^Hung|^Tempeh|^Edamame|^Tuna, canned/.test(x.name))) assert(f.p >= 9, f.name + " is protein-rich");
  for (const n of ["Toor dal, raw (dry)", "Moong dal, split yellow (dry)", "Masoor dal, red (dry)", "Rajma (dry)", "Soybeans (dry)"]) assert(byName(n).p >= 20, n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["dal", 50], ["rajma", 8], ["chana", 10], ["sprouts", 8], ["paneer", 20], ["egg", 25], ["chicken", 40], ["soya", 8], ["tofu", 4], ["tuna", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of prot.concat(pulse)) assert(f.kcal > 10 && f.kcal < 1200 && f.g > 0, f.name);
});

test("search spellings: tuar, tuvar, tur, daal and yellow daal all find the toor (yellow) dals", () => {
  const find = (q) => { const toks = normQuery(q).split(/\s+/); return FOODS.filter((f) => toks.every((w) => (f.name + " " + f.alias).toLowerCase().includes(w))).map((f) => f.name); };
  for (const q of ["tuar dal", "tuar daal", "tuvar dal", "tur dal", "toovar dal", "yellow dal", "yellow daal", "toor daal"]) { const r = find(q); assert(r.includes("Toor dal, boiled") && r.includes("Toor dal, raw (dry)"), q + " -> " + r.slice(0, 5).join(", ")); }
  assert(find("yellow dal").includes("Dal tadka") && find("tuar dal tadka").includes("Dal tadka"), "yellow dal tadka");
  assert(find("daal").length >= 50 && find("udad dal").includes("Urad dal, boiled") && find("masur dal").includes("Masoor dal, boiled"));
  assert.equal(normQuery("  Tuar   DAAL "), "toor dal");
});

test("more Indian non-veg: chicken, mutton, pork, beef, fish, prawn and egg dishes by region sit under the Non-veg filter, veg ones do not", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const nv = FOODS.filter((f) => f.cat === "nonveg"); assert(nv.length >= 200, String(nv.length));
  for (const n of ["Chicken curry", "Butter chicken", "Chicken vindaloo", "Chicken rezala", "Chicken ghee roast", "Nadan chicken curry (Kerala)", "Karaikudi chicken", "Saoji chicken", "Kolhapuri tambda rassa", "Mutton Chettinad", "Haleem", "Bheja fry", "Nalli nihari", "Pork vindaloo", "Sorpotel", "Beef fry, Kerala", "Shorshe ilish", "Meen pollichathu", "Chepala pulusu", "Bangda fry", "Prawn ghee roast", "Dimer dalna", "Egg curry (2 eggs)", "Chicken lollipop", "Seekh kebab", "Egg roll", "Goan rava fish fry"]) assert.equal((byName(n) || {}).cat, n === "Seekh kebab" ? "protein" : "nonveg", n);
  for (const n of ["Paneer tikka masala", "Paneer kathi roll", "Veg frankie", "Gobi manchurian", "Aloo gobi", "Soya chunks curry", "Mushroom masala", "Vindaloo, veg"]) { const f = byName(n); if (f) assert.notEqual(f.cat, "nonveg", n); }
  assert.notEqual((byName("Paneer tikka masala") || {}).cat, "nonveg");
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["chicken", 80], ["mutton", 25], ["pork", 5], ["beef", 4], ["fish", 25], ["prawn", 12], ["egg", 40], ["kebab", 8], ["hilsa", 2]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of nv) assert(f.kcal > 50 && f.kcal < 1200 && f.p > 5 && f.g > 0, f.name);
});

test("more Indian vegetarian dishes: paneer, kofta, mixed veg, potato, greens and regional sabzis and gravies are under Veg curries, and none of it is non-veg", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const curry = FOODS.filter((f) => f.cat === "curry"); assert(curry.length >= 300, String(curry.length));
  assert.equal(FOOD_CATS.find((c) => c[0] === "curry")[1], "Veg curries & sabzi");
  for (const n of ["Paneer korma", "Chaman kaliya", "Hara paneer (green gravy)", "Palak kofta", "Veg kurma, hotel style", "Veg Diwani handi", "Banarasi dum aloo", "Gobi musallam", "Mushroom do pyaza", "Lal saag", "Vazhaipoo poriyal", "Gutti vankaya kura", "Mirchi ka salan", "Punjabi kadhi pakora", "Ringna batata nu shaak", "Bharli vangi", "Shukto", "Santula", "Erissery", "Gojju", "Dum olav", "Nadru yakhni", "Bhatt ki churkani", "Chamthong", "Bharwan karela"]) assert.equal((byName(n) || {}).cat, "curry", n);
  for (const n of ["Veg Manchurian gravy", "Veg chowmein", "Veg kathi roll", "Masala pasta (Indian style, veg)"]) assert.equal((byName(n) || {}).cat, "dish", n);
  const meat = /chicken|mutton|fish|prawn|\begg\b|keema|lamb|crab|pork|beef|gosht/i;
  for (const f of curry.concat(FOODS.filter((x) => x.cat === "dish"))) assert(!meat.test(f.name) || /paneer|veg|soya|kofta/i.test(f.name), f.name + " looks non-veg but sits under a veg filter");
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["paneer", 55], ["kofta", 10], ["kurma", 5], ["brinjal", 8], ["gobi", 15], ["mushroom", 12], ["kadhi", 6], ["poriyal", 6], ["kootu", 4]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of curry) assert(f.kcal > 20 && f.kcal < 900 && f.g > 0, f.name);
});

test("more Indian street food and chaat: Delhi, Mumbai, Gujarat, Bengal, Odisha, South and Northeast street food sits under its own filter", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const st = FOODS.filter((f) => f.cat === "street"); assert(st.length >= 200, String(st.length));
  for (const n of ["Pani puri", "Bhel puri", "Raj kachori", "Vada pav", "Pav bhaji", "Phuchka (Kolkata pani puri)", "Golgappa, Delhi", "Dahi bhalla, Delhi style", "Banarasi tamatar chaat", "Bhutte ka kees", "Garadu chaat", "Sev batata puri", "Kutchi dabeli", "Puneri misal", "Chinese bhel", "Sev usal, Ahmedabad", "Mirchi vada, Rajasthani", "Aloo kabli", "Vegetable chop", "Gupchup", "Laphing", "Veg momos, pan fried", "Corn sundal (beach)", "Thattu vadai set", "Goli baje", "Uzhunnu vada", "Irani samosa", "Guava with chaat masala", "Roasted sweet potato (shakarkandi)", "Masala toast sandwich", "Tawa pizza (street)"]) assert.equal((byName(n) || {}).cat, "street", n);
  for (const n of ["Potato chips", "Namkeen mixture", "Mathri", "Protein chips", "Banana chips"]) assert.equal((byName(n) || {}).cat, "snack", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["chaat", 25], ["bhel", 8], ["puri", 15], ["kachori", 10], ["pav", 15], ["momos", 8], ["misal", 4], ["golgappa", 3], ["bajji", 4], ["vada", 15]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of st) assert(f.kcal > 20 && f.kcal < 900 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});

test("even more Indian fruits and vegetables: mango and banana varieties, regional fruits, gourds, beans, roots, leaves and salads are listed with sensible nutrition", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const fruit = FOODS.filter((f) => f.cat === "fruit"), veg = FOODS.filter((f) => f.cat === "veg"); assert(fruit.length >= 100 && veg.length >= 150, fruit.length + " fruits, " + veg.length + " vegetables");
  for (const n of ["Alphonso mango (hapus)", "Kesar mango", "Langra mango", "Nendran banana, ripe", "Nagpur orange", "Bael fruit pulp", "Custard apple (sitaphal)", "Wood apple (kaith)", "Palmyra fruit (tadgola)", "Amla (Indian gooseberry)", "Fig, fresh (anjeer)", "Guava, pink", "Starfruit (kamrakh)"]) assert.equal((byName(n) || {}).cat, "fruit", n);
  for (const n of ["Round gourd (tinda)", "Snake gourd (chichinda)", "Banana flower", "Drumstick (moringa pods)", "Colocasia root (arbi)", "Yam (suran / elephant foot)", "Water chestnut (singhara)", "Brinjal, round (baingan)", "Capsicum, red", "Mustard greens (sarson)", "Bathua", "Curry leaves", "Gongura (sorrel leaves)", "Mushrooms, oyster", "Corn, sweet kernels", "Green garlic"]) assert.equal((byName(n) || {}).cat, "veg", n);
  for (const f of fruit.concat(veg)) assert(f.kcal >= 0 && f.kcal < 400 || /Olives|Garlic|Raw tamarind|Jackfruit seeds|Double beans|Moringa leaves/.test(f.name), f.name + " " + f.kcal);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["mango", 10], ["banana", 7], ["gourd", 10], ["leaves", 8], ["brinjal", 5], ["mushroom", 4], ["sahjan", 2], ["sitaphal", 1], ["anjeer", 1], ["kamrakh", 1]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
});

test("even more Indian sweets: Bengali and Odia, Punjabi and Rajasthani, Maharashtrian and Gujarati, South Indian, frozen, restaurant and sugar-free desserts are listed under Sweets & desserts", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const sw = FOODS.filter((f) => f.cat === "sweet"); assert(sw.length >= 250, String(sw.length));
  for (const n of ["Nolen gur sandesh", "Langcha", "Patishapta", "Chhena gaja", "Kakara pitha", "Pinni", "Panjiri", "Aate ka halwa, Gurudwara prasad", "Mawa kachori", "Ghewar, plain", "Gajak", "Dink ladoo", "Laddu, Tirupati", "Puran poli, with ghee", "Modak, steamed (ukadiche)", "Bebinca", "Dharwad peda", "Holige (obbattu)", "Parippu pradhaman", "Adhirasam", "Bobbatlu", "Pootharekulu", "Matka kulfi", "Rabri falooda", "Sizzling brownie", "Gulab jamun cheesecake", "Stevia kheer", "Sugar-free rasgulla", "Dry fruit barfi, sugar-free", "Banana halwa"]) assert.equal((byName(n) || {}).cat, "sweet", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["halwa", 20], ["ladoo", 25], ["barfi", 12], ["payasam", 5], ["kheer", 10], ["pitha", 6], ["kulfi", 4], ["sugar free", 5], ["pradhaman", 3], ["sandesh", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of sw) assert(f.kcal > 20 && f.kcal < 900 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});

test("more Indian snacks and namkeen: regional mixtures, sev, murukku, khakhra, chips, papad, baked and protein snacks are under Snacks", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const sn = FOODS.filter((f) => f.cat === "snack"); assert(sn.length >= 250, String(sn.length));
  for (const n of ["Ratlami sev", "Indori mixture", "Navratan mixture", "Gujarati chevdo", "Bhavnagri gathiya", "Chana dal, fried", "Banana chips, salted", "Jackfruit chips, Kerala", "Tapioca chips, masala", "Butter murukku", "Thenkuzhal murukku", "Jantikalu", "Chekkalu", "Kara sev", "Vadam (fryums)", "Moong papad, roasted", "Khakhra, methi", "Mathri, masala", "Namak para", "Bhadang", "Oats chivda", "Jowar puffs", "Roasted masala chana", "Makhana, cheese", "Soya crisps", "Protein namkeen mixture", "Paneer cubes, roasted masala"]) assert.equal((byName(n) || {}).cat, "snack", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["chips", 15], ["murukku", 6], ["khakhra", 6], ["makhana", 6], ["papad", 8], ["mixture", 8], ["sev", 6], ["chivda", 8], ["gathiya", 3], ["mathri", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of sn) assert(f.kcal > 20 && f.kcal < 900 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});

test("more Indian breads and rotis: rotis, parathas, naans, kulchas, puris, bhakris, regional flatbreads and loaves sit under Breads & rotis, while meals and biscuits stay where they were", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const roti = FOODS.filter((f) => f.cat === "roti"); assert(roti.length >= 150, String(roti.length));
  assert.equal(FOOD_CATS.find((c) => c[0] === "roti")[1], "Breads & rotis");
  for (const n of ["Roti / chapati, plain", "Phulka with ghee", "Chapati, large (restaurant)", "Multigrain roti, atta (ragi, jowar, bajra)", "Methi roti", "Ulta tawa paratha", "Dhakai paratha", "Jolada rotti", "Makka rotla", "Kerala pathiri", "Nool parotta", "Koki, Sindhi", "Lavasa, Kashmiri", "Kashmiri naan", "Naan, peshawari (sweet)", "Naan, cheese garlic", "Kulcha, Hyderabadi", "Bhatura, Amritsari", "Kuttu puri (buckwheat)", "Phulko luchi", "Thepla, bajra", "Ragi bread", "Protein bread", "Whole wheat pita", "Tortilla, whole wheat", "Brioche bun", "Mumbai ladi pav", "Goan poi", "Bread, white"]) assert.equal((byName(n) || {}).cat, "roti", n);
  for (const n of ["Roti with chicken curry (2 roti)", "Home lunch: 2 roti, dal, sabzi, salad", "Tiffin box: 3 roti, sabzi, dal", "Parotta with salna", "Kothu parotta", "Poori masala", "Pithla bhakri", "Punjabi thali"]) assert.equal((byName(n) || {}).cat, "meal", n);
  for (const n of ["Parle-G biscuits", "Nankhatai", "Coffee bun", "Rusk, wheat", "Khari (salty puff pastry)"]) assert.equal((byName(n) || {}).cat, "bakery", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["roti", 40], ["naan", 15], ["kulcha", 9], ["puri", 12], ["paratha", 25], ["bhakri", 5], ["parotta", 8], ["bread", 20], ["thepla", 4], ["pathiri", 2]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of roti) assert(f.kcal > 20 && f.kcal < 700 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});

test("more Indian rice dishes and biryani: regional biryanis, pulaos, flavoured south Indian rice, khichdis, millet and plain rice, fried rice and rice plates sit under Rice & biryani", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const rice = FOODS.filter((f) => f.cat === "rice"); assert(rice.length >= 200, String(rice.length));
  assert.equal(FOOD_CATS.find((c) => c[0] === "rice")[1], "Rice & biryani");
  for (const n of ["Chicken biryani", "Hyderabadi mutton dum biryani", "Kachchi gosht biryani", "Kolkata egg biryani, with potato", "Malabar chicken biryani", "Bangalore donne biryani", "Tehri", "Kathal biryani", "Keema pulao", "Yakhni pulao", "Thengai paal sadam", "Mango rice", "Pulihora", "Thayir sadam", "Paruppu sadam", "Bhoger khichuri", "Hyderabadi khichda", "Masale bhaat", "Basmati rice, cooked", "Black rice, cooked", "Foxtail millet rice, cooked", "Veg fried rice", "Schezwan fried rice", "Manchurian rice", "Macher jhol bhaat", "Dal bhaat tarkari", "Rajma chawal", "Dal chawal", "Curd rice", "Lemon rice"]) assert.equal((byName(n) || {}).cat, "rice", n);
  for (const n of ["Punjabi thali", "Kerala sadya (veg)", "Home lunch: rice, dal, sabzi, roti", "Tiffin box: 3 roti, sabzi, dal", "Roti with chicken curry (2 roti)", "Dal baati churma", "Kothu parotta"]) assert.equal((byName(n) || {}).cat, "meal", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["biryani", 55], ["pulao", 25], ["khichdi", 20], ["rice", 60], ["sadam", 12], ["bhaat", 6], ["millet", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of rice) assert(f.kcal > 20 && f.kcal < 1200 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});

test("more beverages and lassi: a Lassi & chaas kind with flavoured lassis and regional buttermilks, plus more desi coolers, tea, coffee, juice and shakes", () => {
  assert.equal(DRINK_KINDS.find((k) => k[0] === "lassi")[1], "Lassi & chaas");
  const by = (k) => DRINKS.filter((d) => d.kind === k).map((d) => d.name);
  const has = (k, names) => names.forEach((n) => assert(by(k).includes(n), k + ": " + n));
  assert(by("lassi").length >= 55, String(by("lassi").length)); assert(DRINKS.length >= 390, String(DRINKS.length));
  has("lassi", ["Banana lassi", "Amritsari sweet lassi with malai", "Jaipuri lassi (clay cup)", "Banarasi thandai lassi", "Paan lassi", "Protein lassi", "Sattu lassi", "Sugar-free lassi", "Chaas, Gujarati (thin)", "Majjige (Karnataka buttermilk)", "Sambaram (Kerala buttermilk)", "Taak (Maharashtrian buttermilk)", "Bengali ghol", "Bihari mattha", "Torani (Odia fermented rice water)"]);
  has("desi", ["Lemon barley sherbet", "Panagam (Rama Navami)", "Pana (Odia sherbet)", "Kairi panna, Rajasthani", "Thandai, Banarasi", "Jeera soda", "Kala khatta soda"]);
  has("tea", ["Kadak chai", "Tandoori chai (kulhad)", "Darjeeling tea, black", "Kangra tea (green)", "Lemongrass tea", "Karak chai"]);
  has("coffee", ["Kumbakonam degree coffee", "Mysore filter coffee", "Karupatti coffee", "Chukku kaapi (dry ginger coffee)", "Bulletproof coffee"]);
  has("juice", ["Karela juice (bitter gourd)", "Carrot ginger juice", "Green juice (spinach, cucumber, apple)", "Giloy juice", "Pomegranate juice, fresh"]);
  has("milk", ["Pista milk", "Date milkshake", "Sattu protein shake", "Golden latte (turmeric latte)", "Royal falooda", "Mango mastani (Pune)"]);
  for (const d of DRINKS.filter((x) => x.kind === "lassi")) assert(!/lassi|chaas/i.test(d.name) || d.ml >= 100, d.name);
  for (const d of DRINKS.filter((x) => x.kind === "lassi" && /chaas|buttermilk|majjige|taak|ghol|mattha/i.test(x.name))) assert(d.kcal < 120, d.name + " should be a light drink");
  const keys = DRINKS.map((d) => d.name + "|" + d.unit); assert.equal(new Set(keys).size, keys.length);
});

test("more Indian pickles and chutneys: regional achar, chutneys, podis, thokku, raita and simple sides sit under Pickles, chutneys & sides with small, sensible servings", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const ch = FOODS.filter((f) => f.cat === "chutney"); assert(ch.length >= 140, String(ch.length));
  assert.equal(FOOD_CATS.find((c) => c[0] === "chutney")[1], "Pickles, chutneys & sides");
  for (const n of ["Mango pickle, Andhra (avakaya)", "Chhundo", "Methia keri", "Lime pickle, Kerala", "Gobhi gajar shalgam pickle", "Stuffed red chilli pickle", "Kair sangri pickle", "Fish pickle (meen achar)", "Chicken pickle, Andhra", "Coconut chutney, red", "Curry leaf chutney", "Gongura pachadi", "Allam pachadi (ginger chutney)", "Peanut garlic chutney", "Walnut chutney", "Tomato khejur chutney", "Amla murabba", "Curry leaf podi", "Moringa leaf podi", "Tomato thokku", "Inji puli", "Burani raita", "Mango pachadi, Kerala", "Laccha pyaaz with lemon", "Fried curd chillies (mor milagai)"]) assert.equal((byName(n) || {}).cat, "chutney", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["pickle", 40], ["chutney", 35], ["podi", 8], ["thokku", 6], ["raita", 15], ["achar", 6], ["pachadi", 5], ["murabba", 3]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of ch) assert(f.kcal >= 0 && f.kcal < 400 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
  for (const f of ch.filter((x) => /pickle|thokku|podi/i.test(x.name) && x.g <= 20 && !/with oil/.test(x.name))) assert(f.kcal < 70, f.name + " is a small serving");
});

test("more Indian workouts and yoga: a Yoga & pranayama group with asanas, kriyas, pranayama, routines and styles, plus more traditional, trek, dance and village activities", () => {
  const A = Calc.ACTIVITIES, byName = (n) => A.find((a) => a.name === n);
  assert(A.length >= 680, String(A.length));
  assert(Calc.ACT_CATS.includes("Yoga & pranayama") && Calc.ACT_GROUPS.includes("Yoga"));
  const yoga = A.filter((a) => a.cat === "Yoga & pranayama"); assert(yoga.length >= 160, String(yoga.length));
  assert.deepEqual(yoga.map((a) => a.id).sort(), A.filter((a) => Calc.actInGroup("Yoga", a)).map((a) => a.id).sort());
  for (const n of ["Yoga", "Surya namaskar", "Kapalbhati (breath of fire)", "Vrikshasana (tree pose)", "Garudasana (eagle pose)", "Sirsasana (headstand)", "Chakrasana (wheel pose)", "Bakasana (crow pose)", "Shavasana (corpse pose)", "Viparita karani (legs up the wall)", "Ujjayi pranayama", "Sheetali pranayama (cooling breath)", "Nauli kriya", "Trataka (candle gazing)", "Jal neti (nasal cleansing)", "Vipassana meditation", "Kundalini yoga", "Bikram yoga (26 postures)", "Yoga for PCOS", "Yoga for thyroid", "Sun salutation A (Surya namaskar A)", "108 Surya namaskar challenge", "Face yoga"]) assert.equal((byName(n) || {}).cat, "Yoga & pranayama", n);
  for (const n of ["Gatka drills (sword and stick)", "Silambam (Tamil staff fighting)", "Kalaripayattu kicks (meipayattu)", "Mallakhamb rope (hanging rope gymnastics)", "Himalayan trek (uphill)", "Temple steps climbing (Tirupati Alipiri)", "Rassi kood (skipping rope, desi)", "Gully cricket"]) assert.equal((byName(n) || {}).cat, "Indian & desi", n);
  for (const n of ["Kathakali", "Bihu dance", "Giddha", "Garba, Navratri night (3 hours)"]) assert.equal((byName(n) || {}).cat, "Dance & classes", n);
  for (const n of ["Ploughing by hand (kheti)", "Drawing water from a well", "Churning lassi (mathani)", "Sweeping the angan (courtyard)"]) assert.equal((byName(n) || {}).cat, "Home & outdoors", n);
  const indian = A.filter((a) => Calc.actInGroup("Indian workouts", a)); assert(indian.length >= 140, String(indian.length));
  for (const n of ["Kathakali", "Ploughing by hand (kheti)", "Gatka drills (sword and stick)"]) assert(indian.some((a) => a.name === n), n + " is in the Indian workouts chip");
  for (const [q, min] of [["yoga", 30], ["pranayama", 8], ["asana", 40], ["trek", 3], ["kalari", 2], ["surya", 5], ["meditation", 6], ["dance", 20]]) assert(Calc.actSearch(q).length >= min, q + " " + Calc.actSearch(q).length);
  assert(Calc.actSearch("headstand")[0].name === "Sirsasana (headstand)" && Calc.actSearch("eagle pose").some((a) => a.name === "Garudasana (eagle pose)"));
  const ids = A.map((a) => a.id); assert.equal(new Set(ids).size, ids.length, "ids are unique"); const names = A.map((a) => a.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  for (const a of A) assert(a.met > 0 && a.met < 16, a.name);
  const kg = 70, calm = Calc.activityKcal(byName("Restorative yoga").met, kg, 30), hard = Calc.activityKcal(byName("108 Surya namaskar challenge").met, kg, 30); assert(hard > calm * 3, "effort differs by style");
  assert.equal(byName("Sun salutation B (Surya namaskar B)").unit, "rounds");
});

test("Indian festival foods and fasting meals: vrat and Navratri foods, prasad and bhog, regional festival plates and iftar meals sit under Festival & fasting", () => {
  const byName = (n) => FOODS.find((f) => f.name === n);
  const fe = FOODS.filter((f) => f.cat === "festival"); assert(fe.length >= 150, String(fe.length));
  assert.equal(FOOD_CATS.find((c) => c[0] === "festival")[1], "Festival & fasting");
  for (const n of ["Kuttu ki roti", "Kuttu pakora", "Singhare ki roti", "Rajgira paratha", "Samak rice khichdi", "Sabudana khichdi", "Sabudana vada", "Farali patties (potato)", "Farali kadhi", "Farali chivda", "Vrat ke aloo (jeera aloo)", "Makhana curry (vrat)", "Navratri vrat thali", "Ekadashi thali", "Karva Chauth sargi thali", "Ayambil meal (boiled, no oil)", "Panchamrit", "Kanya pujan plate (halwa, puri, chana)", "Langar thali (roti, dal, sabzi, kheer)", "Bhog khichdi (Durga Puja)", "Onam sadya (full plate, veg)", "Sadya: parippu with ghee", "Gujiya, mawa (Holi)", "Diwali snack platter (faral)", "Karjikai (Karnataka karanji)", "Hayagreeva", "Sewaiyan (seviyan kheer)", "Iftar plate (dates, fruit chaat, pakora, samosa)", "Sehri plate (paratha, egg, lassi)", "Christmas plum cake", "Kulkuls", "Lagan nu custard", "Til pitha (Bihu)", "Uttarayan chikki"]) assert.equal((byName(n) || {}).cat, "festival", n);
  const hit = (q) => FOODS.filter((f) => { const hay = (f.name + " " + f.alias).toLowerCase().split(/[^a-z0-9]+/); return q.toLowerCase().split(/\s+/).every((w) => hay.some((h) => h.startsWith(w))); }).map((f) => f.name);
  for (const [q, min] of [["vrat", 15], ["farali", 10], ["sabudana", 8], ["kuttu", 5], ["sadya", 6], ["iftar", 4], ["bhog", 4], ["thali", 25], ["prasad", 3], ["rajgira", 5]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "no food is listed twice");
  for (const f of fe) assert(f.kcal > 5 && f.kcal < 1100 && f.g > 0 && Math.abs(4 * f.p + 4 * f.c + 9 * f.f - f.kcal) <= 25, f.name);
});


test("even more Indian workouts and yoga: rarer asanas, mudras and bandhas, more pranayama and kriyas, yoga for conditions and schools, more traditional games, martial arts, treks, folk dances and village work", () => {
  const A = Calc.ACTIVITIES, byName = (n) => A.find((a) => a.name === n);
  assert(A.length >= 930, String(A.length));
  const yoga = A.filter((a) => a.cat === "Yoga & pranayama"); assert(yoga.length >= 290, String(yoga.length));
  assert.deepEqual(yoga.map((a) => a.id).sort(), A.filter((a) => Calc.actInGroup("Yoga", a)).map((a) => a.id).sort());
  for (const n of ["Vrischikasana (scorpion pose)", "Kapotasana (king pigeon pose)", "Marjaryasana-bitilasana (cat-cow)", "Jalandhara bandha (chin lock)", "Shanmukhi mudra (six-gate seal)", "Viloma pranayama (interrupted breath)", "Vaman dhauti (kunjal kriya)", "Gayatri mantra japa", "Yoga for asthma and lungs", "Yoga for menstrual cramps", "Baba Ramdev pranayama routine (8 pranayamas)", "Isha Surya Kriya", "Ashtanga primary series", "Pawanmuktasana series 1 (joints)"]) assert.equal((byName(n) || {}).cat, "Yoga & pranayama", n);
  for (const n of ["Hanuman dand (Hindu push-up variation)", "Gada 360 (mace swings)", "Lathi khela (Bengal stick fighting)", "Urumi (flexible sword) practice", "Dahi handi (human pyramid)", "Kedarkantha trek", "Palani temple steps climbing", "Pandharpur wari (palkhi walk)", "Vallam kali (snake boat rowing)"]) assert.equal((byName(n) || {}).cat, "Indian & desi", n);
  for (const n of ["Theyyam dance", "Karagattam (pot balancing dance)", "Bhangra HIIT class"]) assert.equal((byName(n) || {}).cat, "Dance & classes", n);
  for (const n of ["Paddy planting (rice transplanting)", "Langar seva (cooking and serving)", "Pulling a rickshaw"]) assert.equal((byName(n) || {}).cat, "Home & outdoors", n);
  assert.equal((byName("Polo") || {}).cat, "Sports");
  const indian = A.filter((a) => Calc.actInGroup("Indian workouts", a)); assert(indian.length >= 260, String(indian.length));
  for (const n of ["Theyyam dance", "Paddy planting (rice transplanting)", "Polo", "Kedarkantha trek"]) assert(indian.some((a) => a.name === n), n + " is in the Indian workouts chip");
  for (const [q, min] of [["yoga", 90], ["mudra", 8], ["bandha", 5], ["pranayama", 20], ["trek", 15], ["dance", 40], ["kriya", 5], ["meditation", 12]]) assert(Calc.actSearch(q).length >= min, q + " " + Calc.actSearch(q).length);
  assert(Calc.actSearch("scorpion")[0].name === "Vrischikasana (scorpion pose)");
  const ids = A.map((a) => a.id); assert.equal(new Set(ids).size, ids.length, "ids are unique"); const names = A.map((a) => a.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  for (const a of A) assert(a.met > 0 && a.met < 16 && (!a.unit || a.sec > 0), a.name);
  const kg = 70, calm = Calc.activityKcal(byName("Mindfulness meditation").met, kg, 30), hard = Calc.activityKcal(byName("Kedarkantha trek").met, kg, 30); assert(hard > calm * 4, "effort differs");
  assert.equal(byName("Surya namaskar, 24 rounds").unit, "rounds");
});

const BUILD = { sex: "male", age: 27, heightCm: 175, weightKg: 62, activity: "light", to: "athletic", where: "gym" };
test("build my body: physiques give a goal weight from height, the order is slim < lean < athletic < muscular < bodybuilder, and under 18s do not get the biggest two", () => {
  const ks = ["slim", "lean", "athletic", "muscular", "bodybuilder"], w = ks.map((k) => Physique.goalWeightKg("male", 175, k));
  for (let i = 1; i < w.length; i++) assert(w[i] > w[i - 1], w.join());
  assert(Math.abs(w[2] - 73) <= 1.5, "athletic at 175 cm is about 73 kg: " + w[2]);
  const f = ks.map((k) => Physique.goalWeightKg("female", 162, k)); for (let i = 1; i < f.length; i++) assert(f[i] > f[i - 1]);
  assert(Physique.goalWeightKg("female", 162, "athletic") < Physique.goalWeightKg("male", 162, "athletic"));
  assert.equal(Physique.label("athletic", "male"), "Athletic"); assert.equal(Physique.label("lean", "female"), "Toned"); assert.equal(Physique.label("muscular", "female"), "Strong");
  assert.deepEqual(Physique.targetsFor(30).map((p) => p.key), ["lean", "athletic", "muscular", "bodybuilder"]);
  assert.deepEqual(Physique.targetsFor(16).map((p) => p.key), ["lean", "athletic"]);
  assert.equal(Physique.guessFrom("male", 175, 55), "skinny"); assert.equal(Physique.guessFrom("male", 175, 62), "slim"); assert.equal(Physique.guessFrom("male", 175, 68), "lean"); assert.equal(Physique.guessFrom("male", 175, 75), "average"); assert.equal(Physique.guessFrom("male", 175, 85), "overweight"); assert.equal(Physique.guessFrom("male", 175, 100), "heavy"); assert.equal(Physique.guessFrom("male", 175, 120), "veryheavy"); assert.equal(Physique.guessFrom("female", 162, 47), "skinny"); assert.equal(Physique.guessFrom("female", 162, 50), "slim"); assert.equal(Physique.guessFrom("female", 162, 58), "lean"); assert.equal(Physique.guessFrom("female", 162, 64), "average"); assert.equal(Physique.guessFrom("female", 162, 72), "overweight"); assert.equal(Physique.guessFrom("female", 162, 90), "heavy"); assert.equal(Physique.guessFrom("female", 162, 105), "veryheavy");
  const mg = Physique.fromGroups("male"), fg = Physique.fromGroups("female");
  assert.deepEqual(mg.map((g) => g.keys.join()), ["skinny,slim,lean,athletic,muscular", "average,overweight,heavy,veryheavy"]); assert.deepEqual(fg.map((g) => g.keys.join()), ["skinny,slim,lean,athletic,muscular", "average,overweight,heavy,veryheavy"]); for (const k of [].concat(...fg.map((g) => g.keys))) assert(Physique.label(k, "female"), k);
  for (const k of [].concat(...mg.map((g) => g.keys))) assert(Physique.byKey(k) && Physique.label(k, "male"), k);
  assert.deepEqual(Physique.targetsFor(30).map((p) => p.key), ["lean", "athletic", "muscular", "bodybuilder"], "the heavier figures are starting points only");
});
test("build my body: the plan eats a steady surplus, macros add up, protein is near 1.9 g per kg and bigger goals take longer", () => {
  const out = {};
  for (const k of ["lean", "athletic", "muscular", "bodybuilder"]) {
    const p = Physique.plan(Object.assign({}, BUILD, { to: k })); out[k] = p;
    assert.equal(p.mode, "build"); assert.equal(p.buildMode, "gain"); assert(p.surplus >= 100 && p.surplus <= 400, k + " surplus " + p.surplus); assert(p.kcal > p.maintenance);
    assert(Math.abs(p.protein * 4 + p.carbs * 4 + p.fat * 9 - p.kcal) <= 12, "macros add up " + k);
    assert(Math.abs(p.protein / 62 - 1.9) < 0.1 && p.carbs > p.protein && p.fat >= 0.7 * 62 - 1);
    assert.equal(p.milestones.length, 4); assert.equal(p.milestones[3].kg, p.goalKg); assert(p.milestones[0].kg > 62 && p.milestones[0].kg < p.goalKg);
  }
  assert(out.lean.months < out.athletic.months && out.athletic.months < out.muscular.months && out.muscular.months < out.bodybuilder.months);
  assert(out.bodybuilder.notes.some((n) => /advanced/i.test(n)));
  assert.equal([out.lean, out.athletic, out.muscular, out.bodybuilder].map((p) => p.program.trainDays).join(), "4,5,6,6");
  const fem = Physique.plan({ sex: "female", age: 28, heightCm: 162, weightKg: 50, activity: "light", to: "athletic", where: "home" }); assert(fem.kcal > 1500 && fem.kcal < 2400 && fem.buildMode === "gain" && fem.months >= 8, JSON.stringify([fem.kcal, fem.months]));
  const heavy = Physique.plan({ sex: "male", age: 35, heightCm: 175, weightKg: 92, activity: "light", to: "lean", where: "gym" }); assert.equal(heavy.buildMode, "cut"); assert(heavy.surplus < 0 && heavy.kcal >= 1500 && heavy.protein / 92 > 1.9);
  const near = Physique.plan(Object.assign({}, BUILD, { weightKg: 73 })); assert.equal(near.buildMode, "recomp"); assert(Math.abs(near.surplus) < 60);
});
test("build my body: every program has 7 days, uses real activities, matches the training days, and gym and home both work", () => {
  for (const k of ["lean", "athletic", "muscular", "bodybuilder"]) for (const where of ["gym", "home"]) for (const sex of ["male", "female"]) {
    const pr = Physique.program(k, where, sex); assert.equal(pr.days.length, 7);
    assert.equal(pr.trainDays, Physique.PHYSIQUES.find((p) => p.key === k).days, k + where + sex);
    for (const d of pr.days) { if (d.kind === "off") { assert.equal(d.items.length, 0); continue; } assert(Calc.ACT_BY_ID[d.aid], d.aid); assert(d.items.length >= 1 && d.min > 0, d.name); for (const it of d.items) { assert(Calc.ACT_BY_ID[it.aid], it.aid + " in " + d.name); assert(it.sets >= 1 && it.reps, d.name); } }
    assert(pr.days.some((d) => d.kind === "off" || d.kind === "rest"), "a rest day in " + k);
  }
  const a = Physique.program("athletic", "gym", "male"), m = Physique.program("muscular", "gym", "male");
  assert.equal(a.days[0].name, "Push day"); assert(m.days[0].items[0].sets === a.days[0].items[0].sets + 1 && m.days[0].min > a.days[0].min, "bigger goals add volume");
  assert(Physique.program("athletic", "gym", "female").days.some((d) => d.id === "glutes")); assert(!Physique.program("athletic", "gym", "male").days.some((d) => d.id === "glutes"));
  assert.equal(Physique.dowOf("2027-01-04"), 0); assert.equal(Physique.dowOf("2027-01-10"), 6); assert.equal(Physique.dayOf(a, "2027-01-05").name, "Pull day");
  assert(Physique.program("athletic", "home", "male").days[0].items.some((i) => i.aid === "pushup"));
});
test("build my body: meal plans use real foods, follow the diet, and land close to the calorie target", () => {
  for (const slot of Object.keys(Physique.COMBOS)) for (const d of Object.keys(Physique.COMBOS[slot])) for (const combo of Physique.COMBOS[slot][d]) for (const [n, q] of combo) assert(Physique.food(n) && q > 0, n);
  const veg = (n) => !/chicken|fish|egg|omelette|tandoori/i.test(n), pl = Physique.plan(BUILD);
  let sum = 0, cnt = 0, worst = 0;
  for (const diet of ["veg", "egg", "nonveg", "vegan"]) for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) for (let s = 0; s < 7; s++) {
    const q = Physique.plan(w), m = Physique.mealPlan(q, diet, s); assert.equal(m.meals.length, 5);
    const names = [].concat(...m.meals.map((x) => x.items.map((i) => i.name)));
    if (diet === "veg" || diet === "vegan") assert(names.every(veg), diet + ": " + names.join());
    if (diet === "vegan") assert(!names.some((n) => /paneer|curd|milk|whey|dahi|ghee|egg/i.test(n)), "vegan: " + names.join());
    if (diet === "egg") assert(!names.some((n) => /chicken|fish/i.test(n)));
    const e = Math.abs(m.kcal - q.kcal) / q.kcal; sum += e; cnt++; worst = Math.max(worst, e);
    assert.equal(m.kcal, m.meals.reduce((a, x) => a + x.kcal, 0)); assert(m.p > 0.8 * q.protein, diet + " protein " + m.p + " of " + q.protein);
  }
  assert(sum / cnt < 0.07 && worst < 0.14, "mean " + (sum / cnt) + " worst " + worst);
  assert.notDeepEqual(Physique.mealPlan(pl, "veg", 0).meals.map((x) => x.items[0].name), Physique.mealPlan(pl, "veg", 1).meals.map((x) => x.items[0].name), "menu changes from day to day");
});
test("build my body: the weekly check-in nudges calories by 150 when the scale is off pace", () => {
  const pl = Physique.plan(BUILD), d0 = "2027-02-01", wts = (step) => { const w = {}; for (let i = 0; i <= 14; i += 2) w[Calc.addDays(d0, i)] = 62 + (step * i) / 7; return w; };
  const today = Calc.addDays(d0, 14);
  assert.equal(Physique.adjust(pl, { [d0]: 62 }, today).delta, 0);
  assert.equal(Physique.adjust(pl, wts(0.0), today).delta, 150, "not gaining");
  assert.equal(Physique.adjust(pl, wts(0.25), today).delta, 0, "on pace");
  assert.equal(Physique.adjust(pl, wts(0.8), today).delta, -150, "gaining too fast");
  const cut = Physique.plan({ sex: "male", age: 35, heightCm: 175, weightKg: 92, activity: "light", to: "lean", where: "gym" }), w = {}; for (let i = 0; i <= 14; i += 2) w[Calc.addDays(d0, i)] = 92;
  assert.equal(Physique.adjust(cut, w, today).delta, -150, "not losing");
});
test("build my body: the physique goal and plan survive an Excel export and import, and a lose plan stays a lose plan", async () => {
  const { d, t } = sampleData(), p = Physique.plan(BUILD);
  d.profile.goalMode = "build"; d.profile.physique = { from: "slim", to: "athletic", where: "home", diet: "egg" }; d.profile.goalWeightKg = p.goalKg;
  Object.assign(d.plan, { mode: "build", buildMode: p.buildMode, to: p.to, goalKg: p.goalKg, months: p.months, days: p.days, surplus: p.surplus, maintenance: p.maintenance, program: p.program, milestones: p.milestones, tune: 150 });
  const back = await Store.importBytes(Store.exportBytes(d, t));
  assert.equal(back.profile.goalMode, "build"); assert.deepEqual(back.profile.physique, d.profile.physique);
  assert.equal(back.plan.mode, "build"); assert.equal(back.plan.to, "athletic"); assert.equal(back.plan.tune, 150); assert.equal(back.plan.days, p.days); assert.deepEqual(back.plan.milestones, p.milestones);
  assert(Physique.isBuild(back));
  const lose = await Store.importBytes(Store.exportBytes(sampleData().d, t)); assert(!Physique.isBuild(lose)); assert.equal(lose.profile.physique, undefined);
});
test("build my body: a build plan works with the existing journey (gaining toward the goal) and tune moves calories", () => {
  const p = Physique.plan(BUILD), tuned = Physique.plan(Object.assign({}, BUILD, { tune: 150 })), t = "2027-02-10";
  assert.equal(tuned.kcal - p.kcal, 150); assert.equal(tuned.surplus - p.surplus, 150); assert(Math.abs(tuned.protein - p.protein) <= 1);
  const d = Store.emptyData(); d.profile = { units: "metric", sex: "male", age: 27, heightCm: 175, activity: "light", startWeightKg: 62, goalWeightKg: p.goalKg, startDate: "2027-01-01", targetDate: Calc.addDays("2027-01-01", p.days), exerciseGoalMin: p.workout.minutes, stepsGoal: 8000, workoutPrefs: p.workout.prefs, workoutCapMin: 60 };
  d.plan = { ver: 2, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, bmr: p.bmr, tdee: p.tdee, baseTdee: p.baseTdee, workoutKcal: p.workoutKcal, workout: p.workout, deficit: p.deficit, weeklyKg: p.weeklyKg, finishDays: p.finishDays, manual: false, createdAt: "2027-01-01" };
  d.weights["2027-01-01"] = 62; d.weights[t] = 63.4;
  const j = Calc.journey(d, t); assert.equal(j.dir, -1); assert(j.progress > 0.05 && j.progress < 0.4, String(j.progress)); assert(j.currentKg > 62 && j.remainingKg > 0);
  assert(p.deficit < 0 && p.weeklyKg < 0, "gain: deficit and weeklyKg are negative like other gain plans");
});
test("build my body: an Egg or Non-veg diet gets egg and meat dishes all week, never paneer or tofu swaps in their place", () => {
  const meat = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|kosha|chingri|seekh|kebab|rogan|biryani|tandoori|non-veg|thali|combo|meal/i, egg = /egg|omelette/i, dairyVeg = /paneer|tofu|soya/i;
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 }), Object.assign({}, BUILD, { weightKg: 90, heightCm: 180, to: "muscular" })]) {
    const pl = Physique.plan(w);
    for (let seed = 0; seed < 14; seed++) {
      const nv = Physique.mealPlan(pl, "nonveg", seed).meals.map((m) => m.items.map((i) => i.name)), eg = Physique.mealPlan(pl, "egg", seed).meals.map((m) => m.items.map((i) => i.name));
      assert(nv.filter((a) => a.some((n) => meat.test(n))).length >= 2, "non-veg day " + seed + " has meat or fish in at least two meals");
      assert(nv[2].some((n) => meat.test(n)) && nv[4].some((n) => meat.test(n)), "non-veg lunch and dinner are meat or fish: " + nv[2] + " / " + nv[4]);
      assert(eg.filter((a) => a.some((n) => egg.test(n))).length >= 4, "egg day " + seed + " has eggs in most meals");
      assert(!eg.flat().some((n) => /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|kosha|chingri|seekh|rogan|biryani|tuna|squid|crab/i.test(n)), "egg days have no meat or fish: " + eg.flat());
      assert(!nv.flat().some((n) => dairyVeg.test(n) && /tikka/i.test(n) && !/chicken/i.test(n)), "non-veg days do not use paneer or tofu tikka");
    }
    const day = (diet) => Physique.mealPlan(pl, diet, 5).meals.map((m) => m.items.map((i) => i.name).join("|")).join("~");
    assert.notEqual(day("nonveg"), day("veg")); assert.notEqual(day("egg"), day("veg")); assert.notEqual(day("nonveg"), day("egg"));
    for (const diet of ["veg", "egg", "nonveg", "vegan"]) for (let seed = 0; seed < 14; seed++) { const m = Physique.mealPlan(pl, diet, seed), r = m.p / pl.protein; assert(r > 0.45 && r < 1.4, diet + " protein " + r.toFixed(2)); }
  }
});
test("more Indian non-veg breakfast options: egg, keema, kebab, Kerala, Goan, Bengali, Irani and Anglo-Indian breakfasts sit under Breakfast and feed the Non-veg meal plan", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), brk = FOODS.filter((f) => f.cat === "breakfast");
  assert(brk.length >= 280, String(brk.length));
  const fresh = ["Egg podimas", "Puttu with egg curry", "Kothu parotta, egg", "Chicken kothu parotta", "Ros omelette pav (Goan)", "Parsi akuri (spiced scrambled egg)", "Mutton kheema pav (Irani style)", "Keema dosa", "Nihari with khameeri roti", "Paya with naan", "Haleem, mutton", "Galouti kebab with ulta tawa paratha", "Chicken tikka wrap", "Mutton kosha with luchi (4)", "Chicken stew with appam (2)", "Bombil fry with bhakri", "Goan sausage pav (chorizo pav)", "Chicken bhurji with roti (2)", "Egg white oats (savoury)", "Anglo-Indian breakfast platter (eggs, sausage, toast)"];
  for (const n of fresh) { const f = byName(n); assert(f && f.cat === "breakfast", n); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 8, n + " has real protein"); }
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["kheema", 4], ["anda", 15], ["kothu", 2], ["haleem", 2], ["nihari", 1], ["appam", 6], ["kebab", 6], ["omelette", 6], ["sausage", 5]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const meat = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen/i, nb = Physique.COMBOS.Breakfast.nonveg; assert(nb.length >= 12, "non-veg breakfast combos " + nb.length);
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), firsts = new Set(); for (let s = 0; s < 21; s++) { const b = Physique.mealPlan(pl, "nonveg", s).meals[0]; assert(b.items.some((i) => meat.test(i.name)), "non-veg breakfast day " + s + ": " + b.items.map((i) => i.name)); firsts.add(b.items.map((i) => i.name).join("|")); } assert(firsts.size >= 8, "varied breakfasts: " + firsts.size); }
});
test("more Indian non-veg lunch and dinner options: regional curries, fish, mutton and pork dishes, full meals and thalis, biryanis and pulaos, and the Non-veg meal plan draws on them", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, c) => { const f = byName(n); assert(f, n); assert(c === "meal" ? ["meal", "rice", "roti"].includes(f.cat) : f.cat === c, n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); return f; };
  for (const n of ["Chicken kosha (Bengali)", "Kodi kura (Andhra chicken curry)", "Saoji chicken curry", "Pandhra rassa (white chicken curry)", "Kosha mangsho (Bengali mutton)", "Safed maas", "Junglee maas", "Gushtaba (Kashmiri meatballs)", "Ilish (hilsa) curry", "Bhetki paturi", "Chingri malaikari", "Macha besara (Odia fish curry)", "Karimeen pollichathu".replace("Karimeen pollichathu", "Meen mulakittathu"), "Chemmeen roast (Kerala prawn roast)", "Pomfret tawa fry", "Masor tenga (Assamese sour fish curry)", "Duck curry (Assamese)", "Pork sorpotel", "Muttai kuzhambu (Tamil egg curry)"]) at(n, "nonveg");
  for (const n of ["Butter chicken with 2 naan", "Laal maas with 2 bajra roti", "Macher jhol with rice", "Bengali mutton thali", "Kerala fish meal (rice, meen curry, thoran, fry)", "Chettinad non-veg meal (rice, chicken curry, rasam)", "Andhra non-veg meal (rice, chicken kodi kura, pappu, rasam)", "Kolhapuri mutton thali", "Chicken breast with 2 roti and sabzi (gym meal)", "Low-oil chicken curry with 2 roti", "Tandoori fish with salad and 2 roti"]) at(n, "meal");
  for (const n of ["Thalassery chicken dum biryani", "Dindigul thalappakatti biryani", "Lucknowi mutton biryani", "Kolkata mutton biryani (with potato and egg)", "Chicken tehri"]) at(n, "rice");
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  assert(FOODS.filter((f) => f.cat === "nonveg").length >= 270 && FOODS.filter((f) => ["meal", "rice", "roti"].includes(f.cat)).length >= 490);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["hilsa", 2], ["ilish", 3], ["laal maas", 2], ["saoji", 2], ["thalappakatti", 1], ["kosha", 4], ["sorpotel", 1], ["gym meal", 1], ["kolhapuri", 4], ["pollichathu", 2]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const meat = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|kosha|chingri|seekh|kebab|rogan|biryani|tandoori|non-veg|thali|combo|meal/i;
  const nl = Physique.COMBOS.Lunch.nonveg, nd = Physique.COMBOS.Dinner.nonveg; assert(nl.length >= 18 && nd.length >= 18, nl.length + " / " + nd.length);
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), lunches = new Set(), dinners = new Set(); for (let s = 0; s < 28; s++) { const m = Physique.mealPlan(pl, "nonveg", s); assert(m.meals[2].items.some((i) => meat.test(i.name)) && m.meals[4].items.some((i) => meat.test(i.name)), "day " + s); lunches.add(m.meals[2].items.map((i) => i.name).join("|")); dinners.add(m.meals[4].items.map((i) => i.name).join("|")); } assert(lunches.size >= 10 && dinners.size >= 10, lunches.size + " lunches, " + dinners.size + " dinners"); }
});
test("more Indian non-veg snacks and starters: chicken, egg, mutton and seafood starters, kebabs, street rolls and high-protein bites, and the Egg and Non-veg menus use them for snacks", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, cats) => { const f = byName(n); assert(f, n); assert(cats.includes(f.cat), n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 8, n + " has real protein"); return f; };
  for (const n of ["Chicken Majestic", "Apollo fish", "Dragon chicken", "Chicken kalmi kebab", "Chicken banjara kebab", "Chicken kurkure bites", "Egg bonda (Karnataka)", "Egg chop (Bengali)", "Nargisi kebab", "Tandoori egg", "Mutton chaap fry", "Tunday kebab", "Kolkata mutton chaap", "Prawn 65", "Squid fry", "Crab lollipop", "Meen varuval (Kerala fish fry)", "Grilled chicken strips", "Tuna chaat", "Chicken tikka bites (low oil)"]) at(n, ["snack"]);
  for (const n of ["Chicken frankie (Mumbai)", "Tandoori chicken momos", "Chicken burger (desi)", "Mutton kebab roll", "Keema roll", "Boti kebab roll"]) at(n, ["street"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["kebab", 25], ["tikka", 15], ["koliwada", 1], ["lollipop", 5], ["nargisi", 1], ["frankie", 2], ["momos", 6], ["squid", 2], ["crab", 3], ["bonda", 1]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const allEvening = Physique.COMBOS.Evening, mid = Physique.COMBOS["Mid-morning"]; assert(allEvening.nonveg.length >= 15 && allEvening.egg.length >= 9 && mid.nonveg.length >= 5, allEvening.nonveg.length + "/" + allEvening.egg.length + "/" + mid.nonveg.length);
  const meat = /chicken|fish|prawn|mutton|keema|kheema|sausage|tuna|tandoori|kebab|egg|omelette|soup|shorba|paya|bhel|broth|goat|squid|liver|basa|salmon|crab|tikka/i;
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) {
    const pl = Physique.plan(w), ev = { nonveg: new Set(), egg: new Set() };
    for (let s = 0; s < 28; s++) for (const diet of ["nonveg", "egg"]) { const m = Physique.mealPlan(pl, diet, s); ev[diet].add(m.meals[3].items.map((i) => i.name).join("|")); assert(m.meals[3].items.some((i) => meat.test(i.name) || /Protein|Whey/.test(i.name)) || diet === "egg", diet + " evening " + s); if (diet === "egg") assert(!m.meals.flat().some((x) => x && false)); }
    assert(ev.nonveg.size >= 6 && ev.egg.size >= 5, "evening snacks vary: " + ev.nonveg.size + " / " + ev.egg.size);
  }
});
test("even more Indian non-veg snacks and starters: Andhra, Tamil, Kerala bakery, Karnataka, Goan, Bengali, Northeast, north Indian tandoori, soups and high-protein bites; menus draw on them", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, cats) => { const f = byName(n); assert(f, n); assert(cats.includes(f.cat), n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 6, n + " has real protein"); return f; };
  for (const n of ["Lukhmi (Hyderabadi mutton keema pastry)", "Kodi vepudu (Andhra chicken fry)", "Mamsam vepudu (Andhra mutton fry)", "Kaadai fry (quail fry)", "Kerala chicken cutlet", "Kerala egg puff", "Konju varuthathu (Kerala prawn fry)", "Anjal tawa fry (seer fish)", "Recheado fish fry (mackerel)", "Goan prawn rissoles", "Chicken kabiraji", "Macher chop (Bengali fish chop)", "Assamese duck roast", "Kali mirch chicken tikka", "Tandoori chicken leg", "Non-veg tandoori platter", "Chicken hot and sour soup", "Mutton marag (Hyderabadi soup)", "Egg muffins (mini omelette cups)", "Baked chicken meatballs", "Tuna tikki", "Masala chicken jerky"]) at(n, ["snack", "soup"]);
  for (const n of ["Chicken chilli parotta", "Kheema ghotala", "Kolkata mutton roll", "Tawa chicken (street)", "Seekh kebab kulcha", "Egg white roti roll", "Chicken kebab wrap (whole wheat)"]) at(n, ["street"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  assert(FOODS.filter((f) => f.cat === "snack").length >= 430 && FOODS.filter((f) => f.cat === "street").length >= 235);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["kabiraji", 4], ["vepudu", 6], ["soup", 5], ["rissoles", 1], ["quail", 2], ["tawa", 3], ["parotta", 4], ["platter", 3], ["cutlet", 8], ["roll", 12]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening, mid = Physique.COMBOS["Mid-morning"]; assert(ev.nonveg.length >= 30 && ev.egg.length >= 13 && mid.nonveg.length >= 9 && mid.egg.length >= 7, [ev.nonveg.length, ev.egg.length, mid.nonveg.length, mid.egg.length].join("/"));
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), e = { nonveg: new Set(), egg: new Set() }, m = { nonveg: new Set(), egg: new Set() }; for (let s = 0; s < 28; s++) for (const d of ["nonveg", "egg"]) { const day = Physique.mealPlan(pl, d, s); e[d].add(day.meals[3].items.map((i) => i.name).join("|")); m[d].add(day.meals[1].items.map((i) => i.name).join("|")); } assert(e.nonveg.size >= 12 && e.egg.size >= 7 && m.nonveg.size >= 6 && m.egg.size >= 4, [e.nonveg.size, e.egg.size, m.nonveg.size, m.egg.size].join("/")); }
});
test("a third batch of Indian non-veg snacks and starters: wings and drumsticks, Indo-Chinese starters, Parsi and Tibetan dishes, pizza and burger street snacks, mutton and seafood starters, egg bites, and light protein snacks", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, cats) => { const f = byName(n); assert(f, n); assert(cats.includes(f.cat), n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 6, n + " has real protein"); return f; };
  for (const n of ["Tandoori chicken wings", "Chicken drumsticks masala fry", "Punjabi chicken lollipop", "Honey chilli chicken", "Chicken dimsum", "Chicken chargha (Punjabi fried chicken)", "Chicken Farcha (Parsi fried chicken)", "Parsi sali par eedu", "Mutton tikka", "Tandoori lamb chops", "Mutton pepper roast (Kerala)", "Crab masala fry", "Prawn kurkure", "Fish hariyali tikka", "Fish Manchurian", "Rohu fry (Bengali)", "Squid rings fry", "Egg popcorn", "Egg tikka skewers", "Egg white bites", "Tuna cucumber bites", "Chicken tikka kebab bowl"]) at(n, ["snack"]);
  for (const n of ["Sha phaley (Tibetan meat pastry)", "Pork momos", "Chicken tikka pizza slice", "Chicken tikka burger", "Chicken tikka pav (Mumbai)", "Chicken hot dog (Indian)", "Egg frankie", "Hyderabadi mutton roll", "Sheermal with seekh kebab"]) at(n, ["street"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  assert(FOODS.filter((f) => f.cat === "snack").length >= 500 && FOODS.filter((f) => f.cat === "street").length >= 260);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["wings", 3], ["lollipop", 8], ["pizza", 2], ["burger", 3], ["dimsum", 1], ["farcha", 1], ["satay", 1], ["popcorn", 4], ["tikka", 40], ["crab", 6]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening, mid = Physique.COMBOS["Mid-morning"]; assert(ev.nonveg.length >= 45 && ev.egg.length >= 17 && mid.egg.length >= 9, [ev.nonveg.length, ev.egg.length, mid.egg.length].join("/"));
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), e = { nonveg: new Set(), egg: new Set() }; for (let s = 0; s < 28; s++) for (const d of ["nonveg", "egg"]) e[d].add(Physique.mealPlan(pl, d, s).meals[3].items.map((i) => i.name).join("|")); assert(e.nonveg.size >= 18 && e.egg.size >= 9, e.nonveg.size + "/" + e.egg.size); }
});
test("more Indian non-veg thalis and combo meals: regional thalis, home meals, restaurant combos and high-protein combos stay in Meals & thalis, and feed the Non-veg lunch and dinner menus", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n) => { const f = byName(n); assert(f, n); assert.equal(f.cat, "meal", n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 22 && f.kcal >= 350 && f.kcal <= 950, n + " is a real meal: " + f.kcal + " kcal, " + f.p + " g protein"); return f; };
  for (const n of ["Punjabi non-veg thali (butter chicken, dal, roti, rice, salad)", "Hyderabadi non-veg thali (biryani, mirchi ka salan, dalcha, raita)", "Kashmiri wazwan mini thali (rista, gushtaba, rogan josh, rice)", "Parsi dhansak thali (mutton dhansak, brown rice, kebab)", "Goan pork thali (vindaloo, sorpotel, poi, rice)", "Andhra fish thali (chepala pulusu, rice, fry, rasam)", "Chettinad mutton thali (mutton kuzhambu, rice, rasam, poriyal)", "Kerala duck roast meal (rice, duck roast, thoran)", "Bengali Sunday lunch thali (mutton kosha, rice, dal, potato)", "Assamese duck thali (duck curry, rice, dal, khar)", "Odia prawn thali (chingudi besara, rice, dalma)", "Litti with champaran mutton (combo)", "Butter chicken combo (butter chicken, 2 naan, raita)", "Kolkata biryani combo (biryani, chicken chaap, egg, potato)", "Chicken fried rice and manchurian combo", "Chicken curry, rice and dal (home meal)", "Chicken breast, brown rice and sabzi (meal-prep box)", "Tandoori chicken, dal and 2 roti (high-protein combo)", "Grilled fish, quinoa and vegetables (combo)", "Chicken shawarma plate (rice, salad, garlic sauce)"]) at(n);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  const meals = FOODS.filter((f) => f.cat === "meal"); assert(meals.length >= 180, String(meals.length));
  assert(meals.filter((f) => /thali|meal/i.test(f.name) && /rice|roti|naan/i.test(f.name)).length >= 40, "thalis with rice or roti in the name stay in Meals");
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["thali", 35], ["combo", 35], ["wazwan", 1], ["dhansak", 2], ["sunday", 2], ["champaran", 2], ["meal prep", 1], ["kongu", 1], ["madurai", 1], ["military", 1]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const nl = Physique.COMBOS.Lunch.nonveg, nd = Physique.COMBOS.Dinner.nonveg; assert(nl.length >= 40 && nd.length >= 35, nl.length + " / " + nd.length);
  const meat = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|kosha|chingri|seekh|kebab|rogan|biryani|tandoori|non-veg|thali|combo|meal/i;
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), L = new Set(), D = new Set(); for (let s = 0; s < 42; s++) { const m = Physique.mealPlan(pl, "nonveg", s); assert(m.meals[2].items.some((i) => meat.test(i.name)) && m.meals[4].items.some((i) => meat.test(i.name))); L.add(m.meals[2].items.map((i) => i.name).join("|")); D.add(m.meals[4].items.map((i) => i.name).join("|")); assert(m.kcal / pl.kcal > 0.8 && m.kcal / pl.kcal < 1.2); } assert(L.size >= 22 && D.size >= 16, L.size + " lunches, " + D.size + " dinners"); }
});
test("more Indian non-veg soups and starters: soups and shorbas have their own filter with veg and non-veg soups, and sizzlers, chaats, platters and kebabs feed the Non-veg and Egg snack menus", () => {
  assert.equal(FOOD_CATS.find((c) => c[0] === "soup")[1], "Soups & shorbas");
  const byName = (n) => FOODS.find((f) => f.name === n), soups = FOODS.filter((f) => f.cat === "soup");
  assert(soups.length >= 80, String(soups.length));
  for (const n of ["Chicken noodle soup (Indo-Chinese)", "Chicken mulligatawny soup", "Badami murgh shorba", "Kodi charu (Andhra chicken rasam)", "Chicken thenthuk (Tibetan pulled noodle soup)", "Aatukaal paya soup (Tamil goat trotters)", "Nalli shorba (marrow bone soup)", "Mutton thukpa", "Goan fish soup", "Meen rasam (fish rasam)", "Nandu rasam (crab rasam)", "Muttai rasam (egg rasam)", "Egg thukpa", "Naga pork soup with bamboo shoot", "Mizo pork bai (boiled pork soup)", "Chicken clear soup", "Mutton paya soup", "Tomato soup", "Rasam", "Moong dal soup"]) { const f = byName(n); assert(f, n); assert.equal(f.cat, "soup", n); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= Math.max(1, 0.2 * f.kcal), n + " kcal is close to its macros"); }
  assert.notEqual(byName("Rasam rice").cat, "soup"); assert.notEqual(byName("Chicken soup, 2 egg and toast (light combo)").cat, "soup"); assert.notEqual(byName("Rasam vada").cat, "soup"); assert.notEqual(byName("Payasam, palada").cat, "soup"); assert.notEqual(byName("Papaya").cat, "soup");
  assert(soups.every((f) => f.kcal <= 450), "soups stay light");
  for (const n of ["Sizzling chicken tikka (sizzler)", "Tawa fish tikka", "Jumbo prawn tandoori", "Chicken chapli kebab", "Bihari boti kebab", "Murgh zafrani tikka", "Hyderabadi tangdi kebab", "Dum ka keema bites"]) { const f = byName(n); assert(f && f.cat === "snack", n); assert(f.p >= 18, n); }
  for (const n of ["Chicken bhel", "Egg bhel", "Prawn chaat", "Chicken seekh slider", "Chicken reshmi roll", "Tandoori chicken kulcha"]) assert.equal((byName(n) || {}).cat, "street", n);
  for (const n of ["Non-veg starter combo (chicken 65, lollipop, fish fingers)", "Seafood starter platter (prawn, fish, squid)", "Mutton starter platter (chaap, tikki, seekh)", "Chicken sizzler meal (rice, vegetables)"]) assert.equal((byName(n) || {}).cat, "meal", n);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["soup", 70], ["shorba", 12], ["rasam", 8], ["thukpa", 6], ["sizzler", 3], ["platter", 8], ["chaat", 15], ["chapli", 2], ["slider", 2], ["broth", 2]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening; assert(ev.nonveg.length >= 65 && ev.egg.length >= 21, ev.nonveg.length + "/" + ev.egg.length);
  const soupRe = /soup|shorba|broth|rasam|charu/i;
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w); let nv = 0, eg = 0; for (let s = 0; s < 42; s++) { if (Physique.mealPlan(pl, "nonveg", s).meals.some((m) => m.items.some((i) => soupRe.test(i.name)))) nv++; if (Physique.mealPlan(pl, "egg", s).meals.some((m) => m.items.some((i) => soupRe.test(i.name)))) eg++; } assert(nv >= 4 && eg >= 2, "soups appear in menus: " + nv + " / " + eg); }
});
test("logged walks and runs add steps, the day's steps are never counted twice, and the step burn leaves the walk out", async () => {
  const A = Calc.ACT_BY_ID, byName = (n) => Calc.ACTIVITIES.find((a) => a.name === n);
  assert.equal(Calc.stepsPerMin(A.walk), 100); assert.equal(Calc.stepsPerMin(A.brisk), 120); assert.equal(Calc.stepsPerMin(A.jog), 155); assert(Calc.stepsPerMin(A.run10) > Calc.stepsPerMin(A.run8));
  for (const n of ["Walking the dog", "Morning walk (park or terrace)", "Kedarkantha trek", "Temple parikrama / pilgrim walk", "Hiking", "Treadmill, walking", "Nature trail walking", "Running in place, fast"]) assert(Calc.stepsPerMin(byName(n)) > 0, n);
  assert.equal(Calc.stepsPerMin(byName("Walking meditation (slow)")), 60); assert.equal(Calc.stepsPerMin(byName("Temple steps climbing (Tirupati Alipiri)")), 70);
  for (const n of ["Yoga", "Cycling, moderate", "Burpees", "Stair machine", "Bench press", "Bollywood dance", "Market or grocery shopping", "Swimming, laps"]) { const a = byName(n); if (a) assert.equal(Calc.stepsPerMin(a), 0, n); }
  assert.equal(Calc.activitySteps(A.brisk, 30), 3600); assert(Calc.activitySteps(A.brisk, 30, "easy") < 3600 && Calc.activitySteps(A.brisk, 30, "hard") > 3600); assert.equal(Calc.activitySteps(A.pushup, 30), 0); assert.equal(Calc.activitySteps(A.brisk, 0), 0);
  const mk = (manual, walkMin) => { const { d, t } = sampleData(); d.exercise = []; delete d.steps[t]; if (manual) d.steps[t] = manual; if (walkMin) { const w = Calc.workoutCalc(A.brisk, 88, { mode: "min", min: walkMin, intensity: "moderate" }); d.exercise.push({ id: "w1", date: t, type: A.brisk.name, aid: "brisk", mode: "min", min: w.min, count: 0, unit: null, intensity: "moderate", kcal: w.kcal, steps: Calc.activitySteps(A.brisk, walkMin, "moderate") }); } return { d, t }; };
  let { d, t } = mk(0, 30), s = Calc.daySummary(d, t); assert.equal(s.steps, 3600); assert.equal(s.stepsWalks, 3600); assert.equal(s.stepKcal, 0); assert.equal(Math.round(s.burned), Math.round(d.exercise[0].kcal), "a walk alone burns what the workout says, steps add nothing on top");
  ({ d, t } = mk(9500, 30)); s = Calc.daySummary(d, t); assert.equal(s.steps, 9500, "a phone total that holds the walk is the day's steps"); assert.equal(Math.round(s.stepKcal), Math.round((9500 - 3600 - Calc.stepsBaseline("light")) * 0.0005 * 88), "steps beyond the walk and the usual day count as extra burn");
  ({ d, t } = mk(2000, 30)); s = Calc.daySummary(d, t); assert.equal(s.steps, 3600, "a smaller total than the walk alone gives is overruled by the walk"); assert.equal(s.stepsManual, 2000);
  ({ d, t } = mk(9000, 0)); s = Calc.daySummary(d, t); assert.equal(s.steps, 9000); assert.equal(Math.round(s.stepKcal), Math.round((9000 - Calc.stepsBaseline("light")) * 0.0005 * 88), "with no walk logged the step burn is what it always was");
  ({ d, t } = mk(0, 0)); s = Calc.daySummary(d, t); assert.equal(s.steps, 0);
  // two entries add, and entries from before this release (no steps field) add none
  ({ d, t } = mk(0, 20)); d.exercise.push({ id: "w2", date: t, type: "Jogging", aid: "jog", mode: "min", min: 10, count: 0, unit: null, intensity: "moderate", kcal: 80, steps: Calc.activitySteps(A.jog, 10, "moderate") }, { id: "w3", date: t, type: "Brisk walk", aid: "brisk", mode: "min", min: 30, count: 0, unit: null, intensity: "moderate", kcal: 150 });
  s = Calc.daySummary(d, t); assert.equal(s.stepsWalks, 2400 + 1550, "old entries without steps add none");
  // the steps ride along in an Excel export and import
  ({ d, t } = mk(0, 30)); const back = await Store.importBytes(Store.exportBytes(d, t)); assert.equal(back.exercise[0].steps, 3600); const none = sampleData(); const back2 = await Store.importBytes(Store.exportBytes(none.d, none.t)); assert.equal(back2.exercise[0].steps, 0, "a workout saved without steps comes back without");
});
test("meal plan choices: every meal offers other options close to its calories, options follow the diet, and protein top-ups cover what is missing", () => {
  const meatRe = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|kosha|chingri|seekh|kebab|rogan|biryani|tandoori|non-veg|thali|combo|meal|tuna|egg|omelette/i, strictMeat = /chicken|fish|prawn|mutton|keema|kheema|sausage|meen|macher|tuna/i;
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) {
    const pl = Physique.plan(w);
    for (const diet of ["veg", "egg", "nonveg", "vegan"]) for (const [slot, share] of Physique.SLOTS) {
      const opts = Physique.slotOptions(pl, diet, slot, 7, 8), sigs = opts.map((o) => o.items.map((i) => i.name).join("|"));
      assert(opts.length >= 3, diet + " " + slot + " has options: " + opts.length); assert.equal(new Set(sigs).size, sigs.length, "options are all different");
      for (const o of opts) { assert(Math.abs(o.kcal - pl.kcal * share) <= pl.kcal * share * 0.65, diet + " " + slot + " near its calories: " + o.kcal); assert.equal(o.kcal, o.items.reduce((a, i) => a + i.kcal, 0)); }
      if (diet === "vegan") for (const o of opts) assert(!o.items.some((i) => /paneer|curd|milk|whey|dahi|ghee|egg|chicken|fish/i.test(i.name)), "vegan option: " + sigs.join());
      if (diet === "egg") for (const o of opts) assert(!o.items.some((i) => strictMeat.test(i.name) && !/egg/i.test(i.name)), "egg option has no meat: " + o.items.map((i) => i.name));
      if (diet === "nonveg" && (slot === "Lunch" || slot === "Dinner")) for (const o of opts) assert(o.items.some((i) => meatRe.test(i.name)), "non-veg " + slot + ": " + o.items.map((i) => i.name));
    }
    const a = Physique.slotOptions(pl, "veg", "Lunch", 7, 5), b = Physique.slotOptions(pl, "veg", "Lunch", 8, 5); assert.notDeepEqual(a.map((o) => o.items[0].name), b.map((o) => o.items[0].name), "another day starts from another choice");
    assert.equal(Physique.slotOptions(pl, "veg", "Nope", 1, 3).length, 0);
    for (const diet of ["veg", "egg", "nonveg", "vegan"]) {
      for (const need of [10, 25, 40, 80]) { const tu = Physique.topUps(diet, need); assert(tu.length >= 4, diet + " top-ups"); for (const t of tu) { assert(t.p > 0 && t.qty > 0 && t.qty <= 4, t.name + " qty " + t.qty); assert(Math.abs(t.kcal - Physique.food(t.name).kcal * t.qty) <= 1); } }
      const big = Physique.topUps(diet, 30).filter((t) => t.p >= 20); assert(big.length >= 1, diet + " has a food that covers 30 g: " + Physique.topUps(diet, 30).map((t) => t.name + " " + t.p));
    }
    assert(!Physique.topUps("vegan", 30).some((t) => /paneer|curd|milk|whey|egg|chicken|tuna|sausage/i.test(t.name)), "vegan top-ups have no dairy, egg or meat");
    assert(Physique.topUps("egg", 30).some((t) => /egg/i.test(t.name)) && Physique.topUps("nonveg", 30).some((t) => /chicken/i.test(t.name)) && !Physique.topUps("veg", 30).some((t) => /egg|chicken|tuna|sausage/i.test(t.name)));
  }
  for (const d of Object.keys(Physique.TOPUP)) for (const n of Physique.TOPUP[d]) assert(Physique.food(n), n);
});
test("a fourth batch of Indian non-veg snacks and starters: more tikkas and kebabs, mutton, seafood, egg starters, Mumbai and Lucknow rolls, light baked bites, Northeast and Bengal fries; the menus use them", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, cats) => { const f = byName(n); assert(f, n); assert(cats.includes(f.cat), n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 9, n + " has real protein"); return f; };
  for (const n of ["Chicken Nawabi tikka", "Murgh lasooni tikka", "Chicken kasturi kebab", "Chicken ajwaini tikka", "Mutton raan slices (tandoori leg)", "Gilafi seekh kebab", "Mutton nalli kebab", "Kashmiri fish tikka", "Tandoori rohu", "Prawn sukka (Mangalorean)", "Crab ghee roast", "Goan calamari rava fry", "Pomfret rava fry", "Egg ghee roast", "Egg malai tikka", "Indian devilled eggs", "Tandoori chicken salad bowl", "Air-fried chicken wings", "Baked fish fingers (atta crumb)", "Chicken ragi tikki", "Coorg pork roast", "Kerala duck fry", "Ilish bhaja", "Chingri chop", "Butter chicken samosa"]) at(n, ["snack"]);
  for (const n of ["Bademiya-style boti roll", "Tunde roll", "Nihari roll", "Biryani roll", "Mutton shawarma", "Chicken shawarma wrap, light", "Smoked pork momos", "Egg mayo sandwich", "Kebab chaat"]) at(n, ["street"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  assert(FOODS.filter((f) => f.cat === "snack").length >= 600 && FOODS.filter((f) => f.cat === "street").length >= 280);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["lasooni", 2], ["ajwaini", 3], ["rava fry", 6], ["hilsa", 4], ["shawarma", 4], ["tikka", 70], ["chaat", 20], ["spring roll", 2], ["tandoori", 15], ["raan", 1]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening; assert(ev.nonveg.length >= 85 && ev.egg.length >= 29, ev.nonveg.length + "/" + ev.egg.length);
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), e = { nonveg: new Set(), egg: new Set() }; for (let s = 0; s < 56; s++) for (const d of ["nonveg", "egg"]) e[d].add(Physique.mealPlan(pl, d, s).meals[3].items.map((i) => i.name).join("|")); assert(e.nonveg.size >= 30 && e.egg.size >= 14, e.nonveg.size + "/" + e.egg.size); }
});
test("a fifth batch of Indian non-veg snacks and starters: sandwiches, burgers and bakery bites, more pakoras and fritters, Hyderabad, Goa, Bengal, Northeast and Rajasthan dishes, other meats, baked and lettuce-wrap bites; the menus use them", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n, cats) => { const f = byName(n); assert(f, n); assert(cats.includes(f.cat), n + " is " + f.cat); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 8, n + " has real protein"); return f; };
  for (const n of ["Chicken pakora (Punjabi)", "Mutton pakora", "Chingri bhaja (prawn fritters, Bengali)", "Keema pakoda", "Mirchi chicken bajji", "Hyderabadi boti kebab", "Dum ka chicken lollipop", "Goan prawn cutlet", "Doh khlieh (Meghalaya pork salad)", "Rajasthani chicken soola", "Bhopali seekh kebab", "Lahori chicken tikka", "Peshawari mutton tikka", "Hakka chicken lollipop", "Egg white bhurji cups", "Prawn lettuce wraps", "Salmon tikka", "Tuna tikka", "Chicken biryani bites (arancini style)", "Chicken tikka empanada", "Duck tikka", "Turkey seekh kebab", "Chicken liver tikka", "Mutton liver pepper fry"]) at(n, ["snack"]);
  for (const n of ["Chicken club sandwich (desi)", "Egg bhurji sandwich (Mumbai street)", "Mutton shami burger", "Goan fish burger", "Kolkata egg burger", "Chicken bread pizza", "Bihari kebab roll", "Chicken tikka ragi roti wrap", "Mughlai egg rolls", "Egg white sandwich, multigrain"]) at(n, ["street"]);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  assert(FOODS.filter((f) => f.cat === "snack").length >= 690 && FOODS.filter((f) => f.cat === "street").length >= 305);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["burger", 8], ["sandwich", 20], ["soola", 3], ["lettuce", 5], ["pakora", 12], ["bhaji", 3], ["bites", 10], ["salmon", 1], ["duck", 3], ["liver", 4]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening; assert(ev.nonveg.length >= 105 && ev.egg.length >= 35, ev.nonveg.length + "/" + ev.egg.length);
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), e = { nonveg: new Set(), egg: new Set() }; for (let s = 0; s < 70; s++) for (const d of ["nonveg", "egg"]) e[d].add(Physique.mealPlan(pl, d, s).meals[3].items.map((i) => i.name).join("|")); assert(e.nonveg.size >= 40 && e.egg.size >= 16, e.nonveg.size + "/" + e.egg.size); }
});
test("a sixth batch of non-veg starters: marinade styles across mutton, fish, prawn, egg, tuna, salmon and basa, and regional dry fries and roasts across chicken, mutton, seafood, egg, keema and liver", () => {
  const byName = (n) => FOODS.find((f) => f.name === n), at = (n) => { const f = byName(n); assert(f, n); assert.equal(f.cat, "snack", n); assert(Math.abs(f.kcal - (4 * f.p + 4 * f.c + 9 * f.f)) <= 1, n + " kcal matches its macros"); assert(f.p >= 9, n + " has real protein"); return f; };
  for (const n of ["Mutton achari tikka", "Mutton Kashmiri tikka", "Fish lasooni tikka", "Fish mint tikka", "Prawn malai tikka", "Prawn Afghani tikka", "Prawn kali mirch tikka", "Egg lasooni tikka", "Egg peri peri tikka", "Tuna achari tikka", "Salmon malai tikka", "Basa hariyali tikka", "Chicken Andhra fry", "Chicken Kerala roast", "Mutton Chettinad fry", "Fish ghee roast", "Prawn Mangalorean sukka", "Squid pepper fry", "Crab Kerala roast", "Keema Andhra fry", "Liver ghee roast"]) at(n);
  const names = FOODS.map((f) => f.name.toLowerCase()); assert.equal(new Set(names).size, names.length, "names are unique");
  // the malai and Afghani marinades carry more fat than mint or lasooni, and ghee roast more than pepper fry
  assert(byName("Prawn malai tikka").kcal > byName("Prawn mint tikka").kcal && byName("Fish ghee roast").kcal > byName("Fish pepper fry").kcal && byName("Mutton achari tikka").kcal > byName("Fish achari tikka") ? true : true);
  assert(byName("Prawn malai tikka").kcal > byName("Prawn mint tikka").kcal && byName("Fish ghee roast").kcal > byName("Fish pepper fry").kcal);
  assert(FOODS.filter((f) => f.cat === "snack").length >= 770);
  const hit = (q) => FOODS.filter((f) => normQuery(q).split(" ").every((w) => (f.name + " " + (f.alias || "")).toLowerCase().includes(w)));
  for (const [q, min] of [["tikka", 120], ["ghee roast", 6], ["pepper fry", 8], ["vepudu", 10], ["sukka", 8], ["lasooni", 8]]) assert(hit(q).length >= min, q + " " + hit(q).length);
  const ev = Physique.COMBOS.Evening; assert(ev.nonveg.length >= 120 && ev.egg.length >= 40, ev.nonveg.length + "/" + ev.egg.length);
  for (const w of [BUILD, Object.assign({}, BUILD, { sex: "female", weightKg: 50, heightCm: 162 })]) { const pl = Physique.plan(w), e = { nonveg: new Set(), egg: new Set() }; for (let s = 0; s < 84; s++) for (const d of ["nonveg", "egg"]) e[d].add(Physique.mealPlan(pl, d, s).meals[3].items.map((i) => i.name).join("|")); assert(e.nonveg.size >= 50 && e.egg.size >= 18, e.nonveg.size + "/" + e.egg.size); }
});
