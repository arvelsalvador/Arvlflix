# Mobile UI Responsive Pass — Design Spec

**Date:** 2026-12-03  
**Scope:** Full mobile viewport (`< 640px`, e.g. 375px–430px phone screens) responsive overhaul across all pages of ArvlFlix (`frontend/`).

---

## 1. Intent & Why

On mobile phone screens, ArvlFlix currently renders with desktop-proportioned typography, oversized cards, tall wrapping filter bars, and overlapping/clipped controls. Users have to scroll past huge headers and stacked hero blocks before seeing content, horizontal carousels obscure neighboring cards, and some interactive elements (such as hover-only actions, trending pagination dots, and tall modals) are hidden or cut off.

The goal is to make every page feel crisp, compact, and fully visible on mobile phones without altering the existing desktop (`sm:` / `md:` / `lg:` / `xl:`) or Smart TV (`data-tv-mode="true"`) experience.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Proportional mobile scale (`< 640px`)**: Compact headings, spacing, buttons, and cards so real content appears above the fold on 375px–430px viewports.
- **Zero hidden or clipped content**: Eliminate horizontal overflow, fix overlapping controls (e.g., Trending banner dots vs. CTA buttons), remove heavy right-edge fade masks on narrow screens, make hover-only actions accessible on touch, and keep all modals/drawers scrollable within `dvh` bounds.
- **Consistent mobile navigation & chrome**: Slimmer top bar, tighter horizontal page gutters (`px-3.5 sm:px-8`), clean bottom navigation bar with safe-area padding, and compact pagination.
- **Full-app coverage**: Home, Movies/Series/Anime catalogs, Movie/Series/Anime watch pages, Sports board & match player, and shared overlays/modals.

### Non-Goals
- Changing desktop (`>= 640px` / `>= 768px` / `>= 1024px`) or Smart TV layouts, aesthetics, or interactions.
- Changing backend APIs, data fetching, routing, or playback logic.
- Redesigning brand colors, fonts, or visual identity.

### Anti-Goals
- Shrinking root `rem` globally to the point where small captions (`10px–12px`) become illegible.
- Hiding core functionality (search, filters, server/quality pickers, subtitles, episodes, My List) on mobile just to save space.
- Introducing horizontal page scroll (`scrollWidth > innerWidth`) on any route.

---

## 3. Constraints

- **Framework:** Next.js App Router + Tailwind CSS v4 (`frontend/app/globals.css`).
- **Desktop/TV preservation:** All existing `sm:`, `md:`, `lg:`, `xl:`, `2xl:`, and `html[data-tv-mode="true"]` behaviors must remain intact. Every mobile adjustment must live in base (unprefixed) or `max-sm:` classes with explicit `sm:` overrides where desktop previously relied on the unprefixed value.
- **Touch usability:** Interactive targets remain comfortably tappable (at least ~32–36px height for pills/buttons, visible without hover).
- **Performance:** No new heavy JS resize listeners where pure CSS/Tailwind responsive utilities suffice.

---

## 4. Approaches Considered

### Option 1: Component-by-Component Responsive Pass (Selected)
Keep all `sm:`/`md:`/`lg:` desktop & TV styles intact and tighten the mobile base classes (`< 640px`) across each page and shared component.
- **Pros:** Solves every hardcoded-`px` oversize issue, fixes layout bugs (overlapping dots, wrapping genre walls, clipped modals, hover-only controls) at the root, and keeps small text readable.
- **Tradeoff:** Touches ~20–25 frontend component files, requiring careful consistency across pages.

### Option 2: Global Mobile `rem` Root Scale + Targeted Patches (Rejected)
Scale `html { font-size: 80%; }` below `640px` and patch only the worst clipping bugs.
- **Why rejected:** Many components use hardcoded `px` values (`text-[52px]`, `w-[216px]`, `h-[46px]`, `min-h-[290px]`) that ignore root `rem`, and shrinking root `rem` makes already-small `text-xs` / `text-[10px]` labels hard to read on phones.

