# Design System Master File — LastCall

> **Source of Truth:** Generated with `/ui-ux-pro-max` and refined for the LastCall Turkish Food Surplus Marketplace brand palette and WCAG 2.2 AA contrast rules.

---

**Project:** LastCall — Local Food Surplus Marketplace
**Design Direction:** Warm Editorial Marketplace (Clean, approachable, sustainable, premium hospitality)
**Design Dials:** Variance 5/10 (Balanced / Modern) | Motion 4/10 (Subtle / Standard) | Density 5/10 (Standard marketplace) / 7/10 (Partner studio)

---

## Global Tokens

### Color Palette (WCAG 2.2 AA Contrast Verified >= 4.5:1)

| Role | Hex | CSS Variable | Foreground / Usage |
|------|-----|--------------|--------------------|
| Primary (Deep Forest) | `#173F35` | `--color-forest` | `#FFFFFF` (11.5:1) — Primary CTAs, navbar accents, partner console header |
| Primary Hover | `#102D25` | `--color-forest-hover` | `#FFFFFF` — Button hover/active |
| Secondary (Fresh Green) | `#8FBF70` | `--color-fresh` | `#173F35` or `#202923` (>=5.8:1) — Sustainability highlights, progress bars (never white text) |
| Fresh Soft Surface | `#E7F2DF` | `--color-fresh-soft` | `#173F35` — Positive status badges, mint category pills |
| Canvas Background | `#F8F6EF` | `--color-cream` | `#202923` (13.3:1) — Primary page canvas |
| Muted Surface | `#EFECE1` | `--color-cream-muted` | `#202923` — Editorial alternate sections, filter trays |
| Card Surface | `#FFFFFF` | `--color-surface` | `#202923` (14.1:1) — Offer cards, forms, reservation tickets |
| Accent (Coral Orange) | `#F28B62` | `--color-coral` | `#202923` (6.4:1) — Discount pills, warm urgency accents |
| Deep Terracotta | `#C84B20` | `--color-coral-deep` | `#FFFFFF` (4.8:1) — High-contrast badge accents & highlights |
| Ink Primary | `#202923` | `--color-ink` | Headings, primary copy |
| Ink Muted | `#4E5C53` | `--color-ink-muted` | Secondary metadata & helper text (>=6.3:1 on cream/white) |
| Border | `#DCD9CC` | `--color-border` | Structural borders & card dividers |
| Destructive | `#B91C1C` | `--color-destructive` | `#FFFFFF` — Error states, cancellation controls |

### Typography Tri-Stack (`next/font/google`)

- **Display / Editorial Headings:** `Calistoga` (400) — Warm editorial serif for hero headlines and section H2s.
- **UI & Body:** `Plus Jakarta Sans` (400, 500, 600, 700) — Crisp geometric legibility for forms, cards, and navigation.
- **Data / Monospace:** `JetBrains Mono` (400, 500, 600, 700) — Tabular TRY pricing (`₺165.00`), discount tags (`-55%`), pickup codes (`LC-7K4M9P`), and pickup time windows.

---

## Interaction, Accessibility & Layout Checklist

- [x] Vector icons only (`lucide-react`); zero emojis as structural icons (`aria-hidden="true"` on decorative icons, `aria-label` on icon-only controls).
- [x] Focusable Error Summary (`role="alert" tabIndex={-1}`) at top of failed forms + inline field errors linked with `aria-describedby`.
- [x] Accessible authentication: `autoComplete`, paste permitted, password show/hide toggle with `aria-pressed`.
- [x] Interactive filter chips as native `<button type="button" aria-pressed={...}>`.
- [x] Consistent `focus-visible:ring-2 focus-visible:ring-[#173F35] focus-visible:ring-offset-2` keyboard focus ring.
- [x] `prefers-reduced-motion: reduce` respected on all transitions.
- [x] Responsive across 375px mobile, 768px tablet, 1024px laptop, and 1440px desktop.
- [x] Centralized UI copy in `front/lib/copy.ts` for future localization.
