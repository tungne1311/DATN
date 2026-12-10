---
name: Demo EFCIL
description: Three continual-learning models judge the same video, side by side, for a projected thesis defense.
colors:
  ground: "oklch(0.975 0.003 250)"
  panel: "oklch(1 0 0)"
  ink: "oklch(0.2 0.012 255)"
  primary: "oklch(0.22 0.014 255)"
  primary-foreground: "oklch(0.985 0.002 250)"
  muted: "oklch(0.955 0.004 250)"
  muted-foreground: "oklch(0.48 0.014 255)"
  hairline: "oklch(0.905 0.006 250)"
  input-stroke: "oklch(0.88 0.008 250)"
  stage: "oklch(0.17 0.008 255)"
  verdict-ok: "#1e9e57"
  verdict-bad: "#d64541"
  verdict-unknown: "#257de0"
  verdict-unknown-alt: "#9cc3f0"
  role-old: "#d97706"
  role-new: "#0d9488"
typography:
  live-label:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.1
  page-title:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
  body:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  table:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    fontFeature: "\"tnum\" 1"
  meta:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  label:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  tag: "3px"
  md: "8px"
  lg: "10px"
  panel: "14px"
  pill: "9999px"
spacing:
  page-x: "32px"
  gap: "20px"
  panel-x: "16px"
  toolbar: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "0 20px"
  button-outline:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "32px"
  field:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "44px"
  lens-card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
  verdict-badge-ok:
    textColor: "{colors.verdict-ok}"
    rounded: "{rounded.pill}"
  verdict-badge-bad:
    textColor: "{colors.verdict-bad}"
    rounded: "{rounded.pill}"
  role-chip:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
---

# Design System: Demo EFCIL

## Overview

**Creative North Star: "The Three-Lens Bench"**

One instrument, three lenses on the same specimen. The system is a computer-vision workbench played straight, finished to the standard of tools like Roboflow: a light, cool app shell that disappears, dark stages where the video lives, and colour spent only on the verdict. It is built for a lit defense room and a projector, so every decision favours legibility from the back row over density.

The surface is an Operate tool, not a pitch. There is no hero, no marketing stack and no decoration: the app bar names the product, a one-row session toolbar holds setup, and the rest of the screen belongs to the three lenses, their shared timeline and the transport. The summary table waits below the fold.

**Key Characteristics:**
- Cool, near-neutral light shell; white panels with a hairline border; near-black primary.
- Dark stage behind every video, the only dark surface.
- Verdict green / red / blue reserved for right, wrong and unjudged; nothing else is coloured.
- One typeface (Be Vietnam Pro, bundled offline) on a short scale with tabular figures.
- Lucide icons only; check and cross marks are drawn, never typed.

## Colors

A cool grey-blue neutral family (hue 250–255, chroma under 0.015) with three verdict colours and two role dots.

### Primary
- **Bench Ink** (primary): the Analyse button, the play button, the active speed toggle, lens index squares. The only filled dark control colour.

### Neutral
- **Cool Ground** (ground): the page field behind every panel.
- **White Panel** (panel): toolbar, lens cards, transport, summary.
- **Ink** (ink): body text and headings.
- **Quiet Ink** (muted-foreground): meta lines, subtitles, helper text.
- **Hairline** (hairline): every panel border and table rule.
- **Stage** (stage): the video well and the empty-lens placeholder.

### Verdict
- **Verdict Green** (verdict-ok): correct label, in the box, tag, live label, meter, strip cells and badge.
- **Verdict Red** (verdict-bad): wrong label, same places.
- **Verdict Blue** (verdict-unknown, verdict-unknown-alt): no true object chosen; the alt shade alternates strip runs so label changes stay visible.

### Named Rules
**The Verdict-Only Colour Rule.** Green, red and blue mean right, wrong and unjudged. Nothing decorative may use them, and nothing else on screen is saturated except the two role dots.

**The Role Dot Rule.** Old versus new object is a small dot chip (amber for old, teal for new), never a filled badge, so it never competes with the verdict.

## Typography

**Body Font:** Be Vietnam Pro (with ui-sans-serif, system-ui), weights 400–700, bundled through @fontsource.

**Character:** A single, even sans with full Vietnamese diacritics; hierarchy comes from size and weight, not from a second face.

### Hierarchy
- **Live label** (600, 28px at xl, 24px below): the model's current answer under each video, the line the committee reads from the back.
- **Page title** (600, 18–20px): the h1 in the app bar.
- **Title** (600, 16px): lens names and section headings.
- **Table** (400, 15px, tabular figures): the summary table and story line.
- **Body** (400, 14px): controls and field text.
- **Meta** (400, 13px): subtitles, file meta, helper lines.
- **Label** (500, 12px): field labels, chips, tooltips, keyboard hints.

