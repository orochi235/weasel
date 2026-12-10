## Re-showing the loupe leaves its color readout empty and Copy disabled while the lens reads a color
- where: apps/draw/src/LoupeProvider.tsx:96 (LoupeProvider, setVisible)
- scenario: Show the loupe over the white page (color `#ffffff` reported), hide it (F2 or its close button), then show it again over the same page, or with its aim pinned. `setVisible(false)` cleared the provider's `color` to null, but the loupe model (`packages/loupe/src/model.ts:172`) only reports when `hex !== color`, and its own `color` is still `#ffffff`. Showing the window resamples nothing either, since the frame subscriber in `createLoupe` resamples only when the content version or view changes. So the panel's Color readout stays blank and `draw.loupe.copy` stays disabled (`hasColor` false) until the pointer reaches a different color. It should show the color the lens is over as soon as the lens is visible again.
- evidence: read
- severity: medium
- fix: apps/draw/src/LoupeProvider.tsx (or packages/hud/src/react/useLoupe.ts / packages/hud/src/loupe/createLoupe.ts, which could resample or reset the model's color when the window is unhidden)
- size: function
- cause: provider clears its copy of the color, but the deduping model keeps its own
- confidence: likely

## Files read
apps/draw/src/ActiveSwatches.tsx
apps/draw/src/App.tsx
apps/draw/src/CommandBar.stories.tsx
apps/draw/src/CommandBar.tsx
apps/draw/src/Editor.tsx
apps/draw/src/EditorStatusBar.tsx
apps/draw/src/LayersPanel.tsx
apps/draw/src/LoupeProvider.tsx
apps/draw/src/RightSidebar.tsx
apps/draw/src/Toolbar.tsx

<!-- done: 1 findings, files read: 10 -->
