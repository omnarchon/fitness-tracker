# Fitness Tracker (Home Screen web app)

Plain HTML, CSS and JavaScript. No build step, no accounts, no server code. All data stays in the phone's own storage; Excel export and import are built in.

## Preview

Every tab in the dark theme (the default) and the light theme. Both follow the phone's setting when the theme is set to Auto. The screenshots use made-up demo data.

| | Today | Food | Drinks | Activity | Progress |
|---|---|---|---|---|---|
| **Dark** | <img src="docs/screenshots/today-dark.png" alt="Today tab, dark theme" width="150"> | <img src="docs/screenshots/food-dark.png" alt="Food tab, dark theme" width="150"> | <img src="docs/screenshots/drinks-dark.png" alt="Drinks tab, dark theme" width="150"> | <img src="docs/screenshots/move-dark.png" alt="Activity tab, dark theme" width="150"> | <img src="docs/screenshots/progress-dark.png" alt="Progress tab, dark theme" width="150"> |
| **Light** | <img src="docs/screenshots/today-light.png" alt="Today tab, light theme" width="150"> | <img src="docs/screenshots/food-light.png" alt="Food tab, light theme" width="150"> | <img src="docs/screenshots/drinks-light.png" alt="Drinks tab, light theme" width="150"> | <img src="docs/screenshots/move-light.png" alt="Activity tab, light theme" width="150"> | <img src="docs/screenshots/progress-light.png" alt="Progress tab, light theme" width="150"> |

### Progress in full: Overview, Trends, Habits and Photos

The Progress tab has four sections. Here is each one scrolled from top to bottom. The photos shown are drawn sample images.

| | Dark | Light |
|---|---|---|
| **Overview** | <img src="docs/screenshots/progress-overview-dark.png" alt="Progress, overview section, dark theme" width="280"> | <img src="docs/screenshots/progress-overview-light.png" alt="Progress, overview section, light theme" width="280"> |
| **Trends** | <img src="docs/screenshots/progress-trends-dark.png" alt="Progress, trends section, dark theme" width="280"> | <img src="docs/screenshots/progress-trends-light.png" alt="Progress, trends section, light theme" width="280"> |
| **Habits** | <img src="docs/screenshots/progress-habits-dark.png" alt="Progress, habits section, dark theme" width="280"> | <img src="docs/screenshots/progress-habits-light.png" alt="Progress, habits section, light theme" width="280"> |
| **Photos** | <img src="docs/screenshots/progress-photos-dark.png" alt="Progress, photos section, dark theme (sample images)" width="280"> | <img src="docs/screenshots/progress-photos-light.png" alt="Progress, photos section, light theme (sample images)" width="280"> |

## Put it on your iPhone

The app has to be served from an HTTPS address so iOS can install it and keep it working offline. Any static host works. Upload the contents of this folder (index.html at the top level):

- **GitHub Pages:** new repository, upload these files, Settings > Pages > deploy from the main branch.
- **Netlify or Cloudflare Pages:** drag this folder onto the dashboard.

Then on the iPhone:

1. Open the address in **Safari** (not an in-app browser).
2. Tap Share > **Add to Home Screen** > Add.
3. Open the new Fitness icon and set up your goal there.

Set up inside the Home Screen app. iOS keeps Home Screen apps' storage separate from Safari, so anything entered in a Safari tab will not appear in the icon.

## Keeping your data safe

Your data lives on the phone. Settings > **Backup** gives you three ways to keep a copy:

- **Save full backup** makes one `.zip` through the iPhone share sheet (Save to Files, iCloud Drive or OneDrive). Inside: an Excel workbook (Daily Summary, Food Log, Exercise, Weight, Steps, My Foods, Profile, Photo Log), an exact copy of your data, and **all your progress photos**.
- **Export to Excel** saves just the workbook, to read or edit in Excel.
- **Import backup** takes either file. A full backup restores everything, photos included, for a new phone or after clearing data. An Excel workbook restores the logs and plan and leaves your photos as they are. Both ask first and keep a copy of what you had.

| Dark | Light |
| --- | --- |
| <img src="docs/screenshots/backup-card-dark.png" alt="Backup card with Save full backup, Export to Excel and Import backup, dark theme" width="360"> | <img src="docs/screenshots/backup-card-light.png" alt="Backup card, light theme" width="360"> |

### Automatic backup every 12 hours

- Every 12 hours (or every day, or week, your choice) the app keeps its **own copy** of your data and Excel workbook inside the app. It keeps the last 6, plus up to 2 "before a restore" copies. Settings lists them with **Restore** and **Excel** buttons, so a bad import or an accidental change can be undone.
- When a backup file is due, a banner on Today says so. One tap opens the share sheet with the file already built, so you can save it to Files.
- iPhone does not let a web app run in the background or write files by itself. So the in-app copy is taken whenever the app is open or you come back to it, and saving the file needs your tap. The in-app copies sit in the same storage as the app, so they protect against mistakes, not against the phone clearing the app. The saved file is the real backup.
- Turn it off or change how often in Settings. With it off, the app nudges you once a week.

| Dark | Light |
| --- | --- |
| <img src="docs/screenshots/backup-auto-dark.png" alt="Automatic backup card with restore points, dark theme" width="360"> | <img src="docs/screenshots/backup-auto-light.png" alt="Automatic backup card with restore points, light theme" width="360"> |

## Build my body

New users choose **Lose weight** (the original flow: goal weight, date, calories, macros and a daily exercise minimum) or **Build my body**. Existing users stay on Lose weight and can switch either way, from three places:

- a one-time **Want to build muscle?** card on Today (*Not now* hides it and it stays in Settings)
- the **Goal type** card at the top of Settings, which also shows *Switch to Lose weight* for people on Build my body
- a **What next?** card on Progress once the goal weight is reached (*Build my body* or *Maintain*)