### Named Rules
**The Tabular Figures Rule.** Every percentage, clock and frame counter uses tabular figures so numbers do not jitter while the video plays.

**The No Eyebrow Rule.** Headings stand alone; no small uppercase kicker sits above them.

## Layout

A single screen capped at 1880px, with 32px side padding at xl (20px at sm, 16px on phones) and a 20px rhythm between blocks (16px below xl). Order is fixed: app bar (56px, sticky) → session toolbar → results header → three equal lens columns → sticky transport → summary.

The three lenses sit in a three-column grid from 1024px up and stack below. Lens order and colour never change. At 1920×1080 the lenses, strips and transport fit in one viewport. On screens shorter than 960px the page scrolls the lens grid to the top (68px clearance for the app bar) once a result arrives, so the lenses and transport share the viewport. The toolbar's helper line is hidden once a result exists.

On phones the app bar drops the product name and lets the h1 wrap to two lines.

## Elevation & Depth

Flat by default. Panels separate from the ground by a hairline border alone, never border plus shadow. The one exception is the sticky transport, which floats over content and so carries a shadow and no border. Tooltips carry a small shadow on the dark ink fill.

### Shadow Vocabulary
- **Transport float** (`0 10px 30px -12px rgb(15 23 42 / 0.35), 0 2px 6px -2px rgb(15 23 42 / 0.12)`): the sticky transport bar only.
- **Tooltip** (`0 6px 16px -6px rgb(0 0 0 / 0.4)`): the label-strip tooltip.

### Named Rules
**The One Elevation Rule.** A surface uses a border or a shadow, never both. No glass, no blur, no gradients.

## Shapes

Gently rounded rectangles: 14px on lens cards, toolbar and summary; 10px on buttons and fields; 3px on the canvas label tag and strip edges; full pills for verdict badges, role chips and the status pill. The video stage is square-cornered inside its card so the frame reads as a frame.

## Components

### Buttons
- **Shape:** gently rounded (10px).
- **Primary:** Bench Ink fill, near-white text, 44px tall in the toolbar; disabled at 50% opacity.
- **Outline:** white fill with hairline border, 32px; used for download, fullscreen and the 0.5× toggle.
- **Press:** moves down 1px on press; focus shows a 2px cool-ink outline offset by 2px.

### Chips
- **Verdict badge:** pill, verdict colour at 10% fill with a 25% border and a deeper text shade, a lucide circle icon at the left.
- **Role chip:** pill with a hairline border, a 6px amber or teal dot and the word "đồ cũ" / "đồ mới".

### Cards / Containers
- **Lens card:** white panel, hairline border, 14px radius. Header (index square, model name, subtitle, verdict badge), dark stage, then the readout: live label row, confidence meter, history strip.

### Inputs / Fields
- **File slots:** 44px, dashed hairline when empty, solid with file name and size once filled, a clear button at the right.
- **Object picker:** a combobox with diacritic-insensitive search; same 44px height.

### Navigation
- **App bar:** 56px white bar with a bottom hairline. Mark, product name, divider, h1; a status pill (green dot for ready, red for unreachable) and an API link at the right.

### Shared Timeline (signature)
Three label-history strips, one per lens, act as one timeline. Each frame is a verdict-coloured cell (1px gaps up to 160 frames, merged runs beyond). Hovering any strip draws the hover marker in all three; clicking seeks all three videos; the playhead is a 3px ink bar with a white halo. Only the strip under the pointer shows the tooltip.

### Canvas Label
The box is stroked in the verdict colour (dashed when no boxes were supplied); the tag sits on the top edge, verdict fill, white 600-weight text, with a drawn check or cross before the label.

## Do's and Don'ts

### Do:
- **Do** keep verdict colour (#1e9e57 / #d64541 / #257de0) for verdicts only.
- **Do** draw check and cross marks with lucide icons or canvas strokes.
- **Do** use tabular figures for every number that changes during playback.
- **Do** keep the three lenses in the same order, size and treatment.
- **Do** keep the stage dark and the shell light; the room is lit and projected.

### Don't:
- **Don't** type unicode glyphs (✓ ✗ ← →) as icons; Be Vietnam Pro lacks some and they read as machine-made.
- **Don't** add a kicker or eyebrow above headings.
- **Don't** use gradients, gradient text, glass or backdrop blur.
- **Don't** combine a border and a shadow on the same surface, or add a one-sided accent border.
- **Don't** introduce violet or any second accent; the primary is ink.
