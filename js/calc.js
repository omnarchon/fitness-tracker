/* Pure calculation helpers: dates, units, calorie/macro plan, burn-off suggestions. */
(function (root) {
  const KCAL_PER_KG = 7700;
  // Daily life outside planned workouts. Workouts are added separately from the exercise minutes.
  const ACTIVITY = {
    sedentary: { f: 1.2, steps: 3000, label: "Mostly sitting", hint: "Desk job, little walking" },
    light: { f: 1.3, steps: 5000, label: "Lightly active", hint: "Some walking, on your feet part of the day" },
    moderate: { f: 1.4, steps: 7500, label: "Moderately active", hint: "On your feet most of the day" },
    active: { f: 1.5, steps: 10000, label: "Very active", hint: "Physical job" },
    very: { f: 1.6, steps: 12500, label: "Extremely active", hint: "Heavy physical job" },
  };
  const PLAN_WORKOUT_MET = 5; // a typical mix of walking, gym and sport

  // MET values (compendium-style estimates). Burn is net of resting: (MET - 1).
  const ACTIVITIES = [
    { id: "walk", name: "Walking, easy", met: 2.8 },
    { id: "brisk", name: "Brisk walk", met: 4.3 },
    { id: "jog", name: "Jogging", met: 7 },
    { id: "run", name: "Running", met: 9.8 },
    { id: "cycle", name: "Cycling", met: 7.5 },
    { id: "swim", name: "Swimming", met: 6 },
    { id: "strength", name: "Strength training", met: 5 },
    { id: "hiit", name: "HIIT / circuit", met: 8 },
    { id: "skip", name: "Skipping rope", met: 11 },
    { id: "stairs", name: "Climbing stairs", met: 8 },
    { id: "yoga", name: "Yoga", met: 2.5 },
    { id: "surya", name: "Surya namaskar", met: 4 },
    { id: "dance", name: "Dance / Zumba", met: 6 },
    { id: "badminton", name: "Badminton", met: 5.5 },
    { id: "cricket", name: "Cricket", met: 4.8 },
    { id: "football", name: "Football", met: 8 },
    { id: "other", name: "Other workout", met: 5 },
  ];

  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const round = (x, n = 0) => { const m = Math.pow(10, n); return Math.round(x * m) / m; };
  const kgToLb = (kg) => kg * 2.2046226218;
  const lbToKg = (lb) => lb / 2.2046226218;

  // ---- dates (ISO strings, local time) ----
  function iso(d) {
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    return y + "-" + String(m).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  }
  function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
  function todayISO() { return iso(new Date()); }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function daysBetween(a, b) {
    const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
  }
  function rangeDays(from, to) { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }

  // ---- energy ----
  function bmr(p) { return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161); }

  /* Build a daily calorie and macro plan.
     p: { sex, age, heightCm, weightKg, goalKg, days, activity, exerciseMin }
     Daily burn = resting burn x activity outside workouts + the planned workout minutes. */
  function makePlan(p) {
    const b = bmr(p);
    const workoutKcal = Math.round(activityKcal(PLAN_WORKOUT_MET, p.weightKg, p.exerciseMin || 0));
    const tdee = b * (ACTIVITY[p.activity] || ACTIVITY.light).f + workoutKcal;
    const days = Math.max(1, p.days);
    const diffKg = p.weightKg - p.goalKg; // positive = lose
    const wanted = (diffKg * KCAL_PER_KG) / days; // positive = daily deficit wanted
    const maxDeficit = Math.min(1000, tdee * 0.25, 11 * p.weightKg); // about 1% body weight a week
    const maxSurplus = 500;
    let deficit = clamp(wanted, -maxSurplus, maxDeficit);
    let kcal = tdee - deficit;
    const floor = p.sex === "male" ? 1500 : 1200;
    let floored = false;
    if (kcal < floor) { kcal = floor; deficit = tdee - kcal; floored = true; }
    kcal = Math.round(kcal / 10) * 10;
    deficit = tdee - kcal;

    const losing = diffKg > 0.05, gaining = diffKg < -0.05;
    const perKg = losing ? 1.8 : gaining ? 1.8 : 1.6;
    let protein = Math.round(Math.min(perKg * p.weightKg, (0.35 * kcal) / 4));
    let fat = Math.round(Math.max(0.27 * kcal / 9, 0.6 * p.weightKg));
    let carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
    if (carbs < 60) { carbs = 60; fat = Math.round((kcal - protein * 4 - carbs * 4) / 9); }

    let finishDays = null;
    if (losing && deficit > 1) finishDays = Math.ceil((diffKg * KCAL_PER_KG) / deficit);
    if (gaining && deficit < -1) finishDays = Math.ceil((-diffKg * KCAL_PER_KG) / -deficit);
    const onTime = !(losing || gaining) || (finishDays !== null && finishDays <= days + 1);

    return {
      bmr: Math.round(b), tdee: Math.round(tdee), workoutKcal, kcal, protein, carbs, fat,
      deficit: Math.round(deficit), weeklyKg: round((deficit * 7) / KCAL_PER_KG, 2),
      days, finishDays, onTime, capped: wanted > maxDeficit + 1 || wanted < -maxSurplus - 1, floored,
      goal: losing ? "lose" : gaining ? "gain" : "maintain",
    };
  }

  // Planned weight on a date: straight line from start to goal.
  function plannedWeight(profile, date) {
    const total = Math.max(1, daysBetween(profile.startDate, profile.targetDate));
    const t = clamp(daysBetween(profile.startDate, date) / total, 0, 1);
    return profile.startWeightKg + (profile.goalWeightKg - profile.startWeightKg) * t;
  }

  // ---- activity energy ----
  function activityKcal(met, kg, minutes) { return Math.max(0, (met - 1) * kg * minutes / 60); }
  function kcalPerStep(kg) { return 0.0005 * kg; }
  function stepsBaseline(activity) { return (ACTIVITY[activity] || ACTIVITY.light).steps; }

  /* Ways to burn `kcal` extra calories. */
  function burnOptions(kcal, kg) {
    const k = Math.max(0, kcal);
    const minsFor = (met) => Math.ceil(k / ((met - 1) * kg / 60));
    const steps = Math.ceil(k / kcalPerStep(kg) / 100) * 100;
    return [
      { id: "steps", label: "Extra steps", value: steps, unit: "steps", extra: round(steps * 0.00075, 1) + " km" },
      { id: "brisk", label: "Brisk walk", value: minsFor(4.3), unit: "min" },
      { id: "jog", label: "Jogging", value: minsFor(7), unit: "min" },
      { id: "cycle", label: "Cycling", value: minsFor(7.5), unit: "min" },
      { id: "skip", label: "Skipping rope", value: minsFor(11), unit: "min" },
      { id: "swim", label: "Swimming", value: minsFor(6), unit: "min" },
    ];
  }

  // ---- totals ----
  function sumFoods(list) {
    const t = { kcal: 0, p: 0, c: 0, f: 0 };
    for (const x of list) { t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f; }
    return t;
  }

  /* Day summary used by Today and by the Excel export. */
  function daySummary(data, date) {
    const foods = data.foods.filter((x) => x.date === date);
    const t = sumFoods(foods);
    const kg = latestWeightKg(data, date);
    const acts = data.exercise.filter((x) => x.date === date);
    const actKcal = acts.reduce((s, x) => s + x.kcal, 0);
    const actMin = acts.reduce((s, x) => s + x.min, 0);
    const steps = data.steps[date] || 0;
    const base = data.profile ? stepsBaseline(data.profile.activity) : 0;
    const stepKcal = Math.max(0, steps - base) * kcalPerStep(kg);
    const burned = actKcal + stepKcal;
    const target = data.plan ? data.plan.kcal : 0;
    const planned = data.plan && data.plan.workoutKcal ? data.plan.workoutKcal : 0; // already counted in the target
    const extra = Math.max(0, burned - planned);
    const budget = target + extra;
    return {
      date, foods, eaten: t.kcal, p: t.p, c: t.c, f: t.f, actMin, actKcal, steps, stepKcal, burned,
      target, planned, extra, budget, left: budget - t.kcal, over: Math.max(0, t.kcal - budget), kg,
      weight: data.weights[date] != null ? data.weights[date] : null,
    };
  }

  function latestWeightKg(data, upTo) {
    let best = null;
    for (const d of Object.keys(data.weights)) if ((!upTo || d <= upTo) && (best === null || d > best)) best = d;
    if (best) return data.weights[best];
    return data.profile ? data.profile.startWeightKg : 70;
  }

  const api = {
    KCAL_PER_KG, ACTIVITY, ACTIVITIES, clamp, round, kgToLb, lbToKg,
    iso, parseISO, todayISO, addDays, daysBetween, rangeDays,
    bmr, makePlan, plannedWeight, activityKcal, kcalPerStep, stepsBaseline, burnOptions,
    sumFoods, daySummary, latestWeightKg,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FT = Object.assign(root.FT || {}, api);
})(typeof self !== "undefined" ? self : this);
