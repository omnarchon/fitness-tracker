# Fitness Tracker (Home Screen web app)

Plain HTML, CSS and JavaScript. No build step, no accounts, no server code. All data stays in the phone's own storage; Excel export and import are built in.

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

- Settings > **Export to Excel** saves a workbook (Daily Summary, Food Log, Exercise, Weight, Steps, My Foods, Profile) through the iPhone share sheet. Save it to Files or OneDrive.
- Settings > **Import from Excel** restores that workbook, for a new phone or after clearing data.
- The app nudges you to export once a week.

## Updating

Change the files, then bump `CACHE` in `sw.js` (for example `fitness-tracker-v2`) so phones fetch the new version.

## Files

- `js/drinks.js` built-in drinks with calories and caffeine.
- `js/foods.js` built-in food list (about 160 items, mostly Indian). Edit values here.
- `js/calc.js` calorie and macro plan, burn-off maths.
- `js/store.js`, `js/xlsx.js` storage and Excel export/import.
- `js/charts.js`, `js/app.js`, `styles.css` the screens.

## Tests

`node tests/run.js` (Node 18+, no install). Covers the plan maths, safety checks, workouts, drinks, and the Excel export/import round trip.