---

## 5. Mobile Design Specification by Area

### A. Shared Shell, Navbar & Overlays
- **`Navbar.tsx` (`< 640px`)**:
  - Top bar height `h-14 sm:h-[68px]` (and matching spacer `h-14 sm:h-[68px]`).
  - Horizontal padding `px-3.5 sm:px-8 lg:px-14 xl:px-20`.
  - Brand mark `h-7 w-7 sm:h-9 sm:w-9`, wordmark `text-lg sm:text-2xl`.
  - Compact right icon spacing (`gap-2.5 sm:gap-5`).
  - Bottom tab bar: compact padding (`pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]`), icon `h-[18px] w-[18px]`, label `text-[10px]`, with matching `body` bottom padding (`padding-bottom: 4.5rem` on `< 768px`).
- **`SearchCommandOverlay.tsx`**:
  - Tighter mobile modal top offset and padding (`px-3 pt-4 sm:pt-[10vh]`), compact input row, hide desktop keyboard hint footer on mobile (`hidden sm:flex`), scrollable results capped to `max-h-[65dvh]`.
- **`SavedListOverlay.tsx`**:
  - Compact header (`px-4 py-3 sm:px-5 sm:py-4`) and item rows so more saved titles fit on screen; ensure bottom safe-area padding.
- **`ResolutionPickerModal.tsx` & Watch Mode / Download Modals**:
  - Container padding `p-3 sm:p-4`, inner card `p-4 sm:p-7 max-h-[88dvh] overflow-hidden flex flex-col`, scrollable body `overflow-y-auto`, tighter card padding (`p-3 sm:p-5`) and compact typography on `< 640px` so all options and actions stay reachable on small screens.
- **`Pagination.tsx`**:
  - Compact mobile buttons (`h-8 min-w-[32px] px-2.5 text-xs sm:h-9 sm:min-w-[36px] sm:px-3 sm:text-sm`) and shorter prev/next labels or icon-only prev/next on very narrow screens (`< 400px` / `sr-only sm:not-sr-only`) so the bar fits cleanly on a single row without wrapping awkwardly.

### B. Home Page (`HeroSection`, `ContinueWatchingRow`, `TopTenRow`, `TrendingBento`, `NewReleasesRow`)
- **`HeroSection.tsx`**:
  - Compact mobile spacing (`px-3.5 sm:px-8 ... pt-2 pb-1`, remove `min-h-[300px]` on mobile → `min-h-0 lg:min-h-[340px]`).
  - Keep the hero portrait visible and fluidly resizable on mobile (`< lg`), positioned **next to / behind the right side of the "Welcome to / ArvlFlix" title** rather than stacked underneath the search bar and value strip. As the viewport shrinks, the portrait scales down smoothly (using fluid viewport sizing like `w-[clamp(130px,38vw,240px)]` on mobile/tablet up to `lg:w-[520px] xl:w-[560px]` on desktop) with its blue halo and bottom fade mask intact, while keeping the "Welcome to" badge and "ArvlFlix" title left-aligned beside it (`text-[36px] sm:text-[64px] md:text-[76px] lg:text-[92px] xl:text-[96px]`).
  - Tighter search pill (`mt-3 sm:mt-7`), `text-sm sm:text-[15px]` input, compact submit button (`px-4 py-1.5 sm:px-6 sm:py-2.5`) spanning cleanly below the title + portrait lockup.
  - Compact 3-column value strip on mobile (`grid grid-cols-3` instead of a tall 3-row vertical stack) with compact icon + label (short hint or single-line compact) and smaller tagline (`mt-2 text-[11px]`).
- **`LiveSportsIndicator.tsx`**:
  - Compact mobile pill padding, spacing, and text sizing so the live sports banner fits cleanly without crowding on narrow phones.
- **Section Headers across Home rows**:
  - Scale `h2` from `text-[30px]` down to `text-[22px] sm:text-[38px]` and subtitles to `text-xs sm:text-sm`, with tighter section gutters (`px-3.5 sm:px-8`) and vertical padding (`pb-8 sm:pb-14`).