A confirm sheet lists what stays (logs, weigh-ins, photos, streaks, reminders, backups, height, age and sex) and what changes (calories and macros, training week and meal plan, goal, journey start). The person's details are already filled in, so the build route asks only for the physique, Gym or Home, and diet. The plan screen compares the old plan with the new one, and a message after switching offers **Undo**, which restores the old plan exactly. The old plan is kept in the history so earlier days keep their targets.

| Card on Today | Confirm | Settings | Compare plans |
| --- | --- | --- | --- |
| <img src="docs/screenshots/switch-today-card.png" alt="Build card on Today" width="150"> | <img src="docs/screenshots/switch-confirm.png" alt="Confirm sheet" width="150"> | <img src="docs/screenshots/switch-settings.png" alt="Goal type card in Settings" width="150"> | <img src="docs/screenshots/switch-plan.png" alt="Plan compared with the current plan" width="150"> |


Build my body asks where you are now and which physique you want: **Slim** is a starting point, and the targets are **Lean**, **Athletic**, **Muscular** and **Bodybuilder** (shown as **Toned**, **Athletic**, **Strong** and **Bodybuilder** for women). Bodybuilder is an advanced goal and is hidden under 18, as is Muscular. There is a figure set for men and one for women. From your height, weight, age and activity it works out:

- a **goal weight** for the physique (fat-free mass index and body fat for your height) and a time estimate: about 1 kg a month at first, slower later, and slower again for women
- **calories** at a slow surplus (or a deficit if you weigh more than the physique would), protein about 1.9 g per kg (2.2 g when losing fat), fat about 25% of calories, carbs for the rest
- a **weekly training plan** for Gym or Home, 4 days for Lean up to 6 for Muscular and Bodybuilder, with rest and yoga days, shown on the Activity tab. *Log this workout* saves the session with its calories
- a **daily meal plan** from the Indian food list for Veg, Egg + veg (egg dishes, no meat), Non-veg (chicken, fish, prawn, mutton and keema at lunch and dinner, with eggs or meat at the other meals) or Vegan, scaled to your calories and protein, on the Today tab with *Add* buttons that put the meals in your log (with Undo)
- a **weekly check-in** that moves calories by 150 kcal when the scale is off the planned pace
- a **Your body goal** card on Progress that shows your start and goal figures with your progress between them

| Goal | Physique | Plan | Training | Meals | Progress |
| --- | --- | --- | --- | --- | --- |
| <img src="docs/screenshots/build-goal-choice.png" alt="Goal choice" width="150"> | <img src="docs/screenshots/build-physique-picker.png" alt="Physique picker" width="150"> | <img src="docs/screenshots/build-plan.png" alt="Build plan" width="150"> | <img src="docs/screenshots/build-training-plan.png" alt="Training plan on the Activity tab" width="150"> | <img src="docs/screenshots/build-meal-plan.png" alt="Meal plan on Today" width="150"> | <img src="docs/screenshots/build-progress.png" alt="Your body goal on Progress" width="150"> |

General guidance, not medical advice. Goal weights and timelines are estimates for natural training.

## Finding foods, drinks and workouts

