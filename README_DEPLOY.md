# FixPoint London — Vercel Deploy Guide

Completed site is in this folder: `index.html` (+ `vercel.json`, `robots.txt`, `sitemap.xml`, `favicon.svg`).
Static site — no build step needed.

## What was completed vs the demo
- SEO: title, meta description, Open Graph, canonical (replace YOUR-DOMAIN-HERE), JSON-LD LocalBusiness
- New sections: FAQ (6 Q&As), Contact, Areas covered (Greater London)
- More phones in AI diagnosis: iPhone 16 / 16 Pro Max, S25, Pixel 9, Other
- Booking form: added preferred date + time, booking ref e.g. FP-XXXXX on success
- Removed all "Demo only / demo website" wording
- Security headers in vercel.json

## Still needed from owner (TODO — do NOT invent)
1. **Exact domain name** — replace `YOUR-DOMAIN-HERE` in `index.html`, `robots.txt`, `sitemap.xml`
2. **Shop address, phone/WhatsApp, email** — fill the 3 Contact cards in `index.html` (search `[ADD`)
3. **Booking emails:** form currently shows a booking ref in-browser only. To receive bookings by email, connect Formspree (free) or a Vercel serverless email function and point the form at it. No bookings are sent anywhere right now.

## Deploy on Vercel (once Vercel account is given)
1. Vercel Dashboard → Add New → Project → Import this folder / Git repo
2. Framework Preset: **Other** / Static. No build command, Output Directory: `.` (root)
3. Deploy → you get `fixpoint-london.vercel.app` — test it first
4. Domains → Add Domain → enter the GoDaddy domain
5. Vercel will show DNS records to add in GoDaddy

## Connect GoDaddy domain (once GoDaddy sign-in is given)
In GoDaddy DNS for the domain, set:
- **A record** `@` → `76.76.21.21` (Vercel — confirm the exact value Vercel shows at deploy time)
- **CNAME** `www` → `cname.vercel-dns.com`
- Remove any conflicting A / CNAME for @ / www first
- DNS can take up to 24–48h, usually under 1h. SSL is automatic on Vercel.

## Local test
Open `index.html` in a browser, or: `python3 -m http.server` in this folder.
Check: AI diagnosis → price, Book → booking ref, FAQ/Contact sections, mobile view.