- **`ContinueWatchingRow.tsx`**:
  - Smaller mobile cards (`w-[205px] h-[122px] sm:w-[296px] sm:h-[168px]`, `gap-3 sm:gap-4`).
  - Make the remove (`×`) button visible on touch devices (`opacity-100 sm:opacity-0 sm:group-hover:opacity-100`).
- **`TopTenRow.tsx`**:
  - Compact mobile cards (`w-[144px] sm:w-[240px]`, `gap-3.5 sm:gap-6`).
  - Scaled rank numbers on mobile (`text-[68px] sm:text-[128px]` for single digits, `text-[58px] sm:text-[106px]` for `10`) and matching metadata left padding (`pl-[40px] sm:pl-[68px]` / `pl-[50px] sm:pl-[86px]`, `-top-[24px] sm:-top-[46px]`).
  - Compact bookmark button (`h-7 w-7 sm:h-9 sm:w-9`) and title/meta text (`text-[13px] sm:text-[16px]`).
  - Disable the wide 72px CSS `edgeMask` on `< 640px` (apply only on `sm:` or narrow screens without hiding active cards) so the visible cards are never faded out on phones.
  - Compact Movies/Series pill switcher (`px-3 py-1.5 text-[11px] sm:px-5 sm:py-2 sm:text-[13px]`).
- **`TrendingBento.tsx`**:
  - Featured banner: `min-h-[240px] sm:min-h-[330px] lg:min-h-[360px]`; compact bottom overlay (`px-4 pt-4 pb-11 sm:px-7 sm:pb-10 lg:px-10 lg:pb-14`) so pagination dots at `bottom-3 sm:bottom-7` never collide with the Play / My List buttons.
  - Smaller mobile featured title (`text-xl sm:text-3xl lg:text-[40px]`) and compact CTA buttons (`px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm`).
  - Supporting "Trending picks" row: clean horizontal scroll without excessive negative margins (`-mx-3.5 px-3.5 pt-2 pb-4 sm:pt-16 sm:pb-10`), smaller mobile cards (`w-[196px] h-[122px] sm:w-[280px] sm:h-[176px]`).
- **`NewReleasesRow.tsx`**:
  - Compact "View more" button (`px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm`).
  - Tighter 3-column mobile poster grid (`grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8`) with compact title/meta typography below posters (`text-xs sm:text-sm`).

### C. Catalog Pages (`/movies`, `/series`, `/anime`)
- **`CatalogHeader.tsx` & `CatalogPageHeader.tsx`**:
  - Scale headings from `text-5xl` down to `text-[26px] sm:text-5xl md:text-6xl`, subtitle `mt-1.5 text-xs sm:mt-3 sm:text-sm`, header margin `mb-3.5 sm:mb-6`.
  - Compact search form on mobile: `h-10 sm:h-[46px]`, `text-sm sm:text-base`, compact Search/Clear buttons (`px-3.5 sm:px-5`).
- **`CatalogGenreBar.tsx`**:
  - On mobile (`< 640px`): single-row horizontally scrollable strip (`flex flex-nowrap overflow-x-auto no-scrollbar -mx-3.5 px-3.5 gap-1.5 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible sm:gap-2.5`), compact pills (`h-8 px-3.5 text-xs shrink-0 sm:h-[46px] sm:px-5 sm:text-[15px]`).
- **`CatalogSortBar.tsx`**:
  - Compact mobile padding and pills (`min-h-0 py-2 sm:min-h-[64px] sm:py-3`, `px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm`), hide verbose `"Sort by:"` label on very small screens or keep compact so sort + clear + count sit cleanly without taking 3–4 rows.