- **Workouts (Activity tab):** a search bar above your workout list searches all 680+ workouts. Type a word like `chin`, `neck`, `bench press`, `treadmill`, `abs` or `yoga`. Quick filters open **Indian** (mudgar and jori swings, nal lifts, kushti and akhada work, dand, baithak, gada, mallakhamb, kabaddi, yoga asanas and pranayama, folk dance, and household work like pocha and jhadu), **Neck & shoulders** (chin tucks, neck rotations, shoulder rolls, wall angels, lateral raises, face pulls and more), **Home** or **Gym**. The gym lists cover chest, back, shoulders, arms, legs, core and cardio machines; indoor classes include yoga types, barre, kickboxing and group classes.
- **Yoga and more Indian workouts (v60):** a **Yoga** chip (167 items, group *Yoga & pranayama*) gathers yoga styles (hatha, vinyasa, Iyengar, Kundalini, Bikram, restorative, acro, aerial), themed routines (PCOS, thyroid, diabetes, sciatica, sleep, desk yoga, 30-minute fat burn), Surya namaskar variants (slow, with mantras, A and B, the 108 challenge), 90 asanas by name (Vrikshasana, Garudasana, Sirsasana, Chakrasana, Bakasana, Shavasana), kriyas (jal neti, nauli, agnisar, trataka), pranayama (ujjayi, sheetali, surya bhedana, nadi shodhana) and meditations (vipassana, om chanting, body scan). **Indian workouts** adds gatka, Kalaripayattu, silambam, thang-ta, mallakhamb, akhada circuits, treks and pilgrim walks (Himalayan, Tirupati steps, Vaishno Devi, parikrama), desi games (gully cricket, kho-kho, langdi), classical and folk dances (Kathakali, Kuchipudi, Odissi, Bihu, Ghoomar, Giddha) and village work (ploughing, well water, churning lassi, atta chakki).
- **Even more Indian non-veg snacks and starters (v73):** 103 more (439 under Snacks, 239 under Street food). Andhra and Telangana fries (kodi, mamsam, chepa and egg vepudu, boti fry), Tamil and Chettinad (mutton uppu kari, chops fry, kaadai quail fry, shark puttu, chilli parotta), Kerala bakery and seafood (chicken cutlet, rolls, samosa and egg puff, mussel, prawn and squid fry, pork pepper fry), Karnataka and Coorg, Goan and Konkan (recheado fish fry, rissoles, croquettes, patties, sausage fry), Bengali (chicken, mutton and egg kabiraji, fish and chicken chops, Kolkata rolls), Northeast (Assamese pork and duck, Naga ribs, Manipuri chicken), north Indian tandoori (kali mirch tikka, tandoori leg and half chicken, mixed platters, seekh kebab kulcha), Indo-Chinese dry starters, soups (hot and sour, manchow, Hyderabadi marag, yakhni shorba), and high-protein bites (egg muffins, baked meatballs, tuna tikki, chicken jerky, lemon herb and peri peri strips). The Non-veg menu now draws on 32 evening and 9 mid-morning snacks, the Egg menu on 13 and 7.
- **More Indian non-veg snacks and starters (v72):** 109 more (350 under Snacks, 225 under Street food). Chicken starters (Majestic, 555, pepper fry, Karaikudi and Chettinad fry, dragon chicken, Hong Kong chicken, Schezwan lollipop), kebabs (kalmi, banjara, angara, pahadi, bhatti, achari, stuffed Kakori), seafood (Apollo fish, prawn 65, prawn tandoori, butter garlic prawns, squid fry, crab lollipop, Kerala meen varuval, Karwar fish fry, mussels rava fry), egg snacks (bonda, bajji, Bengali egg chop, nargisi kebab, tandoori egg, egg tikka, egg white chaat), mutton (chaap fry, cutlet, Tunday kebab, Kolkata mutton chaap, kola urundai), street rolls, frankies, burgers and momo variants, and high-protein bites (grilled chicken strips, tuna chaat, prawn skewers, low-oil chicken tikka). The Non-veg menu now has 15 evening snacks and 5 mid-morning snacks to draw from, and the Egg menu has 9 and 6.
- **More Indian non-veg lunch and dinner (v71):** 130 more dishes. *Non-veg dishes* (278) adds regional curries: Bengali chicken kosha, rezala and dak bungalow curry, Andhra kodi kura and pulusu, Kerala varutharacha and peralan, Maharashtrian kala masala, Saoji and Kolhapuri pandhra and tambda rassa, Goan caldine, Kashmiri yakhni, and Awadhi and Mughlai chicken. Also mutton (kosha mangsho, kalia, safed maas, junglee maas, aloo gosht, Kerala ularthiyathu, Kashmiri gushtaba and rista, mutton khichda), fish and prawn (ilish, bhetki paturi, chingri malaikari, macha besara, meen mulakittathu, chemmeen roast, pomfret tawa fry, masor tenga, bangude curry), egg, duck and pork dishes. *Meals and Rice* add 64 full plates and biryanis: butter chicken with naan, laal maas with bajra roti, Bengali, Kerala, Chettinad, Andhra, Telangana, Malvani, Kolhapuri, Odia and Assamese meals and thalis, gym-friendly plates, and Thalassery, Dindigul, Sindhi, Awadhi, Lucknowi, Kolkata and Donne biryanis. The Non-veg meal plan draws on them, with about 18 different lunches and dinners, and whole plates scale in quarter portions so a meal lands closer to your calories.
- **More Indian non-veg breakfasts (v70):** 91 more dishes under the Breakfast filter (294 in all): egg dishes (Parsi akuri, egg podimas, Kerala egg roast, Goan ros omelette pav, Karandi omelette, Mughlai-style rolls), keema and kheema (pav, dosa, toast, omelette), kebab and roll breakfasts (Galouti with ulta tawa paratha, Kolkata chicken roll, tikka wraps), Hyderabadi and Lucknow morning dishes (haleem, paya, nihari), Kerala and Mangalore combinations (chicken stew with appam, puttu, idiyappam, pathiri, neer dosa), Tamil kothu parotta, Konkan and Goan (bombil fry with bhakri, kolim pav, sausage pav), Bengali mutton kosha with luchi, Irani cafe and Anglo-Indian plates. Non-veg users now get a meat or egg-and-meat breakfast every day in the meal plan, with a different dish most days.
- **Even more Indian workouts and yoga (v64):** 253 more activities, 940 in all. *Yoga & pranayama* grows to 299 with rarer asanas (scorpion, king pigeon, handstand, forearm stand), mudras and bandhas, more pranayama and kriyas (Viloma, Pratiloma, Vaman dhauti), mantra and mindfulness practices, yoga for asthma, menopause, arthritis and heart health, and whole routines (Ramdev pranayama, Isha Surya Kriya, Ashtanga series, Pawanmuktasana). *Indian workouts* adds akhada and gada drills, Kalari, Lathi and Musti martial arts, village games, Himalayan and fort treks (Kedarkantha, Roopkund, Palani steps, Girnar), folk dances (Theyyam, Karagattam, Kummi) and village and seva work (paddy planting, langar seva).
- **Drinks:** about 400 drinks in eight groups, including a **Lassi & chaas** group (about 60): sweet, salted and flavoured lassis (banana, mango, rose, kesar pista, Amritsari with malai, Jaipuri clay-cup, Banarasi thandai, paan, sattu, protein) and regional buttermilks (Gujarati chaas, jeera and pudina chaas, Karnataka majjige, Kerala sambaram, Maharashtrian taak, Rajasthani chhas, Bengali ghol, Bihari mattha, Odia torani). More desi coolers (lemon barley, panagam, pana, kairi panna, masala and jeera soda), regional coffee (Kumbakonam degree, Mysore filter, karupatti, chukku kaapi), tea (kadak, tandoori, Darjeeling, Kangra, lemongrass), juices (karela, carrot ginger, giloy) and shakes (pista milk, date, sattu protein, golden latte, mango mastani) were added too. The original groups: **Tea** and **Coffee** (cardamom, noon and Sulaimani chai, herbal teas, cafe lattes, Dalgona, filter coffee without sugar), **Juice** (jamun, vegetable juices, ABC, fresh lime soda), **Soft drinks** (Pepsi, Coca-Cola, Thums Up, Sprite, 7UP, Mirinda, Limca, Maaza, Slice, Frooti, Campa, energy drinks, kombucha), **Milk & shakes** (milk types, saffron and date milk, lassis, shakes, protein smoothies, plant milks), **Desi coolers** (shikanji, jaljeera, aam panna, bael and khus sharbat, neer mor, jigarthanda, panakam, ragi malt, jeera and saunf water, Paper Boat) and **Other** (ORS, glucose water, sports drinks). The drink picker has its own search across all groups.
- **Tea:** plain **Chai with sugar** comes by the spoonful (1, 2 or 3 tsp) and by glass size, next to the masala, cutting, kulhad, Irani, doodh patti and jaggery versions.
- **Bread & biscuits:** its own food filter lists Parle-G, Marie Gold, Good Day, Monaco, 50-50, Oreo, Bourbon, digestives, rusk and khari, plus bread slices (white, brown, multigrain, sourdough), pav, bun, brun maska, bread and butter, sandwiches, French toast, cakes and puffs.
- **Pickles and chutneys:** the **Pickles, chutneys & sides** filter grows from 27 to about 155 items: pickles (avakaya, Punjabi and sweet Gujarati mango, chhundo, methia keri, Kerala lime, stuffed chilli, kair sangri, gobhi gajar shalgam, fish, prawn and chicken achar), chutneys (red coconut, curry leaf, gongura, allam, peanut garlic, flaxseed, walnut, Bengali tomato khejur, mango and apple chutney), podis (curry leaf, flaxseed, peanut, sesame, moringa), thokku (tomato, onion, garlic, ginger, mango), murabba and jam, about 20 raitas and pachadis, and simple sides like kachumber and laccha pyaaz. Pickle and podi rows are small servings (a tablespoon), so the calories stay realistic.
- **Rice and biryani:** a **Rice & biryani** filter (about 225) holds every rice dish: about 55 biryanis (Hyderabadi, Lucknowi, Kolkata with potato, Malabar and Thalassery, Ambur, Dindigul, Chettinad, Bangalore donne, Bhatkali, Andhra, Mughlai, Bohri, Memoni, Sindhi, tehri, kathal), pulaos (keema, yakhni, cashew, navratan, thengai paal), south Indian flavoured rice (chitranna, pulihora, mango rice, gongura, thayir sadam, paruppu sadam, keerai sadam), khichdis and bhaat (bhoger khichuri, Hyderabadi khichda, masale bhaat), plain and millet rice (basmati, sona masoori, black rice, foxtail and little millet), fried rice, and rice plates (dal chawal, rajma chawal, macher jhol bhaat). Thalis, combo plates with roti and sabzi stay under Meals & thalis.
- **Breads and rotis:** a **Breads & rotis** filter (about 160) holds every flatbread and loaf in one place: everyday chapati, phulka and tawa roti (plain, ghee, multigrain, methi, palak, stuffed), parathas, naans (peshawari, lachha, cheese garlic), kulchas, bhaturas and puris (kuttu, singhare, methi, khasta), regional breads (jolada rotti, sajje rotti, makka rotla, Goan rice bhakri, Kerala pathiri, nool and coin parotta, Sindhi koki, Kashmiri lavasa and girda, baqarkhani, thepla), and loaves and buns (multigrain, oats, ragi, millet, protein, sourdough, pita, tortilla, ladi pav, poi). Breakfast parathas stay under Breakfast, and biscuits, rusk and cakes stay under Bread & biscuits.
- **Festival and fasting foods (v61):** a **Festival & fasting** filter (about 155) gathers vrat and Navratri foods (kuttu, singhare, rajgira and samak rice dishes, sabudana khichdi, vada and thalipeeth, farali patties, kadhi and dhokla, vrat thalis and Ekadashi, Karva Chauth, Monday and Ayambil meals), prasad and bhog (panchamrit, kanya pujan plate, langar thali, Durga Puja bhog), Kerala sadya plates, Pongal, Sankranti and Lohri foods, Holi, Diwali, Raksha Bandhan and Ganesh Chaturthi treats, Eid, iftar and sehri plates, and Christmas, Parsi, Bihu and Uttarayan specials. Everyday sweets such as modak and gujiya stay under Sweets & desserts.
- **Snacks and namkeen:** **Snacks** is now about 265 items. v53 adds regional mixtures and sev (Ratlami, Indori, Bikaneri, navratan, South Indian), gathiya and Gujarati chevdo, fried dals and peas, murukku and chakli (butter, thenkuzhal, ragi, rice), Andhra jantikalu and chekkalu, khakhra flavours, mathri and namak para, papads and fryums, chips (banana, jackfruit, tapioca, beetroot, farali), chivda (oats, ragi, farali), flavoured makhana, roasted and seed snacks, and baked or protein namkeen.
- **Street food & chaat:** a **Street food & chaat** filter (about 210) pulls the street stalls together: pani puri, golgappa and gupchup, bhel and sev puri (Jain, dry, Chinese), dahi bhalla and papdi chaat, Mumbai pav plates (vada pav, dabeli, misal, ragda pav, bhaji pav) and sandwiches, Indori bhutte ka kees and garadu, Banarasi tamatar chaat and chooda matar, Gujarati sev usal and bhajiya, Rajasthani mirchi vada and kachori, Kolkata aloo kabli, ghugni and chops, Odia gupchup and piyaju, Himalayan momos and laphing, beach sundal and bajji in Chennai, Mangalore goli baje, Kerala uzhunnu vada, Hyderabadi irani samosa, and fruit with chaat masala. Packaged namkeen and chips stay under Snacks.
- **Vegetarian dishes:** **Veg curries & sabzi** now holds about 340 dishes. Paneer gravies (korma, mughlai, achari, Hyderabadi, Peshawari, chaman kaliya, hara paneer), koftas (palak, cabbage, banana, shahi, dahi), restaurant-style mixed veg (Lahori, diwani handi, Rampuri, angara), potato, cauliflower, mushroom, baby corn and greens sabzis, stuffed bharwan sabzis, and kadhi (Punjabi pakora, Rajasthani, Gujarati, Sindhi). Regional plates cover Gujarati shaak, Maharashtrian bharli vangi and pithla, Bengali shukto, chorchori and dalna, Odia santula, Tamil kuzhambu and kootu, Kerala erissery, pulissery and thoran, Karnataka palya and gojju, Andhra kura and fry, Goan xacuti and caldine, Kashmiri dum olav and nadru yakhni, Himachali madra, and Manipuri eromba. **Indian dishes** adds veg Indo-Chinese (chowmein, Manchurian gravy, Manchurian rice), soups, wraps and desi pasta.
- **Non-veg dishes:** a **Non-veg dishes** filter (about 210) gathers every chicken, mutton, pork, beef, fish, prawn and egg dish in one place. It covers chicken gravies by region (rezala, kosha, ghee roast, Chettinad, Karaikudi, nadan, mappas, Andhra and Hyderabadi, cafreal, balchao, Saoji, tambda rassa), mutton (Chettinad, kosha, haleem, nalli nihari, kaleji, bheja, paya, sukka, ghee roast), pork and beef (vindaloo, sorpotel, Coorg pandi curry, Kerala fry and roast), fish and seafood (shorshe ilish, macher kalia, Kerala meen curries and pollichathu, chepala pulusu, Malvani, bangda, koliwada, crab and squid roast, prawn ghee roast and balchao), eggs (dimer dalna, nargisi kofta, egg do pyaza), and kebabs, tandoori pieces and rolls. Non-veg biryanis are under Meals.
- **High protein and Dals & pulses:** a **High protein** filter (about 110) gathers eggs and egg whites, grilled chicken and tikkas, fish and prawns, lean mutton, paneer and low-fat paneer dishes, chhena and hung curd, soya chunks and chaap, tofu and tempeh, sattu, protein snacks and high-protein plates, with per-100 g rows where that is how you weigh it. A **Dals & pulses** filter (about 130) holds every dal in one place: dry (raw) and boiled toor, moong, masoor, urad, chana, rajma, lobia, matki, kulthi, vatana and soybeans, besan and sattu flour, sprouts and sprouts chaat, and regional dals (dalcha, khatti dal, dhansak, parippu, pappu, mati dal, musurir dal, langar dal, dal bukhara), plus usals, chole and rajma styles. Search understands common spellings, so tuar, tuvar, toor or arhar dal, daal and yellow dal all find the toor dal rows.
- **Lunch and dinner:** a **Meals & thalis** filter (about 50) holds about 30 biryanis and pulaos, khichdis, regional thalis and sadya plates (Punjabi, Rajasthani, Bengali, Kerala, Andhra, Chettinad, Udupi, Goan, Hyderabadi, Jain and more), and everyday combo plates (roti with chicken curry, rajma with rice, home lunch, tiffin box, office lunch). **Veg curries & sabzi** (about 340) gains dry and gravy sabzis, and paneer gravies. Clear soups sit under Indian dishes.
- **Breakfast:** its own **Breakfast** filter (about 200) gathers the morning staples in one place: idli (mini, ghee, podi, thatte, ragi, oats), dosa and uttapam varieties, pongal, upma and poha variants, khara and kesari bath, puttu, appam and idiyappam plates, ragi malt and koozh, parathas with curd or butter, puri and kachori plates, Gujarati thepla, muthia and fafda jalebi, Maharashtrian thalipeeth and dhirde, Bengali luchi and chirer pulao, Odia pakhala and ghuguni, Bihari chura dahi and dhuska, eggs (omelettes, bhurji, French toast), and healthier bowls (masala oats, overnight oats, muesli and granola with curd, chia pudding, avocado toast, protein pancakes).
- **Indian dishes and snacks:** the **Indian dishes** filter (about 65, with tiffin under Breakfast and rice and rotis under Meals) covers South Indian tiffin (idli sambar, dosa varieties, parotta, idiyappam, paniyaram), parathas and naans, Gujarati and Maharashtrian plates (dal dhokli, usal pav, dabeli, thalis), rice plates (dal chawal, rajma chawal, tawa pulao, more biryanis), tandoori and kebab starters, and Indo-Chinese (manchurian, chilli paneer, fried rice, noodles, momos, thukpa, soups). **Snacks** (about 135 packaged and lighter snacks, with street food under its own filter) adds pakoras, vadas, kebabs, Gujarati farsan (fafda, khandvi, patra), namkeen and chivda, chaat and street food (aloo chaat, raj kachori, jhalmuri, bhutta), and lighter picks (masala makhana, trail mix, energy ladoo).
- **Street food and more snacks:** kachori and chaat (pyaaz, dal and dahi kachori, SPDP, ram ladoo, dal pakwan), Bengali and Odia street food (phuchka, aloor chop, telebhaja, ghugni, dahibara), Kerala and Tamil bites (pazham pori, parippu vada, sundal, unni appam), the "65" starters (gobi, paneer, baby corn, mushroom, egg and fish), tikkis and cutlets, nuggets and fries, street sandwiches and rolls, Maggi and instant noodles, puffs, falafel and hummus, and packaged namkeen, chivda and protein snacks.
- **Sweets & desserts:** about 260 items, with regional and festival sweets added in v52: Bengali and Odia (nolen gur sandesh, langcha, patishapta, chhena gaja, pithas), Punjabi and North Indian (pinni, panjiri, gurudwara halwa, ghewar, gajak, dink ladoo), Maharashtrian, Gujarati and Goan (puran poli, modak, lapsi, bebinca), South Indian (holige, parippu pradhaman, adhirasam, bobbatlu, pootharekulu, Tirupati laddu), frozen and restaurant desserts (matka kulfi, rabri falooda, sizzling brownie, gulab jamun cheesecake) and lighter sugar-free or jaggery versions. The original list:  Ladoos (rava, coconut, atta, til, gond, ragi), Bengali sweets (chomchom, mishti doi, pantua, rasabali), halwas (besan, badam, beetroot, lauki, karachi), barfis and mithai (pista, badam, kalakand, petha, balushahi, gujiya, ghevar), payasams and kheers, Hyderabadi desserts (shahi tukda, double ka meetha), kulfi, falooda and ice cream by the scoop, cakes, brownies and chocolate bars.
- **Fruits and vegetables:** **Fruits** (about 107, with Alphonso, Kesar, Langra and other mango varieties, Nendran and elaichi banana, Nagpur orange, jamun, ber, shahtoot, sitaphal, wood apple and palmyra fruit) and **Vegetables** (about 156, adding tinda, snake and ash gourd, broad and field beans, banana flower, yam, lotus stem, water chestnut, moringa and bathua greens, curry leaves, oyster mushrooms and salads) add more. **Fruits** (65) adds dry fruits (dates, raisins, anjeer, apricots), citrus (kinnow, pomelo), raw and Alphonso mango, nendran, tender coconut, bael, phalsa, karonda, ice apple and berries. **Vegetables** (94) adds gourds (tindora, parwal, tinda, snake and ash gourd), beans (gavar, sem, lobia), leafy greens (methi, chaulai, sarson, bathua, moringa), roots (arbi, turnip, kohlrabi, lotus stem), banana flower and stem, cooked versions of common vegetables, and ready salads (kachumber, laccha pyaaz, coleslaw).
- **Food:** the filter row includes **Veg curries & sabzi** (veg gravies, bhaji, paneer and kofta dishes) and **Pickles, chutneys & sides** (about 155).

