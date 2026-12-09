# THE STAGE 1 — Marathon Website Animation Prompt & Specification

Rewritten and tailored specifically for **THE STAGE 1 — Run For A Healthier Bengaluru** (`thestage1.in`), combining scroll-driven choreography with the official Marathon Color Palette (`#FFFFFF`, `#E0F2FE`, `#38BDF8`, `#0C2D48`, `#475569`, `#FF5722`, `#10B981`).

---

## 1. Visual System, Typography & Color Tokens

- **Fonts**:
  - `Anton` (`400`, uppercase condensed): Hero headline, pinned stats headline, stat numbers, race journey stage titles, giant background watermark.
  - `Archivo` (`400–800`): Body copy, overlines, descriptions, FAQ copy.
  - `JetBrains Mono` (`400–500`): Mono nav pills, CTA buttons, globe pin labels, `KM/H` pace readout, Registration IDs.

| Role | Color | Hex | Usage |
|---|---|---|---|
| Main Background | Crisp White | `#FFFFFF` | Hero, race details, FAQs, registration cards |
| Secondary Background | Morning Sky Blue | `#E0F2FE` | Alternating Race Categories, Schedule, summary panel |
| Banner / Highlight Accent | Vibrant Sky Blue | `#38BDF8` | Globe rim glow, horizon transition peak, countdown frame, divider hairlines |
| Primary Font | Deep Navy | `#0C2D48` | Headings, stat figures, countdown numbers, body headlines |
| Secondary Font | Slate Gray | `#475569` | Captions, timings, distance labels |
| Primary CTA Button | Energetic Orange | `#FF5722` | `Register Now` and `Proceed to Payment` (`#FFFFFF` bold text) |
| Secondary Accent | Finish-Line Green | `#10B981` | `Registration Open` badge, aid/bib icons, completed checklist/pass |

---

## 2. Section 1 — Rotating Dotted Route Globe Hero (`/`)

- **Left Column**:
  - `Registration Open` pill (`#10B981`) + live spots counter (`remaining / 2,000` in `#E0F2FE`).
  - Overline: `PRESENTED BY THE STAGE 1` (`#38BDF8`), fading up `120ms` after load.
  - **Three-line condensed headline** (`RUN FOR A / HEALTHIER / BENGALURU`) in `Anton` (`#0C2D48`, line 2 highlighted in `#38BDF8`), entering via the **900 ms Double-Exposure Glitch Reveal** (`steps(14, end)`, staggered `130ms` per line):
    - Keyframes wipe `clip-path: inset(0 100% 0 0)` → `inset(0)`, jittering `translateX(-0.05em → +0.035em → -0.018em → 0)` with Vibrant Sky Blue (`#38BDF8`) and Deep Navy (`#0C2D48`) ghost `text-shadow` layers.
  - Intro copy (`MES Ground, Bengaluru`, `5 KM ₹799`, `10 KM ₹999`), Date/Venue/Kit summary pills, **Live Countdown Timer**, and **`Register Now`** (`#FF5722`) + **`Explore Venue`** pill CTAs fade up sequentially (`cubic-bezier(0.2, 0.7, 0.2, 1)`).
- **Right Canvas (`BengaluruRouteGlobe`)**:
  - Real-time 3D orthographic dotted sphere rendered on `<canvas>` (capped at `dpr <= 2`, pauses when offscreen or under `prefers-reduced-motion`).
  - Soft `#38BDF8` → `#E0F2FE` outer haze, `#FFFFFF` → `#E0F2FE` sphere body, depth-bucketed `#0C2D48` dots (`0.22` to `0.94` alpha by depth `z`), rotating continuously at `2.4°/s`.
  - Three raised great-circle route arcs (`#38BDF8`) draw in over `1.1s` connecting pins for **`MES GROUND • BENGALURU`** (`#FF5722`), **`5 KM ROUTE`** (`#10B981`), and **`10 KM TIMED`** (`#38BDF8`).

---

## 3. Section 2 — Curved Sky-Blue Horizon Glow Transition (`HorizonGlow`)

- Fixed full-screen `pointer-events: none` radial-gradient arch (`z-20`) driven by `requestAnimationFrame` on scroll.
- Starts just below the viewport (`e = 1.15 - scrollY / vh`), rises 1:1 with scroll, decelerates smoothly above `e = 0.14` (`-0.02 + 0.16 * exp((e - 0.14) / 0.18)`), and fades out (`easeInOutQuad`) as the pinned stats section takes over.
- Gradient stops transition cleanly from transparent white → `#E0F2FE` → `#38BDF8` sky-blue peak → transparent white.

---

## 4. Section 3 — Pinned Marathon Headline & Counting Stats (`PinnedMarathonStats`)

- **Left Pinned Column (`lg:sticky lg:top-24`)**:
  - Event emblem box wipes upward (`clip-path: inset(100% 0 0 0)` → `inset(0)` over `1.1s`, `cubic-bezier(0.7, 0, 0.2, 1)`) while the inner artwork settles (`scale(1.12)` → `scale(1)` over `1.6s`).
  - Four-line `Anton` condensed headline (`WE RUN / BENGALURU. / WE OWN / THE FINISH.`) fires the staggered glitch reveal (`130ms` apart) when scrolled past 85% viewport height (`rootMargin: "0px 0px -15% 0px"`).
- **Right Scrolling Column**:
  - Intro paragraphs + underlined links (`Explore Venue & Schedule`, `About THE STAGE 1`).
  - Five counting stats (`2 000` Max Runners, `10.0 KM` Timed Route, `5.0 KM` Fun Run, `100%` Inclusive Kit, `JAN 10` Flag-Off Morning):
    - Each row fades in, its `#38BDF8` hairline draws from `scaleX(0)` to `scaleX(1)` over `0.9s`, the number glitches in, and numeric values count up over `1.6s` with ease-out cubic (`1 - (1 - k)^3`).

---

## 5. Section 4 — Race Experience Strip & Scroll Pace Readout (`RaceJourneyStrip`)

- Deep Navy (`#0C2D48`) band featuring:
  - Giant `RUN BENGALURU` watermark letters drifting subtly horizontally (`±9%`) with scroll progress.
  - **Live JetBrains Mono Pace Readout (`PACE READOUT: NN KM/H`)**: computed from smoothed vertical scroll speed (`|Δy| / Δt / 32`, eased `0.14`, capped at `99 KM/H`).
  - **5 Interactive Race-Day Stages** (`01 BIB & KIT DESK`, `02 ZUMBA & WARM-UP`, `03 5K & 10K FLAG-OFF`, `04 HYDRATION & AID`, `05 FINISHER & REFRESHMENT`) with `#38BDF8` / `#10B981` / `#FF5722` accent icons and animated bottom progress bars.

---

## 6. Accessibility & Reduced Motion (`prefers-reduced-motion: reduce`)

- All glitch and fade-up entrance animations skip immediately to `opacity: 1` and `transform: none`.
- The 3D globe renders a static frame with pins and arcs fully visible.
- All counting stats immediately show their final target values and full-width hairlines.
- No scroll-blocking traps or horizontal overflow (`overflow-x: clip`) on mobile, tablet, or desktop.
