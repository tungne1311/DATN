---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/components"]
---

Scope: the whole single-screen app (src/App.tsx and its components). Mode: Operate.
Audience and job: the student drives a projected demo at a thesis defense; the committee must read each model's verdict from across a lit room. Task: upload a clip, analyse, play the three synced panels, scrub, read the summary.
Constraints: verdict colours #1e9e57 / #d64541 / #257de0; Be Vietnam Pro bundled; Vietnamese copy; every data-* hook and #video-input / #boxes-input / #object-picker kept; 1920x1080 projector and 1366 px laptop.
Unresolved: none.

## Direction contract

THESIS: A computer-vision workbench played straight, at Roboflow's finish: one instrument with three synchronized lenses on the same frame. It refuses the marketing-page arrangement the incumbent used (big title, then a card of drop zones, then results stacked below the fold).

OWN-WORLD: Light neutral app shell (cool grey ground, white panels with a hairline border, no ghost cards), near-black primary actions, dark stage for video, verdict colour reserved for verdicts. Be Vietnam Pro on a 12/13/14/16/20/28 scale with tabular figures. Lucide icons only. Old/new object tags as quiet dot chips (amber old, teal new). No violet, no gradients, no glass.

STORY: The committee sees three models judge the same specimen, understands which one remembers and which forgets, and the student moves through frames with Space and arrows without touching setup again.

FIRST VIEWPORT: App bar (mark, product name, the h1 as page title, model status). Below it a slim session toolbar: video drop chip, boxes chip, true-object combobox, Analyse button (primary action, right end). The rest of the viewport is the three-lens stage: before a result, three empty lenses naming each model and what it learned; after, each lens has a header with model name and its overall verdict badge, the dark video stage with canvas overlay, the live label at projector size, a confidence meter and the history strip. A sticky transport bar under the lenses; the summary table below the fold.

FORM: The category standard (canon), played straight; seed: aaef558033bab7ed. Signature interaction: the three history strips act as one shared timeline, hover and click scrub all three lenses at once with a single playhead.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