| Neck & shoulders | Soft drinks | Curries & sabzi |
| --- | --- | --- |
| <img src="docs/screenshots/activity-neck-shoulders.png" alt="Workout picker filtered to Neck and shoulders, dark theme" width="240"> | <img src="docs/screenshots/drinks-soft.png" alt="Drink picker with the Soft drinks list, dark theme" width="240"> | <img src="docs/screenshots/food-curries.png" alt="Food picker with Curries and sabzi, dark theme" width="240"> |

| Festival | Pickles | Lassi | Street food | Veg curries | Non-veg | High protein | Dals & pulses | Rice | Breads | Meals | Breakfast | Indian workouts | Bread & biscuits | Indian dishes | Snacks | More snacks | Sweets & desserts | Fruits | Vegetables | Milk & shakes | Desi coolers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="docs/screenshots/food-festival.png" alt="Food picker with Festival and fasting, dark theme" width="240"> | <img src="docs/screenshots/food-pickles.png" alt="Food picker with Pickles, chutneys and sides, dark theme" width="240"> | <img src="docs/screenshots/drinks-lassi.png" alt="Drink picker with Lassi and chaas, dark theme" width="240"> | <img src="docs/screenshots/food-street.png" alt="Food picker with Street food and chaat, dark theme" width="240"> | <img src="docs/screenshots/food-veg-curries.png" alt="Food picker with Veg curries and sabzi, dark theme" width="240"> | <img src="docs/screenshots/food-nonveg.png" alt="Food picker with Non-veg dishes, dark theme" width="240"> | <img src="docs/screenshots/food-protein.png" alt="Food picker with High protein, dark theme" width="240"> | <img src="docs/screenshots/food-pulses.png" alt="Food picker with Dals and pulses, dark theme" width="240"> | <img src="docs/screenshots/food-rice.png" alt="Food picker with Rice and biryani, dark theme" width="240"> | <img src="docs/screenshots/food-breads.png" alt="Food picker with Breads and rotis, dark theme" width="240"> | <img src="docs/screenshots/food-meals.png" alt="Food picker with Meals, rice and rotis, dark theme" width="240"> | <img src="docs/screenshots/food-breakfast.png" alt="Food picker with Breakfast, dark theme" width="240"> | <img src="docs/screenshots/activity-indian.png" alt="Workout picker filtered to Indian workouts, dark theme" width="240"> | <img src="docs/screenshots/food-bread-biscuits.png" alt="Food picker with Bread and biscuits, dark theme" width="240"> | <img src="docs/screenshots/food-dishes.png" alt="Food picker with Indian dishes, dark theme" width="240"> | <img src="docs/screenshots/food-snacks.png" alt="Food picker with Snacks, dark theme" width="240"> | <img src="docs/screenshots/food-snacks-street.png" alt="Food picker with Snacks, showing street food, dark theme" width="240"> | <img src="docs/screenshots/food-sweets.png" alt="Food picker with Sweets and desserts, dark theme" width="240"> | <img src="docs/screenshots/food-fruits.png" alt="Food picker with Fruits, dark theme" width="240"> | <img src="docs/screenshots/food-vegetables.png" alt="Food picker with Vegetables, dark theme" width="240"> | <img src="docs/screenshots/drinks-milk.png" alt="Drink picker with Milk and shakes, dark theme" width="240"> | <img src="docs/screenshots/drinks-desi.png" alt="Drink picker with Desi coolers, dark theme" width="240"> |

