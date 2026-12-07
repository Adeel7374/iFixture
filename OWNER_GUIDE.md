# Owner guide — update prices & services yourself (FixPoint London)

No coding needed. Prices and services on the website come from a Google Sheet you control.

## One-time setup (5 minutes)
1. Open `services-template.csv` in this repo and upload it to Google Sheets (Sheets > File > Import, or drag it into Google Drive and open with Sheets).
2. In Sheets: File > Share > Publish to web > choose the sheet, format **Comma-separated values (.csv)** > Publish. Copy the link it gives you.
3. Send that link to Muse (or edit `index.html` on GitHub: find `SHEET_CSV_URL=""` and paste the link between the quotes). Vercel deploys once.
4. Done. From now on, the website reads your sheet every time a customer opens it.

## Changing a price or adding a service
- Edit the sheet: change a Price, edit a Service/Description, or add a new row (Icon, Service, Description, Price).
- Rules: keep the header row exactly as it is; don't put commas inside a cell; Price must be a plain number (e.g. 99, not £99).
- The first 5 rows are also the AI diagnosis options, in order — keep your main 5 repairs at the top.
- Changes show on the website on the next page load (usually within a minute). No deploy, no code, no waiting on anyone.
- If the sheet ever fails to load, the website automatically falls back to the built-in price list, so the site never goes blank.

## Removing a service
Delete its row in the sheet. It disappears from the Services cards on the next page load.

## If you prefer GitHub instead
Edit `services-template.csv` or the built-in list in `index.html` directly on github.com — Vercel auto-deploys on every save.
