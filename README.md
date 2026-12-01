# Marathi Mela · मराठी खाद्य मेळा

A booking platform for home-cooked Maharashtrian food festivals: an unlimited thali, sittings with limited seats, and limited offerings such as the upvas thali and the non-veg add-on.

**Stack:** Next.js 15 (App Router, server actions), React 19, TypeScript, Tailwind CSS 4, Prisma with Postgres (Docker locally), Stripe Checkout, Zod, Vitest.

## What it does

**Guests**
- Landing page with a Marathi theme (toran, rangoli, paithani border, Devanagari type), plus festival listings and festival pages.
- Register and log in. Passwords use bcrypt; sessions are signed, HTTP-only cookies.
- Choose a sitting and tickets per offering (adult and child veg thali, upvas thali, non-veg add-on), each with live "left" counts.
- Heart the dishes you're looking forward to, add allergy notes, enter an offer code and use loyalty points. Accepting the event's terms is required.
- Pay with Stripe Checkout, or with simulated payment in development. The confirmation page shows guest instructions and the terms you accepted.
- Join the waitlist for a full sitting or a sold-out offering. The account page shows your loyalty tier and points.

**Admin** (`/admin`)
- **Festivals:** venue, dates, booking window, description, dress code, cancellation policy, **terms and conditions**, **guest instructions**, and refill factor.
  - **Sittings** with seat limits.
  - **Tickets** tied to an offering, each with an optional **limit** and a portion factor (child = 0.5).
  - **Menu** chosen from the master dishes: included or priced, with portions per guest.
- **Kitchen prep sheet:** head count by offering, then portions per dish, then a shopping list with costs. Based on bookings or on "if sold out", with a waste buffer. Shows dish interest counts. Prints, and downloads as CSV.
- **Master data:**
  - **Menu items:** Marathi names, diet, spice level, flags, and a recipe builder that gives cost per portion and allergens.
  - **Ingredients:** unit price and the 14 UK allergens.
  - **Venues:** kitchen type, and whether meat is allowed. A festival can't be published with non-veg dishes at a venue that doesn't allow meat.
- **Bookings:** filter and search, check in, cancel holds, refund (through Stripe), CSV export.
- **Waitlist:** demand per offering and contact status.
- **Offer designer:**
  - Kinds: percent, fixed or per-seat.
  - Automatic or by code.
  - Rules: per festival, minimum seats or spend, discount cap, dates, early-bird days, first booking only, total and per-guest use limits.
  - The best offer wins; offers don't stack.
- **Loyalty scheme designer:**
  - Points per £, point value, minimum to redeem, maximum % of an order, expiry, welcome bonus.
  - Tiers with earn multipliers and perks.
  - Manual adjustments.
  - A points ledger that holds points at booking, returns them on cancel or expiry, and reverses them on refund.
- **Payments:**
  - Stripe test or live mode; keys are encrypted at rest and write-only.
  - Webhook URL.
  - Booking fee, VAT settings, seat-hold minutes, connection test.

## Changing the admin password

`ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` are only used to create the admin account when the database is first seeded. Editing them later does not change the login. To apply a new password from `.env`, run:

```
npm run admin:password
```

This sets the password for `ADMIN_EMAIL`, creating that admin if it doesn't exist. It stores only a bcrypt hash and records the change in the audit log. The password must be at least 12 characters.

## Stock and purchasing

**How the raw-material calculation works:**
1. Guests per menu are counted from bookings, or from every seat if you choose "If every seat sells". Children count as half.
2. Guests are multiplied by each dish's portions per guest, then by the festival's refill factor for unlimited dishes.
3. Those portions are multiplied by each recipe's ingredient amounts.
4. The waste buffer is added.
5. Amounts are totalled per ingredient across every festival you choose.
6. Stock is set against the total, and what's left is rounded up to whole packs if the ingredient has a pack size.

**Setting up an ingredient** (Admin → Ingredients): give it a supplier (purchase lists are grouped by supplier), a pack size and name (for example 10, "10 kg sack"), and a reorder level for the low-stock warning.

**Stock is only changed by recorded movements**, so every number has a history:

| Movement | Effect |
|---|---|
| Goods received | Adds, with an optional cost |
| Used / Wasted | Takes off |
| Stock-take | Sets stock to what you counted; the difference is recorded |
| Record this purchase (Purchasing) | Adds the whole purchase list |
| Use stock for these festivals (Purchasing) | Takes off each festival's usage, once per festival |