## Weekly progress photos

Progress > **Photos** keeps a weekly photo log. A card on Today asks for a starting photo, then one every seven days (Tomorrow snoozes it). Once you have photos, the card and the reminder in the weekly summary also show **Your last photos**: your latest front, side and back photo, so you can match the pose and light. Tap one to see it large, or **Save or share** to make the three one picture. The Calendar alert cannot carry pictures, so it stays a plain reminder. **Photo** in Settings > Reminders sets the time and adds a weekly alert to the Calendar file on the weekday your journey started; switching it off also hides the card.

- **Add photo** takes or picks a picture, a pose (front, side or back), a date and an optional note. It saves your weight for that day with it.
- **Compare** shows two photos of the same pose side by side, first and latest by default, with the weeks apart and the weight change. Pick any other pair from the two lists.
- **Monthly collage** makes one picture of a month's weekly photos to save or share (see below).
- **Weeks** lists every photo under its week, newest first. Tap one to see it large, add a note, save or share it, or delete it.
- **Weekly summary:** under Progress > Habits the summary has a Progress photo row for every week, and on the current week a reminder with an Add photo button when one is due. Below the rows sits a **Photo collage** for that week: each pose you photographed, with the latest earlier photo of the same pose above it so you see before and this week. A pose with nothing earlier gets an empty box, and a week with no earlier photos at all shows just that week's. Tap a photo to see it large, or **Save or share collage** to make it one picture (see below). **Share summary** sends the text and, on an iPhone, that week's collage as a picture with it. The picture is made while the summary is open, so the share sheet opens straight away. If the phone cannot share a picture, or the week has no photos, only the text is sent, with the photo count. Switching photos off in Settings hides all of this.
- **Photo streak badges:** a week counts when it has at least one photo. Photos in 2, 4 and 8 weeks in a row unlock the **2-, 4- and 8-week photo streak** milestones. The Photos tab shows your current run, and if this week has no photo yet the run from last week stays alive until the week ends. Once the run is two weeks or more, the strip also shows one small photo for each week of it (the latest eight), and **Save or share** makes them one picture titled with the full length of the run. When a photo unlocks a photo streak badge, the confirmation at the bottom shows the badge's latest four photos beside a **See photos** button that opens the badge collage; it stays on screen for seven seconds instead of the usual few. Tap an unlocked photo streak badge (Progress > Habits) to see the photos that earned it: one for each week of the run, in rows of four, lined up on the pose you used most. **Save or share** makes it one picture.
- **Goal photo badge:** once your weight reaches your goal, Today asks for a goal photo. Any photo logged on or after the day you reached it unlocks the **Goal photo** milestone under Progress > Habits. The unlock message then shows the goal photo beside your earliest earlier photo of the same pose (or of any pose, or the goal photo alone if it is your first), with a **See photos** button. Tap the unlocked badge any time to open the same picture, titled Goal reached, with your weight under each photo and **Save or share**. If the same photo also unlocks a photo streak badge, the message shows the goal photos.
- **Privacy:** pictures are shrunk on the phone and kept in the browser's own database (IndexedDB). They are never uploaded. Erase all data removes them.
- **Backup:** a full backup (Settings > Backup) includes the pictures. The Excel-only export has a Photo Log sheet listing date, pose, weight and note, but not the pictures.

