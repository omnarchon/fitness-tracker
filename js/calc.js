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
  const ACT_CATS = ["Walk & run", "Cardio & cycling", "Strength & gym", "Gym: chest & back", "Gym: shoulders & arms", "Gym: legs & glutes", "Gym: core", "Gym: cardio machines", "Indian & desi", "Bodyweight", "HIIT & circuits", "Home: neck & posture", "Home: legs & glutes", "Home: core", "Home: upper body", "Home: cardio", "Stretch & mobility", "Sports", "Water", "Yoga & pranayama", "Mind & body", "Dance & classes", "Home & outdoors"];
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
    // Home workouts: no equipment. Low-effort moves burn little per rep; the numbers are honest estimates.
    ["Home: neck & posture", "chintuck", "Chin tucks", 2, "reps", 4], ["Home: neck & posture", "neckrot", "Neck rotations", 2, "reps", 5],
    ["Home: neck & posture", "neckside", "Neck side tilts", 2, "reps", 4], ["Home: neck & posture", "shoulderroll", "Shoulder rolls", 2.3, "reps", 2],
    ["Home: neck & posture", "armcircle", "Arm circles", 2.8, "reps", 1.5], ["Home: neck & posture", "wallangel", "Wall angels", 2.8, "reps", 4],
    ["Home: neck & posture", "scapsqueeze", "Shoulder blade squeezes", 2.5, "reps", 3], ["Home: neck & posture", "catcow", "Cat-cow stretch", 2.5, "reps", 4],
    ["Home: neck & posture", "neckstretch", "Neck and shoulder stretch", 2],
    ["Home: legs & glutes", "sidelegraise", "Side leg raises", 3.5, "reps", 3], ["Home: legs & glutes", "frontlegraise", "Front leg raises", 3.5, "reps", 3],
    ["Home: legs & glutes", "backlegraise", "Back leg raises", 3.5, "reps", 3], ["Home: legs & glutes", "donkeykick", "Donkey kicks", 4, "reps", 3],
    ["Home: legs & glutes", "hydrant", "Fire hydrants", 4, "reps", 3], ["Home: legs & glutes", "clamshell", "Clamshells", 3, "reps", 3],
    ["Home: legs & glutes", "calfraise", "Calf raises", 3.5, "reps", 2], ["Home: legs & glutes", "sumosquat", "Sumo squats", 5.5, "reps", 3],
    ["Home: legs & glutes", "jumpsquat", "Squat jumps", 8.5, "reps", 2], ["Home: legs & glutes", "reverselunge", "Reverse lunges", 6, "reps", 3],
    ["Home: legs & glutes", "sidelunge", "Side lunges", 5.5, "reps", 3], ["Home: legs & glutes", "curtsy", "Curtsy lunges", 5.5, "reps", 3],
    ["Home: legs & glutes", "splitsquat", "Bulgarian split squats", 6, "reps", 4], ["Home: legs & glutes", "stepup", "Step-ups (stairs or chair)", 6, "reps", 2.5],
    ["Home: legs & glutes", "singlebridge", "Single-leg glute bridges", 4.5, "reps", 3], ["Home: legs & glutes", "hipabduct", "Standing hip abduction", 3.5, "reps", 3],
    ["Home: legs & glutes", "legswing", "Standing leg swings", 3.5, "reps", 2.5],
    ["Home: core", "sideplank", "Side plank", 3.3], ["Home: core", "bicyclecrunch", "Bicycle crunches", 5, "reps", 1.5],
    ["Home: core", "russiantwist", "Russian twists", 4.5, "reps", 1.5], ["Home: core", "flutter", "Flutter kicks", 4.5, "reps", 1],
    ["Home: core", "scissor", "Scissor kicks", 4.5, "reps", 1], ["Home: core", "reversecrunch", "Reverse crunches", 4.5, "reps", 2.5],
    ["Home: core", "deadbug", "Dead bug", 3.5, "reps", 3], ["Home: core", "birddog", "Bird dog", 3.5, "reps", 4],
    ["Home: core", "superman", "Superman hold", 3.5, "reps", 3], ["Home: core", "vup", "V-ups", 6, "reps", 3],
    ["Home: core", "heeltouch", "Heel touches", 4, "reps", 1.5], ["Home: core", "hollow", "Hollow body hold", 3.5],
    ["Home: core", "toetouch", "Toe touches", 4, "reps", 2], ["Home: core", "sidecrunch", "Standing side crunches", 3.5, "reps", 2],
    ["Home: upper body", "kneepushup", "Knee push-ups", 5, "reps", 3], ["Home: upper body", "wallpushup", "Wall push-ups", 3.5, "reps", 3],
    ["Home: upper body", "inclinepushup", "Incline push-ups", 6, "reps", 3], ["Home: upper body", "diamondpushup", "Diamond push-ups", 8, "reps", 3],
    ["Home: upper body", "pikepushup", "Pike push-ups", 8, "reps", 3], ["Home: upper body", "chairdip", "Chair tricep dips", 5, "reps", 3],
    ["Home: upper body", "shadowbox", "Shadow boxing", 6],
    ["Home: cardio", "highknees", "High knees", 8, "reps", 0.7], ["Home: cardio", "buttkicks", "Butt kicks", 7, "reps", 0.7],
    ["Home: cardio", "marching", "Marching in place", 3.5], ["Home: cardio", "skater", "Skater hops", 8, "reps", 1.5],
    ["Home: cardio", "starjump", "Star jumps", 8.5, "reps", 1.2], ["Home: cardio", "shuffle", "Side shuffles", 7],
    ["Home: cardio", "homedance", "Dancing at home", 4.5], ["Home: cardio", "jogplace", "Jogging in place", 6.5],
    ["Stretch & mobility", "hamstringstretch", "Hamstring stretch", 2.3], ["Stretch & mobility", "quadstretch", "Quad stretch", 2.3],
    ["Stretch & mobility", "hipflexor", "Hip flexor stretch", 2.3], ["Yoga & pranayama", "childpose", "Child's pose", 2],
    ["Yoga & pranayama", "downdog", "Downward dog", 3], ["Yoga & pranayama", "cobra", "Cobra pose", 2.5],
    ["Stretch & mobility", "foamroll", "Foam rolling", 2.5], ["Yoga & pranayama", "warrior", "Warrior poses", 3],
    ["Yoga & pranayama", "treepose", "Tree pose", 2.5], ["Stretch & mobility", "fullstretch", "Full-body stretch routine", 2.3],
    ["Sports", "badminton", "Badminton", 5.5], ["Sports", "tennis", "Tennis", 7.3], ["Sports", "tabletennis", "Table tennis", 4], ["Sports", "squash", "Squash", 12],
    ["Sports", "cricket", "Cricket", 4.8], ["Sports", "football", "Football / soccer", 8], ["Sports", "basketball", "Basketball", 6.5], ["Sports", "volleyball", "Volleyball", 4],
    ["Sports", "hockey", "Hockey", 8], ["Sports", "kabaddi", "Kabaddi", 7], ["Sports", "khokho", "Kho-kho", 7], ["Sports", "boxing", "Boxing / bag work", 7.8],
    ["Sports", "martial", "Martial arts", 10], ["Sports", "wrestling", "Wrestling", 6], ["Sports", "golf", "Golf, walking", 4.3], ["Sports", "skating", "Skating / rollerblading", 7],
    ["Sports", "climbing", "Rock climbing", 8], ["Sports", "frisbee", "Frisbee", 3],
    ["Water", "swim", "Swimming, easy", 6, "laps", 35], ["Water", "swimfast", "Swimming, hard", 9.8, "laps", 25], ["Water", "aqua", "Water aerobics", 5.5], ["Water", "kayak", "Kayaking", 5],
    ["Yoga & pranayama", "yoga", "Yoga", 2.5], ["Yoga & pranayama", "poweryoga", "Power yoga", 4], ["Yoga & pranayama", "surya", "Surya namaskar", 5, "rounds", 60],
    ["Mind & body", "pilates", "Pilates", 3], ["Mind & body", "stretch", "Stretching", 2.3], ["Mind & body", "taichi", "Tai chi", 3],
    ["Dance & classes", "zumba", "Zumba", 6.5], ["Dance & classes", "aerobics", "Aerobics", 6.5], ["Dance & classes", "stepaerobics", "Step aerobics", 8.5],
    ["Dance & classes", "dance", "Dance, general", 5], ["Dance & classes", "bollywood", "Bollywood dance", 5.5], ["Dance & classes", "garba", "Garba / bhangra", 6],
    ["Home & outdoors", "chores", "House cleaning", 3.3], ["Home & outdoors", "gardening", "Gardening", 3.8], ["Home & outdoors", "dogwalk", "Walking the dog", 3.5],
    ["Home & outdoors", "kids", "Playing with kids", 4], ["Home & outdoors", "heavy", "Carrying or moving loads", 6], ["Home & outdoors", "commute", "Cycling to work", 6.8],
    ["Home & outdoors", "other", "Other workout", 5],
    // More gym, indoor and neck and shoulder workouts
    ["Gym: chest & back", "inclinebench", "Incline bench press", 6, "reps", 4],
    ["Gym: chest & back", "dbbench", "Dumbbell bench press", 5.5, "reps", 4],
    ["Gym: chest & back", "incdbpress", "Incline dumbbell press", 5.5, "reps", 4],
    ["Gym: chest & back", "declinebench", "Decline bench press", 6, "reps", 4],
    ["Gym: chest & back", "smithbench", "Smith machine bench press", 5.5, "reps", 4],
    ["Gym: chest & back", "chestpress", "Chest press machine", 4.5, "reps", 3.5],
    ["Gym: chest & back", "pecdeck", "Pec deck / chest fly machine", 4, "reps", 3],
    ["Gym: chest & back", "dbfly", "Dumbbell fly", 4.5, "reps", 3.5],
    ["Gym: chest & back", "cablefly", "Cable crossover", 4.5, "reps", 3],
    ["Gym: chest & back", "dbpullover", "Dumbbell pullover", 4.5, "reps", 3.5],
    ["Gym: chest & back", "seatedrow", "Seated cable row", 5, "reps", 3.5],
    ["Gym: chest & back", "tbarrow", "T-bar row", 6, "reps", 4],
    ["Gym: chest & back", "onearmrow", "One-arm dumbbell row", 5, "reps", 3.5],
    ["Gym: chest & back", "machinerow", "Machine row", 4.5, "reps", 3],
    ["Gym: chest & back", "chinup", "Chin-ups", 8, "reps", 4],
    ["Gym: chest & back", "assistedpull", "Assisted pull-ups", 5, "reps", 4],
    ["Gym: chest & back", "straightarm", "Straight-arm pulldown", 4, "reps", 3],
    ["Gym: chest & back", "hyperext", "Back extensions", 4, "reps", 3],
    ["Gym: chest & back", "invertedrow", "Inverted rows", 5, "reps", 3.5],
    ["Gym: shoulders & arms", "arnold", "Arnold press", 5, "reps", 3.5],
    ["Gym: shoulders & arms", "machshoulder", "Machine shoulder press", 4.5, "reps", 3.5],
    ["Gym: shoulders & arms", "lateralraise", "Lateral raises", 4, "reps", 3],
    ["Gym: shoulders & arms", "frontraise", "Front raises", 4, "reps", 3],
    ["Gym: shoulders & arms", "reardelt", "Rear delt fly", 4, "reps", 3],
    ["Gym: shoulders & arms", "facepull", "Face pulls", 3.5, "reps", 3],
    ["Gym: shoulders & arms", "uprightrow", "Upright rows", 5, "reps", 3.5],
    ["Gym: shoulders & arms", "shrugs", "Shrugs", 3.5, "reps", 2.5],
    ["Gym: shoulders & arms", "pushpress", "Push press", 6, "reps", 3.5],
    ["Gym: shoulders & arms", "hammer", "Hammer curls", 4.5, "reps", 3],
    ["Gym: shoulders & arms", "barbellcurl", "Barbell curls", 5, "reps", 3],
    ["Gym: shoulders & arms", "preacher", "Preacher curls", 4, "reps", 3],
    ["Gym: shoulders & arms", "conccurl", "Concentration curls", 4, "reps", 3],
    ["Gym: shoulders & arms", "cablecurl", "Cable curls", 4, "reps", 3],
    ["Gym: shoulders & arms", "tripushdown", "Triceps pushdown", 4.5, "reps", 3],
    ["Gym: shoulders & arms", "skull", "Skull crushers", 4.5, "reps", 3.5],
    ["Gym: shoulders & arms", "ohtriceps", "Overhead triceps extension", 4.5, "reps", 3.5],
    ["Gym: shoulders & arms", "kickback", "Triceps kickbacks", 3.5, "reps", 3],
    ["Gym: shoulders & arms", "closegrip", "Close-grip bench press", 5.5, "reps", 4],
    ["Gym: shoulders & arms", "wristcurl", "Wrist curls", 3, "reps", 2.5],
    ["Gym: shoulders & arms", "farmer", "Farmer's carry", 6],
    ["Gym: legs & glutes", "backsquat", "Back squats (barbell)", 6.5, "reps", 4],
    ["Gym: legs & glutes", "frontsquat", "Front squats", 6.5, "reps", 4],
    ["Gym: legs & glutes", "hacksquat", "Hack squat", 6, "reps", 4],
    ["Gym: legs & glutes", "smithsquat", "Smith machine squats", 5.5, "reps", 4],
    ["Gym: legs & glutes", "gobletsquat", "Goblet squats", 5.5, "reps", 3.5],
    ["Gym: legs & glutes", "rdl", "Romanian deadlift", 6, "reps", 4],
    ["Gym: legs & glutes", "sumodl", "Sumo deadlift", 7, "reps", 4.5],
    ["Gym: legs & glutes", "trapdl", "Trap bar deadlift", 7, "reps", 4.5],
    ["Gym: legs & glutes", "legext", "Leg extensions", 4, "reps", 3],
    ["Gym: legs & glutes", "legcurl", "Leg curls", 4, "reps", 3],
    ["Gym: legs & glutes", "hipthrust", "Hip thrusts", 5, "reps", 3.5],
    ["Gym: legs & glutes", "hipabductm", "Hip abduction machine", 3.5, "reps", 3],
    ["Gym: legs & glutes", "hipadductm", "Hip adduction machine", 3.5, "reps", 3],
    ["Gym: legs & glutes", "calfmachine", "Calf raise machine", 4, "reps", 2.5],
    ["Gym: legs & glutes", "walkinglunge", "Walking lunges (dumbbell)", 6.5, "reps", 3.5],
    ["Gym: legs & glutes", "cablekick", "Cable glute kickbacks", 4, "reps", 3],
    ["Gym: legs & glutes", "goodmorning", "Good mornings", 5, "reps", 4],
    ["Gym: legs & glutes", "sledpush", "Sled push", 8],
    ["Gym: legs & glutes", "sledpull", "Sled pull", 7.5],
    ["Gym: core", "abwheel", "Ab wheel rollouts", 5, "reps", 4],
    ["Gym: core", "cablecrunch", "Cable crunches", 4.5, "reps", 3],
    ["Gym: core", "hangleg", "Hanging leg raises", 5, "reps", 3.5],
    ["Gym: core", "hangknee", "Hanging knee raises", 4.5, "reps", 3],
    ["Gym: core", "captain", "Captain's chair leg raises", 4.5, "reps", 3],
    ["Gym: core", "declinesit", "Decline sit-ups", 5, "reps", 3],
    ["Gym: core", "woodchop", "Cable wood chops", 4.5, "reps", 3],
    ["Gym: core", "medball", "Medicine ball slams", 6, "reps", 2.5],
    ["Gym: core", "pallof", "Pallof press", 3.5, "reps", 3],
    ["Gym: core", "swissball", "Swiss ball crunches", 4, "reps", 3],
    ["Gym: core", "weightplank", "Weighted plank", 4],
    ["Gym: cardio machines", "treadflat", "Treadmill, walking", 3.5],
    ["Gym: cardio machines", "treadjog", "Treadmill, jogging", 7],
    ["Gym: cardio machines", "treadrun", "Treadmill, running", 9.8],
    ["Gym: cardio machines", "treadint", "Treadmill intervals", 9],
    ["Gym: cardio machines", "assaultbike", "Assault / air bike", 10],
    ["Gym: cardio machines", "skierg", "Ski erg", 8],
    ["Gym: cardio machines", "jacobs", "Jacob's ladder", 9],
    ["Gym: cardio machines", "recumbent", "Recumbent bike", 5],
    ["Gym: cardio machines", "bikehiit", "Stationary bike, hard intervals", 10],
    ["Gym: cardio machines", "rowhard", "Rowing machine, hard", 9],
    ["Gym: cardio machines", "ladder", "Agility ladder drills", 6],
    ["Strength & gym", "wallball", "Wall balls", 8, "reps", 3],
    ["Strength & gym", "thruster", "Dumbbell thrusters", 7, "reps", 3.5],
    ["Strength & gym", "turkish", "Turkish get-ups", 6, "reps", 8],
    ["Strength & gym", "cleanjerk", "Clean and jerk", 6.5, "reps", 5],
    ["Strength & gym", "snatch", "Snatch", 6.5, "reps", 5],
    ["Strength & gym", "gada", "Gada / mace swings", 6, "reps", 3],
    ["Strength & gym", "dumbbellcircuit", "Dumbbell circuit", 5.5],
    ["Strength & gym", "trx", "TRX / suspension training", 5],
    ["Strength & gym", "machines", "Gym machines circuit", 4.5],
    ["Bodyweight", "dand", "Hindu push-ups (dand)", 8, "reps", 3.5],
    ["Bodyweight", "baithak", "Hindu squats (baithak)", 8, "reps", 3],
    ["Home: upper body", "declinepushup", "Decline push-ups", 8, "reps", 3],
    ["Home: upper body", "archerpushup", "Archer push-ups", 8, "reps", 4],
    ["Home: upper body", "clappushup", "Clap push-ups", 9, "reps", 3],
    ["Home: upper body", "plankpush", "Plank to push-up", 6, "reps", 3.5],
    ["Home: upper body", "spiderpush", "Spiderman push-ups", 7, "reps", 4],
    ["Home: upper body", "tricepspushup", "Triceps push-ups", 7, "reps", 3],
    ["Home: upper body", "reversesnow", "Reverse snow angels", 3, "reps", 3],
    ["Home: upper body", "bearcrawl", "Bear crawl", 6],
    ["Home: upper body", "inchworm", "Inchworm walk-outs", 4, "reps", 4],
    ["Home: cardio", "plankjack", "Plank jacks", 8, "reps", 1.5],
    ["Home: cardio", "tuckjump", "Tuck jumps", 9, "reps", 2],
    ["Home: cardio", "lateralhop", "Lateral hops", 7, "reps", 1.2],
    ["Home: cardio", "squatpulse", "Squat pulses", 6, "reps", 1.5],
    ["Home: neck & posture", "neckflex", "Neck flexion hold (isometric)", 1.8, "reps", 6],
    ["Home: neck & posture", "neckext", "Neck extension hold (isometric)", 1.8, "reps", 6],
    ["Home: neck & posture", "necklat", "Neck side hold (isometric)", 1.8, "reps", 6],
    ["Home: neck & posture", "ytw", "Prone Y-T-W raises", 3, "reps", 4],
    ["Home: neck & posture", "pullapart", "Band pull-aparts", 3, "reps", 2.5],
    ["Home: neck & posture", "scappush", "Scapular push-ups", 3.5, "reps", 3],
    ["Home: neck & posture", "dislocate", "Shoulder dislocates (band or stick)", 2.5, "reps", 4],
    ["Home: neck & posture", "extrot", "Shoulder external rotation (band)", 3, "reps", 3],
    ["Home: neck & posture", "shrugbw", "Shoulder shrugs", 2.5, "reps", 2],
    ["Home: neck & posture", "uppertrap", "Upper trapezius stretch", 1.8],
    ["Home: neck & posture", "levator", "Levator scapulae stretch", 1.8],
    ["Home: neck & posture", "crossbody", "Cross-body shoulder stretch", 2],
    ["Home: neck & posture", "doorchest", "Doorway chest stretch", 2],
    ["Home: neck & posture", "thoracic", "Thoracic extension over a chair", 2],
    ["Home: neck & posture", "sleeper", "Sleeper stretch", 2],
    ["Home: neck & posture", "eagle", "Eagle arms stretch", 2],
    ["Home: neck & posture", "threadneedle", "Thread the needle", 2.5],
    ["Home: neck & posture", "wriststretch", "Wrist and forearm stretch", 1.8],
    ["Home: neck & posture", "upperfoam", "Upper back foam roll", 2.5],
    ["Yoga & pranayama", "hatha", "Hatha yoga", 2.5],
    ["Yoga & pranayama", "vinyasa", "Vinyasa / flow yoga", 4],
    ["Yoga & pranayama", "ashtanga", "Ashtanga yoga", 5],
    ["Yoga & pranayama", "yin", "Yin yoga", 2],
    ["Yoga & pranayama", "hotyoga", "Hot yoga", 4.5],
    ["Yoga & pranayama", "chairyoga", "Chair yoga", 2],
    ["Yoga & pranayama", "pranayama", "Pranayama / breathing exercises", 1.5],
    ["Yoga & pranayama", "meditation", "Meditation", 1.3],
    ["Mind & body", "barre", "Barre", 4],
    ["Dance & classes", "kickcardio", "Cardio kickboxing", 7.5],
    ["Dance & classes", "trampoline", "Trampoline / rebounding", 4.5],
    ["Dance & classes", "hula", "Hula hoop", 4.5],
    ["Dance & classes", "latin", "Salsa / Latin dance", 5],
    ["Dance & classes", "hiphop", "Hip hop dance", 6],
    ["Dance & classes", "groupclass", "Group fitness class (body pump, etc.)", 5.5],
    ["Dance & classes", "stepdance", "Dance fitness (Zumba style, high)", 7],
    ["Sports", "bowling", "Bowling", 3],
    ["Sports", "snooker", "Snooker / pool", 2.5],
    ["Sports", "carrom", "Carrom / chess (seated games)", 1.5],
    ["Sports", "futsal", "Futsal / indoor football", 7],
    ["Sports", "indoorcricket", "Indoor cricket", 4.5],
    ["Sports", "racquetball", "Racquetball", 7],
    ["Sports", "archery", "Archery", 3.5],
    ["Sports", "gymnastics", "Gymnastics", 3.8],
    ["Sports", "bouldering", "Indoor climbing / bouldering", 7.5],
    ["Water", "aquajog", "Aqua jogging", 6],
    // v38: more Indian, gym and home workouts
    ["Indian & desi", "mudgar", "Mudgar / Indian club swings", 5.5, "reps", 3],
    ["Indian & desi", "jori", "Jori swings (wooden clubs)", 5.5, "reps", 3],
    ["Indian & desi", "nal", "Nal / stone lock lifts", 5, "reps", 4],
    ["Indian & desi", "kushti", "Kushti / akhada wrestling practice", 7],
    ["Indian & desi", "pehlwani", "Pehlwani conditioning (dand, baithak, rope)", 8],
    ["Indian & desi", "ropeclimb", "Rope climbing (rassa)", 8],
    ["Indian & desi", "malkhamb", "Mallakhamb (pole gymnastics)", 5],
    ["Indian & desi", "kalari", "Kalaripayattu", 7],
    ["Indian & desi", "lezim", "Lezim", 5],
    ["Indian & desi", "gatka", "Gatka (stick fighting)", 6],
    ["Indian & desi", "tyreflip", "Tyre flips", 8],
    ["Indian & desi", "tyrehit", "Sledgehammer tyre hits", 7.5],
    ["Indian & desi", "sandbag", "Sandbag carry / shouldering", 7],
    ["Indian & desi", "bridge", "Wrestler's bridge", 3.5],
    ["Indian & desi", "lagori", "Lagori (seven stones)", 5],
    ["Indian & desi", "gilli", "Gilli danda", 4.5],
    ["Indian & desi", "patang", "Kite flying (patang)", 3],
    ["Indian & desi", "atyapatya", "Atya patya / tag games", 6],
    ["Indian & desi", "morningwalk", "Morning walk (park or terrace)", 3.5],
    ["Indian & desi", "terracejog", "Terrace jogging", 7],
    ["Indian & desi", "seedi", "Stair running (seedi daud)", 8.8],
    ["Indian & desi", "suryafast", "Surya namaskar, fast", 5],
    ["Indian & desi", "parikrama", "Temple parikrama / pilgrim walk", 3.5],
    ["Strength & gym", "chesttri", "Chest and triceps day (gym)", 5],
    ["Strength & gym", "backbi", "Back and biceps day (gym)", 5],
    ["Strength & gym", "shoulday", "Shoulders and traps day (gym)", 5],
    ["Strength & gym", "legday", "Leg day (gym)", 6],
    ["Strength & gym", "armday", "Arms day (gym)", 4.5],
    ["Strength & gym", "fullbody", "Full body gym session", 5.5],
    ["Strength & gym", "pushday", "Push day (chest, shoulders, triceps)", 5],
    ["Strength & gym", "pullday", "Pull day (back, biceps)", 5],
    ["Strength & gym", "bodybuild", "Bodybuilding session", 5],
    ["Gym: chest & back", "closepull", "Close-grip lat pulldown", 4],
    ["Gym: chest & back", "reversepull", "Reverse-grip lat pulldown", 4],
    ["Gym: chest & back", "cablerow1", "Single-arm cable row", 4],
    ["Gym: chest & back", "pendlay", "Pendlay row", 6],
    ["Gym: chest & back", "squeezepress", "Dumbbell squeeze press", 4],
    ["Gym: chest & back", "lowfly", "Low-to-high cable fly", 3.5],
    ["Gym: chest & back", "widepull", "Wide-grip pull-ups", 8],
    ["Gym: chest & back", "weightedpull", "Weighted pull-ups", 8.5],
    ["Gym: chest & back", "muscleup", "Muscle-ups", 9],
    ["Gym: chest & back", "rackpull", "Rack pulls", 6],
    ["Gym: chest & back", "landrow", "Landmine row", 5],
    ["Gym: shoulders & arms", "inccurl", "Incline dumbbell curls", 3.5],
    ["Gym: shoulders & arms", "zottman", "Zottman curls", 3.5],
    ["Gym: shoulders & arms", "spidercurl", "Spider curls", 3.5],
    ["Gym: shoulders & arms", "ezcurl", "EZ-bar curls", 3.5],
    ["Gym: shoulders & arms", "reversecurl", "Reverse curls", 3.5],
    ["Gym: shoulders & arms", "cablelat", "Cable lateral raises", 3.5],
    ["Gym: shoulders & arms", "landpress", "Landmine press", 5],
    ["Gym: shoulders & arms", "platefront", "Plate front raises", 3.5],
    ["Gym: shoulders & arms", "benchdip", "Bench dips", 4],
    ["Gym: shoulders & arms", "ropeext", "Rope triceps extension", 3.5],
    ["Gym: shoulders & arms", "ropehammer", "Rope hammer curls", 3.5],
    ["Gym: shoulders & arms", "behindpress", "Behind-the-neck press", 5],
    ["Gym: shoulders & arms", "dbshrug", "Dumbbell shrugs", 3.5],
    ["Gym: legs & glutes", "stiffdl", "Stiff-leg deadlift", 6],
    ["Gym: legs & glutes", "dbstepup", "Dumbbell step-ups", 6],
    ["Gym: legs & glutes", "dbsplit", "Dumbbell Bulgarian split squats", 6],
    ["Gym: legs & glutes", "barlunge", "Barbell lunges", 6],
    ["Gym: legs & glutes", "pullthru", "Cable pull-through", 5],
    ["Gym: legs & glutes", "seatedcalf", "Seated calf raises", 3.5],
    ["Gym: legs & glutes", "standcalf", "Standing calf raises (weighted)", 3.5],
    ["Gym: legs & glutes", "zercher", "Zercher squats", 6],
    ["Gym: legs & glutes", "sissy", "Sissy squats", 5],
    ["Gym: legs & glutes", "nordic", "Nordic hamstring curls", 5],
    ["Gym: legs & glutes", "revhyper", "Reverse hyperextension", 4],
    ["Gym: legs & glutes", "boxsquat", "Box squats", 6],
    ["Gym: legs & glutes", "ghr", "Glute-ham raise", 5],
    ["Gym: legs & glutes", "beltsquat", "Belt squats", 5],
    ["Gym: core", "windshield", "Hanging windshield wipers", 5],
    ["Gym: core", "toestobar", "Toes-to-bar", 6],
    ["Gym: core", "dragonflag", "Dragon flags", 6],
    ["Gym: core", "cableside", "Cable side bends", 3.5],
    ["Gym: core", "wtcrunch", "Weighted crunches", 4],
    ["Gym: core", "landtwist", "Landmine twists", 4],
    ["Gym: core", "suitcase", "Suitcase carry", 4.5],
    ["Gym: core", "lsit", "L-sit hold", 4],
    ["Gym: cardio machines", "treadmill1230", "12-3-30 treadmill workout", 6.5],
    ["Gym: cardio machines", "ellipthard", "Elliptical, hard intervals", 7.5],
    ["Gym: cardio machines", "stepmill", "Step mill, fast", 9],
    ["Gym: cardio machines", "rowsteady", "Rowing machine, steady", 7],
    ["Bodyweight", "pistol", "Pistol squats", 6, "reps", 4],
    ["Bodyweight", "hspu", "Handstand push-ups", 8, "reps", 4],
    ["Bodyweight", "deadhang", "Dead hang", 3],
    ["Bodyweight", "crabwalk", "Crab walk", 4.5],
    ["Bodyweight", "frogjump", "Frog jumps", 7],
    ["Bodyweight", "broadjump", "Broad jumps", 7],
    ["Bodyweight", "wallhandstand", "Wall handstand hold", 4],
    ["Bodyweight", "commando", "Commando planks", 4],
    ["Bodyweight", "hindudand2", "Dand, slow and deep", 6, "reps", 5],
    ["Home: legs & glutes", "chairsquat", "Chair squats", 4.5, "reps", 3],
    ["Home: legs & glutes", "backpacksquat", "Backpack squats", 5.5, "reps", 3],
    ["Home: legs & glutes", "stairscalf", "Stair calf raises", 3.5, "reps", 2.5],
    ["Home: legs & glutes", "wallsquat", "Wall squat pulses", 4],
    ["Home: core", "tabletop", "Tabletop leg raises", 3],
    ["Home: core", "plankshoulder", "Plank shoulder taps", 4],
    ["Home: core", "seatedmarch", "Seated marching (chair)", 2.5],
    ["Home: upper body", "backpackpush", "Backpack push-ups", 8, "reps", 3.5],
    ["Home: upper body", "bottlecurl", "Water bottle curls", 3, "reps", 3],
    ["Home: upper body", "bottlepress", "Water bottle shoulder press", 3, "reps", 3],
    ["Home: upper body", "towelrow", "Towel door rows", 4],
    ["Home: upper body", "tablerow", "Under-table rows", 5, "reps", 3.5],
    ["Home: upper body", "towelpress", "Towel isometric chest press", 3],
    ["Home: upper body", "bucketlift", "Bucket lifts (water bucket curls and presses)", 4],
    ["Home: cardio", "jumpnorope", "Jump rope, no rope", 8.8],
    ["Home: cardio", "squatthrust", "Squat thrusts", 8],
    ["Home: cardio", "jumplunge", "Jumping lunges", 8],
    ["Home: cardio", "sealjack", "Seal jacks", 7],
    ["Home: cardio", "runplace", "Running in place, fast", 8.5],
    ["Home: cardio", "homecardio", "Dance cardio at home (video workout)", 5.5],
    ["Home: cardio", "homecircuit", "Bodyweight circuit at home", 6],
    ["Stretch & mobility", "hipcircle", "Hip circles", 2.5],
    ["Stretch & mobility", "morningstretch", "Morning stretch routine", 2.3],
    ["Yoga & pranayama", "trikon", "Trikonasana (triangle pose)", 2.5],
    ["Yoga & pranayama", "dhanur", "Dhanurasana (bow pose)", 2.8],
    ["Yoga & pranayama", "paschim", "Paschimottanasana (seated forward bend)", 2.3],
    ["Yoga & pranayama", "nauka", "Naukasana (boat pose)", 3],
    ["Yoga & pranayama", "setubandha", "Setu bandhasana (bridge pose)", 2.5],
    ["Yoga & pranayama", "halasana", "Halasana (plough pose)", 2.5],
    ["Yoga & pranayama", "sarvanga", "Sarvangasana (shoulder stand)", 2.8],
    ["Yoga & pranayama", "vajra", "Vajrasana (thunderbolt sitting)", 1.5],
    ["Yoga & pranayama", "tadasana", "Tadasana (mountain pose)", 2],
    ["Yoga & pranayama", "utkata", "Utkatasana (chair pose)", 3.5],
    ["Yoga & pranayama", "ardhamat", "Ardha matsyendrasana (spinal twist)", 2.5],
    ["Yoga & pranayama", "matsya", "Matsyasana (fish pose)", 2.3],
    ["Yoga & pranayama", "kapal", "Kapalbhati (breath of fire)", 2.5],
    ["Yoga & pranayama", "anulom", "Anulom vilom (alternate nostril breathing)", 1.8],
    ["Yoga & pranayama", "bhastrika", "Bhastrika pranayama", 2.5],
    ["Yoga & pranayama", "bhramari", "Bhramari (humming bee breath)", 1.8],
    ["Yoga & pranayama", "chandra", "Chandra namaskar", 3],
    ["Yoga & pranayama", "nidra", "Yoga nidra", 1.3],
    ["Yoga & pranayama", "laughter", "Laughter yoga", 3],
    ["Yoga & pranayama", "sukshma", "Sukshma vyayam (gentle joint exercises)", 2.5],
    ["Yoga & pranayama", "yogaback", "Yoga for back and neck pain", 2.5],
    ["Yoga & pranayama", "yogaweight", "Yoga flow for weight loss", 4],
    ["Yoga & pranayama", "yogabeginner", "Gentle yoga for beginners", 2.3],
    ["Dance & classes", "lavani", "Lavani dance", 5],
    ["Dance & classes", "kathak", "Kathak", 5],
    ["Dance & classes", "bharatnatyam", "Bharatanatyam", 5],
    ["Dance & classes", "dandiya", "Dandiya raas", 5.5],
    ["Dance & classes", "folkdance", "Indian folk dance", 5],
    ["Dance & classes", "bhangrafit", "Bhangra workout class", 7],
    ["Dance & classes", "bodycombat", "Body combat class", 8],
    ["Dance & classes", "bollyzumba", "Bollywood Zumba", 6],
    ["Sports", "cricketbat", "Cricket, batting practice", 5],
    ["Sports", "cricketbowl", "Cricket, bowling practice", 6],
    ["Sports", "cricketfield", "Cricket, fielding", 4],
    ["Sports", "throwball", "Throwball", 4],
    ["Sports", "netball", "Netball", 6],
    ["Sports", "pickleball", "Pickleball", 4.5],
    ["Sports", "padel", "Padel", 6],
    ["Sports", "badmintoncomp", "Badminton, competitive", 7],
    ["Home & outdoors", "pocha", "Mopping floors (pocha)", 3.5],
    ["Home & outdoors", "jhadu", "Sweeping (jhadu)", 3.3],
    ["Home & outdoors", "kapde", "Washing clothes by hand", 3.5],
    ["Home & outdoors", "bartan", "Washing utensils", 2.3],
    ["Home & outdoors", "cooking", "Cooking (standing)", 1.8],
    ["Home & outdoors", "rotis", "Making rotis (belna and cooking)", 2.3],
    ["Home & outdoors", "silbatta", "Grinding on sil batta", 3.5],
    ["Home & outdoors", "ironing", "Ironing clothes", 1.8],
    ["Home & outdoors", "shopping", "Market or grocery shopping", 2.3],
    ["Home & outdoors", "bucketcarry", "Carrying water buckets", 4.5],
    ["Yoga & pranayama", "n_iyengar_yoga", "Iyengar yoga", 3],
    ["Yoga & pranayama", "n_kundalini_yoga", "Kundalini yoga", 3],
    ["Yoga & pranayama", "n_sivananda_yoga", "Sivananda yoga", 2.5],
    ["Yoga & pranayama", "n_bikram_yoga_26_posture", "Bikram yoga (26 postures)", 4.5],
    ["Yoga & pranayama", "n_restorative_yoga", "Restorative yoga", 1.8],
    ["Yoga & pranayama", "n_jivamukti_yoga", "Jivamukti yoga", 4],
    ["Yoga & pranayama", "n_acro_yoga", "Acro yoga", 3.5],
    ["Yoga & pranayama", "n_aerial_yoga", "Aerial yoga", 3.5],
    ["Yoga & pranayama", "n_prenatal_yoga", "Prenatal yoga", 2.3],
    ["Yoga & pranayama", "n_postnatal_yoga", "Postnatal yoga", 2.3],
    ["Yoga & pranayama", "n_partner_yoga", "Partner yoga", 2.8],
    ["Yoga & pranayama", "n_yoga_with_props_blocks", "Yoga with props (blocks and straps)", 2.3],
    ["Yoga & pranayama", "n_yoga_ball_flow", "Yoga ball flow", 3],
    ["Yoga & pranayama", "n_yoga_for_seniors", "Yoga for seniors", 2],
    ["Yoga & pranayama", "n_kids_yoga", "Kids yoga", 2.8],
    ["Yoga & pranayama", "n_desk_yoga_office", "Desk yoga (office)", 2],
    ["Yoga & pranayama", "n_yoga_for_runners", "Yoga for runners", 3],
    ["Yoga & pranayama", "n_yoga_for_cricketers", "Yoga for cricketers", 3],
    ["Yoga & pranayama", "n_yoga_for_cyclists", "Yoga for cyclists", 3],
    ["Yoga & pranayama", "n_yoga_for_digestion", "Yoga for digestion", 2.3],
    ["Yoga & pranayama", "n_yoga_for_pcos", "Yoga for PCOS", 2.5],
    ["Yoga & pranayama", "n_yoga_for_thyroid", "Yoga for thyroid", 2.5],
    ["Yoga & pranayama", "n_yoga_for_diabetes", "Yoga for diabetes", 2.5],
    ["Yoga & pranayama", "n_yoga_for_high_blood_pr", "Yoga for high blood pressure", 2],
    ["Yoga & pranayama", "n_yoga_for_knee_care", "Yoga for knee care", 2.2],
    ["Yoga & pranayama", "n_yoga_for_stress_and_an", "Yoga for stress and anxiety", 2],
    ["Yoga & pranayama", "n_yoga_for_sciatica", "Yoga for sciatica", 2.2],
    ["Yoga & pranayama", "n_yoga_for_better_sleep", "Yoga for better sleep", 1.8],
    ["Yoga & pranayama", "n_morning_yoga_routine_2", "Morning yoga routine (20 min)", 2.8],
    ["Yoga & pranayama", "n_evening_wind_down_yoga", "Evening wind-down yoga", 2],
    ["Yoga & pranayama", "n_30_minute_fat_burn_yog", "30-minute fat-burn yoga", 4.2],
    ["Yoga & pranayama", "n_belly_fat_yoga_20_min", "Belly fat yoga (20 min)", 3.5],
    ["Yoga & pranayama", "n_posture_correction_yog", "Posture correction yoga", 2.3],
    ["Yoga & pranayama", "n_face_yoga", "Face yoga", 1.5],
    ["Yoga & pranayama", "n_eye_exercises_and_yoga", "Eye exercises and yoga for eyes", 1.4],
    ["Yoga & pranayama", "n_rajyoga_meditation", "Rajyoga meditation", 1.3],
    ["Yoga & pranayama", "n_surya_namaskar_slow_12", "Surya namaskar, slow (12 steps)", 4, "rounds", 90],
    ["Yoga & pranayama", "n_surya_namaskar_with_ma", "Surya namaskar with mantras", 3.5, "rounds", 100],
    ["Yoga & pranayama", "n_sun_salutation_a_surya", "Sun salutation A (Surya namaskar A)", 4.5, "rounds", 45],
    ["Yoga & pranayama", "n_sun_salutation_b_surya", "Sun salutation B (Surya namaskar B)", 5, "rounds", 70],
    ["Yoga & pranayama", "n_108_surya_namaskar_cha", "108 Surya namaskar challenge", 6, "rounds", 50],
    ["Yoga & pranayama", "n_vrikshasana_tree_pose", "Vrikshasana (tree pose)", 2.3],
    ["Yoga & pranayama", "n_virabhadrasana_i_warri", "Virabhadrasana I (warrior I)", 3],
    ["Yoga & pranayama", "n_virabhadrasana_ii_warr", "Virabhadrasana II (warrior II)", 3],
    ["Yoga & pranayama", "n_virabhadrasana_iii_war", "Virabhadrasana III (warrior III)", 3.2],
    ["Yoga & pranayama", "n_parsvakonasana_side_an", "Parsvakonasana (side angle pose)", 2.8],
    ["Yoga & pranayama", "n_ardha_chandrasana_half", "Ardha chandrasana (half moon pose)", 2.8],
    ["Yoga & pranayama", "n_parivrtta_trikonasana_", "Parivrtta trikonasana (revolved triangle)", 2.8],
    ["Yoga & pranayama", "n_prasarita_padottanasan", "Prasarita padottanasana (wide-leg forward fold)", 2.3],
    ["Yoga & pranayama", "n_uttanasana_standing_fo", "Uttanasana (standing forward fold)", 2.3],
    ["Yoga & pranayama", "n_padahastasana_hand_to_", "Padahastasana (hand to foot pose)", 2.3],
    ["Yoga & pranayama", "n_garudasana_eagle_pose", "Garudasana (eagle pose)", 2.8],
    ["Yoga & pranayama", "n_natarajasana_dancer_po", "Natarajasana (dancer pose)", 3],
    ["Yoga & pranayama", "n_utthita_hasta_padangus", "Utthita hasta padangusthasana (extended leg pose)", 2.8],
    ["Yoga & pranayama", "n_parsvottanasana_pyrami", "Parsvottanasana (pyramid pose)", 2.5],
    ["Yoga & pranayama", "n_kati_chakrasana_standi", "Kati chakrasana (standing twist)", 2.2],
    ["Yoga & pranayama", "n_tiryaka_tadasana_swayi", "Tiryaka tadasana (swaying palm tree)", 2.2],
    ["Yoga & pranayama", "n_utkata_konasana_goddes", "Utkata konasana (goddess pose)", 3.2],
    ["Yoga & pranayama", "n_malasana_garland_pose_", "Malasana (garland pose, yogic squat)", 2.5],
    ["Yoga & pranayama", "n_ardha_kati_chakrasana_", "Ardha kati chakrasana (standing side bend)", 2.2],
    ["Yoga & pranayama", "n_sukhasana_easy_pose", "Sukhasana (easy pose)", 1.5],
    ["Yoga & pranayama", "n_padmasana_lotus_pose", "Padmasana (lotus pose)", 1.6],
    ["Yoga & pranayama", "n_siddhasana_accomplishe", "Siddhasana (accomplished pose)", 1.5],
    ["Yoga & pranayama", "n_baddha_konasana_butter", "Baddha konasana (butterfly pose)", 2],
    ["Yoga & pranayama", "n_upavistha_konasana_wid", "Upavistha konasana (wide-angle seated bend)", 2.2],
    ["Yoga & pranayama", "n_janu_sirsasana_head_to", "Janu sirsasana (head to knee pose)", 2.2],
    ["Yoga & pranayama", "n_gomukhasana_cow_face_p", "Gomukhasana (cow face pose)", 2.2],
    ["Yoga & pranayama", "n_virasana_hero_pose", "Virasana (hero pose)", 1.6],
    ["Yoga & pranayama", "n_dandasana_staff_pose", "Dandasana (staff pose)", 2],
    ["Yoga & pranayama", "n_marichyasana_sage_twis", "Marichyasana (sage twist)", 2.3],
    ["Yoga & pranayama", "n_bharadvajasana_seated_", "Bharadvajasana (seated twist)", 2.2],
    ["Yoga & pranayama", "n_kurmasana_tortoise_pos", "Kurmasana (tortoise pose)", 2.3],
    ["Yoga & pranayama", "n_mandukasana_frog_pose", "Mandukasana (frog pose)", 2.3],
    ["Yoga & pranayama", "n_ushtrasana_camel_pose", "Ushtrasana (camel pose)", 2.8],
    ["Yoga & pranayama", "n_simhasana_lion_pose", "Simhasana (lion pose)", 2],
    ["Yoga & pranayama", "n_purvottanasana_upward_", "Purvottanasana (upward plank)", 3],
    ["Yoga & pranayama", "n_ardha_navasana_half_bo", "Ardha navasana (half boat pose)", 3],
    ["Yoga & pranayama", "n_yogamudrasana_yoga_sea", "Yogamudrasana (yoga seal)", 2],
    ["Yoga & pranayama", "n_bhujangasana_cobra_pos", "Bhujangasana (cobra pose)", 2.5],
    ["Yoga & pranayama", "n_shalabhasana_locust_po", "Shalabhasana (locust pose)", 2.8],
    ["Yoga & pranayama", "n_makarasana_crocodile_p", "Makarasana (crocodile pose)", 1.5],
    ["Yoga & pranayama", "n_urdhva_mukha_svanasana", "Urdhva mukha svanasana (upward dog)", 2.8],
    ["Yoga & pranayama", "n_shavasana_corpse_pose", "Shavasana (corpse pose)", 1.2],
    ["Yoga & pranayama", "n_pavanamuktasana_wind_r", "Pavanamuktasana (wind-relieving pose)", 2],
    ["Yoga & pranayama", "n_supta_baddha_konasana_", "Supta baddha konasana (reclined butterfly)", 1.6],
    ["Yoga & pranayama", "n_supta_padangusthasana_", "Supta padangusthasana (reclined hand to toe)", 2.2],
    ["Yoga & pranayama", "n_uttanapadasana_raised_", "Uttanapadasana (raised legs pose)", 2.8],
    ["Yoga & pranayama", "n_viparita_karani_legs_u", "Viparita karani (legs up the wall)", 1.5],
    ["Yoga & pranayama", "n_jathara_parivartanasan", "Jathara parivartanasana (belly twist)", 2.3],
    ["Yoga & pranayama", "n_ananda_balasana_happy_", "Ananda balasana (happy baby pose)", 1.8],
    ["Yoga & pranayama", "n_sirsasana_headstand", "Sirsasana (headstand)", 3.5],
    ["Yoga & pranayama", "n_chakrasana_wheel_pose", "Chakrasana (wheel pose)", 3.5],
    ["Yoga & pranayama", "n_bakasana_crow_pose", "Bakasana (crow pose)", 3.2],
    ["Yoga & pranayama", "n_mayurasana_peacock_pos", "Mayurasana (peacock pose)", 3.5],
    ["Yoga & pranayama", "n_phalakasana_plank_pose", "Phalakasana (plank pose)", 3.5],
    ["Yoga & pranayama", "n_chaturanga_dandasana_l", "Chaturanga dandasana (low plank)", 4],
    ["Yoga & pranayama", "n_vasisthasana_side_plan", "Vasisthasana (side plank)", 3.5],
    ["Yoga & pranayama", "n_hanumanasana_splits_po", "Hanumanasana (splits pose)", 2.8],
    ["Yoga & pranayama", "n_eka_pada_rajakapotasan", "Eka pada rajakapotasana (pigeon pose)", 2.3],
    ["Yoga & pranayama", "n_ardha_matsyendrasana_s", "Ardha matsyendrasana, seated twist flow", 2.5],
    ["Yoga & pranayama", "n_padangusthasana_big_to", "Padangusthasana (big toe pose)", 2.3],
    ["Yoga & pranayama", "n_supta_matsyendrasana_r", "Supta matsyendrasana (reclined twist)", 1.8],
    ["Yoga & pranayama", "n_jal_neti_nasal_cleansi", "Jal neti (nasal cleansing)", 1.5],
    ["Yoga & pranayama", "n_nauli_kriya", "Nauli kriya", 2.5],
    ["Yoga & pranayama", "n_agnisar_kriya", "Agnisar kriya", 2.5],
    ["Yoga & pranayama", "n_uddiyana_bandha", "Uddiyana bandha", 2],
    ["Yoga & pranayama", "n_mula_bandha_root_lock_", "Mula bandha (root lock practice)", 1.5],
    ["Yoga & pranayama", "n_trataka_candle_gazing", "Trataka (candle gazing)", 1.3],
    ["Yoga & pranayama", "n_ujjayi_pranayama", "Ujjayi pranayama", 1.8],
    ["Yoga & pranayama", "n_sheetali_pranayama_coo", "Sheetali pranayama (cooling breath)", 1.5],
    ["Yoga & pranayama", "n_sitkari_pranayama", "Sitkari pranayama", 1.5],
    ["Yoga & pranayama", "n_surya_bhedana_pranayam", "Surya bhedana pranayama", 1.8],
    ["Yoga & pranayama", "n_chandra_bhedana_pranay", "Chandra bhedana pranayama", 1.8],
    ["Yoga & pranayama", "n_kumbhaka_breath_retent", "Kumbhaka (breath retention)", 1.5],
    ["Yoga & pranayama", "n_nadi_shodhana_20_min", "Nadi shodhana, 20 min", 1.8],
    ["Yoga & pranayama", "n_box_breathing", "Box breathing", 1.4],
    ["Yoga & pranayama", "n_4_7_8_breathing", "4-7-8 breathing", 1.3],
    ["Yoga & pranayama", "n_diaphragmatic_belly_br", "Diaphragmatic (belly) breathing", 1.3],
    ["Yoga & pranayama", "n_lion_s_breath", "Lion's breath", 2],
    ["Yoga & pranayama", "n_om_chanting", "Om chanting", 1.5],
    ["Yoga & pranayama", "n_mantra_japa_chanting", "Mantra japa (chanting)", 1.3],
    ["Yoga & pranayama", "n_vipassana_meditation", "Vipassana meditation", 1.3],
    ["Yoga & pranayama", "n_transcendental_meditat", "Transcendental meditation", 1.3],
    ["Yoga & pranayama", "n_walking_meditation_slo", "Walking meditation (slow)", 2],
    ["Yoga & pranayama", "n_body_scan_meditation", "Body scan meditation", 1.3],
    ["Yoga & pranayama", "n_sudarshan_kriya", "Sudarshan kriya", 2],
    ["Yoga & pranayama", "n_heartfulness_meditatio", "Heartfulness meditation", 1.3],
    ["Yoga & pranayama", "n_nada_yoga_sound_medita", "Nada yoga (sound meditation)", 1.3],
    ["Indian & desi", "n_gatka_drills_sword_and", "Gatka drills (sword and stick)", 5.5],
    ["Indian & desi", "n_kalaripayattu_kicks_me", "Kalaripayattu kicks (meipayattu)", 6],
    ["Indian & desi", "n_kalari_chuvadu_footwor", "Kalari chuvadu (footwork sequences)", 5.5],
    ["Indian & desi", "n_thang_ta_manipuri_mart", "Thang-ta (Manipuri martial art)", 6],
    ["Indian & desi", "n_silambam_tamil_staff_f", "Silambam (Tamil staff fighting)", 5.5],
    ["Indian & desi", "n_pari_khanda_rajput_swo", "Pari-khanda (Rajput sword and shield)", 5.5],
    ["Indian & desi", "n_talwar_sword_practice", "Talwar (sword) practice", 5],
    ["Indian & desi", "n_mallakhamb_rope_hangin", "Mallakhamb rope (hanging rope gymnastics)", 5.5],
    ["Indian & desi", "n_mudgar_swings_light_cl", "Mudgar swings, light clubs (reps)", 4.5, "swings", 3],
    ["Indian & desi", "n_meel_swings_indian_clu", "Meel swings (Indian clubs, slow)", 4, "swings", 4],
    ["Indian & desi", "n_sumtola_stone_weight_l", "Sumtola (stone weight) lifting", 5.5],
    ["Indian & desi", "n_gar_nal_stone_ring_swi", "Gar nal (stone ring) swings", 5.5],
    ["Indian & desi", "n_akhada_warm_up_jogging", "Akhada warm-up (jogging and dand)", 5],
    ["Indian & desi", "n_akhada_bodyweight_circ", "Akhada bodyweight circuit", 6.5],
    ["Indian & desi", "n_dand_with_hold_hindu_p", "Dand with hold (Hindu push-up hold)", 5, "reps", 3],
    ["Indian & desi", "n_baithak_100_reps_sessi", "Baithak, 100 reps session", 6, "reps", 2.5],
    ["Indian & desi", "n_sandbag_bori_shoulderi", "Sandbag (bori) shouldering", 6],
    ["Indian & desi", "n_rope_rassa_pulls_akhad", "Rope (rassa) pulls, akhada", 6],
    ["Indian & desi", "n_bhasm_akhada_mud_diggi", "Bhasm (akhada mud) digging", 6],
    ["Indian & desi", "n_himalayan_trek_uphill", "Himalayan trek (uphill)", 7],
    ["Indian & desi", "n_hill_walking_with_back", "Hill walking with backpack", 6.5],
    ["Indian & desi", "n_kanwar_yatra_walk", "Kanwar yatra walk", 4],
    ["Indian & desi", "n_padyatra_long_pilgrima", "Padyatra (long pilgrimage walk)", 4],
    ["Indian & desi", "n_giri_pradakshina_hill_", "Giri pradakshina (hill circumambulation)", 4],
    ["Indian & desi", "n_temple_steps_climbing_", "Temple steps climbing (Tirupati Alipiri)", 7],
    ["Indian & desi", "n_vaishno_devi_trek", "Vaishno Devi trek", 6.5],
    ["Indian & desi", "n_kailash_or_char_dham_p", "Kailash or Char Dham parikrama trek", 6.5],
    ["Indian & desi", "n_ghat_walking_riverside", "Ghat walking (riverside steps)", 4.5],
    ["Indian & desi", "n_village_cycling_bicycl", "Village cycling (bicycle on rural roads)", 6],
    ["Indian & desi", "n_rassi_kood_skipping_ro", "Rassi kood (skipping rope, desi)", 10, "jumps", 0.5],
    ["Indian & desi", "n_kancha_marbles_and_kne", "Kancha (marbles) and kneeling games", 2.5],
    ["Indian & desi", "n_langdi_hopscotch", "Langdi (hopscotch)", 4],
    ["Indian & desi", "n_pithu_seven_stones_pla", "Pithu (seven stones), playground", 5.5],
    ["Indian & desi", "n_vish_amrit_tag_game", "Vish amrit (tag game)", 6],
    ["Indian & desi", "n_gully_cricket", "Gully cricket", 5],
    ["Indian & desi", "n_tennis_ball_cricket", "Tennis-ball cricket", 5],
    ["Indian & desi", "n_street_football_gully_", "Street football (gully football)", 7],
    ["Indian & desi", "n_kho_kho_drills", "Kho-kho drills", 6.5],
    ["Indian & desi", "n_kabaddi_raid_drills", "Kabaddi raid drills", 7],
    ["Indian & desi", "n_rural_wrestling_mitti_", "Rural wrestling (mitti kushti)", 6.5],
    ["Indian & desi", "n_bullock_cart_riding_an", "Bullock cart riding and walking alongside", 3],
    ["Indian & desi", "n_rangoli_or_kolam_drawi", "Rangoli or kolam drawing (bending)", 2.3],
    ["Dance & classes", "n_bihu_dance", "Bihu dance", 5],
    ["Dance & classes", "n_dollu_kunitha_drum_dan", "Dollu kunitha (drum dance)", 6.5],
    ["Dance & classes", "n_yakshagana", "Yakshagana", 5],
    ["Dance & classes", "n_kuchipudi", "Kuchipudi", 5.5],
    ["Dance & classes", "n_odissi", "Odissi", 4.5],
    ["Dance & classes", "n_manipuri_dance", "Manipuri dance", 4],
    ["Dance & classes", "n_mohiniyattam", "Mohiniyattam", 4],
    ["Dance & classes", "n_kathakali", "Kathakali", 5],
    ["Dance & classes", "n_chhau_dance", "Chhau dance", 6],
    ["Dance & classes", "n_ghoomar", "Ghoomar", 4],
    ["Dance & classes", "n_kalbelia", "Kalbelia", 5.5],
    ["Dance & classes", "n_giddha", "Giddha", 5],
    ["Dance & classes", "n_garba_navratri_night_3", "Garba, Navratri night (3 hours)", 5.5],
    ["Dance & classes", "n_raas_leela", "Raas leela", 4.5],
    ["Dance & classes", "n_cheraw_bamboo_dance", "Cheraw (bamboo dance)", 4.5],
    ["Dance & classes", "n_bhangra_high_energy", "Bhangra, high energy", 7],
    ["Dance & classes", "n_lavani_fast", "Lavani, fast", 6],
    ["Dance & classes", "n_dhol_tasha_dancing", "Dhol tasha dancing", 6],
    ["Dance & classes", "n_wedding_baraat_dancing", "Wedding baraat dancing", 5.5],
    ["Dance & classes", "n_bollywood_dance_cardio", "Bollywood dance cardio class", 6],
    ["Dance & classes", "n_classical_dance_practi", "Classical dance practice (adavus)", 5],
    ["Dance & classes", "n_folk_dance_workshop", "Folk dance workshop", 5],
    ["Home & outdoors", "n_ploughing_by_hand_khet", "Ploughing by hand (kheti)", 6],
    ["Home & outdoors", "n_digging_the_field_kuda", "Digging the field (kudal, spade)", 6.5],
    ["Home & outdoors", "n_hand_weeding_nirai", "Hand weeding (nirai)", 4],
    ["Home & outdoors", "n_harvesting_crops_by_ha", "Harvesting crops by hand", 5.5],
    ["Home & outdoors", "n_carrying_a_head_load_m", "Carrying a head-load (matka or bundle)", 4.5],
    ["Home & outdoors", "n_drawing_water_from_a_w", "Drawing water from a well", 5],
    ["Home & outdoors", "n_hand_pump_water_handpu", "Hand-pump water (handpump)", 4.5],
    ["Home & outdoors", "n_atta_chakki_grinding", "Atta chakki grinding", 3.5],
    ["Home & outdoors", "n_churning_lassi_mathani", "Churning lassi (mathani)", 3],
    ["Home & outdoors", "n_dhenki_rice_pounding", "Dhenki rice pounding", 5],
    ["Home & outdoors", "n_cow_milking_and_cattle", "Cow milking and cattle care", 3.5],
    ["Home & outdoors", "n_sweeping_the_angan_cou", "Sweeping the angan (courtyard)", 3.3],
    ["Home & outdoors", "n_chopping_wood", "Chopping wood", 6],
    ["Home & outdoors", "n_carrying_firewood", "Carrying firewood", 5],
    ["Home & outdoors", "n_cleaning_the_house_dee", "Cleaning the house (deep clean, festival)", 3.8],
    ["Home & outdoors", "n_whitewashing_and_paint", "Whitewashing and painting walls", 4.5],
    ["Home & outdoors", "n_gardening_bagicha_work", "Gardening, bagicha work", 3.8],
    ["Home & outdoors", "n_terrace_garden_waterin", "Terrace garden watering", 2.5],    ["Yoga & pranayama", "n_vrischikasana_scorpion_p", "Vrischikasana (scorpion pose)", 3.5],
    ["Yoga & pranayama", "n_ashtavakrasana_eight_ang", "Ashtavakrasana (eight-angle pose)", 3.5],
    ["Yoga & pranayama", "n_eka_pada_sirsasana_foot", "Eka pada sirsasana (foot behind head)", 3],
    ["Yoga & pranayama", "n_kapotasana_king_pigeon_p", "Kapotasana (king pigeon pose)", 3],
    ["Yoga & pranayama", "n_parsva_bakasana_side_cro", "Parsva bakasana (side crow pose)", 3.8],
    ["Yoga & pranayama", "n_eka_pada_bakasana_one_le", "Eka pada bakasana (one-leg crow)", 3.8],
    ["Yoga & pranayama", "n_adho_mukha_vrksasana_han", "Adho mukha vrksasana (handstand)", 4],
    ["Yoga & pranayama", "n_pincha_mayurasana_forear", "Pincha mayurasana (forearm stand)", 4],
    ["Yoga & pranayama", "n_bhekasana_frog_pose_pron", "Bhekasana (frog pose, prone)", 2.5],
    ["Yoga & pranayama", "n_baddha_padmasana_bound_l", "Baddha padmasana (bound lotus)", 2.2],
    ["Yoga & pranayama", "n_ardha_padmasana_half_lot", "Ardha padmasana (half lotus)", 1.8],
    ["Yoga & pranayama", "n_kukkutasana_rooster_pose", "Kukkutasana (rooster pose)", 3.5],
    ["Yoga & pranayama", "n_garbha_pindasana_womb_po", "Garbha pindasana (womb pose)", 2.8],
    ["Yoga & pranayama", "n_lolasana_pendant_pose", "Lolasana (pendant pose)", 3.2],
    ["Yoga & pranayama", "n_tolasana_scale_pose", "Tolasana (scale pose)", 3.2],
    ["Yoga & pranayama", "n_utthan_pristhasana_lizar", "Utthan pristhasana (lizard pose)", 2.8],
    ["Yoga & pranayama", "n_anjaneyasana_low_lunge_c", "Anjaneyasana (low lunge, crescent)", 3],
    ["Yoga & pranayama", "n_ashwa_sanchalanasana_equ", "Ashwa sanchalanasana (equestrian pose)", 2.8],
    ["Yoga & pranayama", "n_vatayanasana_horse_face", "Vatayanasana (horse face pose)", 2.8],
    ["Yoga & pranayama", "n_parighasana_gate_pose", "Parighasana (gate pose)", 2.5],
    ["Yoga & pranayama", "n_supta_virasana_reclined", "Supta virasana (reclined hero)", 2],
    ["Yoga & pranayama", "n_supta_vajrasana_reclined", "Supta vajrasana (reclined thunderbolt)", 2],
    ["Yoga & pranayama", "n_ardha_halasana_half_plou", "Ardha halasana (half plough)", 2.5],
    ["Yoga & pranayama", "n_karnapidasana_ear_pressu", "Karnapidasana (ear pressure pose)", 2.5],
    ["Yoga & pranayama", "n_niralamba_sarvangasana_u", "Niralamba sarvangasana (unsupported shoulder stand)", 3.2],
    ["Yoga & pranayama", "n_ardha_chakrasana_standin", "Ardha chakrasana (standing half wheel)", 2.8],
    ["Yoga & pranayama", "n_ardha_ushtrasana_half_ca", "Ardha ushtrasana (half camel)", 2.5],
    ["Yoga & pranayama", "n_marjaryasana_bitilasana", "Marjaryasana-bitilasana (cat-cow)", 2.5],
    ["Yoga & pranayama", "n_sucirandhrasana_thread_t", "Sucirandhrasana (thread the needle)", 2.2],
    ["Yoga & pranayama", "n_chakravakasana_sunbird_p", "Chakravakasana (sunbird pose)", 2.3],
    ["Yoga & pranayama", "n_shashankasana_hare_pose", "Shashankasana (hare pose)", 2],
    ["Yoga & pranayama", "n_vyaghrasana_tiger_pose", "Vyaghrasana (tiger pose)", 2.8],
    ["Yoga & pranayama", "n_dolphin_pose", "Dolphin pose", 3.5],
    ["Yoga & pranayama", "n_ardha_uttanasana_half_fo", "Ardha uttanasana (half forward fold)", 2.5],
    ["Yoga & pranayama", "n_parivrtta_parsvakonasana", "Parivrtta parsvakonasana (revolved side angle)", 3.2],
    ["Yoga & pranayama", "n_parivrtta_ardha_chandras", "Parivrtta ardha chandrasana (revolved half moon)", 3.3],
    ["Yoga & pranayama", "n_parivrtta_utkatasana_rev", "Parivrtta utkatasana (revolved chair pose)", 3.3],
    ["Yoga & pranayama", "n_viparita_virabhadrasana", "Viparita virabhadrasana (reverse warrior)", 3],
    ["Yoga & pranayama", "n_skandasana_side_lunge_po", "Skandasana (side lunge pose)", 3],
    ["Yoga & pranayama", "n_pasasana_noose_pose", "Pasasana (noose pose)", 3.2],
    ["Yoga & pranayama", "n_parivrtta_janu_sirsasana", "Parivrtta janu sirsasana (revolved head to knee)", 2.5],
    ["Yoga & pranayama", "n_krounchasana_heron_pose", "Krounchasana (heron pose)", 2.5],
    ["Yoga & pranayama", "n_akarna_dhanurasana_arche", "Akarna dhanurasana (archer pose)", 2.8],
    ["Yoga & pranayama", "n_purna_matsyendrasana_ful", "Purna matsyendrasana (full spinal twist)", 2.8],
    ["Yoga & pranayama", "n_bhadrasana_gracious_pose", "Bhadrasana (gracious pose)", 2],
    ["Yoga & pranayama", "n_mulabandhasana_root_lock", "Mulabandhasana (root lock pose)", 2.3],
    ["Yoga & pranayama", "n_advasana_reverse_corpse", "Advasana (reverse corpse pose)", 1.4],
    ["Yoga & pranayama", "n_jalandhara_bandha_chin_l", "Jalandhara bandha (chin lock)", 1.5],
    ["Yoga & pranayama", "n_maha_bandha_great_lock", "Maha bandha (great lock)", 1.8],
    ["Yoga & pranayama", "n_khechari_mudra", "Khechari mudra", 1.4],
    ["Yoga & pranayama", "n_shanmukhi_mudra_six_gate", "Shanmukhi mudra (six-gate seal)", 1.4],
    ["Yoga & pranayama", "n_yoni_mudra", "Yoni mudra", 1.4],
    ["Yoga & pranayama", "n_gyan_mudra_meditation", "Gyan mudra meditation", 1.3],
    ["Yoga & pranayama", "n_prana_mudra_practice", "Prana mudra practice", 1.4],
    ["Yoga & pranayama", "n_ashwini_mudra_horse_seal", "Ashwini mudra (horse seal)", 1.8],
    ["Yoga & pranayama", "n_hasta_mudras_hand_seals", "Hasta mudras (hand seals) practice", 1.4],
    ["Yoga & pranayama", "n_pranava_pranayama_om_bre", "Pranava pranayama (Om breathing)", 1.5],
    ["Yoga & pranayama", "n_murcha_pranayama_swoonin", "Murcha pranayama (swooning breath)", 1.6],
    ["Yoga & pranayama", "n_plavini_pranayama_floati", "Plavini pranayama (floating breath)", 1.6],
    ["Yoga & pranayama", "n_vatakrama_kapalbhati", "Vatakrama kapalbhati", 2.8],
    ["Yoga & pranayama", "n_vyutkrama_kapalbhati", "Vyutkrama kapalbhati", 2.5],
    ["Yoga & pranayama", "n_sheetkrama_kapalbhati", "Sheetkrama kapalbhati", 2.5],
    ["Yoga & pranayama", "n_viloma_pranayama_interru", "Viloma pranayama (interrupted breath)", 1.6],
    ["Yoga & pranayama", "n_pratiloma_pranayama", "Pratiloma pranayama", 1.6],
    ["Yoga & pranayama", "n_anulom_vilom_with_breath", "Anulom vilom with breath retention", 1.8],
    ["Yoga & pranayama", "n_sama_vritti_equal_breath", "Sama vritti (equal breathing)", 1.4],
    ["Yoga & pranayama", "n_dirga_pranayama_three_pa", "Dirga pranayama (three-part breath)", 1.5],
    ["Yoga & pranayama", "n_vaman_dhauti_kunjal_kriy", "Vaman dhauti (kunjal kriya)", 2],
    ["Yoga & pranayama", "n_laghu_shankha_prakshalan", "Laghu shankha prakshalana (short cleansing)", 3],
    ["Yoga & pranayama", "n_sutra_neti_thread_nasal", "Sutra neti (thread nasal cleansing)", 1.6],
    ["Yoga & pranayama", "n_mindfulness_meditation", "Mindfulness meditation", 1.3],
    ["Yoga & pranayama", "n_metta_loving_kindness_me", "Metta (loving-kindness) meditation", 1.3],
    ["Yoga & pranayama", "n_gayatri_mantra_japa", "Gayatri mantra japa", 1.3],
    ["Yoga & pranayama", "n_mala_japa_chanting_with", "Mala japa (chanting with beads)", 1.4],
    ["Yoga & pranayama", "n_chakra_meditation", "Chakra meditation", 1.3],
    ["Yoga & pranayama", "n_ajapa_japa", "Ajapa japa", 1.3],
    ["Yoga & pranayama", "n_antar_mouna_inner_silenc", "Antar mouna (inner silence)", 1.3],
    ["Yoga & pranayama", "n_kirtan_bhajan_singing_se", "Kirtan / bhajan singing (seated)", 1.8],
    ["Yoga & pranayama", "n_hanuman_chalisa_recitati", "Hanuman Chalisa recitation (seated)", 1.4],
    ["Yoga & pranayama", "n_sandhya_vandanam_daily_p", "Sandhya vandanam / daily prayers", 1.5],
    ["Yoga & pranayama", "n_yoga_for_beginners_15_mi", "Yoga for beginners (15 min)", 2.3],
    ["Yoga & pranayama", "n_yoga_for_back_strength", "Yoga for back strength", 2.8],
    ["Yoga & pranayama", "n_hip_opening_yoga_flow", "Hip-opening yoga flow", 2.8],
    ["Yoga & pranayama", "n_yoga_for_core_strength", "Yoga for core strength", 3.5],
    ["Yoga & pranayama", "n_yoga_for_flexibility_and", "Yoga for flexibility and splits prep", 2.8],
    ["Yoga & pranayama", "n_yoga_for_immunity", "Yoga for immunity", 2.5],
    ["Yoga & pranayama", "n_yoga_for_asthma_and_lung", "Yoga for asthma and lungs", 2.3],
    ["Yoga & pranayama", "n_yoga_for_migraine_relief", "Yoga for migraine relief", 2],
    ["Yoga & pranayama", "n_yoga_for_menstrual_cramp", "Yoga for menstrual cramps", 2],
    ["Yoga & pranayama", "n_yoga_for_menopause", "Yoga for menopause", 2.3],
    ["Yoga & pranayama", "n_yoga_for_arthritis_gentl", "Yoga for arthritis (gentle)", 2],
    ["Yoga & pranayama", "n_yoga_for_obesity_gentle", "Yoga for obesity (gentle start)", 2.8],
    ["Yoga & pranayama", "n_yoga_for_heart_health", "Yoga for heart health", 2.3],
    ["Yoga & pranayama", "n_morning_energy_yoga", "Morning energy yoga", 3],
    ["Yoga & pranayama", "n_yoga_for_women_after_40", "Yoga for women after 40", 2.5],
    ["Yoga & pranayama", "n_yoga_for_wrist_and_hand", "Yoga for wrist and hand care", 2],
    ["Yoga & pranayama", "n_yoga_for_feet_and_ankles", "Yoga for feet and ankles", 2],
    ["Yoga & pranayama", "n_yoga_for_slim_thighs", "Yoga for slim thighs", 3.3],
    ["Yoga & pranayama", "n_yoga_for_toned_arms", "Yoga for toned arms", 3.5],
    ["Yoga & pranayama", "n_yoga_for_height_stretchi", "Yoga for height (stretching poses)", 2.6],
    ["Yoga & pranayama", "n_post_workout_recovery_yo", "Post-workout recovery yoga", 2.2],
    ["Yoga & pranayama", "n_yoga_for_swimmers", "Yoga for swimmers", 2.6],
    ["Yoga & pranayama", "n_yoga_for_students_focus", "Yoga for students (focus and memory)", 2.2],
    ["Yoga & pranayama", "n_baba_ramdev_pranayama_ro", "Baba Ramdev pranayama routine (8 pranayamas)", 2.2],
    ["Yoga & pranayama", "n_patanjali_yoga_sequence", "Patanjali yoga sequence (Ramdev style)", 2.8],
    ["Yoga & pranayama", "n_art_of_living_routine_su", "Art of Living routine (Sudarshan kriya session)", 2.2],
    ["Yoga & pranayama", "n_isha_hatha_yoga_upa_yoga", "Isha Hatha yoga (Upa yoga)", 2.5],
    ["Yoga & pranayama", "n_isha_surya_kriya", "Isha Surya Kriya", 3],
    ["Yoga & pranayama", "n_shambhavi_mahamudra_kriy", "Shambhavi Mahamudra kriya", 1.8],
    ["Yoga & pranayama", "n_bihar_school_satyananda", "Bihar School (Satyananda) yoga sequence", 2.6],
    ["Yoga & pranayama", "n_ashtanga_primary_series", "Ashtanga primary series", 5],
    ["Yoga & pranayama", "n_ashtanga_half_primary", "Ashtanga half primary", 4.5],
    ["Yoga & pranayama", "n_ashtanga_second_series_i", "Ashtanga second series (intermediate)", 5.2],
    ["Yoga & pranayama", "n_baptiste_power_vinyasa", "Baptiste power vinyasa", 4.5],
    ["Yoga & pranayama", "n_forrest_yoga", "Forrest yoga", 4],
    ["Yoga & pranayama", "n_anusara_yoga", "Anusara yoga", 3],
    ["Yoga & pranayama", "n_yogilates", "Yogilates", 3.2],
    ["Yoga & pranayama", "n_yoga_sculpt_with_light_w", "Yoga sculpt (with light weights)", 4.2],
    ["Yoga & pranayama", "n_yoga_with_dumbbells", "Yoga with dumbbells", 3.8],
    ["Yoga & pranayama", "n_slow_flow_yoga", "Slow flow yoga", 2.8],
    ["Yoga & pranayama", "n_sunrise_yoga_on_the_terr", "Sunrise yoga on the terrace", 2.5],
    ["Yoga & pranayama", "n_surya_namaskar_12_rounds", "Surya namaskar, 12 rounds", 5, "rounds", 60],
    ["Yoga & pranayama", "n_surya_namaskar_24_rounds", "Surya namaskar, 24 rounds", 5.2, "rounds", 55],
    ["Yoga & pranayama", "n_surya_namaskar_with_brea", "Surya namaskar with breath retention", 4.5, "rounds", 75],
    ["Yoga & pranayama", "n_pawanmuktasana_series_1", "Pawanmuktasana series 1 (joints)", 2],
    ["Yoga & pranayama", "n_pawanmuktasana_series_2", "Pawanmuktasana series 2 (digestive)", 2.3],
    ["Yoga & pranayama", "n_pawanmuktasana_series_3", "Pawanmuktasana series 3 (energy)", 2.5],
    ["Yoga & pranayama", "n_shakti_bandha_asanas", "Shakti bandha asanas", 2.4],
    ["Yoga & pranayama", "n_yogic_jogging_in_place", "Yogic jogging (in place)", 4.5],
    ["Yoga & pranayama", "n_sandhi_shodhana_joint_cl", "Sandhi shodhana (joint cleansing)", 2],
    ["Yoga & pranayama", "n_urdhva_hastasana_raised", "Urdhva hastasana (raised arms pose)", 2],
    ["Yoga & pranayama", "n_shithilikarana_loosening", "Shithilikarana (loosening practices)", 2.2],
    ["Indian & desi", "n_hanuman_dand_hindu_push", "Hanuman dand (Hindu push-up variation)", 8, "reps", 4],
    ["Indian & desi", "n_sher_dand_lion_push_up", "Sher dand (lion push-up)", 8.3, "reps", 4],
    ["Indian & desi", "n_vrishchik_dand_scorpion", "Vrishchik dand (scorpion dand)", 8.3, "reps", 4],
    ["Indian & desi", "n_dand_with_clap", "Dand with clap", 9, "reps", 3.5],
    ["Indian & desi", "n_baithak_with_mudgar_club", "Baithak with mudgar (club squat)", 8.5, "reps", 3.5],
    ["Indian & desi", "n_gada_360_mace_swings", "Gada 360 (mace swings)", 6.5, "swings", 4],
    ["Indian & desi", "n_gada_10_to_2_mace_swings", "Gada 10-to-2 (mace swings)", 6, "swings", 3.5],
    ["Indian & desi", "n_kushti_ground_work_wrest", "Kushti ground work (wrestling drills)", 7],
    ["Indian & desi", "n_kushti_neck_bridging", "Kushti neck bridging", 4.5],
    ["Indian & desi", "n_rope_climbing_rassa_legl", "Rope climbing (rassa), legless", 9],
    ["Indian & desi", "n_akhada_hand_walking", "Akhada hand-walking", 6.5],
    ["Indian & desi", "n_pakad_wrestling_grip_tra", "Pakad (wrestling grip) training", 5],
    ["Indian & desi", "n_tractor_tyre_drag", "Tractor tyre drag", 8],
    ["Indian & desi", "n_lathi_stick_twirling", "Lathi (stick) twirling", 5],
    ["Indian & desi", "n_lathi_khela_bengal_stick", "Lathi khela (Bengal stick fighting)", 6.5],
    ["Indian & desi", "n_dhal_talwar_sword_and_sh", "Dhal talwar (sword and shield) drills", 6.5],
    ["Indian & desi", "n_urumi_flexible_sword_pra", "Urumi (flexible sword) practice", 6.5],
    ["Indian & desi", "n_varma_adi_pressure_point", "Varma adi (pressure-point martial art)", 5.5],
    ["Indian & desi", "n_kalari_marma_self_defenc", "Kalari marma (self-defence drills)", 5.5],
    ["Indian & desi", "n_kalari_pidichu_grappling", "Kalari pidichu (grappling drills)", 6.5],
    ["Indian & desi", "n_gatka_shastar_vidya", "Gatka shastar vidya", 6],
    ["Indian & desi", "n_musti_yuddha_fist_fighti", "Musti yuddha (fist fighting, Varanasi)", 7.5],
    ["Indian & desi", "n_malla_yuddha_traditional", "Malla yuddha (traditional wrestling)", 8],
    ["Indian & desi", "n_inbuan_wrestling_mizoram", "Inbuan wrestling (Mizoram)", 8],
    ["Indian & desi", "n_sqay_kashmiri_martial_ar", "Sqay (Kashmiri martial art)", 6.5],
    ["Indian & desi", "n_khomlainai_assam_wrestli", "Khomlainai (Assam wrestling)", 8],
    ["Indian & desi", "n_pittu_lagori_full_game", "Pittu (lagori) full game", 5],
    ["Indian & desi", "n_lukka_chhuppi_hide_and_s", "Lukka-chhuppi (hide and seek)", 3.8],
    ["Indian & desi", "n_pakda_pakdi_chase_tag", "Pakda-pakdi (chase tag)", 6.5],
    ["Indian & desi", "n_sack_race_village_fair", "Sack race (village fair)", 8],
    ["Indian & desi", "n_three_legged_race", "Three-legged race", 6.5],
    ["Indian & desi", "n_tug_of_war_rassa_kashi", "Tug of war (rassa-kashi)", 6],
    ["Indian & desi", "n_dahi_handi_human_pyramid", "Dahi handi (human pyramid)", 6],
    ["Indian & desi", "n_kabaddi_match_play", "Kabaddi, match play", 7.5],
    ["Indian & desi", "n_kabaddi_circle_style", "Kabaddi, circle style", 7.5],
    ["Indian & desi", "n_rath_yatra_rope_pulling", "Rath yatra rope pulling", 5],
    ["Indian & desi", "n_ganesh_visarjan_processi", "Ganesh visarjan procession walk", 4],
    ["Indian & desi", "n_vallam_kali_snake_boat_r", "Vallam kali (snake boat rowing)", 7],
    ["Sports", "n_polo", "Polo", 7.5],
    ["Sports", "n_sepak_takraw", "Sepak takraw", 6],
    ["Sports", "n_river_rafting_rishikesh", "River rafting (Rishikesh)", 5],
    ["Indian & desi", "n_valley_of_flowers_trek", "Valley of Flowers trek", 6],
    ["Indian & desi", "n_hampta_pass_trek", "Hampta Pass trek", 7],
    ["Indian & desi", "n_kedarkantha_trek", "Kedarkantha trek", 7],
    ["Indian & desi", "n_roopkund_trek", "Roopkund trek", 7.5],
    ["Indian & desi", "n_triund_trek", "Triund trek", 6.5],
    ["Indian & desi", "n_sandakphu_trek", "Sandakphu trek", 7],
    ["Indian & desi", "n_har_ki_dun_trek", "Har Ki Dun trek", 7],
    ["Indian & desi", "n_kheerganga_trek", "Kheerganga trek", 6],
    ["Indian & desi", "n_brahmatal_trek", "Brahmatal trek", 7],
    ["Indian & desi", "n_chadar_trek_frozen_river", "Chadar trek (frozen river)", 7.5],
    ["Indian & desi", "n_hemkund_sahib_climb", "Hemkund Sahib climb", 7],
    ["Indian & desi", "n_amarnath_yatra_trek", "Amarnath yatra trek", 6.5],
    ["Indian & desi", "n_kedarnath_trek_16_km", "Kedarnath trek (16 km)", 6.5],
    ["Indian & desi", "n_sabarimala_hill_climb", "Sabarimala hill climb", 6.5],
    ["Indian & desi", "n_palani_temple_steps_clim", "Palani temple steps climbing", 7.5],
    ["Indian & desi", "n_govardhan_parikrama", "Govardhan parikrama", 3.8],
    ["Indian & desi", "n_narmada_parikrama_long_w", "Narmada parikrama (long walk)", 4],
    ["Indian & desi", "n_pandharpur_wari_palkhi_w", "Pandharpur wari (palkhi walk)", 4.5],
    ["Indian & desi", "n_girnar_10_000_steps_clim", "Girnar 10,000 steps climb", 8],
    ["Indian & desi", "n_gommateshwara_steps_shra", "Gommateshwara steps (Shravanabelagola)", 7],
    ["Indian & desi", "n_sinhagad_fort_trek", "Sinhagad fort trek", 7],
    ["Indian & desi", "n_raigad_fort_climb", "Raigad fort climb", 7],
    ["Indian & desi", "n_harishchandragad_trek", "Harishchandragad trek", 7],
    ["Indian & desi", "n_lohagad_fort_trek", "Lohagad fort trek", 6.5],
    ["Indian & desi", "n_western_ghats_monsoon_tr", "Western Ghats monsoon trek", 6.5],
    ["Indian & desi", "n_nature_trail_walking", "Nature trail walking", 4.3],
    ["Indian & desi", "n_sunrise_hill_walk", "Sunrise hill walk", 5.5],
    ["Indian & desi", "n_jogging_at_the_maidan", "Jogging at the maidan", 7],
    ["Indian & desi", "n_nukkad_street_corner_bad", "Nukkad (street corner) badminton", 5],
    ["Dance & classes", "n_theyyam_dance", "Theyyam dance", 6],
    ["Dance & classes", "n_kolattam_stick_dance", "Kolattam (stick dance)", 5],
    ["Dance & classes", "n_kummi_circle_clap_dance", "Kummi (circle clap dance)", 4.5],
    ["Dance & classes", "n_karagattam_pot_balancing", "Karagattam (pot balancing dance)", 5.5],
    ["Dance & classes", "n_oyilattam_tamil_folk_dan", "Oyilattam (Tamil folk dance)", 5.5],
    ["Dance & classes", "n_sattriya_dance", "Sattriya dance", 4.5],
    ["Dance & classes", "n_tamasha_maharashtrian_fo", "Tamasha (Maharashtrian folk theatre dance)", 5.5],
    ["Dance & classes", "n_nati_dance_himachal", "Nati dance (Himachal)", 5],
    ["Dance & classes", "n_chakri_dance_kashmir", "Chakri dance (Kashmir)", 4.5],
    ["Dance & classes", "n_dumhal_dance_kashmir", "Dumhal dance (Kashmir)", 5],
    ["Dance & classes", "n_jhumar_dance", "Jhumar dance", 5],
    ["Dance & classes", "n_chari_dance_rajasthan", "Chari dance (Rajasthan)", 5],
    ["Dance & classes", "n_bhavai_dance_pot_balanci", "Bhavai dance (pot balancing)", 5.5],
    ["Dance & classes", "n_teratali_dance_rajasthan", "Teratali dance (Rajasthan)", 4.5],
    ["Dance & classes", "n_koli_dance", "Koli dance", 5],
    ["Dance & classes", "n_dhangari_gaja_dance", "Dhangari gaja dance", 5.5],
    ["Dance & classes", "n_padayani_kerala_ritual_d", "Padayani (Kerala ritual dance)", 5],
    ["Dance & classes", "n_thiruvathira_kerala_grou", "Thiruvathira (Kerala group dance)", 4.3],
    ["Dance & classes", "n_poikkal_kuthirai_dummy_h", "Poikkal kuthirai (dummy horse dance)", 5.5],
    ["Dance & classes", "n_kirtan_dance_hare_krishn", "Kirtan dance (Hare Krishna)", 5],
    ["Dance & classes", "n_bhangra_hiit_class", "Bhangra HIIT class", 8],
    ["Dance & classes", "n_bollywood_bhangra_cardio", "Bollywood Bhangra cardio (30 min)", 7],
    ["Dance & classes", "n_pung_cholom_manipuri_dru", "Pung cholom (Manipuri drum dance)", 6],
    ["Dance & classes", "n_santhali_dance", "Santhali dance", 5],
    ["Dance & classes", "n_rouff_dance", "Rouff dance", 4.5],
    ["Home & outdoors", "n_kneading_atta_dough_by_h", "Kneading atta dough by hand", 3],
    ["Home & outdoors", "n_making_papad_and_pickles", "Making papad and pickles at home", 2.8],
    ["Home & outdoors", "n_pounding_in_a_mortar_okh", "Pounding in a mortar (okhli-musal)", 4],
    ["Home & outdoors", "n_carrying_two_water_pots", "Carrying two water pots (from the well)", 5.5],
    ["Home & outdoors", "n_beating_clothes_at_the_g", "Beating clothes at the ghat (dhobi)", 5],
    ["Home & outdoors", "n_wringing_and_hanging_clo", "Wringing and hanging clothes", 2.8],
    ["Home & outdoors", "n_making_cow_dung_cakes_up", "Making cow-dung cakes (uple)", 3.5],
    ["Home & outdoors", "n_stacking_hay_bhusa", "Stacking hay (bhusa)", 6],
    ["Home & outdoors", "n_threshing_grain", "Threshing grain", 6],
    ["Home & outdoors", "n_winnowing_grain_soop", "Winnowing grain (soop)", 3.5],
    ["Home & outdoors", "n_paddy_planting_rice_tran", "Paddy planting (rice transplanting)", 5.5],
    ["Home & outdoors", "n_sugarcane_cutting", "Sugarcane cutting", 6.5],
    ["Home & outdoors", "n_cotton_picking", "Cotton picking", 4],
    ["Home & outdoors", "n_tea_leaf_plucking", "Tea leaf plucking", 4],
    ["Home & outdoors", "n_coconut_tree_climbing", "Coconut tree climbing", 7.5],
    ["Home & outdoors", "n_fishing_net_casting", "Fishing net casting", 4.5],
    ["Home & outdoors", "n_rowing_a_country_boat_na", "Rowing a country boat (nauka)", 5],
    ["Home & outdoors", "n_pulling_a_thela_hand_car", "Pulling a thela (hand cart)", 6],
    ["Home & outdoors", "n_pulling_a_rickshaw", "Pulling a rickshaw", 7],
    ["Home & outdoors", "n_carrying_bricks_construc", "Carrying bricks (construction work)", 7],
    ["Home & outdoors", "n_masonry_and_plastering", "Masonry and plastering", 5.5],
    ["Home & outdoors", "n_langar_seva_cooking_and", "Langar seva (cooking and serving)", 3.5],
    ["Home & outdoors", "n_temple_seva_cleaning_and", "Temple seva (cleaning and serving)", 3.2],
    ["Home & outdoors", "n_standing_and_selling_at", "Standing and selling at a shop", 2.3],
    ["Home & outdoors", "n_street_vending_walking_w", "Street vending (walking with cart)", 4],
    ["Home & outdoors", "n_puja_and_festival_prepar", "Puja and festival preparation", 2.8],
  ];
  // Inside Yoga & pranayama the common styles come first, then the rest in the order they were written
  const YOGA_FIRST = ["yoga", "hatha", "vinyasa", "surya", "poweryoga", "ashtanga", "yin", "hotyoga", "chairyoga", "yogabeginner", "pranayama", "kapal", "anulom", "meditation"];
  const yogaRank = (a) => { if (a.cat !== "Yoga & pranayama") return 0; const i = YOGA_FIRST.indexOf(a.id); return i >= 0 ? i : ["childpose", "downdog", "cobra", "warrior", "treepose"].includes(a.id) ? 400 : 100; };
  // grouped by category in the order of ACT_CATS, so each heading appears once
  const ACTIVITIES = ACT_ROWS.map((r) => ({ cat: r[0], id: r[1], name: r[2], met: r[3], unit: r[4] || null, sec: r[5] || null })).sort((a, b) => ACT_CATS.indexOf(a.cat) - ACT_CATS.indexOf(b.cat) || yogaRank(a) - yogaRank(b));
  const ACT_BY_ID = {}; ACTIVITIES.forEach((a) => { ACT_BY_ID[a.id] = a; });
  // Words people type that are not in a workout's own name
  const CAT_WORDS = {
    "Home: neck & posture": "neck shoulder shoulders posture upper back stretch mobility home",
    "Gym: chest & back": "gym chest back lats pecs", "Gym: shoulders & arms": "gym shoulder shoulders arm arms biceps triceps delts",
    "Gym: legs & glutes": "gym leg legs glutes quads hamstrings calves thighs", "Gym: core": "gym core abs abdominal stomach",
    "Gym: cardio machines": "gym cardio machine machines treadmill indoor", "Strength & gym": "gym weights strength",
    "Home: core": "abs core stomach abdominal home indoor", "Home: legs & glutes": "legs glutes thighs home indoor", "Home: upper body": "arms chest home indoor",
    "Home: cardio": "home indoor cardio", "Mind & body": "yoga indoor relax breathing", "Stretch & mobility": "stretch stretching flexibility indoor", "Bodyweight": "home no equipment indoor",
    "Dance & classes": "class indoor", "Walk & run": "walk run outdoor", "Cardio & cycling": "cardio gym machine", "HIIT & circuits": "hiit cardio indoor",
  };
  const ACT_WORDS = { chintuck: "neck chin retraction posture double chin", pullup: "pullups chinups", chinup: "chinups pullups", pushup: "pushups press ups", treadflat: "treadmill walk", treadjog: "treadmill jog", treadrun: "treadmill run", jog: "run", pranayama: "breathing yoga", bench: "chest press", press: "shoulder overhead", rows: "back", kbswing: "kettlebell", legpress: "leg machine", hipthrust: "glutes bridge" };
  const SHOULDER_IDS = new Set(["press", "arnold", "machshoulder", "lateralraise", "frontraise", "reardelt", "facepull", "uprightrow", "shrugs", "pushpress"]);
  // Quick filters shown above the category chips
  Object.assign(CAT_WORDS, { "Indian & desi": "indian desi traditional home gym", "Home & outdoors": "house household home chores housework", "Yoga & pranayama": "yoga asana asanas pranayama kriya meditation breathing indoor relax" });
  Object.assign(ACT_WORDS, {
    kushti: "wrestling akhada pehlwan pehelwan mitti", pehlwani: "pehelwani wrestler desi dand baithak", mudgar: "meel club clubs gada desi", jori: "joda clubs desi", nal: "nall stone lock gar desi", gada: "mace desi",
    ropeclimb: "rassa rope climb", seedi: "stairs steps", terracejog: "chhat roof", morningwalk: "sair subah", parikrama: "mandir temple pilgrim", patang: "kite pathang", gilli: "danda",
    chesttri: "chest day triceps", backbi: "back day biceps", shoulday: "shoulder day traps", legday: "legs day squat", armday: "biceps triceps day", pushday: "ppl split", pullday: "ppl split", fullbody: "full body workout",
    bodybuild: "bodybuilding desi gym", reversepull: "underhand", muscleup: "muscle up", pistol: "single leg squat", hspu: "handstand pushups", lsit: "l sit", deadhang: "bar hang",
    kapal: "kapalbhati breath fire pranayama", anulom: "nadi shodhana alternate nostril pranayama", bhastrika: "bellows pranayama", bhramari: "humming bee pranayama", nidra: "sleep relax", laughter: "hasya",
    pocha: "mop mopping floor cleaning", jhadu: "broom sweeping cleaning", kapde: "laundry clothes washing", bartan: "dishes utensils washing", rotis: "chapati roti cooking kitchen", silbatta: "grinding masala",
    bucketcarry: "water pot matka", bucketlift: "water bucket home weights", bottlecurl: "bottle dumbbell home weights", bottlepress: "bottle dumbbell home weights", backpacksquat: "bag weight", backpackpush: "bag weight",
    lavani: "maharashtra folk", kathak: "classical", bharatnatyam: "classical bharatanatyam", dandiya: "garba navratri", bhangrafit: "punjabi", bollyzumba: "bollywood", cricketbat: "batting nets", cricketbowl: "bowling nets", cricketfield: "fielding",
    trikon: "yoga asana", dhanur: "yoga asana", paschim: "yoga asana", nauka: "yoga asana", setubandha: "yoga asana", halasana: "yoga asana", sarvanga: "yoga asana", vajra: "yoga asana", tadasana: "yoga asana", utkata: "yoga asana", ardhamat: "yoga asana", matsya: "yoga asana", chandra: "moon salutation", sukshma: "light exercise joints", suryafast: "sun salutation",
  });
  const INDIAN_IDS = new Set(["n_vallam_kali_snake_boat_r", "n_polo", "n_sepak_takraw", "n_theyyam_dance", "n_kolattam_stick_dance", "n_kummi_circle_clap_dance", "n_karagattam_pot_balancing", "n_oyilattam_tamil_folk_dan", "n_sattriya_dance", "n_tamasha_maharashtrian_fo", "n_nati_dance_himachal", "n_chakri_dance_kashmir", "n_dumhal_dance_kashmir", "n_jhumar_dance", "n_chari_dance_rajasthan", "n_bhavai_dance_pot_balanci", "n_teratali_dance_rajasthan", "n_koli_dance", "n_dhangari_gaja_dance", "n_padayani_kerala_ritual_d", "n_thiruvathira_kerala_grou", "n_poikkal_kuthirai_dummy_h", "n_kirtan_dance_hare_krishn", "n_bhangra_hiit_class", "n_bollywood_bhangra_cardio", "n_pung_cholom_manipuri_dru", "n_santhali_dance", "n_rouff_dance", "n_kneading_atta_dough_by_h", "n_making_papad_and_pickles", "n_pounding_in_a_mortar_okh", "n_carrying_two_water_pots", "n_beating_clothes_at_the_g", "n_wringing_and_hanging_clo", "n_making_cow_dung_cakes_up", "n_stacking_hay_bhusa", "n_threshing_grain", "n_winnowing_grain_soop", "n_paddy_planting_rice_tran", "n_sugarcane_cutting", "n_cotton_picking", "n_tea_leaf_plucking", "n_coconut_tree_climbing", "n_fishing_net_casting", "n_rowing_a_country_boat_na", "n_pulling_a_thela_hand_car", "n_pulling_a_rickshaw", "n_carrying_bricks_construc", "n_masonry_and_plastering", "n_langar_seva_cooking_and", "n_temple_seva_cleaning_and", "n_standing_and_selling_at", "n_street_vending_walking_w", "n_puja_and_festival_prepar", "dand", "baithak", "gada", "surya", "suryafast", "kabaddi", "khokho", "wrestling", "garba", "bollywood", "pranayama", "hatha", "chandra", "sukshma", "kapal", "anulom", "bhastrika", "bhramari", "nidra", "laughter", "lavani", "kathak", "bharatnatyam", "dandiya", "folkdance", "bhangrafit", "bollyzumba", "pocha", "jhadu", "kapde", "bartan", "rotis", "silbatta", "bucketcarry", "bucketlift", "trikon", "dhanur", "paschim", "nauka", "setubandha", "halasana", "sarvanga", "vajra", "tadasana", "utkata", "ardhamat", "matsya", "carrom", "n_bihu_dance", "n_dollu_kunitha_drum_dan", "n_yakshagana", "n_kuchipudi", "n_odissi", "n_manipuri_dance", "n_mohiniyattam", "n_kathakali", "n_chhau_dance", "n_ghoomar", "n_kalbelia", "n_giddha", "n_garba_navratri_night_3", "n_raas_leela", "n_cheraw_bamboo_dance", "n_bhangra_high_energy", "n_lavani_fast", "n_dhol_tasha_dancing", "n_wedding_baraat_dancing", "n_bollywood_dance_cardio", "n_classical_dance_practi", "n_folk_dance_workshop", "n_ploughing_by_hand_khet", "n_digging_the_field_kuda", "n_hand_weeding_nirai", "n_harvesting_crops_by_ha", "n_carrying_a_head_load_m", "n_drawing_water_from_a_w", "n_hand_pump_water_handpu", "n_atta_chakki_grinding", "n_churning_lassi_mathani", "n_dhenki_rice_pounding", "n_cow_milking_and_cattle", "n_sweeping_the_angan_cou", "n_chopping_wood", "n_carrying_firewood", "n_cleaning_the_house_dee", "n_whitewashing_and_paint", "n_gardening_bagicha_work", "n_terrace_garden_waterin"]);
  const ACT_GROUPS = ["Neck & shoulders", "Home workouts", "Gym workouts", "Indian workouts", "Yoga"];
  function actInGroup(group, a) {
    if (group === "Home workouts") return a.cat.startsWith("Home:") || a.cat === "Stretch & mobility";
    if (group === "Gym workouts") return a.cat.startsWith("Gym:") || a.cat === "Strength & gym";
    if (group === "Indian workouts") return a.cat === "Indian & desi" || INDIAN_IDS.has(a.id);
    if (group === "Yoga") return a.cat === "Yoga & pranayama";
    if (group === "Neck & shoulders") return a.cat === "Home: neck & posture" || SHOULDER_IDS.has(a.id);
    return false;
  }
  // Every word typed must match the name, the category or a related word (so "bench press", "neck", "treadmill", "abs" all work).
  function actSearch(q) {
    const words = String(q || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (!words.length) return [];
    const rank = (a) => { const n = a.name.toLowerCase(); return n.startsWith(words[0]) ? 0 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(words[0])) ? 1 : n.includes(words[0]) ? 2 : 3; };
    return ACTIVITIES.filter((a) => {
      const hay = (a.name + " " + a.cat + " " + (CAT_WORDS[a.cat] || "") + " " + (ACT_WORDS[a.id] || "")).toLowerCase(), hw = hay.split(/[^a-z0-9]+/), flat = hay.replace(/[^a-z0-9]/g, "");
      return words.every((w) => hw.some((h) => h.startsWith(w)) || (w.length >= 5 && flat.includes(w)));
    }).sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name));
  }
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
    const perMin = p.workoutRate != null ? p.workoutRate : activityKcal(PLAN_WORKOUT_MET, p.weightKg, 1); // net kcal per minute of the workouts you chose
    const workoutKcal = Math.round((p.exerciseMin || 0) * perMin);
    const baseTdee = b * (ACTIVITY[p.activity] || ACTIVITY.light).f;
    const tdee = baseTdee + workoutKcal;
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
      bmr: Math.round(b), tdee: Math.round(tdee), baseTdee: Math.round(baseTdee), workoutKcal, kcal, protein, carbs, fat,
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
  /* Steps a logged walk or run adds: steps a minute for the move, times the minutes, a little fewer when easy and more when hard.
     Moves that are not on foot (cycling, gym, yoga, dance) add none. */
  const STEP_RATE = { walk: 100, brisk: 120, powerwalk: 130, hike: 110, incline: 110, treadflat: 105, jog: 155, run8: 165, run10: 170, run12: 175, trail: 150, sprints: 180, treadjog: 160, treadrun: 170, treadint: 150 };
  function stepsPerMin(a) {
    if (!a) return 0;
    if (STEP_RATE[a.id]) return STEP_RATE[a.id];
    if (a.unit) return 0;
    const n = String(a.name || "").toLowerCase();
    if (/walking meditation|slow walk/.test(n)) return 60;
    if (/steps climb|temple steps|girnar|gommateshwara/.test(n)) return 70;
    if (/\b(jog|jogging|running|run)\b/.test(n) && !/cycl|rope/.test(n)) return /fast|very|hard|sprint/.test(n) ? 170 : /in place/.test(n) ? 150 : 160;
    if (/\b(walk|walking|hike|hiking|trek|trail|yatra|padyatra|parikrama|pradakshina|ghat|pilgrim|stroll)\b/.test(n) && !/shop|meditation/.test(n)) return /brisk|power|fast|uphill|trek|hill/.test(n) ? 115 : 105;
    return 0;
  }
  function activitySteps(a, minutes, intensity) { const r = stepsPerMin(a); return r && minutes > 0 ? Math.round(r * minutes * (intensity === "easy" ? 0.9 : intensity === "hard" ? 1.1 : 1)) : 0; }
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

  // ---------- workout plan and goal timeline ----------
  const POPULAR_PREFS = ["brisk", "jog", "cycle", "yoga", "surya", "pushup", "squat", "sidelegraise", "frontlegraise", "chintuck", "bicyclecrunch", "skip"];
  const MIN_WORKOUT = 15; // a sensible daily floor, in minutes
  const prefIds = (prefs) => { const ok = (prefs || []).filter((id) => ACT_BY_ID[id]); return ok.length ? ok : ["brisk"]; };
  // average net kcal per minute across the workouts the user picked
  function prefRate(prefs, kg) { const ids = prefIds(prefs); return (ids.reduce((s, id) => s + (ACT_BY_ID[id].met - 1), 0) / ids.length) * kg / 60; }

  /* Daily minimum minutes. The diet carries a comfortable share of the deficit and workouts cover the rest,
     rounded up to 5 minutes, never below 15 and never above what the person said they can give. */
  function planWorkoutMinutes(p) {
    const cap = Math.max(MIN_WORKOUT, p.capMin || 45), need = ((p.weightKg - p.goalKg) * KCAL_PER_KG) / Math.max(1, p.days);
    if (need <= 0) return MIN_WORKOUT;
    const comfortable = Math.min(0.18 * p.tdeeBase, 500), minutes = (need - comfortable) / Math.max(0.1, p.rate);
    return clamp(Math.ceil(minutes / 5) * 5, MIN_WORKOUT, cap);
  }
  /* One call: the calorie and macro plan plus the daily minimum workout.
     p: { sex, age, heightCm, weightKg, goalKg, days, activity, prefs, capMin } */
  function buildPlan(p) {
    const rate = prefRate(p.prefs, p.weightKg), tdeeBase = bmr(p) * (ACTIVITY[p.activity] || ACTIVITY.light).f;
    const wanted = planWorkoutMinutes({ tdeeBase, weightKg: p.weightKg, goalKg: p.goalKg, days: p.days, rate, capMin: p.capMin });
    const plan = makePlan({ sex: p.sex, age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, goalKg: p.goalKg, days: p.days, activity: p.activity, exerciseMin: wanted, workoutRate: rate });
    const rawNeed = (((p.weightKg - p.goalKg) * KCAL_PER_KG) / Math.max(1, p.days) - Math.min(0.18 * tdeeBase, 500)) / Math.max(0.1, rate);
    plan.workout = { minutes: wanted, rate, kcal: plan.workoutKcal, short: p.goalKg < p.weightKg && Math.ceil(rawNeed / 5) * 5 > Math.max(MIN_WORKOUT, p.capMin || 45), prefs: prefIds(p.prefs) };
    return plan;
  }
  /* Split a minute total across the chosen workouts.
     Rep moves are capped at about 3 minutes of work each (60 push-ups, say); the rest goes to time-based picks like walking.
     If every pick is a rep move the caps widen step by step. Reps come back as sets of about 20 to 25. */
  function workoutItems(prefs, minutes, kg) {
    const acts = prefIds(prefs).map((id) => ACT_BY_ID[id]), n = acts.length;
    let alloc = new Array(n).fill(0);
    for (let mult = 1; mult <= 4; mult++) {
      alloc = new Array(n).fill(0); let remaining = minutes, open = acts.map((_, i) => i);
      while (remaining > 0.01 && open.length) {
        const share = remaining / open.length;
        for (const i of open.slice()) {
          const room = acts[i].unit ? 3 * mult - alloc[i] : Infinity, give = Math.min(share, room);
          alloc[i] += give; remaining -= give; if (room - give <= 0.001) open.splice(open.indexOf(i), 1);
        }
      }
      if (remaining <= 0.01) break;
    }
    return acts.map((a, i) => {
      const rate = ((a.met - 1) * kg) / 60, raw = a.unit ? (alloc[i] * 60) / a.sec : 0, reps = a.unit ? Math.max(1, raw >= 20 ? Math.round(raw / 5) * 5 : Math.round(raw)) : 0;
      const sets = reps ? Math.ceil(reps / 25) : 0;
      return { aid: a.id, name: a.name, unit: a.unit, minutes: Math.max(1, Math.round(alloc[i])), reps, sets, perSet: sets ? Math.ceil(reps / sets) : 0, kcal: Math.round(rate * alloc[i]) };
    });
  }
  const baseTdeeOf = (plan) => (plan.baseTdee != null ? plan.baseTdee : (plan.tdee || 0) - (plan.workoutKcal || 0));

  // What one day really added up to: resting + activity burn minus what was eaten (the plan's target on days with no food logged).
  function dayActual(data, date) {
    const s = daySummary(data, date), hasData = s.logged || s.burned > 0.5 || s.actMin > 0;
    // A day with only a snack logged is probably an unfinished log, not a fast: below 60% of the target counts as on-plan.
    const pl = planFor(data, date), eaten = s.logged && s.eaten >= 0.6 * pl.kcal ? s.eaten : pl.kcal;
    return { hasData, deficit: baseTdeeOf(pl) + s.burned - eaten, burned: s.burned };
  }

  /* Where the person is on the way to the goal and when they will get there at their recent pace. */
  function journey(data, today) {
    const pr = data.profile, pl = data.plan; if (!pr || !pl) return null;
    const goal = pr.goalWeightKg, start = pr.startWeightKg, totalDays = Math.max(1, daysBetween(pr.startDate, pr.targetDate));
    const dir = goal < start - 0.05 ? 1 : goal > start + 0.05 ? -1 : 0;
    if (!dir) return { maintain: true, totalDays };
    const elapsed = Math.max(0, daysBetween(pr.startDate, today)), planDef = pl.deficit || 0;
    let cum = 0; const recent = [];
    for (const d of rangeDays(pr.startDate, today > pr.startDate ? today : pr.startDate)) {
      const a = dayActual(data, d); cum += a.hasData ? a.deficit : planDef;
      if (a.hasData && daysBetween(d, today) < 7) recent.push(a.deficit);
    }
    const estimated = start - cum / KCAL_PER_KG;
    const lastWeighIns = Object.keys(data.weights).filter((d) => d >= pr.startDate && d <= today && daysBetween(d, today) <= 7).sort().slice(-3);
    const measured = lastWeighIns.length ? lastWeighIns.reduce((a, d) => a + data.weights[d], 0) / lastWeighIns.length : null;
    const currentKg = measured != null ? measured : estimated;
    // first weigh-in at or past the goal
    let achievedDate = null;
    for (const d of Object.keys(data.weights).filter((x) => x >= pr.startDate).sort()) { if (dir === 1 ? data.weights[d] <= goal + 0.05 : data.weights[d] >= goal - 0.05) { achievedDate = d; break; } }
    const reached = achievedDate !== null;
    const remainingKg = reached ? 0 : Math.max(0, dir === 1 ? currentKg - goal : goal - currentKg), remainingKcal = remainingKg * KCAL_PER_KG;
    const basis = recent.length >= 3 ? "recent" : "plan", fwd = basis === "recent" ? recent.reduce((a, x) => a + x, 0) / recent.length : planDef;
    const effective = dir * fwd;
    const daysToTarget = Math.max(1, daysBetween(today, pr.targetDate));
    let projectedLeft = null;
    if (!reached) projectedLeft = effective > 50 ? Math.ceil(remainingKcal / effective) : null;
    if (projectedLeft !== null && projectedLeft > 365) projectedLeft = null;
    const projectedFinish = projectedLeft !== null ? addDays(today, projectedLeft) : null;
    const projectedTotal = projectedLeft !== null ? elapsed + projectedLeft : null;
    const achievedDays = reached ? Math.max(1, daysBetween(pr.startDate, achievedDate)) : null;
    return {
      dir, totalDays, elapsed, dayNo: Math.min(elapsed + 1, totalDays), daysToTarget, currentKg, measured: measured != null, remainingKg, remainingKcal,
      requiredPerDay: remainingKcal / daysToTarget, basis, dailyDeficit: fwd, projectedLeft, projectedFinish, projectedTotal,
      daysEarly: projectedTotal !== null ? totalDays - projectedTotal : null, reached, achievedDate, achievedDays, achievedEarly: reached ? totalDays - achievedDays : null,
      progress: Math.max(0, Math.min(1, Math.abs(start - goal) < 0.05 ? 1 : (dir * (start - currentKg)) / Math.abs(start - goal))), startKg: start, goalKg: goal,
    };
  }

  /* Today's workout target, re-worked from what is left to lose and the days left. */
  function workoutToday(data, date, j) {
    const pr = data.profile, pl = data.plan; if (!pr || !pl) return null;
    const kg = latestWeightKg(data, date), prefs = prefIds(pr.workoutPrefs), rate = prefRate(prefs, kg), cap = Math.max(MIN_WORKOUT, pr.workoutCapMin || 45);
    const eatingDeficit = baseTdeeOf(pl) - pl.kcal;                 // what the calorie target alone gives per day
    const needKcal = j && !j.maintain && !j.reached ? Math.max(0, j.requiredPerDay - eatingDeficit) : 0;
    const raw = Math.ceil(needKcal / Math.max(0.1, rate) / 5) * 5, minutes = clamp(raw || MIN_WORKOUT, MIN_WORKOUT, cap), planned = workoutItems(prefs, minutes, kg), goalKcal = planned.reduce((a, x) => a + x.kcal, 0) || minutes * rate;
    const entries = data.exercise.filter((x) => x.date === date), doneKcal = entries.reduce((a, x) => a + x.kcal, 0), doneMin = entries.reduce((a, x) => a + x.min, 0);
    const items = planned.map((it) => { const k = entries.filter((x) => x.aid === it.aid).reduce((a, x) => a + x.kcal, 0); return Object.assign(it, { doneKcal: k, pct: it.kcal ? Math.min(1, k / it.kcal) : 0 }); });
    const leftKcal = Math.max(0, goalKcal - doneKcal);
    return { minutes, goalKcal, rate, short: raw > cap, rawMinutes: raw, doneKcal, doneMin, leftKcal, leftMin: Math.ceil(leftKcal / Math.max(0.1, rate)), pct: goalKcal ? Math.min(1, doneKcal / goalKcal) : 0, done: leftKcal <= 0.5, items, cap };
  }

  // ---------- weekly check-in ----------
  /* The plan that applied on a date: a recalculated plan only takes over from the day it was made. */
  function planFor(data, date) {
    const pl = data.plan; if (!pl) return null;
    const hist = data.planHistory || [];
    if (!hist.length || date >= (pl.createdAt || "0000-00-00")) return pl;
    let best = null; for (const e of hist) if (e.from <= date && (!best || e.from > best.from)) best = e;
    return best ? best.plan : hist[0].plan;
  }
  /* Is a weekly check-in due? A week after the last one, or after the journey began. */
  function checkInDue(data, today) {
    const pr = data.profile; if (!pr || !data.plan) return { due: false };
    const base = pr.lastCheckIn || pr.startDate, days = daysBetween(base, today);
    const snoozed = pr.checkInSnooze && pr.checkInSnooze > today;
    return { due: days >= 7 && !snoozed, days, base, weekNo: Math.max(1, Math.floor(daysBetween(pr.startDate, today) / 7)) };
  }
  /* The last seven days in numbers. */
  function weekSummary(data, today) {
    const days = rangeDays(addDays(today, -6), today), pl = data.plan;
    let loggedDays = 0, eatenSum = 0, targetSum = 0, within = 0, workoutDays = 0, workoutKcal = 0, goalKcalSum = 0, minutes = 0;
    for (const d of days) {
      const s = daySummary(data, d);
      if (s.logged) { loggedDays++; eatenSum += s.eaten; targetSum += s.target; if (s.eaten <= s.budget) within++; }
      const wk = data.exercise.filter((x) => x.date === d); const k = wk.reduce((a, x) => a + x.kcal, 0);
      if (k > 0) workoutDays++; workoutKcal += k; minutes += wk.reduce((a, x) => a + x.min, 0);
      goalKcalSum += (planFor(data, d) || pl).workoutKcal || 0;
    }
    const weighed = days.filter((d) => data.weights[d] != null);
    const change = weighed.length > 1 ? data.weights[weighed[weighed.length - 1]] - data.weights[weighed[0]] : null;
    return { days: days.length, loggedDays, avgEaten: loggedDays ? eatenSum / loggedDays : null, avgTarget: loggedDays ? targetSum / loggedDays : pl.kcal, within, workoutDays, workoutKcal, workoutMinutes: minutes, workoutGoalKcal: goalKcalSum, weighIns: weighed.length, weightChange: change };
  }
  /* A fresh plan for the days that remain, from today's weight. The journey keeps its start date and weight. */
  function checkInPlan(data, today, feeling) {
    const pr = data.profile, j = journey(data, today); if (!pr || !data.plan || !j) return null;
    const cap = clamp((pr.workoutCapMin || 45) + (feeling === "hard" ? -15 : feeling === "easy" ? 15 : 0), 20, 90);
    const reached = !!j.reached, kg = j.maintain ? latestWeightKg(data, today) : j.currentKg;
    let target = pr.targetDate, days = daysBetween(today, target), moved = false;
    if (!reached && days < 14) { target = addDays(today, 14); days = 14; moved = true; }
    if (reached || j.maintain) days = Math.max(14, days);
    const plan = buildPlan({ sex: pr.sex, age: pr.age, heightCm: pr.heightCm, weightKg: kg, goalKg: reached || j.maintain ? kg : pr.goalWeightKg, activity: pr.activity, prefs: pr.workoutPrefs, capMin: cap, days });
    return { plan, weightKg: kg, days, target, moved, cap, feeling: feeling || "ok", reached: reached || !!j.maintain, journey: j };
  }
  /* Put a check-in's plan in place. The old plan is kept in history so past days keep their targets.
     Returns a function that undoes it. */
  function applyCheckIn(data, ci, today, record) {
    const snapshot = JSON.parse(JSON.stringify({ plan: data.plan, profile: data.profile, planHistory: data.planHistory || [], checkIns: data.checkIns || [] }));
    const old = data.plan, np = ci.plan;
    if (!data.planHistory) data.planHistory = [];
    data.planHistory.push({ from: old.createdAt || data.profile.startDate, plan: JSON.parse(JSON.stringify(old)) });
    data.plan = { ver: 2, kcal: np.kcal, protein: np.protein, carbs: np.carbs, fat: np.fat, bmr: np.bmr, tdee: np.tdee, baseTdee: np.baseTdee, workoutKcal: np.workoutKcal, workout: np.workout, deficit: np.deficit, weeklyKg: np.weeklyKg, finishDays: np.finishDays, finishDate: np.finishDays ? addDays(today, np.finishDays) : null, manual: false, createdAt: today };
    data.profile.exerciseGoalMin = np.workout.minutes; data.profile.workoutCapMin = ci.cap; data.profile.targetDate = ci.target;
    if (record) data.profile.lastCheckIn = today;
    return () => { data.plan = snapshot.plan; data.profile = snapshot.profile; data.planHistory = snapshot.planHistory; data.checkIns = snapshot.checkIns; };
  }

  // ---------- overeating: burn plan ----------
  /* What to burn today after eating over target. The daily target already assumes the planned workout, so the
     total to burn today is that workout plus today's share of the overage (at most `cap` kcal). Everything
     logged counts toward it; whatever is too much for one day carries to tomorrow. */
  function burnPlan(s, cap, carryIn) {
    const own = Math.max(0, s.eaten - s.target), old = Math.max(0, carryIn || 0), need = own + old;
    if (need <= 0.5) return null;
    const share = Math.min(need, cap || 500), planned = s.planned || 0, total = planned + share, left = Math.max(0, total - s.burned);
    return { need, own, old, share, planned, total, left, done: left <= 0.5, carry: Math.max(0, need - share), pct: Math.min(1, s.burned / total), burned: s.burned, extra: s.extra };
  }
  /* Extra calories still owed from the last few days. Each logged day adds what it ate over target and takes off
     any burn above its planned workout (eating under target also pays it down). Days with nothing logged pass
     the balance through, and anything older than `window` days is let go. Returns { kcal, since }, where
     `since` is the day the current balance started. */
  function carryIn(data, date, window) {
    const pr = data.profile; if (!pr || !data.plan) return { kcal: 0, since: null };
    let owed = 0, since = null;
    for (let i = window || 3; i >= 1; i--) {
      const d = addDays(date, -i); if (d < pr.startDate) continue;
      const s = daySummary(data, d); if (!s.logged || !s.target) continue;
      const next = Math.max(0, owed + s.eaten - s.target - Math.max(0, s.burned - s.planned));
      if (next > 0.5 && owed <= 0.5) since = d;
      owed = next; if (owed <= 0.5) { owed = 0; since = null; }
    }
    return { kcal: owed, since };
  }
  const BURN_OUT = ["brisk", "jog", "run8", "cycle"], BURN_HOME = ["jj", "highknees", "mc", "burpee", "surya", "homedance", "marching", "stairs"];
  /* Ways to burn `kcal`, outdoors and at home, as minutes and (for rep moves) rep counts. Very long options are left out. */
  function burnWays(kcal, kg) {
    const k = Math.max(0, kcal);
    const way = (id, where) => {
      const a = ACT_BY_ID[id], perMin = ((a.met - 1) * kg) / 60, minutes = Math.ceil(k / perMin);
      const reps = a.unit ? Math.ceil((k / perMin) * 60 / a.sec) : 0;
      let extra = ""; if (id === "brisk") extra = "about " + (Math.ceil(k / kcalPerStep(kg) / 100) * 100).toLocaleString("en-US") + " steps";
      return { aid: id, name: a.name, where, minutes, reps, unit: a.unit, extra };
    };
    const out = BURN_OUT.map((id) => way(id, "out")), home = BURN_HOME.map((id) => way(id, "home")).filter((w) => w.minutes <= 90 || w.aid === "marching");
    return out.concat(home.length >= 4 ? home : BURN_HOME.slice(0, 4).map((id) => way(id, "home")));
  }

  // ---------- reminders ----------
  const REMINDER_DEFAULTS = { weigh: { on: true, time: "07:30" }, breakfast: { on: true, time: "08:30" }, lunch: { on: true, time: "13:00" }, dinner: { on: true, time: "20:00" }, photo: { on: true, time: "08:00" } };
  const REMINDER_LABEL = { weigh: "Weigh in", breakfast: "Log breakfast", lunch: "Log lunch", dinner: "Log dinner", photo: "Weekly photo" };
  const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  function remindersOf(profile) {
    const r = (profile && profile.reminders) || {}, out = {};
    for (const k of Object.keys(REMINDER_DEFAULTS)) out[k] = { on: r[k] && r[k].on !== undefined ? !!r[k].on : REMINDER_DEFAULTS[k].on, time: r[k] && /^\d{2}:\d{2}$/.test(r[k].time || "") ? r[k].time : REMINDER_DEFAULTS[k].time };
    return out;
  }
  /* Reminders that are due now: past their time, not yet done today, not skipped or snoozed.
     Meal reminders stop after 5 hours and the weigh-in after 12. */
  function dueReminders(data, date, nowMin, nowTs, state) {
    const rem = remindersOf(data.profile), out = [];
    for (const id of Object.keys(rem)) {
      const r = rem[id]; if (!r.on || id === "photo") continue; // the weekly photo has its own card on Today and a weekly Calendar alert
      const at = toMin(r.time), win = id === "weigh" ? 720 : 300; if (nowMin < at || nowMin - at > win) continue;
      if (state && state.dismissed && state.dismissed.includes(id)) continue;
      if (state && state.snooze && state.snooze[id] && state.snooze[id] > nowTs) continue;
      if (id === "weigh") { if (data.weights[date] != null) continue; }
      else if (data.foods.some((f) => f.date === date && f.meal === id[0].toUpperCase() + id.slice(1))) continue;
      out.push({ id, label: REMINDER_LABEL[id], time: r.time });
    }
    return out.sort((a, b) => toMin(a.time) - toMin(b.time));
  }
  // A calendar file with a daily repeating event and an alert for each reminder, so the phone itself sends the alerts.
  function icsEscape(t) { return String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function icsFold(line) { const out = []; let rest = line; while (rest.length > 73) { out.push(rest.slice(0, 73)); rest = " " + rest.slice(73); } out.push(rest); return out.join("\r\n"); }
  function remindersICS(profile, fromDate, untilDate, stamp, url) {
    const rem = remindersOf(profile), ymd = (d) => d.replace(/-/g, "");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Fitness Tracker//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
    for (const id of Object.keys(rem)) {
      if (!rem[id].on) continue;
      const at = toMin(rem[id].time), end = at + 15, hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, "0") + String(m % 60).padStart(2, "0") + "00";
      const text = id === "weigh" ? "Step on the scale and log your weight in Fitness Tracker." : id === "photo" ? "Take this week's progress photo in Fitness Tracker." : "Log your " + id + " in Fitness Tracker.";
      let first = fromDate; // the weekly photo falls on the weekday the journey started
      if (id === "photo" && profile && profile.startDate) { const dow = parseISO(profile.startDate).getDay(); while (parseISO(first).getDay() !== dow) first = addDays(first, 1); }
      lines.push("BEGIN:VEVENT", "UID:ft-" + id + "-" + ymd(first) + "@fitness-tracker", "DTSTAMP:" + stamp, "DTSTART:" + ymd(first) + "T" + hhmm(at), "DTEND:" + ymd(first) + "T" + hhmm(end),
        "RRULE:FREQ=" + (id === "photo" ? "WEEKLY" : "DAILY") + ";UNTIL=" + ymd(untilDate) + "T235959", "SUMMARY:" + icsEscape(REMINDER_LABEL[id]), "DESCRIPTION:" + icsEscape(text));
      if (url) lines.push("URL:" + url);
      lines.push("BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(REMINDER_LABEL[id]), "END:VALARM", "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }

  // ---------- progress: stats, streaks, milestones ----------
  /* How one day looks on the consistency calendar. */
  function dayStatus(data, date) {
    const s = daySummary(data, date); let state = "none";
    if (s.logged) { const r = s.budget ? s.eaten / s.budget : 0; state = r <= 1 ? "on" : r <= 1.1 ? "near" : "over"; }
    return { state, workout: s.actMin > 0 || s.actKcal > 0, water: s.fluidMl > 0 && s.fluidMl >= s.waterGoal };
  }
  /* The numbers behind a stretch of days. */
  function rangeStats(data, from, to) {
    const days = rangeDays(from, to), pl = data.plan; let logged = 0, eaten = 0, within = 0, prot = 0, protHit = 0, wMin = 0, wDays = 0, wKcal = 0, stepSum = 0, stepDays = 0, waterHit = 0, waterSum = 0;
    for (const d of days) {
      const s = daySummary(data, d);
      if (s.logged) { logged++; eaten += s.eaten; if (s.eaten <= s.budget) within++; prot += s.p; if (s.p >= 0.9 * pl.protein) protHit++; }
      wMin += s.actMin; wKcal += s.actKcal; if (s.actMin > 0 || s.actKcal > 0) wDays++;
      if (s.steps) { stepSum += s.steps; stepDays++; }
      waterSum += s.fluidMl; if (s.fluidMl > 0 && s.fluidMl >= s.waterGoal) waterHit++;
    }
    const weighed = Object.keys(data.weights).filter((d) => d >= from && d <= to).sort();
    return {
      days: days.length, logged, avgEaten: logged ? eaten / logged : null, within, avgProtein: logged ? prot / logged : null, protHit, workoutMinutes: wMin, workoutDays: wDays, workoutKcal: wKcal,
      avgSteps: stepDays ? stepSum / stepDays : null, waterHit, avgWater: days.length ? waterSum / days.length : 0,
      weightChange: weighed.length > 1 ? data.weights[weighed[weighed.length - 1]] - data.weights[weighed[0]] : null, weighIns: weighed.length,
    };
  }
  /* Current and best run of true values. A day that is still empty today does not break a run that ran to yesterday. */
  function runStats(flags) {
    let best = 0, run = 0; for (const f of flags) { run = f ? run + 1 : 0; if (run > best) best = run; }
    let cur = 0, i = flags.length - 1; if (i >= 0 && !flags[i]) i--; while (i >= 0 && flags[i]) { cur++; i--; }
    return { current: cur, best };
  }
  // The meal streak counts days with at least one food entry (a drink alone does not).
  function streaks(data, today) {
    const f = [], w = [], h = [];
    for (const d of rangeDays(data.profile.startDate, today)) { const st = dayStatus(data, d); f.push(data.foods.some((x) => x.date === d)); w.push(st.workout); h.push(st.water); }
    return { food: runStats(f), workout: runStats(w), water: runStats(h) };
  }
  const STREAK_TIERS = [3, 7, 14, 30, 60, 100];
  const STREAK_NAME = { 3: "Spark", 7: "On a roll", 14: "Two weeks strong", 30: "Unstoppable", 60: "Habit built", 100: "Legend" };
  /* The daily meal-logging streak: current run, best run, the badge it has earned and the next one to aim for.
     A day still empty today does not break the run; it is "at risk" until a meal is logged. */
  function mealStreak(data, today) {
    const sk = streaks(data, today).food, loggedToday = data.foods.some((x) => x.date === today);
    const tier = STREAK_TIERS.filter((t) => sk.current >= t).pop() || 0, next = STREAK_TIERS.find((t) => t > sk.current) || null;
    return { current: sk.current, best: sk.best, loggedToday, atRisk: sk.current > 0 && !loggedToday, tier, name: STREAK_NAME[tier] || "", next, toNext: next ? next - sk.current : 0 };
  }
  /* Things to work toward, each with how far along it is. */
  /* Monthly collage: which photos go where. Columns are the journey weeks that have a photo dated in the month
     (at most six); rows are the poses used that month; each cell is that week's first photo of that pose, or null. */
  function photoMonths(data) {
    const m = {}; for (const p of data.photos || []) { const k = p.date.slice(0, 7); m[k] = (m[k] || 0) + 1; }
    return Object.keys(m).sort().reverse().map((k) => ({ month: k, count: m[k] }));
  }
  function collagePlan(data, month) {
    const pr = data.profile, list = (data.photos || []).filter((p) => p.date.slice(0, 7) === month).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (!pr || !list.length) return { month, weeks: [], rows: [], count: 0, kgFirst: null, kgLast: null, ok: false };
    const allWeeks = [...new Set(list.map((p) => photoWeekNo(pr.startDate, p.date)))].sort((a, b) => a - b).slice(0, 6);
    const make = (pose) => ({ pose, cells: allWeeks.map((w) => list.find((p) => p.pose === pose && photoWeekNo(pr.startDate, p.date) === w) || null) });
    let rows = PHOTO_POSES.map((x) => x[0]).filter((pose) => list.some((p) => p.pose === pose)).map(make);
    const filled = (r) => r.cells.filter(Boolean).length, many = rows.filter((r) => filled(r) >= 2);
    if (many.length) rows = many; // a pose seen in only one week would be a row of empty boxes, so it is left out
    const keep = allWeeks.map((w, i) => rows.some((r) => r.cells[i])), weeks = allWeeks.filter((w, i) => keep[i]);
    rows = rows.map((r) => ({ pose: r.pose, cells: r.cells.filter((c, i) => keep[i]) }));
    const used = new Set(); rows.forEach((r) => r.cells.forEach((c) => c && used.add(c.id)));
    const kgs = list.filter((p) => used.has(p.id)).map((p) => p.kg).filter((k) => typeof k === "number");
    return { month, weeks, rows, count: used.size, kgFirst: kgs.length ? kgs[0] : null, kgLast: kgs.length ? kgs[kgs.length - 1] : null, ok: weeks.length >= 2 };
  }
  /* Photos by journey week up to `today`, and the pick of one photo per week for a run of weeks: the pose used most
     across the run is preferred so the pictures line up (ties go front, side, back); a week without it contributes
     its first photo. */
  function photosByWeek(data, today) {
    const pr = data.profile, by = {}; if (!pr) return by;
    for (const p of (data.photos || []).filter((x) => x.date <= today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) { const w = photoWeekNo(pr.startDate, p.date); (by[w] = by[w] || []).push(p); }
    return by;
  }
  function pickRun(by, run) {
    const order = PHOTO_POSES.map((x) => x[0]), count = (pose) => run.filter((w) => by[w].some((p) => p.pose === pose)).length, pose = order.slice().sort((a, b) => count(b) - count(a) || order.indexOf(a) - order.indexOf(b))[0];
    const cells = run.map((w) => by[w].find((p) => p.pose === pose) || by[w][0]), kgs = cells.map((p) => p.kg).filter((k) => typeof k === "number");
    return { weeks: run, pose, cells, kgFirst: kgs.length ? kgs[0] : null, kgLast: kgs.length ? kgs[kgs.length - 1] : null };
  }
  /* The photos behind a photo streak badge: the first run of `n` consecutive journey weeks that each have a photo,
     one photo per week. Returns null if there was never such a run. */
  function streakPhotos(data, n, today) {
    if (!data.profile) return null;
    const by = photosByWeek(data, today); let run = [];
    for (const w of Object.keys(by).map(Number).sort((a, b) => a - b)) { run = run.length && w === run[run.length - 1] + 1 ? run.concat(w) : [w]; if (run.length >= n) break; }
    return run.length < n ? null : pickRun(by, run);
  }
  /* The photos of the run that is going now (the one the photo streak counts): its latest `max` weeks, or null when
     the run is shorter than two weeks. */
  function currentStreakPhotos(data, today, max) {
    if (!data.profile) return null;
    const by = photosByWeek(data, today), cur = photoWeekNo(data.profile.startDate, today); let w = by[cur] ? cur : cur - 1; const run = [];
    while (by[w]) { run.unshift(w); w--; }
    const use = run.slice(-(max || 8));
    return use.length < 2 ? null : Object.assign(pickRun(by, use), { length: run.length });
  }
  /* The goal photo and the picture to set it against: the earliest earlier photo of the same pose, or failing that
     the earliest earlier photo of any pose. before is null when the goal photo is the only one. Null until a goal
     photo exists. */
  function goalPhotos(data, today) {
    const gp = goalPhotoStatus(data, today); if (!gp.done) return null;
    const after = gp.photo, earlier = (data.photos || []).filter((p) => p.id !== after.id && p.date < after.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const before = earlier.find((p) => p.pose === after.pose) || earlier[0] || null;
    return { before, after, cells: before ? [before, after] : [after] };
  }
  /* Last photos: the latest photo of each pose on or before `to`, in front/side/back order, leaving out a pose whose
     latest photo is more than 21 days older than the newest one overall (it would be a stale reference). */
  function lastPhotos(data, to) {
    const list = (data.photos || []).filter((p) => p.date <= to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); if (!list.length) return [];
    const newest = list[list.length - 1].date, per = PHOTO_POSES.map((x) => x[0]).map((pose) => list.filter((p) => p.pose === pose).pop()).filter(Boolean);
    return per.filter((p) => daysBetween(p.date, newest) <= 21);
  }
  /* Weekly collage: for the seven days ending on `to`, each pose photographed in them (that week's latest photo of
     the pose) next to the latest earlier photo of the same pose. Two columns when any pose has an earlier photo,
     otherwise just this week's. A pose with no earlier photo gets null in the first column. */
  function weekCollagePlan(data, from, to) {
    const list = (data.photos || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), now = list.filter((p) => p.date >= from && p.date <= to);
    const poses = PHOTO_POSES.map((x) => x[0]).filter((pose) => now.some((p) => p.pose === pose));
    const rows = poses.map((pose) => ({ pose, then: list.filter((p) => p.pose === pose && p.date < from).pop() || null, now: now.filter((p) => p.pose === pose).pop() }));
    const compare = rows.some((r) => r.then);
    const out = rows.map((r) => ({ pose: r.pose, cells: compare ? [r.then, r.now] : [r.now] }));
    const used = out.reduce((a, r) => a.concat(r.cells.filter(Boolean)), []).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), kgs = used.map((p) => p.kg).filter((k) => typeof k === "number");
    return { from, to, rows: out, compare, count: used.length, kgFirst: kgs.length ? kgs[0] : null, kgLast: kgs.length ? kgs[kgs.length - 1] : null, ok: out.length > 0 };
  }
  /* Photo streak: runs of consecutive journey weeks with at least one photo. If this week has no photo yet the run
     that ended last week still counts, and "atRisk" says one is needed to keep it going. */
  const PHOTO_STREAK_TIERS = [2, 4, 8];
  function photoStreak(data, today) {
    const pr = data.profile; if (!pr) return { current: 0, best: 0, thisWeek: false, atRisk: false, weeks: 0 };
    const has = new Set((data.photos || []).filter((p) => p.date <= today).map((p) => photoWeekNo(pr.startDate, p.date))), cur = photoWeekNo(pr.startDate, today);
    let best = 0, run = 0, prev = -1;
    for (const w of [...has].sort((a, b) => a - b)) { run = w === prev + 1 ? run + 1 : 1; prev = w; if (run > best) best = run; }
    let w = has.has(cur) ? cur : cur - 1, current = 0;
    while (has.has(w)) { current++; w--; }
    return { current, best, thisWeek: has.has(cur), atRisk: !has.has(cur) && current > 0, weeks: has.size };
  }
  /* The goal weight photo: a photo logged on or after the day the goal weight was first reached. */
  function goalPhotoStatus(data, today) {
    const pr = data.profile; if (!pr || !data.plan) return { reached: false, done: false, pending: false };
    const j = journey(data, today); if (!j || j.maintain || !j.reached) return { reached: false, done: false, pending: false };
    const photo = (data.photos || []).filter((p) => p.date >= j.achievedDate && p.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;
    return { reached: true, date: j.achievedDate, done: !!photo, photo, pending: !photo };
  }
  function milestones(data, today) {
    const pr = data.profile, pl = data.plan; let logDays = 0, workoutDays = 0, waterDays = 0, proteinDays = 0;
    for (const d of rangeDays(pr.startDate, today)) { const s = daySummary(data, d); if (s.logged) { logDays++; if (s.p >= 0.9 * pl.protein) proteinDays++; } if (s.actMin > 0 || s.actKcal > 0) workoutDays++; if (s.fluidMl > 0 && s.fluidMl >= s.waterGoal) waterDays++; }
    const j = journey(data, today), list = [
      { id: "log7", title: "First week", desc: "Log your food on 7 days", value: logDays, target: 7, unit: "days" },
      { id: "log30", title: "30 days logged", desc: "Log your food on 30 days", value: logDays, target: 30, unit: "days" },
      { id: "wk10", title: "Workout habit", desc: "Work out on 10 days", value: workoutDays, target: 10, unit: "days" },
      { id: "wk30", title: "30 workouts", desc: "Work out on 30 days", value: workoutDays, target: 30, unit: "days" },
      { id: "water7", title: "Hydration hero", desc: "Reach your water goal on 7 days", value: waterDays, target: 7, unit: "days" },
      { id: "prot10", title: "Protein pro", desc: "Reach your protein goal on 10 days", value: proteinDays, target: 10, unit: "days" },
    ];
    if (j && !j.maintain) {
      const moved = Math.max(0, j.dir * (pr.startWeightKg - j.currentKg));
      list.push({ id: "kg1", title: "First kilo", desc: "Move 1 kg toward your goal", value: moved, target: 1, unit: "kg" }, { id: "kg5", title: "Five kilos", desc: "Move 5 kg toward your goal", value: moved, target: 5, unit: "kg" },
        { id: "half", title: "Halfway there", desc: "Cover half the distance to your goal weight", value: j.progress * 100, target: 50, unit: "%" }, { id: "goal", title: "Goal reached", desc: "Reach your goal weight", value: j.reached ? 1 : 0, target: 1, unit: "" },
        { id: "goalphoto", title: "Goal photo", desc: "Take a progress photo once you reach your goal weight", value: goalPhotoStatus(data, today).done ? 1 : 0, target: 1, unit: "" });
    }
    const best = streaks(data, today).food.best, pbest = photoStreak(data, today).best;
    for (const t of [3, 7, 14, 30]) list.push({ id: "streak" + t, title: t + "-day streak", desc: "Log a meal " + t + " days in a row", value: best, target: t, unit: "days" });
    for (const t of PHOTO_STREAK_TIERS) list.push({ id: "pstreak" + t, title: t + "-week photo streak", desc: "Log a progress photo " + t + " weeks in a row", value: pbest, target: t, unit: "weeks" });
    return list.map((m) => Object.assign(m, { done: m.value >= m.target, pct: Math.min(1, m.value / m.target) }));
  }

  // ---------- weekly summary ----------
  /* A seven-day digest ending on `end`: the numbers, the same numbers a week earlier, the meal streak at the end
     of the week, badges earned during it, the strongest area and the one to work on next. */
  function weeklyDigest(data, end) {
    const pr = data.profile, pl = data.plan, from0 = addDays(end, -6), from = from0 < pr.startDate ? pr.startDate : from0;
    const stats = (a, b) => {
      const days = rangeDays(a, b), r = rangeStats(data, a, b); let foodDays = 0;
      for (const d of days) if (data.foods.some((x) => x.date === d)) foodDays++;
      return { days: days.length, foodDays, within: r.within, logged: r.logged, protHit: r.protHit, workoutDays: r.workoutDays, workoutMin: r.workoutMinutes, workoutKcal: r.workoutKcal, waterHit: r.waterHit, weighDays: r.weighIns, avgEaten: r.avgEaten, avgSteps: r.avgSteps, weightChange: r.weightChange };
    };
    const cur = stats(from, end), pf = addDays(from0, -7), prev = pf >= pr.startDate ? stats(pf, addDays(from0, -1)) : null;
    const dots = rangeDays(from, end).map((d) => ({ date: d, state: dayStatus(data, d).state, food: data.foods.some((x) => x.date === d) }));
    const sk = streaks(data, end).food, tier = STREAK_TIERS.filter((t) => sk.current >= t).pop() || 0;
    const doneAt = (d) => (d >= pr.startDate ? milestones(data, d).filter((m) => m.done).map((m) => m.id) : []);
    const was = new Set(from > pr.startDate ? doneAt(addDays(from, -1)) : []);
    const badges = milestones(data, end).filter((m) => m.done && !was.has(m.id)).map((m) => m.title);
    const n = cur.days, areas = [
      { key: "log", ratio: cur.foodDays / n, good: "Logged meals on " + cur.foodDays + " of " + n + " days.", next: "Log at least one meal every day to build your streak." },
      { key: "protein", ratio: cur.protHit / n, good: "Hit your protein goal on " + cur.protHit + " of " + n + " days.", next: "Add a protein-rich food to one meal a day." },
      { key: "workout", ratio: Math.min(1, cur.workoutDays / Math.min(n, 5)), good: "Worked out on " + cur.workoutDays + " of " + n + " days.", next: "Fit in a short workout on the days you skipped." },
      { key: "water", ratio: cur.waterHit / n, good: "Reached your water goal on " + cur.waterHit + " of " + n + " days.", next: "Keep a glass of water next to you to reach your water goal." },
      { key: "weigh", ratio: cur.weighDays / n, good: "Weighed in on " + cur.weighDays + " of " + n + " days.", next: "Weigh in every morning so your trend is accurate." },
    ];
    const pics = (data.photos || []).filter((p) => p.date >= from && p.date <= end).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), ps = photoStatus(data, end);
    const photo = { count: pics.length, last: pics.length ? pics[pics.length - 1].date : null, poses: pics.map((p) => p.pose).filter((p, i, a) => a.indexOf(p) === i), needed: ps.first || (ps.days !== null && ps.days >= 7), first: ps.first, days: ps.days, goal: goalPhotoStatus(data, end) };
    const best = areas.reduce((a, b) => (b.ratio > a.ratio ? b : a)), focus = areas.reduce((a, b) => (b.ratio < a.ratio ? b : a));
    return { photo, from, to: end, days: n, cur, prev, dots, streak: { current: sk.current, best: sk.best, tier, name: STREAK_NAME[tier] || "" }, badges, best: best.ratio > 0 ? { key: best.key, text: best.good } : null, focus: focus.ratio < 1 ? { key: focus.key, text: focus.next } : null, target: pl.kcal };
  }

  // ---------- weight history ----------
  const RANGE_DAYS = { "7": 7, "30": 30, "90": 90, "180": 180, "365": 365 };
  /* The span a weight graph covers. The journey's first day is the left edge when the range reaches back further,
     and a graph always shows at least a week. "all" runs to the target date. */
  function weightWindow(key, today, startDate, targetDate) {
    let from = key === "all" ? startDate : addDays(today, -((RANGE_DAYS[key] || 30) - 1));
    if (from < startDate) from = startDate;
    if (daysBetween(from, today) < 6) from = addDays(today, -6);
    const to = key === "all" && targetDate > today ? targetDate : today;
    return { from, to };
  }
  /* Days since the journey began with no weigh-in, newest first. includeToday adds today if it is still empty. */
  function missingWeighDates(data, today, includeToday, limit) {
    const out = [], start = data.profile ? data.profile.startDate : today;
    for (let d = includeToday ? today : addDays(today, -1); d >= start && out.length < (limit || 400); d = addDays(d, -1)) if (data.weights[d] == null) out.push(d);
    return out;
  }
  /* Smoothed weight: for each weigh-in date, the average of weigh-ins in the 7 days up to and including it. */
  function trendAverage(weights, dates, windowDays) {
    const w = windowDays || 7;
    return dates.map((d) => { const vals = dates.filter((x) => x <= d && daysBetween(x, d) < w).map((x) => weights[x]); return { date: d, kg: vals.reduce((a, v) => a + v, 0) / vals.length }; });
  }
  function lastWeighInBefore(weights, date) { let best = null; for (const d of Object.keys(weights)) if (d < date && (best === null || d > best)) best = d; return best; }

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
    // The steps entered for a day are the day's total (from a phone, say), which already holds the walks and runs logged as workouts.
    // So the day's steps are the larger of the two, and walk steps are left out of the extra burn because the workout already counts them.
    const stepsManual = data.steps[date] || 0, stepsWalks = acts.reduce((s, x) => s + (x.steps || 0), 0), steps = Math.max(stepsManual, stepsWalks);
    const base = data.profile ? stepsBaseline(data.profile.activity) : 0;
    const stepKcal = Math.max(0, steps - stepsWalks - base) * kcalPerStep(kg);
    const burned = actKcal + stepKcal;
    const dayPlan = data.plan ? planFor(data, date) : null;
    const target = dayPlan ? dayPlan.kcal : 0;
    const planned = dayPlan && dayPlan.workoutKcal ? dayPlan.workoutKcal : 0; // already counted in the target
    const extra = Math.max(0, burned - planned);
    const budget = target + extra;
    return {
      date, stepsManual, stepsWalks, foods, drinks, drinkKcal, waterMl: water, otherMl: other, fluidMl: water + (countOther ? other : 0), caffeine, waterGoal: waterGoalMl(data), logged: foods.length > 0 || drinks.some((d) => d.kcal > 0), eaten: t.kcal, p: t.p, c: t.c, f: t.f, actMin, actKcal, steps, stepKcal, burned,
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

  /* ---- Weekly progress photos. Only notes live in the data; the pictures are in the phone's own database (photos.js). ---- */
  const PHOTO_POSES = [["front", "Front"], ["side", "Side"], ["back", "Back"]];
  const POSE_ORDER = { front: 0, side: 1, back: 2 };
  /* Week 1 is the week the journey starts. */
  function photoWeekNo(startDate, date) { return Math.max(1, Math.floor(daysBetween(startDate, date) / 7) + 1); }
  function photoWeeks(data, today) {
    const pr = data.profile, start = pr ? pr.startDate : today, map = {};
    for (const p of data.photos || []) { const w = photoWeekNo(start, p.date); (map[w] = map[w] || []).push(p); }
    return Object.keys(map).map(Number).sort((a, b) => b - a).map((w) => {
      const from = addDays(start, (w - 1) * 7), list = map[w].slice().sort((a, b) => (POSE_ORDER[a.pose] ?? 9) - (POSE_ORDER[b.pose] ?? 9) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      const dated = list.map((p) => p.kg).filter((k) => typeof k === "number");
      return { week: w, from, to: addDays(from, 6), photos: list, kg: dated.length ? dated[dated.length - 1] : null };
    });
  }
  /* Is a photo due? The first one is due straight away, then one every seven days. Snoozing hides it until the day it names. */
  function photoStatus(data, today) {
    const pr = data.profile, list = data.photos || [];
    if (!pr) return { due: false, count: 0 };
    const last = list.reduce((m, p) => (p.date > m ? p.date : m), ""), days = last ? daysBetween(last, today) : null;
    const snoozed = !!(data.photoSkip && data.photoSkip > today);
    if (data.photoOff) return { due: false, count: list.length, last: last || null, days, first: !last, week: photoWeekNo(pr.startDate, today) };
    return { count: list.length, last: last || null, days, first: !last, week: photoWeekNo(pr.startDate, today), due: (!last || days >= 7) && !snoozed };
  }

  const api = {
    KCAL_PER_KG, ACTIVITY, ACTIVITIES, stepsPerMin, activitySteps, ACT_CATS, ACT_BY_ID, ACT_GROUPS, actInGroup, actSearch, INTENSITY, workoutCalc, clamp, round, kgToLb, lbToKg,
    iso, parseISO, todayISO, addDays, daysBetween, rangeDays,
    bmr, makePlan, plannedWeight, activityKcal, kcalPerStep, stepsBaseline, burnOptions,
    sumFoods, daySummary, latestWeightKg, waterGoalMl, bmi, minGoalKg, goalProblems, rolloverDate, RANGE_DAYS, burnPlan, carryIn, burnWays, mealStreak, STREAK_TIERS, weeklyDigest, PHOTO_POSES, photoWeekNo, photoWeeks, photoStatus, goalPhotoStatus, photoStreak, PHOTO_STREAK_TIERS, photoMonths, collagePlan, weekCollagePlan, lastPhotos, goalPhotos, streakPhotos, currentStreakPhotos, REMINDER_DEFAULTS, REMINDER_LABEL, remindersOf, dueReminders, remindersICS, dayStatus, rangeStats, runStats, streaks, milestones, planFor, checkInDue, weekSummary, checkInPlan, applyCheckIn, weightWindow, missingWeighDates, trendAverage, lastWeighInBefore, POPULAR_PREFS, MIN_WORKOUT, prefIds, prefRate, planWorkoutMinutes, buildPlan, workoutItems, baseTdeeOf, dayActual, journey, workoutToday,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FT = Object.assign(root.FT || {}, api);
})(typeof self !== "undefined" ? self : this);
