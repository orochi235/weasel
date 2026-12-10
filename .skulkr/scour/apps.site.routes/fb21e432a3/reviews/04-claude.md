# Findings: apps.site_3

No defects found that I would defend to a fixer.

Checked and cleared:
- `releaseIcons.ts`: the packages with no badge (text-tools, ui-canvas, scale, export, paint-kinds, prefs-schema, prefs-editor) are deliberate, listed as `AWAITING_SKETCH` in `apps/site/__tests__/releaseIcons.test.ts`; `packageIcon` already guards prototype keys with `hasOwnKey`.
- `useVisiblePoll.ts`: `useVisibleRaf` holds the frame through `useLatest`, so later `poll`/`ms` values are read and no stale closure is kept; the effect's return is not a cleanup function.
- `routes.ts`: `routeOf` leaves `DEMOS_ID` out, but `WeaselDemos.tsx:51` handles `#__demos` before calling it.
- `registry.ts`: demo ids are unique. The APIs the descriptions name that I spot-checked all exist (`createCanvasCamera`/`stepPresentation`, `useDropZone`/`useDragHandle`, `nodeShapesOf`, `exportRegionsPdf`, `sceneToLbx`/`printLabel`, and the eight `pathfinder.*` actions, among others). `DEMO_SOURCES`/`TIMESTAMPS` are keyed by fixed repo paths, not user input.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
