# core.domains_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`. All 16 area files are unchanged from the commit at which this pass began.

## Pass 1

Reviewed chrome rules and hover tracking, content handler registration and ingestion, file picking and placement, long-press feedback, mode layers and triggers, and path effect source lookup. One finding from static inspection.

### Low — Hover-dependent chrome can use an old target after the scene changes

`packages/core/src/domains/chrome-caps/useHoverTracking.ts:49` updates the tracked node on pointer movement and clears it on pointer exit. The live picker from `useSceneChrome.ts` reads the current camera and scene when called, but the hook only returns the saved ID between pointer events. If a node moves out from under a stationary pointer, a subsequent chrome repaint can still evaluate hover rules against the old node until the pointer moves again.