### Monthly photo collage

Progress > Photos > **Monthly collage** turns a month of weekly photos into one picture: a column for each week, a row for each pose, with the date and weight under every photo and your weight change in the title. Pick the month, tap **Make collage**, then **Save or share**. It is made on the phone from your stored photos and uses the current theme. A pose that appears in only one week of the month is left out, and a month needs photos from at least two weeks. The two images below were made by the app from sample photos.

| Dark | Light |
|---|---|
| <img src="docs/screenshots/photo-collage-dark.jpg" alt="Monthly photo collage made by the app, dark theme" width="420"> | <img src="docs/screenshots/photo-collage-light.jpg" alt="Monthly photo collage made by the app, light theme" width="420"> |

The reminder card on Today, with the last photos (sample images):

| Dark | Light |
|---|---|
| <img src="docs/screenshots/photo-reminder-dark.png" alt="Weekly photo reminder with your last photos, dark theme (sample images)" width="320"> | <img src="docs/screenshots/photo-reminder-light.png" alt="Weekly photo reminder with your last photos, light theme (sample images)" width="320"> |

The photo streak badge collage (sample images, made by the app):

| 8-week streak, dark | 4-week streak, light |
|---|---|
| <img src="docs/screenshots/photo-streak-8-dark.jpg" alt="Eight-week photo streak collage made by the app, dark theme (sample images)" width="420"> | <img src="docs/screenshots/photo-streak-4-light.jpg" alt="Four-week photo streak collage made by the app, light theme (sample images)" width="420"> |

