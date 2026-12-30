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

  // Workout list. MET = effort at a steady pace; burn is net of resting: (MET - 1) x kg x hours.
  // Rep-based moves also have a unit and seconds per rep, so reps convert to minutes at the same pace.
  // Row: [category, id, name, MET, rep unit, seconds per rep]
  const ACT_CATS = ["Walk & run", "Cardio & cycling", "Strength & gym", "Bodyweight", "HIIT & circuits", "Sports", "Water", "Mind & body", "Dance & classes", "Home & outdoors"];
  const ACT_ROWS = [
    ["Walk & run", "walk", "Walking, easy", 2.8], ["Walk & run", "brisk", "Brisk walk", 4.3], ["Walk & run", "powerwalk", "Power walking", 5],
    ["Walk & run", "hike", "Hiking", 6], ["Walk & run", "incline", "Treadmill, incline walk", 6], ["Walk & run", "jog", "Jogging", 7],
    ["Walk & run", "run8", "Running, steady (8 km/h)", 8.3], ["Walk & run", "run10", "Running, fast (10 km/h)", 10],
    ["Walk & run", "run12", "Running, very fast (12 km/h)", 11.8], ["Walk & run", "trail", "Trail running", 9],
    ["Walk & run", "sprints", "Sprint intervals", 12], ["Walk & run", "stairs", "Climbing stairs", 8, "flights", 20],
    ["Cardio & cycling", "cycleeasy", "Cycling, leisurely", 5.8], ["Cardio & cycling", "cycle", "Cycling, moderate", 7.5], ["Cardio & cycling", "cyclefast", "Cycling, fast", 10],
    ["Cardio & cycling", "bike", "Stationary bike", 7], ["Cardio & cycling", "spin", "Spin class", 8.5], ["Cardio & cycling", "elliptical", "Elliptical / cross trainer", 5],
    ["Cardio & cycling", "rower", "Rowing machine", 7], ["Cardio & cycling", "stairmachine", "Stair machine", 9], ["Cardio & cycling", "skip", "Skipping rope", 11, "jumps", 0.5],
    ["Cardio & cycling", "ropes", "Battle ropes", 8],
    ["Strength & gym", "strength", "Strength training, general", 5], ["Strength & gym", "lightlift", "Weights, light", 3.5], ["Strength & gym", "heavylift", "Weights, heavy", 6],
    ["Strength & gym", "powerlift", "Powerlifting", 6], ["Strength & gym", "kettlebell", "Kettlebell workout", 9.8], ["Strength & gym", "bands", "Resistance bands", 3.5],
    ["Strength & gym", "curl", "Dumbbell curls", 5, "reps", 3], ["Strength & gym", "press", "Shoulder press", 5, "reps", 3.5], ["Strength & gym", "bench", "Bench press", 6, "reps", 4],
    ["Strength & gym", "deadlift", "Deadlifts", 7, "reps", 4.5], ["Strength & gym", "rows", "Rows (dumbbell or barbell)", 6, "reps", 3.5], ["Strength & gym", "pulldown", "Lat pulldown", 5, "reps", 3],
    ["Strength & gym", "legpress", "Leg press", 6, "reps", 3.5], ["Strength & gym", "kbswing", "Kettlebell swings", 9.8, "reps", 2],
    ["Bodyweight", "pushup", "Push-ups", 8, "reps", 3], ["Bodyweight", "pullup", "Pull-ups", 8, "reps", 4], ["Bodyweight", "squat", "Squats, bodyweight", 8, "reps", 3],
    ["Bodyweight", "lunge", "Lunges", 7, "reps", 3], ["Bodyweight", "situp", "Sit-ups", 5, "reps", 3], ["Bodyweight", "crunch", "Crunches", 5, "reps", 2.5],
    ["Bodyweight", "plank", "Plank", 3.3], ["Bodyweight", "burpee", "Burpees", 12, "reps", 4], ["Bodyweight", "jj", "Jumping jacks", 8, "reps", 1.2],
    ["Bodyweight", "mc", "Mountain climbers", 8, "reps", 0.7], ["Bodyweight", "legraise", "Leg raises", 5, "reps", 3], ["Bodyweight", "dips", "Dips", 7, "reps", 3.5],
    ["Bodyweight", "glute", "Glute bridges", 4, "reps", 3], ["Bodyweight", "box", "Box jumps", 8, "reps", 3], ["Bodyweight", "wallsit", "Wall sit", 3.5],
    ["HIIT & circuits", "hiit", "HIIT", 8], ["HIIT & circuits", "tabata", "Tabata", 9], ["HIIT & circuits", "crossfit", "CrossFit", 8],
    ["HIIT & circuits", "circuit", "Circuit training", 8], ["HIIT & circuits", "bootcamp", "Boot camp", 8], ["HIIT & circuits", "plyo", "Plyometrics", 8], ["HIIT & circuits", "calisthenics", "Calisthenics", 6],
    ["Sports", "badminton", "Badminton", 5.5], ["Sports", "tennis", "Tennis", 7.3], ["Sports", "tabletennis", "Table tennis", 4], ["Sports", "squash", "Squash", 12],
    ["Sports", "cricket", "Cricket", 4.8], ["Sports", "football", "Football / soccer", 8], ["Sports", "basketball", "Basketball", 6.5], ["Sports", "volleyball", "Volleyball", 4],
    ["Sports", "hockey", "Hockey", 8], ["Sports", "kabaddi", "Kabaddi", 7], ["Sports", "khokho", "Kho-kho", 7], ["Sports", "boxing", "Boxing / bag work", 7.8],
    ["Sports", "martial", "Martial arts", 10], ["Sports", "wrestling", "Wrestling", 6], ["Sports", "golf", "Golf, walking", 4.3], ["Sports", "skating", "Skating / rollerblading", 7],
    ["Sports", "climbing", "Rock climbing", 8], ["Sports", "frisbee", "Frisbee", 3],
    ["Water", "swim", "Swimming, easy", 6, "laps", 35], ["Water", "swimfast", "Swimming, hard", 9.8, "laps", 25], ["Water", "aqua", "Water aerobics", 5.5], ["Water", "kayak", "Kayaking", 5],
    ["Mind & body", "yoga", "Yoga", 2.5], ["Mind & body", "poweryoga", "Power yoga", 4], ["Mind & body", "surya", "Surya namaskar", 5, "rounds", 60],
    ["Mind & body", "pilates", "Pilates", 3], ["Mind & body", "stretch", "Stretching", 2.3], ["Mind & body", "taichi", "Tai chi", 3],
    ["Dance & classes", "zumba", "Zumba", 6.5], ["Dance & classes", "aerobics", "Aerobics", 6.5], ["Dance & classes", "stepaerobics", "Step aerobics", 8.5],
    ["Dance & classes", "dance", "Dance, general", 5], ["Dance & classes", "bollywood", "Bollywood dance", 5.5], ["Dance & classes", "garba", "Garba / bhangra", 6],
    ["Home & outdoors", "chores", "House cleaning", 3.3], ["Home & outdoors", "gardening", "Gardening", 3.8], ["Home & outdoors", "dogwalk", "Walking the dog", 3.5],
    ["Home & outdoors", "kids", "Playing with kids", 4], ["Home & outdoors", "heavy", "Carrying or moving loads", 6], ["Home & outdoors", "commute", "Cycling to work", 6.8],
    ["Home & outdoors", "other", "Other workout", 5],
  ];
  const ACTIVITIES = ACT_ROWS.map((r) => ({ cat: r[0], id: r[1], name: r[2], met: r[3], unit: r[4] || null, sec: r[5] || null }));
  const ACT_BY_ID = {}; ACTIVITIES.forEach((a) => { ACT_BY_ID[a.id] = a; });
  const INTENSITY = { easy: { label: "Easy", k: 0.8 }, moderate: { label: "Moderate", k: 1 }, hard: { label: "Hard", k: 1.25 } };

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
  /* Calories and minutes for one logged workout.
     o: { mode: "min" | "count", min, count, intensity }. Counts convert to minutes at a steady pace. */
  function workoutCalc(act, kg, o) {
    if (o.mode === "count" && act.unit) {
      const count = Math.max(0, o.count || 0), minutes = Math.max(count ? 1 : 0, Math.round((count * act.sec) / 60));
      return { min: minutes, kcal: Math.round(activityKcal(act.met, kg, (count * act.sec) / 60)), count };
    }
    const k = (INTENSITY[o.intensity] || INTENSITY.moderate).k, minutes = Math.max(0, o.min || 0);
    return { min: minutes, kcal: Math.round(activityKcal(act.met, kg, minutes) * k), count: 0 };
  }
  function kcalPerStep(kg) { return 0.0005 * kg; }
  function stepsBaseline(activity) { return (ACTIVITY[activity] || ACTIVITY.light).steps; }

  /* Ways to burn `kcal` extra calories: minutes, steps and rep counts. */
  function burnOptions(kcal, kg) {
    const k = Math.max(0, kcal);
    const minsFor = (id) => Math.ceil(k / ((ACT_BY_ID[id].met - 1) * kg / 60));
    const repsFor = (id) => { const a = ACT_BY_ID[id]; return Math.ceil(k / ((a.met - 1) * kg * a.sec / 3600)); };
    const steps = Math.ceil(k / kcalPerStep(kg) / 100) * 100;
    return [
      { id: "steps", label: "Extra steps", value: steps, unit: "steps", extra: round(steps * 0.00075, 1) + " km" },
      { id: "brisk", label: "Brisk walk", value: minsFor("brisk"), unit: "min" },
      { id: "jog", label: "Jogging", value: minsFor("jog"), unit: "min" },
      { id: "cycle", label: "Cycling", value: minsFor("cycle"), unit: "min" },
      { id: "skip", label: "Skipping rope", value: minsFor("skip"), unit: "min" },
      { id: "swim", label: "Swimming", value: minsFor("swim"), unit: "min" },
      { id: "burpee", label: "Burpees", value: repsFor("burpee"), unit: "reps" },
      { id: "pushup", label: "Push-ups", value: repsFor("pushup"), unit: "reps" },
      { id: "surya", label: "Surya namaskar", value: repsFor("surya"), unit: "rounds" },
    ];
  }

  // ---- safety checks ----
  const bmi = (kg, cm) => kg / Math.pow(cm / 100, 2);
  const minGoalKg = (cm) => Math.ceil(18.5 * Math.pow(cm / 100, 2) * 10) / 10; // lowest weight with a healthy BMI
  /* Problems that stop a plan from being built. fmt formats a kg value for display. */
  function goalProblems(p, fmt) {
    const errs = [], min = minGoalKg(p.heightCm), losing = p.goalKg < p.weightKg - 0.05;
    if (losing && p.goalKg < min) errs.push("A goal of " + fmt(p.goalKg) + " would give a BMI of " + bmi(p.goalKg, p.heightCm).toFixed(1) + ", which is underweight (below 18.5). For your height, choose a goal of at least " + fmt(min) + ".");
    if (losing && p.age < 18) errs.push("For anyone under 18 this app only builds maintenance or weight-gain plans. Please talk to a doctor or dietitian about weight loss.");
    return errs;
  }

  // ---- calendar day change: keep viewing "today" when midnight passes ----
  function rolloverDate(viewing, lastToday, now) { return viewing === lastToday ? now : viewing; }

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
    // drinks: water is volume only, tea / coffee / juice add calories, macros and caffeine
    const drinks = (data.drinks || []).filter((x) => x.date === date);
    let water = 0, other = 0, caffeine = 0, drinkKcal = 0;
    for (const d of drinks) {
      t.kcal += d.kcal; t.p += d.p; t.c += d.c; t.f += d.f; drinkKcal += d.kcal; caffeine += d.caf || 0;
      if (d.kind === "water") water += d.ml; else other += d.ml;
    }
    const countOther = !!(data.profile && data.profile.countOtherFluids);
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
      date, foods, drinks, drinkKcal, waterMl: water, otherMl: other, fluidMl: water + (countOther ? other : 0), caffeine, waterGoal: waterGoalMl(data), logged: foods.length > 0 || drinks.some((d) => d.kcal > 0), eaten: t.kcal, p: t.p, c: t.c, f: t.f, actMin, actKcal, steps, stepKcal, burned,
      target, planned, extra, budget, left: budget - t.kcal, over: Math.max(0, t.kcal - budget), kg,
      weight: data.weights[date] != null ? data.weights[date] : null,
    };
  }

  // Daily water goal: about 35 ml per kg of body weight, rounded to 250 ml, unless the user set one.
  function waterGoalMl(data) {
    if (data.profile && data.profile.waterGoalMl) return data.profile.waterGoalMl;
    return clamp(Math.round((35 * latestWeightKg(data)) / 250) * 250, 1500, 4500);
  }
  function latestWeightKg(data, upTo) {
    let best = null;
    for (const d of Object.keys(data.weights)) if ((!upTo || d <= upTo) && (best === null || d > best)) best = d;
    if (best) return data.weights[best];
    return data.profile ? data.profile.startWeightKg : 70;
  }

  const api = {
    KCAL_PER_KG, ACTIVITY, ACTIVITIES, ACT_CATS, ACT_BY_ID, INTENSITY, workoutCalc, clamp, round, kgToLb, lbToKg,
    iso, parseISO, todayISO, addDays, daysBetween, rangeDays,
    bmr, makePlan, plannedWeight, activityKcal, kcalPerStep, stepsBaseline, burnOptions,
    sumFoods, daySummary, latestWeightKg, waterGoalMl, bmi, minGoalKg, goalProblems, rolloverDate,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FT = Object.assign(root.FT || {}, api);
})(typeof self !== "undefined" ? self : this);
