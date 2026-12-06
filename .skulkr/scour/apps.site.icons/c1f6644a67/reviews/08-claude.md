## Demo-updates links swallow modified clicks, so Cmd/Ctrl/Shift/middle-click cannot open a demo in a new tab
- where: apps/site/WhatsNew.tsx:35 (WhatsNew, title column render)
- scenario: a reader Cmd-clicks (or Ctrl-, Shift-clicks) a demo title in the "Demo updates" table to open it in a new tab → `onClick` calls `e.preventDefault()` unconditionally and navigates the current pane via `onSelect`; no new tab opens. It should let the browser handle the click when `e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0`, and only intercept a plain primary click.
- evidence: read
- severity: medium
- size: line
- cause: unconditional preventDefault
- confidence: sure

## Each HMR re-run of main.tsx registers another `vite:preloadError` listener
- where: apps/site/main.tsx:10 (module top level)
- fix: apps/site/main.tsx, apps/shared/chunkReload.ts
- scenario: main.tsx deliberately survives HMR re-evaluation (it reuses `__reactRoot`), but `reloadOnStaleChunks()` runs again on every re-evaluation and `window.addEventListener('vite:preloadError', …)` adds a fresh anonymous listener each time; listeners accumulate for the life of the dev page. The guard should mirror the root stash (e.g. a module-level/window flag, or a named handler so the add is idempotent).
- evidence: read
- severity: low
- size: line
- cause: non-idempotent registration on HMR re-run
- confidence: likely

## Files read
apps/site/WhatsNew.module.css
apps/site/WhatsNew.tsx
apps/site/canvas-kit-demo.css
apps/site/canvasBackend.ts
apps/site/colorMode.ts
apps/site/icons.gen.ts
apps/site/icons.table.ts
apps/site/icons/frame.mjs
apps/site/icons/index.mjs
apps/site/icons/kinds.mjs
apps/site/icons/packages.mjs
apps/site/icons/planet.mjs
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 14 -->