The streak strip on the Photos tab (sample images):

| Dark | Light |
|---|---|
| <img src="docs/screenshots/photo-streak-strip-dark.png" alt="Photos tab streak strip with a collage of the latest eight weeks, dark theme (sample images)" width="320"> | <img src="docs/screenshots/photo-streak-strip-light.png" alt="Photos tab streak strip with a collage of the latest eight weeks, light theme (sample images)" width="320"> |

The unlock message after the photo that earned the 4-week badge (sample images):

<img src="docs/screenshots/photo-streak-unlock-dark.png" alt="Progress, photos tab, with the 4-week photo streak unlocked message showing four photos and a See photos button (sample images)" width="320">

The goal photo collage, made by the app from sample photos:

| Dark | Light |
|---|---|
| <img src="docs/screenshots/goal-photo-collage-dark.jpg" alt="Goal reached collage with an earlier photo beside the goal photo, dark theme (sample images)" width="420"> | <img src="docs/screenshots/goal-photo-collage-light.jpg" alt="Goal reached collage with an earlier photo beside the goal photo, light theme (sample images)" width="420"> |

### Weekly photo collage

The same idea for one week, from the weekly summary under Progress > Habits. The pictures are the app's own screenshots of the card with sample photos.

| Dark | Light |
|---|---|
| <img src="docs/screenshots/weekly-collage-card-dark.png" alt="Weekly summary with the photo collage, dark theme (sample images)" width="280"> | <img src="docs/screenshots/weekly-collage-card-light.png" alt="Weekly summary with the photo collage, light theme (sample images)" width="280"> |

