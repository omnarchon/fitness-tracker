/* Built-in drinks. Typical values per serving; edit to match your cup or glass.
   Row: [kind, name, serving label, ml, kcal, protein g, carbs g, fat g, caffeine mg] */
(function (root) {
  const ROWS = [
    // Tea
    ["tea", "Masala chai with sugar", "1 cup", 150, 89, 2.5, 13, 3, 40],
    ["tea", "Chai, no sugar", "1 cup", 150, 57, 2.5, 5, 3, 40],
    ["tea", "Gud ki chai (jaggery tea)", "1 cup", 150, 95, 2.5, 14.5, 3, 40],
    ["tea", "Gud ki chai, large mug", "1 mug", 250, 150, 4, 23, 5, 65],
    ["tea", "Gud ki chai, no milk", "1 cup", 240, 40, 0, 10, 0, 47],
    ["tea", "Chai, large mug with sugar", "1 mug", 250, 150, 4, 22, 5, 65],
    ["tea", "Green tea", "1 cup", 240, 2, 0, 0.5, 0, 28],
    ["tea", "Black tea, no milk", "1 cup", 240, 2, 0, 0.5, 0, 47],
    ["tea", "Lemon tea with sugar", "1 cup", 240, 40, 0, 10, 0, 35],
    ["tea", "Iced tea, sweetened", "1 glass", 250, 90, 0, 22, 0, 25],
    ["tea", "Herbal / tulsi tea", "1 cup", 240, 2, 0, 0.4, 0, 0],
    ["tea", "Kadha (herbal decoction)", "1 cup", 150, 25, 0.3, 6, 0.1, 0],
    // Coffee
    ["coffee", "Black coffee", "1 cup", 240, 5, 0.3, 0.8, 0, 95],
    ["coffee", "Americano", "1 cup", 240, 5, 0.3, 1, 0, 120],
    ["coffee", "Espresso", "1 shot", 30, 3, 0.1, 0.5, 0, 65],
    ["coffee", "Filter coffee with milk & sugar", "1 cup", 150, 85, 2.5, 12, 3, 80],
    ["coffee", "Instant coffee with milk", "1 cup", 150, 50, 2.5, 6, 1.8, 60],
    ["coffee", "Cappuccino", "1 cup", 240, 90, 5, 8, 4, 80],
    ["coffee", "Latte", "1 glass", 350, 190, 12, 18, 7, 120],
    ["coffee", "Cold coffee with milk & sugar", "1 glass", 300, 220, 7, 32, 7, 90],
    // Juice
    ["juice", "Orange juice", "1 glass", 250, 112, 1.7, 26, 0.5, 0],
    ["juice", "Apple juice", "1 glass", 250, 115, 0.3, 28, 0.3, 0],
    ["juice", "Mango juice (packaged)", "1 glass", 250, 140, 0.8, 34, 0.3, 0],
    ["juice", "Sugarcane juice", "1 glass", 250, 175, 0.5, 43, 0, 0],
    ["juice", "Pomegranate juice", "1 glass", 250, 134, 0.4, 33, 0.6, 0],
    ["juice", "Mosambi / sweet lime juice", "1 glass", 250, 105, 1.5, 24, 0.4, 0],
    ["juice", "Nimbu pani with sugar", "1 glass", 250, 70, 0.2, 18, 0, 0],
    ["juice", "Nimbu pani, no sugar", "1 glass", 250, 12, 0.2, 3, 0, 0],
    ["juice", "Carrot juice", "1 glass", 250, 95, 2, 22, 0.4, 0],
    ["juice", "Mixed fruit juice", "1 glass", 250, 120, 1, 28, 0.4, 0],
    ["juice", "Watermelon juice", "1 glass", 250, 70, 1.4, 17, 0.4, 0],
    ["juice", "Tomato juice", "1 glass", 250, 40, 2, 9, 0.2, 0],
    ["juice", "Coconut water", "1 glass", 250, 50, 1.5, 9.5, 0.5, 0],
    ["juice", "Packaged fruit drink", "1 small pack", 200, 100, 0, 25, 0, 0],
    // Other
    ["other", "Milk, toned", "1 glass", 250, 152, 8, 12, 8, 0],
    ["other", "Buttermilk / chaas", "1 glass", 250, 44, 2.5, 4, 2, 0],
    ["other", "Lassi, sweet", "1 glass", 250, 218, 6, 34, 6.5, 0],
    ["other", "Protein shake", "1 shake", 300, 160, 24, 6, 3, 0],
    ["other", "Smoothie", "1 glass", 300, 200, 5, 38, 3, 0],
    ["other", "Electrolyte / ORS", "1 glass", 250, 20, 0, 5, 0, 0],
    ["other", "Soft drink / cola", "1 can", 330, 140, 0, 35, 0, 34],
    ["other", "Diet soda", "1 can", 330, 1, 0, 0, 0, 40],
    ["other", "Energy drink", "1 can", 250, 110, 0, 27, 0, 80],
    ["other", "Sparkling water", "1 can", 330, 0, 0, 0, 0, 0],
  ];
  const KINDS = [["water", "Water"], ["tea", "Tea"], ["coffee", "Coffee"], ["juice", "Juice"], ["other", "Other"]];
  const WATER = { id: "water", kind: "water", name: "Water", unit: "ml", ml: 1, kcal: 0, p: 0, c: 0, f: 0, caf: 0 };
  const DRINKS = ROWS.map((r, i) => ({ id: "d" + i, kind: r[0], name: r[1], unit: r[2], ml: r[3], kcal: r[4], p: r[5], c: r[6], f: r[7], caf: r[8] }));
  const api = { DRINKS, DRINK_KINDS: KINDS, WATER };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FT = Object.assign(root.FT || {}, api);
})(typeof self !== "undefined" ? self : this);
