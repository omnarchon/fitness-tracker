/* Build-my-body feature: physiques, goal weight, calorie and macro plan for a surplus, weekly training programs and a daily meal plan.
   Pure functions; the screens live in app.js. Needs calc.js and foods.js. */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const Calc = isNode ? require("./calc.js") : root.FT;
  const Foods = isNode ? require("./foods.js") : root.FT;

  // ---------- physiques ----------
  // ffmi = fat-free mass per height squared, bf = body fat share. Together they give a goal weight for any height.
  const PHYSIQUES = [
    // where a person can be today (start only): heavier builds, for men
    { key: "veryheavy", label: { male: "Very heavy", female: "Very heavy" }, ffmi: { male: 23, female: 19 }, bf: { male: 0.42, female: 0.48 }, start: true, days: 0, level: 0, blurb: "A lot of extra weight." },
    { key: "heavy", label: { male: "Heavy", female: "Heavy" }, ffmi: { male: 21.5, female: 18 }, bf: { male: 0.36, female: 0.42 }, start: true, days: 0, level: 0, blurb: "Clearly above a healthy weight." },
    { key: "overweight", label: { male: "Overweight", female: "Overweight" }, ffmi: { male: 20, female: 17 }, bf: { male: 0.3, female: 0.36 }, start: true, days: 0, level: 0, blurb: "Some extra weight around the middle." },
    { key: "average", label: { male: "Average", female: "Average" }, ffmi: { male: 18.5, female: 15.5 }, bf: { male: 0.22, female: 0.3 }, start: true, days: 0, level: 0, blurb: "An ordinary build with a soft belly." },
    { key: "skinny", label: { male: "Skinny", female: "Skinny" }, ffmi: { male: 15.5, female: 13.5 }, bf: { male: 0.1, female: 0.18 }, start: true, days: 0, level: 0, blurb: "Very thin, with little muscle." },
    { key: "slim", label: { male: "Slim", female: "Slim" }, ffmi: { male: 17.5, female: 14.5 }, bf: { male: 0.14, female: 0.24 }, start: true, days: 0, level: 1, blurb: "Light frame, little muscle yet." },
    { key: "lean", label: { male: "Lean", female: "Toned" }, ffmi: { male: 19, female: 15.5 }, bf: { male: 0.15, female: 0.24 }, days: 4, level: 2, blurb: "Slim and firm with light definition." },
    { key: "athletic", label: { male: "Athletic", female: "Athletic" }, ffmi: { male: 21, female: 17 }, bf: { male: 0.12, female: 0.21 }, days: 5, level: 3, blurb: "Visible shoulders, chest and abs." },
    { key: "muscular", label: { male: "Muscular", female: "Strong" }, ffmi: { male: 22.5, female: 18.5 }, bf: { male: 0.13, female: 0.21 }, days: 6, level: 4, blurb: "Big, full muscles and a strong build." },
    { key: "bodybuilder", label: { male: "Bodybuilder", female: "Bodybuilder" }, ffmi: { male: 24.5, female: 20 }, bf: { male: 0.14, female: 0.2 }, days: 6, level: 5, adv: true, blurb: "Maximum size. An advanced goal that takes years." },
  ];
  const byKey = (k) => PHYSIQUES.find((p) => p.key === k) || null;
  const sexKey = (s) => (s === "female" ? "female" : "male");
  const label = (key, sex) => { const p = byKey(key); return p ? p.label[sexKey(sex)] : key; };
  const TARGETS = PHYSIQUES.filter((p) => !p.start);
  /* Targets offered to someone: the two biggest are held back under 18. */
  const targetsFor = (age) => TARGETS.filter((p) => !(age < 18 && p.level >= 4));
  /* Where a person probably is now, from height and weight. It is only a starting guess. */
  function guessFrom(sex, cm, kg) {
    const b = kg / Math.pow(cm / 100, 2);
    if (sex === "female") return b < 18.5 ? "skinny" : b < 20.5 ? "slim" : b < 23 ? "lean" : b < 26 ? "average" : b < 30 ? "overweight" : b < 35 ? "heavy" : "veryheavy";
    return b < 18.5 ? "skinny" : b < 21 ? "slim" : b < 23.5 ? "lean" : b < 27 ? "average" : b < 31 ? "overweight" : b < 36 ? "heavy" : "veryheavy";
  }
  /* The figures someone can pick as "how I look today", in two groups, for their sex. */
  function fromGroups() {
    return [{ title: "Slim to muscular", keys: ["skinny", "slim", "lean", "athletic", "muscular"] }, { title: "Carrying extra weight", keys: ["average", "overweight", "heavy", "veryheavy"] }];
  }

  function goalWeightKg(sex, heightCm, key) {
    const p = byKey(key), s = sexKey(sex), h = heightCm / 100;
    if (!p) return null;
    return Math.round(((p.ffmi[s] * h * h) / (1 - p.bf[s])) * 2) / 2;
  }
  /* Months to add `gain` kg naturally: about 1 kg a month at first, then slower. Women gain lean mass more slowly. */
  function monthsToGain(gainKg, sex) {
    const f = sexKey(sex) === "female" ? 0.7 : 1, fast = Math.min(8 * f, gainKg), slow = Math.max(0, gainKg - 8 * f);
    return Math.max(2, Math.ceil(fast / (1.0 * f) + slow / (0.6 * f)));
  }

  // ---------- training sessions ----------
  // Exercise rows: [activity id, sets, reps]. Reps can be text ("45 s"). Gym rows then home rows for each session.
  const SESSIONS = {
    fullA: { name: "Full body A", focus: "Whole body, steady and simple", min: 50, gym: ["fullbody", [["gobletsquat", 3, "10"], ["dbbench", 3, "10"], ["onearmrow", 3, "10"], ["press", 3, "10"], ["rdl", 3, "10"], ["plank", 3, "30 s"]]], home: ["calisthenics", [["squat", 3, "15"], ["pushup", 3, "10"], ["tablerow", 3, "12"], ["reverselunge", 3, "10"], ["glute", 3, "15"], ["plank", 3, "30 s"]]] },
    fullB: { name: "Full body B", focus: "Whole body, different lifts", min: 50, gym: ["fullbody", [["legpress", 3, "12"], ["pulldown", 3, "10"], ["incdbpress", 3, "10"], ["lateralraise", 3, "12"], ["hipthrust", 3, "10"], ["hangknee", 3, "12"]]], home: ["calisthenics", [["backpacksquat", 3, "12"], ["pikepushup", 3, "8"], ["superman", 3, "12"], ["stepup", 3, "10"], ["chairdip", 3, "10"], ["bicyclecrunch", 3, "20"]]] },
    push: { name: "Push day", focus: "Chest, shoulders, triceps", min: 55, gym: ["pushday", [["bench", 4, "8"], ["incdbpress", 3, "10"], ["press", 3, "10"], ["lateralraise", 3, "15"], ["tripushdown", 3, "12"], ["plank", 3, "45 s"]]], home: ["calisthenics", [["pushup", 4, "12"], ["pikepushup", 3, "8"], ["diamondpushup", 3, "10"], ["chairdip", 3, "12"], ["inclinepushup", 3, "12"], ["plank", 3, "45 s"]]] },
    pull: { name: "Pull day", focus: "Back and biceps", min: 55, gym: ["pullday", [["pullup", 4, "6-8"], ["rows", 4, "8"], ["seatedrow", 3, "10"], ["facepull", 3, "15"], ["barbellcurl", 3, "10"], ["hammer", 3, "12"]]], home: ["calisthenics", [["tablerow", 4, "10"], ["towelrow", 3, "12"], ["superman", 3, "15"], ["reversesnow", 3, "12"], ["bottlecurl", 3, "15"], ["pullapart", 3, "15"]]] },
    legs: { name: "Leg day", focus: "Quads, hamstrings, calves", min: 60, gym: ["legday", [["backsquat", 4, "8"], ["rdl", 3, "10"], ["legpress", 3, "12"], ["legcurl", 3, "12"], ["standcalf", 4, "15"], ["hangknee", 3, "12"]]], home: ["homecircuit", [["squat", 4, "20"], ["reverselunge", 3, "12"], ["splitsquat", 3, "10"], ["singlebridge", 3, "12"], ["calfraise", 4, "20"], ["wallsit", 3, "45 s"]]] },
    upper: { name: "Upper body", focus: "Chest, back, shoulders, arms", min: 55, gym: ["strength", [["dbbench", 3, "10"], ["onearmrow", 3, "10"], ["arnold", 3, "10"], ["pulldown", 3, "12"], ["cablecurl", 2, "12"], ["tripushdown", 2, "12"]]], home: ["calisthenics", [["pushup", 3, "15"], ["tablerow", 3, "12"], ["pikepushup", 3, "8"], ["chairdip", 3, "12"], ["bottlecurl", 3, "15"], ["scapsqueeze", 3, "15"]]] },
    lower: { name: "Lower body", focus: "Legs and glutes", min: 55, gym: ["legday", [["gobletsquat", 3, "10"], ["walkinglunge", 3, "12"], ["hipthrust", 4, "10"], ["legext", 3, "12"], ["stiffdl", 3, "10"], ["seatedcalf", 3, "15"], ["abwheel", 3, "10"]]], home: ["homecircuit", [["backpacksquat", 4, "15"], ["sidelunge", 3, "12"], ["stepup", 3, "12"], ["glute", 4, "15"], ["curtsy", 3, "12"], ["calfraise", 3, "20"]]] },
    arms: { name: "Arms and core", focus: "Biceps, triceps, abs", min: 45, gym: ["armday", [["barbellcurl", 4, "10"], ["skull", 4, "10"], ["hammer", 3, "12"], ["ohtriceps", 3, "12"], ["preacher", 3, "12"], ["cablecrunch", 3, "15"]]], home: ["calisthenics", [["diamondpushup", 3, "10"], ["chairdip", 3, "15"], ["bottlecurl", 4, "15"], ["bottlepress", 3, "15"], ["tricepspushup", 3, "10"], ["bicyclecrunch", 3, "20"]]] },
    shoulders: { name: "Shoulders and traps", focus: "Shoulders, upper back", min: 45, gym: ["shoulday", [["arnold", 4, "10"], ["lateralraise", 4, "15"], ["reardelt", 3, "15"], ["shrugs", 4, "12"], ["facepull", 3, "15"]]], home: ["calisthenics", [["pikepushup", 4, "8"], ["bottlepress", 4, "15"], ["reversesnow", 3, "12"], ["plankshoulder", 3, "20"], ["armcircle", 3, "20"]]] },
    chest: { name: "Chest and triceps", focus: "Chest, triceps", min: 55, gym: ["chesttri", [["bench", 4, "8"], ["inclinebench", 4, "8"], ["dbfly", 3, "12"], ["cablefly", 3, "12"], ["dips", 3, "10"], ["tripushdown", 3, "12"]]], home: ["calisthenics", [["pushup", 4, "15"], ["declinepushup", 3, "10"], ["archerpushup", 3, "6"], ["diamondpushup", 3, "10"], ["chairdip", 3, "12"]]] },
    back: { name: "Back and biceps", focus: "Back, biceps", min: 55, gym: ["backbi", [["deadlift", 3, "5"], ["pullup", 4, "8"], ["rows", 4, "8"], ["seatedrow", 3, "10"], ["straightarm", 3, "12"], ["barbellcurl", 3, "10"]]], home: ["calisthenics", [["tablerow", 4, "12"], ["towelrow", 3, "12"], ["superman", 3, "15"], ["ytw", 3, "10"], ["bottlecurl", 3, "15"]]] },
    glutes: { name: "Glutes and legs", focus: "Glutes, hamstrings", min: 55, gym: ["legday", [["hipthrust", 4, "10"], ["rdl", 3, "10"], ["dbsplit", 3, "10"], ["cablekick", 3, "12"], ["hipabductm", 3, "15"], ["legcurl", 3, "12"]]], home: ["homecircuit", [["glute", 4, "15"], ["singlebridge", 3, "12"], ["donkeykick", 3, "15"], ["hydrant", 3, "15"], ["sumosquat", 3, "15"], ["sidelegraise", 3, "15"]]] },
    cardio: { name: "Cardio", focus: "Steady cardio, 40 minutes", min: 40, kind: "cardio", gym: ["brisk", [["brisk", 1, "40 min"]]], home: ["brisk", [["brisk", 1, "40 min"]]] },
    hiit: { name: "HIIT and core", focus: "Short, hard intervals and abs", min: 25, kind: "cardio", gym: ["hiit", [["squatthrust", 3, "10"], ["mc", 3, "30"], ["jumpsquat", 3, "12"], ["plankjack", 3, "20"], ["hollow", 3, "30 s"]]], home: ["hiit", [["squatthrust", 3, "10"], ["mc", 3, "30"], ["jumpsquat", 3, "12"], ["plankjack", 3, "20"], ["hollow", 3, "30 s"]]] },
    walk: { name: "Active rest", focus: "Easy walk and stretching", min: 30, kind: "rest", gym: ["brisk", [["brisk", 1, "30 min"], ["catcow", 2, "10"]]], home: ["brisk", [["brisk", 1, "30 min"], ["catcow", 2, "10"]]] },
    yoga: { name: "Yoga and recovery", focus: "Mobility, breathing, recovery", min: 30, kind: "rest", gym: ["yoga", [["surya", 1, "6 rounds"], ["warrior", 1, "5 min"], ["downdog", 1, "3 min"], ["childpose", 1, "3 min"], ["pranayama", 1, "5 min"]]], home: ["yoga", [["surya", 1, "6 rounds"], ["warrior", 1, "5 min"], ["downdog", 1, "3 min"], ["childpose", 1, "3 min"], ["pranayama", 1, "5 min"]]] },
    rest: { name: "Rest day", focus: "Let your muscles grow", min: 0, kind: "off", gym: [null, []], home: [null, []] },
  };
  // Monday to Sunday for each target
  const SCHEDULE = {
    lean: ["fullA", "cardio", "rest", "fullB", "hiit", "walk", "rest"],
    athletic: ["push", "pull", "legs", "rest", "upper", "lower", "yoga"],
    muscular: ["push", "pull", "legs", "upper", "lower", "arms", "yoga"],
    bodybuilder: ["chest", "back", "legs", "shoulders", "arms", "lower", "yoga"],
  };
  const FEMALE_SWAP = { athletic: { 4: "glutes" }, muscular: { 3: "glutes" }, bodybuilder: { 3: "glutes", 5: "legs" }, lean: { 4: "glutes" } };

  const act = (id) => Calc.ACT_BY_ID[id];
  /* The 7-day program for a target, where you train ("gym" or "home") and sex. Bigger targets add a set to the first lifts. */
  function program(key, where, sex) {
    const sched = (SCHEDULE[key] || SCHEDULE.athletic).slice(), swap = sexKey(sex) === "female" ? FEMALE_SWAP[key] || {} : {};
    Object.keys(swap).forEach((i) => { sched[i] = swap[i]; });
    const venue = where === "home" ? "home" : "gym", extra = key === "bodybuilder" ? 3 : key === "muscular" ? 2 : 0;
    const days = sched.map((id, dow) => {
      const s = SESSIONS[id], v = s[venue], kind = s.kind || (id === "rest" ? "off" : "strength");
      const items = v[1].map((r, i) => ({ aid: r[0], name: act(r[0]).name, sets: r[1] + (kind === "strength" && i < extra && r[1] >= 3 ? 1 : 0), reps: r[2] }));
      const min = s.min ? s.min + (kind === "strength" && extra ? 5 * Math.min(2, extra - 1) : 0) : 0;
      return { dow, id, name: s.name, focus: s.focus, kind, min, aid: v[0], items };
    });
    return { key, where: venue, days, trainDays: days.filter((d) => d.kind === "strength" || d.kind === "cardio").length, weeklyMin: days.reduce((a, d) => a + d.min, 0) };
  }
  /* Average daily minutes and net calories a program adds, for someone of weight kg. */
  function programLoad(prog, kg) {
    let kcal = 0, min = 0;
    for (const d of prog.days) if (d.min && d.aid) { min += d.min; kcal += Calc.activityKcal(act(d.aid).met, kg, d.min); }
    return { minPerDay: min / 7, kcalPerDay: kcal / 7, ratePerMin: min ? kcal / min : 0 };
  }
  const dowOf = (iso) => (Calc.parseISO(iso).getDay() + 6) % 7;
  const dayOf = (prog, iso) => prog.days[dowOf(iso)];

  // ---------- plan ----------
  /* f: { sex, age, heightCm, weightKg, activity, to, where } -> calories, macros, timeline and program stats. */
  function plan(f) {
    const ph = byKey(f.to) || byKey("athletic"), goal = goalWeightKg(f.sex, f.heightCm, ph.key), diff = goal - f.weightKg;
    const mode = diff > 1 ? "gain" : diff < -1.5 ? "cut" : "recomp";
    const prog = program(ph.key, f.where, f.sex), load = programLoad(prog, f.weightKg);
    let goalKg = goal, days;
    if (mode === "gain") days = Math.round(monthsToGain(diff, f.sex) * 30.4);
    else if (mode === "cut") days = Math.max(28, Math.ceil((-diff / (0.005 * f.weightKg)) * 7));
    else { goalKg = Math.round(f.weightKg * 2) / 2; days = 90; }
    const base = Calc.makePlan({ sex: f.sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goalKg, days, activity: f.activity || "light", exerciseMin: load.minPerDay, workoutRate: load.ratePerMin });
    const perKg = mode === "cut" ? 2.2 : mode === "gain" ? 1.9 : 2.0, tune = f.tune || 0, kcal = Math.round((base.kcal + tune) / 10) * 10;
    const protein = Math.round(Math.min(perKg * f.weightKg, (0.35 * kcal) / 4));
    let fat = Math.round(Math.max((0.25 * kcal) / 9, 0.7 * f.weightKg)), carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
    if (carbs < 100) { carbs = 100; fat = Math.round((kcal - protein * 4 - carbs * 4) / 9); }
    const notes = [];
    if (ph.adv) notes.push("Bodybuilder is an advanced goal. Natural training takes several years to get close, and the plan only asks for a steady pace.");
    if (mode === "cut") notes.push("You weigh more than this physique would. The plan loses fat first at a safe pace, then builds.");
    if (mode === "recomp") notes.push("You are close to this physique's weight, so the plan eats at about maintenance and builds muscle slowly.");
    if (base.floored) notes.push("Calories are held at a minimum. Going lower is not recommended without a doctor.");
    const out = Object.assign({}, base, { kcal, protein, fat, carbs, deficit: Math.round(base.tdee - kcal), weeklyKg: Calc.round(((base.tdee - kcal) * 7) / 7700, 2) });
    out.tune = tune;
    out.mode = "build"; out.buildMode = mode; out.to = ph.key; out.goalKg = goalKg; out.days = days; out.months = Math.max(1, Math.round(days / 30.4));
    out.surplus = Math.round(kcal - base.tdee); out.maintenance = Math.round(base.tdee);
    out.program = { trainDays: prog.trainDays, weeklyMin: prog.weeklyMin, kcalPerDay: Math.round(load.kcalPerDay) };
    out.workout = { minutes: Math.round(load.minPerDay), rate: load.ratePerMin, kcal: base.workoutKcal, short: false, prefs: Array.from(new Set(prog.days.filter((d) => d.aid).map((d) => d.aid))) };
    out.notes = notes;
    out.milestones = [0.25, 0.5, 0.75, 1].map((t) => ({ t, month: Math.max(1, Math.round((days * t) / 30.4)), kg: Math.round((f.weightKg + (goalKg - f.weightKg) * t) * 2) / 2 }));
    return out;
  }
  /* Weekly check-in for a build plan: nudge calories by 150 when the scale is off the planned pace for a while.
     weights: {date: kg}; returns { delta, weeklyKg, wanted, note } with delta of -150, 0 or 150. */
  function adjust(pl, weights, today) {
    const ds = Object.keys(weights).filter((d) => d <= today && Calc.daysBetween(d, today) <= 21).sort();
    if (ds.length < 3 || Calc.daysBetween(ds[0], ds[ds.length - 1]) < 10) return { delta: 0, weeklyKg: null, wanted: null, note: "Weigh in a few times over two weeks and the app can tune your calories." };
    const first = ds.slice(0, 2).reduce((a, d) => a + weights[d], 0) / 2, last = ds.slice(-2).reduce((a, d) => a + weights[d], 0) / 2;
    const span = Calc.daysBetween(ds[0], ds[ds.length - 1]) / 7, weeklyKg = (last - first) / Math.max(1, span - 0.5);
    const wanted = pl.buildMode === "cut" ? -0.005 * last : pl.buildMode === "gain" ? Math.max(0.05, ((pl.goalKg - weights[ds[0]]) / Math.max(1, pl.days || pl.months * 30.4 || 180)) * 7) : 0;
    let delta = 0, note = "You are on pace. Keep eating the same.";
    if (pl.buildMode === "gain") {
      if (weeklyKg < wanted * 0.4) { delta = 150; note = "You are gaining slower than planned, so eat 150 kcal more."; }
      else if (weeklyKg > Math.max(wanted * 1.8, 0.45)) { delta = -150; note = "You are gaining faster than muscle grows, so eat 150 kcal less."; }
    } else if (pl.buildMode === "cut") {
      if (weeklyKg > wanted * 0.4) { delta = -150; note = "Weight is not dropping as planned, so eat 150 kcal less."; }
      else if (weeklyKg < wanted * 1.8) { delta = 150; note = "Weight is dropping too fast, so eat 150 kcal more."; }
    } else if (Math.abs(weeklyKg) > 0.25) { delta = weeklyKg > 0 ? -150 : 150; note = weeklyKg > 0 ? "Weight is creeping up, so eat 150 kcal less." : "Weight is dropping, so eat 150 kcal more."; }
    return { delta, weeklyKg: Calc.round(weeklyKg, 2), wanted: Calc.round(wanted, 2), note };
  }

  // ---------- meal plan ----------
  const DIETS = [["veg", "Veg"], ["egg", "Egg + veg"], ["nonveg", "Non-veg"], ["vegan", "Vegan"]];
  const R = "Roti / chapati, plain", CUR = "Curd / dahi, full fat", DAL = "Dal, plain (toor / moong)", SAL = "Mixed vegetable salad", STV = "Steamed mixed vegetables", WR = "White rice, cooked";
  // slot -> diet -> combos of [food name, servings]. Vegan combos are allowed for everyone, veg for veg, egg and non-veg, and so on.
  const SLOTS = [["Breakfast", 0.25], ["Mid-morning", 0.12], ["Lunch", 0.3], ["Evening", 0.11], ["Dinner", 0.22]];
  const COMBOS = {
    Breakfast: {
      vegan: [[["Poha", 1.5], ["Peanuts, roasted", 1], ["Banana", 1]], [["Besan chilla", 3], ["Banana", 1], ["Almonds", 1]], [["Vegetable oats upma", 1.5], ["Almonds", 1]], [["Tofu bhurji", 1], [R, 2], ["Banana", 1]], [["Sattu chilla", 3], ["Banana", 1], ["Peanuts, roasted", 1]]],
      veg: [[["Paneer bhurji, low oil", 1], [R, 2], ["Banana", 1]], [["Protein pancakes", 2], [CUR, 1], ["Banana", 1]], [["Paneer bhurji", 1], [R, 2], ["Banana", 1]], [["Oats porridge with milk", 1.5], ["Almonds", 1], ["Banana", 1]], [["Paneer paratha", 1], [CUR, 1]], [["Idli sambar (3 idli with sambar)", 1.5], [CUR, 1]], [["Moong dal chilla", 3], [CUR, 1], ["Banana", 1]]],
      egg: [[["Egg bhurji (2 eggs)", 1], [R, 2], ["Banana", 1]], [["Omelette (2 eggs)", 1], ["Bread, brown / whole wheat", 2], ["Banana", 1]], [["Egg, boiled", 3], ["Poha", 1]], [["Egg bhurji, high protein (3 eggs, 2 whites)", 1], [R, 2], ["Banana", 1]], [["Egg and paneer bhurji", 1], [R, 2]]],
      nonveg: [[["Keema paratha", 1], [CUR, 1]], [["Chicken sausage", 2], ["Egg bhurji (2 eggs)", 1], ["Bread, brown / whole wheat", 2]], [["Grilled chicken sandwich", 1], ["Banana", 1]], [["Egg bhurji, high protein (3 eggs, 2 whites)", 1], ["Chicken sausage", 2], [R, 1]], [["Chicken bhurji with roti (2)", 1], ["Banana", 1]], [["Mutton kheema pav (Irani style)", 1]], [["Karandi omelette (Chennai)", 1], ["Chicken sausage", 2], [R, 2]], [["Chicken tikka wrap", 1], ["Banana", 1]], [["Keema dosa", 1], [CUR, 1]], [["Egg masala with idli (2)", 1], ["Chicken sausage", 2]], [["Chicken stew with appam (2)", 1]], [["Egg and chicken wrap", 1], ["Banana", 1]], [["Chicken oats porridge (savoury)", 1], ["Egg, boiled", 2]], [["Egg bhurji with paratha", 1], ["Chicken sausage", 2]]],
    },
    "Mid-morning": {
      vegan: [[["Roasted chana", 1], ["Banana", 1], ["Almonds", 1]], [["Peanuts, roasted", 1], ["Dates", 1], ["Apple", 1]], [["Sprouts salad (moong)", 1], ["Banana", 1]], [["Roasted chana dal, salted", 1], ["Peanuts, roasted", 1], ["Banana", 1]]],
      veg: [[["Whey protein", 1], ["Milk, toned", 1], ["Banana", 1]], [[CUR, 1], ["Roasted chana", 1], ["Almonds", 1]], [["Milk, toned", 1], ["Banana", 1], ["Peanut butter", 1]], [["Whey protein", 1], ["Banana", 1]]],
      egg: [[["Egg, boiled", 3], ["Banana", 1]], [["Egg white omelette (3 whites)", 1], ["Apple", 1], ["Almonds", 1]], [["Egg, boiled", 2], ["Milk, toned", 1], ["Banana", 1]], [["Masala boiled eggs (2)", 1], ["Almonds", 1]], [["Egg white chaat", 1], ["Apple", 1]], [["Boiled egg and sprouts bowl", 1], ["Banana", 1]], [["Egg muffins (mini omelette cups)", 1], ["Apple", 1]], [["Egg white muffins", 1], ["Banana", 1]], [["Egg white bites", 1], ["Almonds", 1]], [["Egg tikka skewers", 1], ["Apple", 1]]],
      nonveg: [[["Chicken tikka", 1.5], ["Banana", 1]], [["Chicken salad (grilled, vegetables)", 1], ["Banana", 1]], [["Chicken soup, thick (desi)", 1], ["Egg, boiled", 2], ["Almonds", 1]], [["Boiled egg and sprouts bowl", 1], ["Banana", 1]], [["Masala boiled eggs (2)", 1], ["Banana", 1]], [["Egg white chaat", 1], ["Almonds", 1]], [["Tuna chaat", 1], ["Banana", 1]], [["Chicken tikka bites (low oil)", 1], ["Almonds", 1]], [["Egg muffins (mini omelette cups)", 1], ["Banana", 1]], [["Masala chicken jerky", 1], ["Banana", 1]], [["Baked chicken meatballs", 1], ["Almonds", 1]], [["Chicken kebab wrap (whole wheat)", 1]], [["Chicken ginger garlic soup", 1], ["Egg, boiled", 2]], [["Egg pepper soup", 1], ["Egg, boiled", 2]]],
    },
    Lunch: {
      vegan: [[[WR, 2], ["Rajma masala", 1], [DAL, 1], [SAL, 1]], [[R, 3], ["Chole / chana masala", 1], ["Kachumber salad", 1]], [[WR, 2], ["Soya chunks curry", 1], [DAL, 1]], [["Brown rice, cooked", 2], ["Tofu curry", 1], [STV, 1]]],
      veg: [[[R, 3], ["Soya chunks curry", 1], ["Dal tadka", 1], [CUR, 1]], [[R, 2], ["Paneer tikka", 1], ["Dal tadka", 1], [SAL, 1]], [[R, 3], ["Palak paneer", 1], ["Dal tadka", 1], [CUR, 1]], [[WR, 2], ["Rajma masala", 1], [CUR, 1], [SAL, 1]], [[R, 3], ["Chole / chana masala", 1], [CUR, 1]]],
      egg: [[[R, 3], ["Egg curry (2 eggs)", 1], ["Dal tadka", 1]], [[R, 2], ["Egg bhurji, high protein (3 eggs, 2 whites)", 1], ["Dal tadka", 1], [SAL, 1]], [[WR, 2], ["Egg curry (2 eggs)", 1], [DAL, 1], [SAL, 1]], [[R, 3], ["Egg bhurji (2 eggs)", 1], ["Dal tadka", 1]]],
      nonveg: [[[WR, 2], ["Chicken curry", 1], [DAL, 1], ["Kachumber salad", 1]], [[R, 3], ["Chicken curry", 1], ["Mixed vegetable curry", 1]], [["Brown rice, cooked", 2], ["Chicken breast, grilled (100 g)", 1.5], [STV, 1]], [[WR, 2], ["Fish curry", 1], [DAL, 1]], [["Chicken biryani", 1], [SAL, 1]], [[R, 3], ["Mutton keema", 1], [SAL, 1]], [[WR, 2], ["Prawn masala", 1], [DAL, 1]], [[WR, 2], ["Chicken tikka masala", 1], [DAL, 1]], [["Macher jhol with rice", 1], [SAL, 1]], [["Chicken curry with jeera rice and salad", 1]], [["Kerala fish meal (rice, meen curry, thoran, fry)", 1]], [["Chettinad non-veg meal (rice, chicken curry, rasam)", 1]], [["Mutton rogan josh with rice", 1], [SAL, 1]], [["Chicken breast with 2 roti and sabzi (gym meal)", 1]], [["Fish curry with brown rice (light)", 1], [DAL, 1]], [["Grilled chicken with dal and rice", 1]], [["Goan chicken cafreal with rice", 1]], [["Bengali chicken thali", 1]], [["Andhra non-veg meal (rice, chicken kodi kura, pappu, rasam)", 1]], [["Mangalorean fish thali (kane fry, rice, solkadi)", 1]], [["Chicken curry, 2 roti and dal (home thali)", 1]], [["Kosha mangsho with rice", 1], [SAL, 1]], [["Chingri malaikari with rice", 1], [SAL, 1]], [["Thalassery chicken dum biryani", 1], [SAL, 1]], [["Punjabi non-veg thali (butter chicken, dal, roti, rice, salad)", 1]], [["Hyderabadi non-veg thali (biryani, mirchi ka salan, dalcha, raita)", 1]], [["Rajasthani non-veg thali (laal maas, bajra roti, rice)", 1]], [["Konkani fish thali (surmai fry, fish curry, rice, solkadi)", 1]], [["Goan prawn thali (prawn curry, fry, rice, solkadi)", 1]], [["Mangalorean chicken thali (ghee roast, neer dosa, rice)", 1]], [["Andhra fish thali (chepala pulusu, rice, fry, rasam)", 1]], [["Chettinad chicken thali (chicken kuzhambu, rice, rasam, poriyal)", 1]], [["Tamil fish meals (meen kuzhambu, rice, fish fry)", 1]], [["Kerala mutton meal (rice, mutton curry, thoran, pickle)", 1]], [["Malabar fish thali (rice, fish curry, fry, thoran)", 1]], [["Kerala prawn meal (rice, chemmeen curry, roast, thoran)", 1]], [["Bengali fish thali (rohu, dal, rice, vegetable)", 1]], [["Bengali prawn thali (chingri malaikari, rice, dal)", 1]], [["Assamese fish thali (masor tenga, rice, dal, khar)", 1]], [["Odia chicken thali (chicken kasa, rice, dalma)", 1]], [["Chicken curry, rice and dal (home meal)", 1]], [["Fish curry, rice and fry (home meal)", 1]], [["Prawn curry, rice and salad (home meal)", 1]], [["Chicken biryani combo (biryani, raita, salan)", 1]], [["Mutton curry with 2 millet roti (combo)", 1]], [["Goan chicken thali (xacuti, cafreal, rice)", 1]], [["Andhra chicken thali (kodi kura, rice, pappu, rasam)", 1]]],
    },
    Evening: {
      vegan: [[["Sprouts salad (moong)", 1], ["Banana", 1]], [["Makhana (fox nuts)", 1], ["Dates", 1]], [["Banana", 2], ["Peanut butter", 1]], [["Tofu tikka", 1], ["Banana", 1]]],
      veg: [[["Paneer tikka", 1], ["Banana", 1]], [["Sprouts and paneer bowl", 1], ["Banana", 1]], [["Whey protein", 1], ["Milk, toned", 1]], [["Peanut butter toast", 2], ["Banana", 1]], [["Protein bar", 1], ["Banana", 1]], [["Sprouts bhel", 1], ["Milk, toned", 1]]],
      egg: [[["Egg white omelette (3 whites)", 1], ["Bread, brown / whole wheat", 2]], [["Egg, boiled", 2], ["Banana", 1], ["Roasted chana", 1]], [["Egg sandwich", 1], ["Milk, toned", 1]], [["Masala boiled eggs (2)", 1], ["Banana", 1]], [["Tandoori egg", 1], ["Apple", 1]], [["Egg tikka", 1], ["Banana", 1]], [["Egg white chaat", 1], ["Banana", 1]], [["Egg kebab", 1], ["Roasted chana", 1]], [["Nargisi kebab", 1], ["Apple", 1]], [["Egg white cutlet", 1], ["Banana", 1]], [["Egg muffins (mini omelette cups)", 1], ["Banana", 1]], [["Egg white muffins", 1], ["Almonds", 1]], [["Egg bhurji cups", 1], ["Banana", 1]], [["Egg white roti roll", 1], ["Apple", 1]], [["Egg tikka skewers", 1], ["Banana", 1]], [["Egg white bites", 1], ["Banana", 1]], [["Boiled egg and sprouts chaat", 1]], [["Egg pepper fry", 1], ["Apple", 1]], [["Egg and tomato soup", 1], ["Roasted chana", 1]], [["Egg drop sweet corn soup", 1], ["Egg, boiled", 1]], [["Egg pepper soup", 1], ["Banana", 1]], [["Egg bhel", 1]], [["Egg tikka masala (dry)", 1], ["Banana", 1]], [["Egg salad cups", 1], ["Banana", 1]], [["Egg spinach muffins", 1], ["Banana", 1]], [["Indian devilled eggs", 1], ["Apple", 1]], [["Egg malai tikka", 1], ["Banana", 1]], [["Egg oats cutlet", 1], ["Banana", 1]], [["Egg stuffed capsicum", 1], ["Apple", 1]], [["Egg ghee roast", 1], ["Apple", 1]], [["Egg white bhurji cups", 1], ["Banana", 1]], [["Egg tikka lettuce wraps", 1], ["Banana", 1]], [["Egg roll-ups (omelette wraps)", 1], ["Apple", 1]], [["Egg white sandwich, multigrain", 1]], [["Egg stuffed kebab", 1], ["Banana", 1]], [["Egg white bhurji cups", 1], ["Almonds", 1]], [["Egg lasooni tikka", 1], ["Banana", 1]], [["Egg mint tikka", 1], ["Apple", 1]], [["Egg hariyali tikka", 1], ["Banana", 1]], [["Egg peri peri tikka", 1], ["Banana", 1]], [["Egg achari tikka", 1], ["Apple", 1]]],
      nonveg: [[["Tandoori chicken breast", 1], ["Banana", 1]], [["Chicken tikka", 1.5], ["Banana", 1]], [["Grilled chicken sandwich", 1]], [["Chicken sausage", 2], ["Egg, boiled", 1], ["Banana", 1]], [["Chicken tikka bites (low oil)", 1], ["Banana", 1]], [["Grilled chicken strips", 1], ["Banana", 1]], [["Masala boiled eggs (2)", 1], ["Roasted chana", 1]], [["Tandoori egg", 1], ["Apple", 1]], [["Egg white chaat", 1], ["Banana", 1]], [["Prawn skewers (grilled)", 1], ["Banana", 1]], [["Tuna chaat", 1], ["Apple", 1]], [["Chicken and vegetable skewers", 1], ["Banana", 1]], [["Tandoori fish with mint chutney", 1], ["Banana", 1]], [["Chicken seekh kebab", 1], ["Banana", 1]], [["Chicken chaat", 1], ["Banana", 1]], [["Egg tikka", 1], ["Banana", 1]], [["Egg and chicken sausage skewers", 1], ["Banana", 1]], [["Chicken tikka with mint chutney plate", 1]], [["Fish malai tikka", 1], ["Banana", 1]], [["Baked chicken meatballs", 1], ["Banana", 1]], [["Tandoori chicken leg", 1], ["Banana", 1]], [["Kali mirch chicken tikka", 1], ["Banana", 1]], [["Lemon herb chicken bites", 1], ["Banana", 1]], [["Peri peri chicken strips", 1], ["Banana", 1]], [["Tandoori prawn salad", 1], ["Apple", 1]], [["Fish tikka salad", 1]], [["Chicken tikka salad", 1]], [["Air-fried fish fry", 1], ["Banana", 1]], [["Chicken seekh kebab roll, whole wheat", 1]], [["Chicken kebab wrap (whole wheat)", 1]], [["Tuna tikki", 1], ["Banana", 1]], [["Masala chicken jerky", 1], ["Banana", 1]], [["Chicken hot and sour soup", 1], ["Egg, boiled", 2]], [["Chicken yakhni shorba", 1], ["Egg, boiled", 2]], [["Mutton marag (Hyderabadi soup)", 1], ["Banana", 1]], [["Tandoori chicken wings", 1], ["Banana", 1]], [["Chicken lemon pepper fry", 1], ["Apple", 1]], [["Fish hariyali tikka", 1], ["Banana", 1]], [["Fish pepper fry", 1], ["Banana", 1]], [["Mutton tikka", 1], ["Banana", 1]], [["Tandoori lamb chops", 1], ["Apple", 1]], [["Chicken tikka kebab bowl", 1]], [["Prawn salad (Indian spiced)", 1], ["Banana", 1]], [["Chicken cucumber roll-ups", 1], ["Banana", 1]], [["Tuna cucumber bites", 1], ["Banana", 1]], [["Chicken tikka burger", 1]], [["Tandoori chicken popcorn", 1], ["Banana", 1]], [["Egg tikka skewers", 1], ["Banana", 1]], [["Egg white bites", 1], ["Banana", 1]], [["Chicken noodle soup (Indo-Chinese)", 1], ["Egg, boiled", 2]], [["Lemon coriander chicken soup", 1], ["Chicken tikka bites (low oil)", 1]], [["Mutton keema soup", 1], ["Banana", 1]], [["Goan fish soup", 1], ["Egg, boiled", 2]], [["Indian spiced prawn soup", 1], ["Banana", 1]], [["Awadhi mutton shorba", 1], ["Egg, boiled", 2]], [["Chicken wonton soup", 1], ["Apple", 1]], [["Chicken bone broth (Indian masala)", 1], ["Egg, boiled", 2]], [["Aatukaal paya soup (Tamil goat trotters)", 1], ["Banana", 1]], [["Sizzling chicken tikka (sizzler)", 1]], [["Chicken bhel", 1]], [["Prawn chaat", 1], ["Apple", 1]], [["Tawa chicken tikka", 1], ["Banana", 1]], [["Jumbo prawn tandoori", 1], ["Banana", 1]], [["Hyderabadi tangdi kebab", 1], ["Banana", 1]], [["Chicken boti kebab", 1], ["Banana", 1]], [["Chicken Nawabi tikka", 1], ["Banana", 1]], [["Murgh lasooni tikka", 1], ["Apple", 1]], [["Chicken kasturi kebab", 1], ["Banana", 1]], [["Chicken mint tikka", 1], ["Banana", 1]], [["Mutton lasooni tikka", 1], ["Banana", 1]], [["Kashmiri fish tikka", 1], ["Banana", 1]], [["Tandoori rohu", 1], ["Apple", 1]], [["Air-fried chicken wings", 1], ["Banana", 1]], [["Air-fried prawns tandoori", 1], ["Banana", 1]], [["Grilled fish tikka skewers", 1], ["Banana", 1]], [["Tandoori chicken salad bowl", 1]], [["Chicken tikka chat bowl", 1]], [["Chicken oats tikki", 1], ["Banana", 1]], [["Chicken moong kebab", 1], ["Banana", 1]], [["Baked tuna cutlet", 1], ["Apple", 1]], [["Chicken quinoa kebab", 1], ["Apple", 1]], [["Egg salad cups", 1], ["Banana", 1]], [["Egg spinach muffins", 1], ["Banana", 1]], [["Chicken stuffed capsicum", 1], ["Apple", 1]], [["Baked fish fingers (atta crumb)", 1], ["Banana", 1]], [["Rajasthani chicken soola", 1], ["Banana", 1]], [["Rajasthani fish soola", 1], ["Apple", 1]], [["Kali mirch chicken tikka", 1], ["Apple", 1]], [["Lahori chicken tikka", 1], ["Banana", 1]], [["Bhopali chicken kebab", 1], ["Banana", 1]], [["Hyderabadi boti kebab", 1], ["Banana", 1]], [["Chicken salad cups", 1], ["Banana", 1]], [["Prawn lettuce wraps", 1], ["Banana", 1]], [["Tandoori fish lettuce wraps", 1], ["Banana", 1]], [["Chicken meatball skewers with yogurt dip", 1], ["Banana", 1]], [["Baked fish cakes", 1], ["Banana", 1]], [["Salmon tikka", 1], ["Apple", 1]], [["Tuna tikka", 1], ["Banana", 1]], [["Basa tikka", 1], ["Banana", 1]], [["Turkey seekh kebab", 1], ["Banana", 1]], [["Chicken skin-free drumstick grill", 1], ["Banana", 1]], [["Tuna bhurji", 1], ["Apple", 1]], [["Chicken egg muffins", 1], ["Banana", 1]], [["Chicken tikka ragi roti wrap", 1]], [["Chicken seekh burger, whole wheat", 1]], [["Egg white sandwich, multigrain", 1]], [["Baked mutton keema kebab", 1], ["Banana", 1]], [["Prawn lasooni tikka", 1], ["Banana", 1]], [["Prawn Kashmiri tikka", 1], ["Apple", 1]], [["Prawn mint tikka", 1], ["Banana", 1]], [["Fish lasooni tikka", 1], ["Banana", 1]], [["Fish mint tikka", 1], ["Apple", 1]], [["Fish Kashmiri tikka", 1], ["Banana", 1]], [["Mutton Kashmiri tikka", 1], ["Banana", 1]], [["Mutton mint tikka", 1], ["Apple", 1]], [["Tuna lasooni tikka", 1], ["Banana", 1]], [["Salmon achari tikka", 1], ["Apple", 1]], [["Basa hariyali tikka", 1], ["Banana", 1]], [["Squid pepper fry", 1], ["Banana", 1]], [["Chicken pepper fry", 1], ["Apple", 1]], [["Fish pepper fry", 1], ["Banana", 1]], [["Prawn pepper fry", 1], ["Banana", 1]], [["Liver pepper fry", 1], ["Apple", 1]]],
    },
    Dinner: {
      vegan: [[[R, 3], ["Soya chunks curry", 1], [DAL, 1], ["Kachumber salad", 1]], [[R, 3], ["Tofu bhurji", 1], [STV, 1]], [["Quinoa khichdi", 1.5], [SAL, 1]]],
      veg: [[[R, 2], ["Paneer tikka", 1], ["Dal tadka", 1], [SAL, 1]], [[R, 3], ["Soya chunks curry", 1], [CUR, 1], [SAL, 1]], [[R, 3], ["Kadai paneer", 1], ["Dal tadka", 1]], [[R, 3], ["Palak paneer", 1], [CUR, 1]], [["Moong dal khichdi", 1.5], [CUR, 1], [SAL, 1]]],
      egg: [[[R, 3], ["Egg curry (2 eggs)", 1], [SAL, 1]], [[R, 2], ["Egg white scramble with vegetables", 2], ["Dal tadka", 1]], [["Rice with egg curry", 1], [SAL, 1]], [[R, 3], ["Egg bhurji (2 eggs)", 1], [STV, 1]]],
      nonveg: [[[R, 3], ["Tandoori chicken breast", 1], ["Aloo gobi", 1]], [[WR, 2], ["Fish curry", 1], [STV, 1]], [[R, 3], ["Chicken curry", 1], [SAL, 1]], [[R, 3], ["Chicken keema", 1], [SAL, 1]], [[R, 3], ["Chicken tikka masala", 1], [SAL, 1]], [[R, 3], ["Prawn masala", 1], ["Mixed vegetable curry", 1]], [[R, 2], ["Chicken salad (grilled, vegetables)", 1.5]], [["Tandoori fish with salad and 2 roti", 1]], [["Chicken keema with 2 roti and salad", 1]], [["Kadai chicken with 2 roti", 1], [SAL, 1]], [["Low-oil chicken curry with 2 roti", 1], [DAL, 1]], [["Mutton keema with 2 roti and salad", 1]], [["Saoji chicken with 2 jowar roti", 1]], [["Achari chicken with 2 roti and salad", 1]], [["Punjabi dhaba chicken with tandoori roti", 1], [SAL, 1]], [["Tandoori chicken with naan and salad", 1]], [["Seekh kebab with roomali roti (plate)", 1], [SAL, 1]], [["Goan chicken cafreal with rice", 1]], [["Macher jhol with rice", 1]], [["Chicken xacuti with 2 pav", 1], [SAL, 1]], [["Chicken korma with 2 roti", 1], [SAL, 1]], [["Chicken curry, 2 roti and dal (home thali)", 1]], [["Dhaba combo (chicken curry, 2 tandoori roti, salad)", 1]], [["Tandoori combo (tandoori chicken, naan, salad)", 1]], [["Kebab combo (seekh, tikka, roomali roti, salad)", 1]], [["Chicken curry with 2 jowar roti (combo)", 1]], [["Fish curry with 2 bajra roti (combo)", 1]], [["Tandoori chicken, dal and 2 roti (high-protein combo)", 1]], [["Chicken tikka meal (6 pieces, naan, salad)", 1]], [["Mutton seekh kebab meal (roomali roti, mint chutney, salad)", 1]], [["Keema, roti and dal (home meal)", 1]], [["Chicken keema matar with 2 roti (home meal)", 1]], [["Chicken tikka salad and 2 roti (combo)", 1]], [["Grilled fish, quinoa and vegetables (combo)", 1]], [["Chicken keema with 2 ragi roti (combo)", 1]], [["Prawn curry, brown rice and salad (light combo)", 1]], [["Chicken salad wrap and soup (combo)", 1]], [["Chicken soup, 2 egg and toast (light combo)", 1]]],
    },
  };
  // Which combos a diet draws from, in order of preference. A diet only widens to the next group while the slot has fewer than two dishes,
  // so Egg and Non-veg users get egg and meat dishes, not the veg ones. Non-veg breakfast, lunch and dinner are meat, fish or egg-and-meat dishes only.
  const PREFER = { vegan: [["vegan"]], veg: [["veg", "vegan"]], egg: [["egg"], ["veg"]], nonveg: [["nonveg", "egg"], ["veg"]] };
  const pool = (diet, slot) => {
    const groups = diet === "nonveg" && (slot === "Breakfast" || slot === "Lunch" || slot === "Dinner") ? [["nonveg"], ["egg"], ["veg"]] : PREFER[diet] || PREFER.veg;
    let out = [];
    for (const g of groups) { out = out.concat(...g.map((d) => COMBOS[slot][d] || [])); if (out.length >= 2) break; }
    return out;
  };
  let byName = null;
  const food = (n) => { if (!byName) { byName = new Map(); Foods.FOODS.forEach((f) => byName.set(f.name, f)); } return byName.get(n) || null; };
  const WHOLE = /piece|medium|large|slice|nuts|scoop|bar|egg|white|small|omelette/i;
  const entryOf = (f, qty) => ({ name: f.name, qty, unit: f.unit, kcal: Math.round(f.kcal * qty), p: Math.round(f.p * qty * 10) / 10, c: Math.round(f.c * qty * 10) / 10, f: Math.round(f.f * qty * 10) / 10 });
  /* The meals for one day: dishes from the Indian food list, scaled to your calories. `seed` shifts the menu so days differ. */
  const BIG = /plate|thali|meal|bowl/i; // whole plates scale in quarters, so one plate can land close to a small meal target
  const portion = (f, q, k) => { const x = q * k; return WHOLE.test(f.unit) && q >= 1 ? Math.max(1, Math.round(x)) : BIG.test(f.unit) ? Math.max(0.5, Math.round(x * 4) / 4) : Math.max(0.5, Math.round(x * 2) / 2); };
  // the portion scale, in small steps, whose rounded dishes land closest to the calories wanted for the meal
  function fitCombo(combo, want) {
    let best = null;
    // a long dish list can be too much for a small meal, so the last side is also tried left out
    for (const list of combo.length > 2 ? [combo, combo.slice(0, -1)] : [combo]) {
      for (let k = 0.5; k <= 1.8001; k += 0.02) {
        const items = list.map(([n, q]) => entryOf(food(n), portion(food(n), q, k))), kcal = items.reduce((a, i) => a + i.kcal, 0), err = Math.abs(kcal - want) + Math.abs(k - 1) * 2 + (list === combo ? 0 : 6);
        if (!best || err < best.err) best = { items, kcal, err };
      }
    }
    return best.items;
  }
  function mealPlan(pl, diet, seed) {
    const want = (pl.protein * 4 * 1.05) / pl.kcal; // the protein share to aim for, a little above the target
    const dens = (c) => (4 * c.reduce((a, [n, q]) => a + food(n).p * q, 0)) / c.reduce((a, [n, q]) => a + food(n).kcal * q, 0); // share of calories from protein
    // rotate through the dishes whose protein share is closest to the target, so the day reaches it without overshooting
    const picks = SLOTS.map(([slot, share], si) => { const raw = pool(diet, slot), lean = raw.filter((c) => dens(c) <= 1.6 * want), all = (lean.length >= 2 ? lean : raw).sort((a, b) => Math.abs(dens(a) - want) - Math.abs(dens(b) - want)), combos = all.slice(0, Math.max(2, Math.ceil(all.length * 0.6))); return { slot, share, combo: combos[(Math.abs(seed | 0) + si * 2) % combos.length] }; });
    const build = (adj) => {
      const meals = picks.map((m) => { const items = fitCombo(m.combo, pl.kcal * m.share * adj); return { slot: m.slot, items, kcal: items.reduce((a, i) => a + i.kcal, 0), p: Math.round(items.reduce((a, i) => a + i.p, 0)), c: Math.round(items.reduce((a, i) => a + i.c, 0)), f: Math.round(items.reduce((a, i) => a + i.f, 0)) }; });
      const sum = (k) => meals.reduce((a, m) => a + m[k], 0);
      return { meals, kcal: sum("kcal"), p: sum("p"), c: sum("c"), f: sum("f") };
    };
    // whole dishes round up and down, so a second pass nudges the meal targets toward the daily target
    const one = build(1), adj2 = pl.kcal / one.kcal, one2 = build(adj2), useTwo = Math.abs(one2.kcal - pl.kcal) < Math.abs(one.kcal - pl.kcal);
    let out = useTwo ? one2 : one; const used = useTwo ? adj2 : 1;
    // food is short on protein for big targets: add scoops of whey (or tofu for vegans) to the evening snack, up to two
    const gap = pl.protein - out.p, top = food(diet === "vegan" ? "Tofu, firm" : "Whey protein"), n = gap >= 15 ? Math.min(2, Math.round(gap / top.p)) : 0;
    if (n > 0) {
      const it = entryOf(top, n); it.topUp = true;
      out = build((used * (pl.kcal - it.kcal)) / out.kcal); const ev = out.meals[3];
      ev.items.push(it); ev.kcal += it.kcal; ev.p += Math.round(it.p); ev.c += Math.round(it.c); ev.f += Math.round(it.f); out.kcal += it.kcal; out.p += Math.round(it.p); out.c += Math.round(it.c); out.f += Math.round(it.f);
    }
    return out;
  }
  /* More than one choice for a meal: the dishes for the slot whose protein share is closest to your target, each scaled to the
     meal's calories. The first is the one the day's menu uses when `seed` matches, and `n` of them are returned, all different. */
  function slotOptions(pl, diet, slot, seed, n) {
    const si = SLOTS.findIndex((x) => x[0] === slot); if (si < 0) return [];
    const want = (pl.protein * 4 * 1.05) / pl.kcal, dens = (c) => (4 * c.reduce((a, [nm, q]) => a + food(nm).p * q, 0)) / c.reduce((a, [nm, q]) => a + food(nm).kcal * q, 0);
    const raw = pool(diet, slot), lean = raw.filter((c) => dens(c) <= 1.6 * want), all = (lean.length >= 2 ? lean : raw).slice().sort((a, b) => Math.abs(dens(a) - want) - Math.abs(dens(b) - want));
    const cand = [], seen = new Set(), start = (Math.abs(seed | 0) + si * 2) % all.length, target = pl.kcal * SLOTS[si][1];
    for (let i = 0; i < all.length; i++) {
      const items = fitCombo(all[(start + i) % all.length], target), sig = items.map((x) => x.name).join("|"); if (seen.has(sig)) continue; seen.add(sig);
      const sum = (k) => Math.round(items.reduce((a, x) => a + x[k], 0));
      cand.push({ slot, items, kcal: items.reduce((a, x) => a + x.kcal, 0), p: sum("p"), c: sum("c"), f: sum("f") });
    }
    // dishes within 40% of the meal's calories keep their order; too big or too small ones only fill in when there are too few
    const near = cand.filter((o) => Math.abs(o.kcal - target) <= 0.4 * target), rest = cand.filter((o) => near.indexOf(o) < 0).sort((x, y) => Math.abs(x.kcal - target) - Math.abs(y.kcal - target));
    return near.concat(rest).slice(0, n);
  }
  // Easy foods for a diet that add protein, for when a day is short of it. Vegan has nothing from dairy, egg or meat.
  const TOPUP = {
    vegan: ["Tofu, firm", "Soya chunks, dry", "Roasted chana", "Peanuts, roasted", "Sprouts salad (moong)"],
    veg: ["Whey protein", "Paneer, raw", "Curd / dahi, full fat", "Milk, toned", "Soya chunks, dry", "Roasted chana", "Peanut butter"],
    egg: ["Egg, boiled", "Egg white, boiled", "Whey protein", "Curd / dahi, full fat", "Milk, toned", "Roasted chana", "Paneer, raw"],
    nonveg: ["Chicken breast, grilled (100 g)", "Egg, boiled", "Tuna, canned in water", "Chicken sausage", "Whey protein", "Curd / dahi, full fat", "Roasted chana"],
  };
  /* Quantities of each top-up food that would cover `needP` grams of protein (at most four servings, at least one). */
  function topUps(diet, needP) {
    return (TOPUP[TOPUP[diet] ? diet : "veg"]).map(food).filter(Boolean).map((f) => {
      const whole = WHOLE.test(f.unit), raw = Math.min(4, Math.max(1, needP / f.p)), qty = whole ? Math.max(1, Math.round(raw)) : Math.max(0.5, Math.round(raw * 2) / 2);
      return entryOf(f, qty);
    });
  }
  const MEAL_SLOT = { Breakfast: "Breakfast", "Mid-morning": "Snack", Lunch: "Lunch", Evening: "Snack", Dinner: "Dinner" };
  const isBuild = (data) => !!(data && data.plan && data.plan.mode === "build");

  const api = { PHYSIQUES, TARGETS, SESSIONS, SCHEDULE, DIETS, SLOTS, COMBOS, MEAL_SLOT, byKey, label, targetsFor, guessFrom, fromGroups, goalWeightKg, monthsToGain, program, programLoad, dowOf, dayOf, plan, adjust, mealPlan, slotOptions, topUps, TOPUP, food, isBuild };
  if (isNode) module.exports = api; else root.FT = Object.assign(root.FT || {}, { Physique: api });
})(typeof self !== "undefined" ? self : this);