## Reminders and overeating

- **Burn it off:** when you eat over your target, Today (and the top of Activity) shows a *Burn it off* card. It adds your planned workout and today's share of the extra (at most 500 kcal a day), then lists ways to burn it outdoors (walk, jog, run, cycle) and at home (jumping jacks, high knees, burpees and more) with the minutes each takes. Pick one and the card counts down the minutes left as you log activity.
- **Yesterday's extra:** calories you ate over target do not disappear at midnight. Each morning Today adds them to the *Burn it off* card (**Left from yesterday** next to **Today's extra**) and a line under the calorie ring, so you can see what to cover today. Burning more than your planned workout pays the balance down, and so does eating under target. Days with nothing logged pass the balance on, and it is let go after three days. What does not fit in one day's 500 kcal moves on to the next day.
- **Reminders:** Settings > Reminders sets a time for weigh-in, breakfast, lunch and dinner. While the app is open, a due reminder shows on Today until you log it, skip it or snooze it.
- **Lock-screen alerts:** a Home Screen web app cannot notify you when it is closed. *Add alerts to Calendar* makes a calendar file with daily repeating events, so the iPhone sends the alerts itself. If you change a time, delete the old Calendar events first.

<img src="docs/screenshots/burn-carry-over.png" alt="Burn it off card showing 500 kcal left from yesterday and 250 kcal extra today, dark theme" width="260">

- **Meal streak:** days in a row with at least one food logged. Today shows a streak card (it warns when today is still empty), and Progress has 3, 7, 14 and 30-day streak badges that you keep once earned.
- **Weekly summary:** the top of Progress shows the last 7 days: which days you logged meals, your meal streak, badges earned that week, calories, protein, workouts, water and weight against the 7 days before, the strongest area and one thing to work on next. Use the arrows to look at earlier weeks, and Share summary to send it as text, with the week's photo collage attached when there is one.

## Layout and gestures

- **Today** runs top to bottom as: things that need you (reminders, weekly check-in), calories, four quick actions (food, water, weigh-in, workout), overeating and streak cards, macros, meals with what is suggested for each, water and steps side by side, then workout goal, weight and goal journey. The Add food button appears once you scroll past the quick actions.
- **Food** has a calorie and macro bar, collapsible meals, one-tap *Repeat yesterday's...* and *Your usual* foods for an empty meal.
- **Drinks:** tap the glass to add 250 ml; a +1 button repeats your usual tea, coffee or juice; a line tells you whether you are on pace for the time of day.
- **Activity** starts with three rings in the same colours as your macros (exercise minutes in protein purple, calories burned in carbs amber, steps in fat pink), then the workout goal, what you logged, quick step buttons and a 7-day strip.
- **Progress** is split into Overview, Trends and Habits.
- **Swipe a food, drink or workout row left to delete it** (Undo appears). Tapping a row still edits it.
- **Faster logging (v58):** in the food and drink pickers the search box and filter chips stay pinned while you scroll, and the chosen filter is scrolled into view. Each row has a **+** button that adds one serving straight away (with Undo) and keeps the picker open, with an "N added" counter in the header so you can add a whole meal without leaving. Search results show which filter a food belongs to, say when a search was cut short, and offer **Create "name" as a custom food** when nothing matches. The entry sheet has quick quantity chips (½, 1, 1½, 2, 3, or grams). Messages appear at the top while a sheet is open so they never cover the list.
- **Shorter pages (v59):** cards on **Settings** fold away with a tap on their title (Plan, Check-in, Reminders, Backup, Photos and the rest), and a sticky bar of jump chips at the top takes you straight to a section, opening it if it was folded. The bar highlights the section you are reading as you scroll. On **Today**, Macros, Quick add, Weight, Goal journey and Today's workout goal fold the same way, and the Weight card keeps its Edit today button while folded. The app remembers what you folded. The floating add-food button is now a small round **+** that covers less of the page.
- **Swipe sideways** on Today, Food, Drinks or Activity to move to the day before (or back towards today). The Food tab explains when the budget includes calories earned from extra exercise.
- Screens slide in the direction you move, and the tab bar indicator slides between tabs. Reduced-motion settings turn the animation off.
## Updating

Change the files, then bump `CACHE` in `sw.js` (for example `fitness-tracker-v2`) so phones fetch the new version.

## Files

- `js/drinks.js` built-in drinks (about 110: tea, coffee, juice, soft drinks by brand, shakes) with calories and caffeine.
- `js/foods.js` built-in food list (about 420 items, mostly Indian). Edit values here.
- `js/calc.js` calorie and macro plan, burn-off maths.
- `js/store.js`, `js/xlsx.js` storage and Excel export/import.
- `js/backup.js` full backup (.zip with photos) and the in-app restore points.
- `js/charts.js`, `js/app.js`, `styles.css` the screens.
- `js/photos.js` on-phone photo storage and resizing.
- `docs/screenshots/` the dark and light previews shown at the top of this file.

## Tests

`node tests/run.js` (Node 18+, no install). Covers the plan maths, safety checks, workouts and workout search, drinks, foods, the Excel export/import round trip and the full backup with photos.