- **`CatalogGrid.tsx`, `CatalogGridSkeleton.tsx`, & Cards (`MovieCard`, `SeriesCard`, `AnimeCard`, `CatalogCardShell`)**:
  - Container padding `px-3.5 sm:px-8` across `MovieGrid`, `SeriesGrid`, `AnimeGrid`.
  - 3-column mobile poster grid (`grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-2.5 gap-y-4 sm:gap-x-5 sm:gap-y-8`) with compact card metadata (`text-xs` title, compact badges) so 6–9 posters are immediately visible on a phone screen.

### D. Watch Pages (`/movie/[id]`, `/series/[id]`, `/anime/[id]`)
- **Player & Control Bar (`MovieWatchView`, `SeriesWatchView`, `AnimeWatchView`)**:
  - Tighter mobile page container padding (`px-3 sm:px-6 lg:px-8`).
  - Compact center Play / Checking / Unavailable overlay on mobile (`p-3 sm:p-6`, smaller play circle `h-12 w-12 sm:h-20 sm:w-20`) so it never overflows the 16:9 player box on 375px screens.
  - Compact control bar below player: tighter gaps and button padding (`px-2.5 py-1 text-[11px] sm:text-xs`), horizontal scroll or clean wrap for server/quality pills so nothing overflows horizontally.
  - Subtitle controls (`SubtitleControls.tsx`): ensure dropdown popover stays within mobile viewport width (`max-w-[calc(100vw-1.5rem)]`, anchored safely so it doesn't clip off-screen left or right).
  - Metadata & details section: smaller mobile title (`text-xl sm:text-3xl`), compact poster/info layout (hide or shrink side-by-side poster on `< 640px` where needed so synopsis & tags aren't squished into a narrow column).
  - Season/Episode selectors (`SeriesWatchView`, `AnimeWatchView`): compact horizontal scrollable season pills and compact episode list/grid with comfortable tap targets.
  - Watch Mode modal & Download modal inside watch views: add `max-h-[88dvh] overflow-y-auto` and compact `p-4 sm:p-6` so all buttons remain visible on short phone viewports.
  - `RelatedTitles.tsx`: tighter mobile grid/carousel sizing consistent with Home/Catalog cards.

### E. Sports (`/sports`, `/sports/[slug]`)
- **`SportsEventsBoard.tsx`**:
  - Container padding `px-3.5 sm:px-6`, header title `text-[26px] sm:text-5xl md:text-6xl`, compact search bar (`h-10 sm:h-[46px] text-sm sm:text-base`).
  - League filter bars (`SectionLeagueFilterBar` and top league pills): `no-scrollbar flex-nowrap overflow-x-auto` on mobile with compact pill sizing (`px-3 py-1 text-xs`).
  - Matchup cards: tighter internal padding (`p-3 sm:p-4`, `py-3 sm:py-5` emblem row) and responsive team emblem/name sizing so long team names don't clip or push VS off-center.
- **`SportsPlayer.tsx` & `LivePlayer.tsx`**:
  - Tighter mobile container padding (`px-3 sm:px-6`), compact mirror/engine switcher pills, and compact highlight clip cards so the player and controls fit cleanly on mobile.

---

## 6. What's Left to the Builder

- Exact intermediate spacing/font tokens within each component where needed to keep visual rhythm balanced.
- Minor sub-component tweaks discovered during implementation (e.g., `SearchAutosuggest.tsx`, `TrailerButton.tsx`, `RatingBadge.tsx`) to guarantee zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).

---

## 7. Verification Plan

1. **Typecheck & Production Build:** Run `npm run build` in `frontend/` and verify zero TypeScript or CSS build errors.
2. **Existing Tests:** Run existing frontend tests (e.g., `TrendingBento.test.mjs`) to confirm no regressions.
3. **Mobile Viewport Verification:** Inspect rendered pages at mobile width (`375×812` / `390×844`) and verify:
   - Zero horizontal overflow across `/`, `/movies`, `/series`, `/anime`, `/sports`, and watch pages.
   - Above-the-fold content visible on Home and Catalogs.
   - No overlapping dots/buttons, no clipped modals/popovers, and touch-visible actions.
   - Desktop (`1440×900`) layout unchanged.
