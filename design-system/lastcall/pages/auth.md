# Page Override — Authentication (`/login` & `/register`)

> **Hierarchy:** Extends [MASTER.md](../MASTER.md) using `/ui-ux-pro-max` **Nature Distilled + Bento Box Grid** patterns. All brand palette tokens (`#173F35`, `#8FBF70`, `#E7F2DF`, `#F8F6EF`, `#EFECE1`, `#F28B62`, `#C84B20`, `#202923`, `#4E5C53`, `#DCD9CC`, `#B91C1C`) and typography (`Calistoga`, `Plus Jakarta Sans`, `JetBrains Mono`) remain authoritative.

---

## Layout & Creative Direction

- **Split-Bento Auth Card (12-column desktop, stacked mobile):**
  - Left Editorial Showcase (`lg:col-span-5`, `#173F35` deep forest canvas with subtle geometric dot-grid texture):
    - On `/login` and `/register` (Customer mode): Tactile perforated **LastCall Rescue Pass** ticket card (food photography, notched tear divider, `LC-7K4M9P` pickup code, `₺320.00 -> ₺130.00` coral `-59%` pill, `Europe/Istanbul (TRT)` pickup window) + 2-tile bento trust grid (`40–65% Off`, `₺0 Upfront`).
    - On `/register` (Partner mode): **Live Interactive Storefront Preview** card that updates in real time as the partner types their business name, city, address, description, and uploads a storefront photo + 2-tile partner bento grid (`< 60 sec`, `LC-XXXXXX`).
    - On `/login`: Interactive 2×2 **Turkish Demo Partner Quick-Fill** card grid embedded cleanly in the editorial showcase slot with selected check ring.
  - Right Form Panel (`lg:col-span-7`, crisp `#FFFFFF` surface):
    - Segmented **Auth Mode Switcher** (`Sign In` | `Create Account`) preserving `?next=...`.
    - Clean Next.js 16 Server Component route pages (`app/login/page.tsx`, `app/register/page.tsx`) wrapping leaf Client Components (`components/auth/*`) in `<Suspense>`.
- **Progressive 2-Step Partner Sign-Up:**
  - `CUSTOMER` accounts stay a streamlined 1-step registration.
  - `PARTNER` accounts split cleanly into Step `01` (*Owner Account*) and Step `02` (*Kitchen & Storefront*), with 1-click Turkish city quick-pills (`Istanbul`, `Ankara`, `Izmir`, `Bursa`, `Antalya`), live description character count, wired `ImageUploadField` error state, and automatic step fallback on server errors (e.g. `409` duplicate email).

## Accessibility & UX Checklist

- [x] Password managers and paste fully supported (`autoComplete="email"`, `"current-password"`, `"new-password"`, `"given-name"`, `"family-name"`, `"tel"`; never block paste).
- [x] Password visibility toggles with `aria-label`, `aria-pressed`, and `>= 36px` interactive hit target inside `44px`+ inputs.
- [x] `Caps Lock` detection hint on password inputs using `getModifierState("CapsLock")`.
- [x] 4-segment password strength meter + requirement pills (`8+ chars required` matches backend `RegisterDto`, plus optional mixed-case, number, and symbol guidance).
- [x] Inline `onBlur` validation + live error clearing on edit + focusable `<ErrorSummary role="alert" tabIndex={-1} />` on submit failure.
- [x] Zero non-functional social login buttons or dead forgot-password links.
- [x] Vector icons only (`lucide-react`, `aria-hidden="true"` when decorative).
- [x] `prefers-reduced-motion: reduce` respected on all transitions and indicators.
