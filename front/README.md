# LastCall Frontend (`front/`)

Next.js 16.5 (App Router, Turbopack, Cache Components) + React 19 + TypeScript + Tailwind CSS 4 web application for the **LastCall** Turkish food surplus marketplace (`₺ TRY` / `kuruş`, explicit `Europe/Istanbul` `UTC+3` business timezone).

## Pages & Flows

- `/` — Public marketplace homepage with live database-aggregated stats (`GET /api/v1/offers/stats`), hero search, categories, and featured Turkish surplus baskets.
- `/offers` — Explore Offers discovery page with URL-synchronized filters (browser Back/Forward safe), separate draft/applied text search, `AbortController` request cancellation, category chips, `₺` price cap, and pagination.
- `/offers/[id]` — Offer details, partner info, `Europe/Istanbul (TRT)` pickup window, quantity selector, and instant reservation with copyable `LC-XXXXXX` pickup code.
- `/login` & `/register` — HttpOnly cookie authentication with strict internal `next` redirect sanitization, quick-fill buttons for all 4 Turkish demo Partner kitchens, and Customer/Partner onboarding with storefront photo upload.
- `/dashboard` — Customer Dashboard showing locked-in savings from historical unit price snapshots, server-paginated active `LC-XXXXXX` pickup codes, self-service cancellation, and paginated history (`PICKED_UP`, `CANCELLED`, `EXPIRED`).
- `/partner` — Partner Studio with live DB-aggregated KPIs, **Counter Pickup Verification** (`LC-XXXXXX` code entry during the scheduled pickup window), server-paginated offer lifecycle management, paginated customer reservations, and business profile editing.
- `/partner/offers/new` & `/partner/offers/[id]/edit` — Offer create/edit forms with TRY-to-kuruş conversion, explicit `Europe/Istanbul (UTC+3)` pickup inputs, client-side compressed image upload (with strict MIME & size validation), explicit image removal (`null`), and live card preview.

## Scripts

```bash
# Clean reproducible install (Node 24 / npm 11)
npm ci

# Development server on http://localhost:3000
npm run dev

# Lint, unit tests (Node 24 native test runner), and production build
npm run lint
npm test
npm run build
npm run start
```

## Design Identity

See [../design-system/lastcall/MASTER.md](../design-system/lastcall/MASTER.md) for color palette (`#173F35`, `#8FBF70`, `#F8F6EF`, `#F28B62`, `#202923`), typography (`Calistoga`, `Plus Jakarta Sans`, `JetBrains Mono`), and WCAG 2.2 AA accessibility rules.
