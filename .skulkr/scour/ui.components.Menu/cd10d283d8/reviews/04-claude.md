# Findings: ui.components.Menu

## A row's release runs it for any mouse button, though it is documented as primary-button only
- where: packages/ui/src/components/Menu/MenuRow.tsx:73 (MenuRow, `onPointerUp`)
- scenario: a menu opened with `releaseRuns` true (a bar's menu opened on press). The user presses the middle or right button to open it, drags onto a row and releases. `onPointerUp` calls `onRelease` with no check of `ev.button`, so `MenuPanel` runs `c.press(level, i)`. On an unmodified link row that calls `window.location.assign` and leaves the page, where a middle button means "new tab" or nothing. The `onRelease` doc says "A primary-button release over the row".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: line
- cause: missing `ev.button === 0` guard
- confidence: likely

## A submenu is placed once against its parent row and does not follow it when the parent panel scrolls or moves
- where: packages/ui/src/components/Menu/MenuPanel.tsx:131 (usePlacement)
- scenario: a long menu that hits `max-height: 100vh` scrolls (`overflow-y: auto`). The user opens a submenu, then turns the wheel over the root panel. That wheel is inside, so `useDismiss` keeps the menu open, and the root panel scrolls. The submenu keeps its old `left`/`top`, cut loose from its row, which may scroll out of view. `c.setPanel` also keeps the stale rect for hover-intent geometry. The same happens when the parent re-places itself after a resize (it shifts left at the viewport edge). `place` runs only on mount and on the submenu's own `watchResize`. Nothing listens for the parent's scroll or placement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: placement depends only on the panel's own resize
- confidence: likely

## Files read
packages/ui/src/components/Menu/AccessLabel.tsx
packages/ui/src/components/Menu/ContextMenuHost.stories.module.css
packages/ui/src/components/Menu/ContextMenuHost.stories.tsx
packages/ui/src/components/Menu/ContextMenuHost.tsx
packages/ui/src/components/Menu/Menu.module.css
packages/ui/src/components/Menu/MenuColorValue.tsx
packages/ui/src/components/Menu/MenuPanel.tsx
packages/ui/src/components/Menu/MenuRow.tsx
packages/ui/src/components/Menu/MenuValue.tsx
packages/ui/src/components/Menu/index.ts
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx

<!-- done: 2 findings, files read: 16 -->
