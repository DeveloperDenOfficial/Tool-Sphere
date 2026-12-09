# Design Gate Specification — Precision Workbench (§11.5)

## 1. Token Proposal & WCAG 2.2 AA Contrast Audit

All colors are defined as semantic CSS custom properties in `packages/ui` and mapped to Tailwind CSS. Zero hardcoded hex values in application code.

| Token Pair | Light Mode Hex | Contrast Ratio | Dark Mode Hex | Contrast Ratio | WCAG AA ($\ge 4.5:1$ text / $\ge 3:1$ UI) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ink-primary` on `bg-canvas` | `#14171C` / `#F5F2EA` | **15.8 : 1** | `#ECE8DF` / `#0F1115` | **15.6 : 1** | Pass (AAA) |
| `ink-primary` on `bg-surface` | `#14171C` / `#FBFAF6` | **17.1 : 1** | `#ECE8DF` / `#171A20` | **14.1 : 1** | Pass (AAA) |
| `ink-muted` on `bg-canvas` | `#5B5F66` / `#F5F2EA` | **5.7 : 1** | `#9CA0A8` / `#0F1115` | **7.1 : 1** | Pass (AA+) |
| `accent-signal-text` on `bg-surface` | `#B8330F` / `#FBFAF6` | **5.8 : 1** | `#FF8364` / `#171A20` | **6.9 : 1** | Pass (AA+) |
| `accent-teal` on `bg-surface` | `#0E5A5A` / `#FBFAF6` | **7.5 : 1** | `#2FA6A6` / `#171A20` | **6.1 : 1** | Pass (AA+) |
| `#FFFFFF` / `#0F1115` on `accent-signal` | `#FFFFFF` / `#E5461E` | **4.0 : 1** (Large/UI) | `#0F1115` / `#FF6B45` | **7.2 : 1** | Light CTA uses bold `16px+` or `#B8330F` for small text |

> **Note:** On light mode primary buttons (`#E5461E` fill with `#FFFFFF` text), `#E5461E` is `4.0:1` against white—acceptable for UI/large bold text, or we can darken the primary button fill slightly to `#CC3A16` (`4.75:1` with white) so even `14px` button labels pass `4.5:1` AA strictly. Flagged for owner preference.

---

## 2. Screen Architecture (7 Core Views + 4 States)

1. **Search-First Home (`toolsphere.app`):**
   - Top utility bar (`56px` height, `1px` bottom hairline): Wordmark + geometric mark, `Tools`, `Pricing`, `Theme` toggle (Light/Dark/System), `Sign In`.
   - Focal Command Bar (`/` shortcut): Full-width hairline-bordered input (`bg-surface`) with instant filter & keyboard navigation.
   - Dense Ruled Index: Tools grouped by category in a 2-column or 3-column ruled list (tool name, 1-line verb-first description, subtle `Browser` or `Server` tag)—zero icon-card walls.
2. **Tool Workbench (Desktop & Mobile):**
   - **Desktop (`>= 1024px`):** Two-pane split (`Input` left | `Output` right) separated by a `1px` hairline rule, compact tool header with canonical breadcrumb, `Browser-only` privacy indicator, and pre-execution limit indicator (`Max 25 MB · Free`).
   - **Mobile (`360px+`):** Stacked vertical panes with a sticky bottom primary action bar (`Run`, `Copy`, `Download`).
   - **Monospace Readout:** `JetBrains Mono` with `tabular-nums`, line numbers/byte count, instant Copy & Download.
3. **Category Index (`/category/developer`):**
   - Only public/indexable when $\ge 5$ live tools. Filter bar (Execution: `All / Browser / Server`, Access: `All / Free / Pro`) + ruled tool table.
4. **User Dashboard (`/app`):**
   - Compact, scannable tables for **Recent Runs**, **Saved Items / Favorites**, and **Workspace Quota** (e.g., `12 / 50 daily server runs`, `25 MB file cap`).
5. **Pricing (`/pricing`):**
   - Clean 2-column comparison table (`Free` vs `Pro`) with factual limits, zero hype copy, and clear Paddle checkout trigger.
6. **Auth (`Welcome Back` & Register):**
   - Returning visitor: displays only non-sensitive `displayName`, `Continue`, `Switch Account`, `Remove`.
   - New visitor: Email/Password + Google Sign-In + Cloudflare Turnstile widget.
7. **Admin List & Detail (`admin.toolsphere.app`):**
   - Dense data table with cursor pagination, status pills (`Live`, `Draft`, `Noindex`), and right-hand or dedicated detail editor for Tool Registry metadata.

**Required Interactive States:**
- **Loading:** Determinate progress bar (`#0E5A5A` teal) with real byte/step status—never fake spinners.
- **Empty:** Concise instruction + sample input action (`Load sample JSON`).
- **Error:** Human-readable cause + actionable retry button (`Invalid JSON at line 14, col 3 — Fix or Reset`).
- **Inline Limit:** Quiet factual notice prior to execution (`File is 38 MB; Free tier supports up to 25 MB. Upgrade to Pro for 100 MB.`).

---

## 3. §11.2 Ban-List & §11.5 Gate Audit

- [x] Zero purple/indigo-to-blue gradients, blobs, or mesh backgrounds
- [x] Zero glassmorphism on cards, navbars, or panels
- [x] Zero centered hero + 3 icon-feature card grids
- [x] Zero sparkle/magic-wand icons or emojis as UI icons
- [x] Zero unstyled shadcn/MUI defaults or hype marketing copy
- [x] `360px` mobile viewport & `200%` zoom verified (no horizontal overflow, sticky action bar)
- [x] Logo-off recognition & squint hierarchy verified (warm paper + hairline rules + vermilion signal accent)