Stock never goes below zero. Movements that would take it below zero are marked so you can do a stock-take.

## Admin panel

Sign in as an admin and open `/admin`. The sidebar groups every area, and the dashboard's "Manage your site" section describes each one.

| Group | Area | What you manage |
|---|---|---|
| Events | Festivals | Venue, dates, booking window, sittings, tickets per menu (veg, non-veg, upvas) with limits, festival menu, terms, guest instructions, photos and videos, kitchen prep sheet and CSV |
| | Bookings | Search, check-in, cancel unpaid holds, refunds, CSV export |
| | Waitlist | Guests waiting for a full sitting or a sold-out menu |
| Sales | Offers | Percent, fixed or per-seat discounts, automatic or by code, with rules and limits |
| | Loyalty | Points scheme, tiers, expiry, manual adjustments |
| | Payments | Stripe test/live keys (encrypted), booking fee, VAT, seat-hold time |
| Kitchen | Menu items | Master dishes, recipes with costs and allergens, dish photos and videos |
| | Ingredients | Prices and allergens |
| | Stock | Raw materials in store: levels, value, Low / Out status, goods received, used, wasted, stock-takes, full movement history, CSV stock-take sheet |
| | Purchasing | What to buy for one or more festivals, from bookings (or as if sold out) times each dish's recipe plus a waste buffer, minus stock; rounded to whole packs; grouped by supplier; CSV and print; records the purchase and the festival's usage in stock |
| | Venues | Capacity, kitchen, parking, whether meat is allowed |
| Website | Home slides | Slider: headline, key points, menu badge, background, dishes, festival link |
| | Site content | **General** (site name, taglines, announcement bar, footer, contact and social links, search description), **Home page** (show/hide sections, headings, cards, booking steps, FAQ, closing call to action), **Slider settings** (autoplay, seconds per slide, thumbnails, counter), **Our cook** (whole profile page, or switch it off), **Legal pages** (terms, privacy) |
| | Site photos | Hero, Nauvari, Paithani, Pheta, kitchen moments, cook portfolio, brand logo |
| Settings | Admin users | Grant or remove admin access (you can't remove yourself or the last admin) |
| | Audit log | Every admin change: who, what, when |

- **How Site content is stored:** in the `SiteContent` table, one JSON document per tab, validated on save.
- **Defaults:** anything missing falls back to the defaults in `src/lib/site-content.ts`, so the site never shows a blank. "Restore the original text" (with a confirmation) discards a tab's saved changes.
- **Safety in text fields:** they are shown as plain text, never as HTML. Links must be on this site (`/path` or `#anchor`), and social links must be `https://`.
- **Forms keep what you typed** when there's an error, and they can't submit before the page has loaded. This stops field values, such as API keys, ending up in the address bar.

## Home slides and typography

- **Home carousel** (Admin → Home slides): each slide has a calligraphy Marathi line, a headline (wrap one word in `*stars*` to write it in pen script), text, up to 4 key points, two buttons and a woven background (rani, Paithani, hirva or kali). Upload 1 to 4 transparent dish cut-outs: the ★ cover is the big centre dish and the rest sit around it on the rangoli stage. Linking a slide to a festival fills in its Marathi title, date, venue and a "Book seats" button. Autoplay can be paused, stops on hover or focus, and is off for visitors who prefer reduced motion. New installs get five default slides from `prisma/default-slides.ts`.
- **Fonts:**
  - Playfair Display: English headings.
  - Gotu: all Marathi text (headings, taglines, calligraphy lines and body). It was chosen after a side-by-side conjunct test.
  - Plus Jakarta Sans: English body text.
  - Mukta: fallback for Marathi.
  - Calligraphy accents: Great Vibes (English) and Gotu in zari ink (Marathi), used via `<em>` in headings and the `.calligraphy` class.
  - Font stacks list the Latin font first, so mixed English and Marathi text picks the right face for each script.
  - Every Devanagari font was tested on jodakshare (द्य त्स स्कृ त्र ज्ञ क्ष द्ध श्री र्य). Amita, Yatra One, Martel and Eczar break some of them, so don't use those for Marathi.

### Logo font: Samarkan (licence)

- **The logo:** the wordmark in the header and footer is lettered in **Samarkan** (© 1993, 1995 Titivillus Foundry, distributed by Ethel Enterprises).
- **The licence is shareware:** use requires registering by sending **$7.50** by cheque or money order to Ethel Enterprises, P.O. Box 1069, Murphy, NC 28906-1069, USA. Free redistribution is allowed only if the font is unaltered and its readme is included.
- **How the site uses it:** it does not serve the font file. `scripts/make-wordmark.py` converts the lettering to vector outlines in `src/components/wordmark.tsx`, so browsers never download the font. Using the font still needs the registration above, so **register before the site goes public**, and keep the receipt with this README.
- **Changing the logo text:** `pip install fonttools`, then `python scripts/make-wordmark.py "path/to/SamarkanNormal.ttf" "New Name"`. Also update `src/lib/brand.ts`.
- **If registration isn't possible:** generate the wordmark from a free display font instead, for example Playfair Display (SIL Open Font Licence).

## Photos and videos

- **Dishes and festivals:** each has a gallery (Admin → Menu items → a dish, or Admin → Festivals → Manage). Drag in up to 12 photos (JPEG, PNG or WebP, 10 MB each) or videos (MP4, MOV or WebM, 80 MB each). Choose the ★ cover photo, reorder, add a description, caption and credit.
- **Site photos** (Admin → Site photos): the home-page hero, Nauvari, Paithani, Pheta and "Mela moments". Any empty place shows a drawing instead.
- **Storage:** files are stored in `UPLOAD_DIR` (default `./uploads`, not in git) and served from `/media/…` with range requests, so videos can seek. Uploads are checked by their actual bytes, not their file name. In production, point `UPLOAD_DIR` at a persistent disk or volume, and back it up.
- **Your own photos in bulk:** `npx tsx prisma/import-photos.ts manifest.json --replace-stock`. It takes a JSON list of `{ target, file, alt, caption, cover }`, where `target` is a dish name or a site place: HERO, ATMOSPHERE, PORTFOLIO (the Our cook gallery) or BRAND (the logo). `--replace-stock` removes the Wikimedia starter photos from dishes and from the places you fill. Resize photos to about 1800px and strip location data before importing.
- **Professional dish photos:** remove the photo's background (any background-removal tool), then run `python scripts/maharashtrian_backdrop.py out/ dish.png`. It places the dish on the site's Maharashtrian backdrop: a cream Nauvari body with buttis, a hirva kath with temple teeth, and a soft shadow. Needs Python with Pillow and NumPy. A transparent cut-out (PNG or WebP) uploaded as the **Home page hero** floats over a rangoli on the woven background.
- **Our cook page** (`/our-cook`): the cook's story, cuisines, training and food portfolio. Text is in `src/app/our-cook/page.tsx`; photos come from Admin → Site photos → "Our cook: food portfolio" and "Brand logo".
- **Starter photos:** `npx tsx prisma/import-starter-photos.ts` imports 14 freely licensed Wikimedia Commons photos listed in `prisma/starter-photos.json`, with credits. Most are CC BY-SA 4.0, which requires the credit shown under each photo. Replace the dish photos with photos of your own food: UK advertising rules expect food photos to show what you actually serve.

## Run it locally

Needs Node 22+ and Docker Desktop (for the local Postgres).

```powershell
npm install
copy .env.example .env      # then fill in the secrets (commands are in the file)
npm run db:up               # starts Postgres in Docker on port 5434
npm run db:migrate          # creates the tables
npm run db:seed             # admin user, 46 ingredients, 30 dishes, 2 venues, 2 festivals, offers, loyalty
npm run dev                 # http://localhost:3000  (or: npm run dev -- -p 3100)
```

**Changing the schema:** edit `prisma/schema.prisma`, then `npm run db:migrate -- --name what-changed`. This writes a migration file in `prisma/migrations`: commit it with the change. The live site applies new migrations when it starts.

**Moving data from the old SQLite database:** `npm run db:copy-sqlite` copies every row from `prisma/dev.db` (or the path you give it) into an empty Postgres database. Photo and video files are not in the database: copy the `uploads` folder too.

Log in at `/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`. Payments start in **test mode**: no money is taken.

```powershell
npm test            # unit tests: pricing, capacity, offers, loyalty, kitchen planning, money, time, CSV
npm run typecheck
npm run lint
npm run build
```

## Emails

The site emails guests at these moments:

- **Booking confirmed**: details, receipt, guest instructions and a calendar invite (.ics). Sent when the payment is confirmed, including free bookings.
- **Refund**: when you refund from Admin → Bookings, or when a refund made in the Stripe dashboard comes back through the webhook.
- **Reminder**: "see you soon", sent from the festival's page in the admin panel (Reminder emails). Each guest gets it once.
- **Waitlist**: "seats are free", sent from Admin → Waitlist. The guest is marked as contacted.

Emails go through [Resend](https://resend.com). Set `RESEND_API_KEY` and `EMAIL_FROM` in `.env` (verify the sending domain in Resend first, with its SPF and DKIM records). Replies go to the contact email in Admin → Site content.

Without those settings nothing is sent: each email is written to **Admin → Emails** instead, so you can see exactly what guests would get. On the live site a missing setting is shown as a failure. Admin → Emails lists every email with its status, shows it as the guest sees it, and can send it again. A failed email never undoes a payment or refund.

## Stripe

1. In the Stripe dashboard (test mode first), create a restricted key with write access to Checkout Sessions and Refunds. A standard secret key also works.
2. Go to **Admin → Payments** and choose Stripe. Enter the publishable key, the secret key and the webhook secret.
3. Add a webhook endpoint at `https://YOUR-DOMAIN/api/stripe/webhook` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.
4. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook` and use the `whsec_…` it prints.

Seats are held while the guest pays (at least 30 minutes, which Stripe requires). An unpaid hold expires and frees its seats and any points it used. A payment that arrives late is still honoured, and flagged in the audit log.

## Deploying

The site runs as **one Node server** with a **persistent disk** (for uploaded photos and videos) and a **Postgres** database.

- **Database:** create a managed Postgres in a UK or EU region (Neon, Supabase, or your host's own). Set `DATABASE_URL` to its *direct* connection string (not the pooled one), ending `?sslmode=require`.
- **Build and start:** build with `npm ci && npm run build`. Start with `npm run start:prod`, which applies any new migrations (`prisma migrate deploy`) and then starts the site. Give the server 1–2 GB of memory.
- **First launch with your local data:** with `DATABASE_URL` pointing at the live database, run `npm run db:deploy`, then `npm run db:copy-sqlite` (or `npm run db:seed` for a fresh start). Copy the `uploads` folder to the server's disk and set `UPLOAD_DIR` to it.
- **Backups:** turn on your Postgres provider's daily backups and point-in-time restore. For a copy you keep yourself, run `pg_dump --format=custom "$DATABASE_URL" > marathimela-YYYY-MM-DD.dump` (restore with `pg_restore`), and back up the uploads folder too. Test a restore before the first festival.
- Set `APP_URL` to the public https URL. Use new `AUTH_SECRET` and `APP_ENCRYPTION_KEY` values; changing the key later makes saved Stripe keys unreadable, so you'd re-enter them.
- Simulated payments are refused in production. Don't set `ALLOW_SIMULATED_PAYMENTS` on the live site.
- Run behind HTTPS. Security headers (CSP, HSTS, frame-deny, nosniff) are set in `next.config.ts`.
- The login rate limiter is in memory. If you run more than one server instance, move it to Redis or your host's rate limiting.

## Security notes

- Every admin page and server action calls `requireAdmin()`, which re-reads the user from the database, so removing admin rights takes effect at once. Middleware also guards `/admin`, `/account`, `/bookings` and `/checkout`.
- Prices, capacity, offers and points are all calculated on the server in a serializable transaction, with retry on conflicts. The browser only sends quantities.
- Stripe webhooks are signature-verified and processed idempotently.
- CSV exports protect against spreadsheet formula injection.
- Admin changes are written to the audit log.
- `npm audit` reports issues in build-time tooling only (Prisma CLI and Next's bundled PostCSS; PostCSS is overridden to a patched version). None of it ships to the browser.

## Before taking real bookings

- Have the booking terms (`/terms`), privacy notice (`/privacy`) and each festival's terms reviewed.
- Register the food business with the local council at least 28 days before trading, and keep allergen records current. The allergen page is generated from the recipes.
- Add your ICO registration and business details to the privacy notice.
