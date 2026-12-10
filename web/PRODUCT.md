# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A thesis student operating a laptop at a thesis defense, with the image projected for a committee seated at a distance in a lit room. The student drives every interaction; the committee only watches the projected screen. The page must read from across the room on a 1920x1080 projector and stay usable on the student's 1366 px laptop.

## Product Purpose

A one-screen demonstration tool for a thesis on exemplar-free class-incremental learning (EFCIL) on iCubWorld Transformations. The student uploads a video of a hand-held object; the server runs three image classifiers on every sampled frame and the page plays the video three times side by side, one panel per model, with the bounding box, label and calibrated confidence drawn over each frame. Success: within seconds of the result appearing, the committee sees which model recognised the object and which did not.

## Positioning

The comparison is the argument. Model 1 learned only the 120 old objects; Model 2 (the group's method, based on AdaGauss) learned 80 new objects without keeping old images; Model 3 learned the same 80 by plain fine-tuning. On an old object Model 3 forgets; on a new object Model 1 has never seen it; Model 2 is right on both. The page exists to make that contrast visible on the same frames at the same moment.

## Operating Context

- Projected in a defense room, student at the keyboard: Space plays/pauses, arrow keys step one analysed frame.
- Typical input: the bundled sample clips (`cap{1,2,3}_{cu,moi}[_full].mp4`, 640x480, 8.5 fps); filenames matching a sample auto-load its boxes and true label.
- Upload limit 30 MB (Cloud Run 32 MiB request cap). Analysis takes ~3 s locally, ~8 s for a 10 s clip on Cloud Run (2 CPU).
- Deployed to Cloud Run; also run locally offline. No CDN: fonts and assets ship with the build.

## Capabilities and Constraints

- One screen only: upload area (video, optional boxes JSON, optional true object picked from 200 classes) and the result (3 synced videos with canvas overlay, label-history strip per model, shared transport with seek and 0.5x/1x speed, fullscreen, JSON download, summary table with the one-line story).
- Verdict colours are fixed: correct `#1e9e57`, wrong `#d64541`, unknown true object `#257de0`. With no true object chosen there is no ✓/✗.
- No boxes: the model looks at the centre 256x256 window, drawn dashed with a note.
- Vietnamese UI copy throughout. Font Be Vietnam Pro, bundled offline.
- Terminology: "Mô hình 1/2/3", "đồ cũ" (120 classes, stage 1), "đồ mới" (80 classes, stage 2), "độ tin cậy", "hộp bao", "khung".
- Test hooks (`data-results`, `data-strip`, `data-overlay`, `data-play`, `data-story`, `data-summary`, `data-controls`, `data-current-label`, `data-cursor`, `#video-input`, `#boxes-input`, `#object-picker`) must keep working; `scripts/e2e_check.py` drives them.

## Brand Commitments

None beyond the fixed verdict colours and Be Vietnam Pro. No university logo or colour is required.

Standing preference (chosen 2026-12-10 on the direction round): the category standard, played straight, at the craft level of Roboflow, a computer-vision product showing video and images with bounding boxes, labels and confidence. Convention is the commitment; no themed world.

## Evidence on Hand

- Real model outputs from `bundle/` (3 checkpoints, 6 sample pairs) and the test-set results table in `bundle/meta.json` (`results_table`).
- Dataset credit: iCubWorld Transformations (Pasquale et al., 2019), CC BY 4.0.
- No testimonials, users or benchmarks beyond the thesis's own results; none may be invented.

## Product Principles

1. The verdict reads first: right or wrong per model is visible from the back of the room before any detail.
2. Three panels are one instrument: same frame, same moment, same scale, never three separate widgets.
3. The student is presenting, not configuring: setup recedes once a result exists.
4. Nothing on screen claims more than the models computed.

## Accessibility & Inclusion

Projector legibility: large type, high contrast in a lit room, verdict never carried by colour alone (✓/✗ marks and words accompany green/red).
