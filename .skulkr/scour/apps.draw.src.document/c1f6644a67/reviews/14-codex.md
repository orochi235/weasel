## Long text targets push the mode Exit button out of the workspace
- where: apps/draw/src/modality/chrome/ModeBreadcrumb.module.css:21 (.label)
- scenario: Open text edit on a node containing a long unbroken URL. The entire text becomes a flex label whose automatic minimum width is the URL's width. In a narrow workspace it pushes the Exit button past the edge. The label should fit the available space and leave Exit reachable.
- evidence: read
- severity: medium
- size: line
- cause: unbounded flex label minimum width
- confidence: sure

## Hot reload retains old text painter registrations
- where: apps/draw/src/drawDocument.ts:63 (module registration)
- scenario: Edit this module in the running Vite app and let the entry re-evaluate through hot reload. The unchanged text painter object is registered again. The default shape registry appends even when the same object is already registered, so repeated updates accumulate registrations. When an update replaces the painter object under the same id, the stale registration can instead produce an extension conflict.
- evidence: read
- severity: low
- size: line
- cause: discarded registration disposer
- confidence: sure

## Preferences offers a Collapse checkbox that has no effect on a toolbar or menu
- where: apps/draw/src/drawPrefsDialog.tsx:102 (SurfacesEditor)
- scenario: Keep Loupe displayed as its default toolbar and check its Collapsed box in Preferences. The box becomes checked, but StripSurfaces only consults the hidden flag. The collapse value only affects SidebarPanel when the asset is displayed as a panel. The control should expose its panel-only scope to the user.
- evidence: read
- severity: low
- size: function
- cause: collapse affordance ignores active surface
- confidence: sure

## The first-run notice claims browser persistence when storage is unavailable
- where: apps/draw/src/firstRunNotice.ts:17 (showFirstRunNotice)
- scenario: Open the editor in a browser context that denies both IndexedDB and local storage. Session startup falls back after IndexedDB fails, and the first-run notice deliberately runs even when local storage throws. Its unconditional claim that the drawing is kept in the browser is false in that state. The notice should explain that browser persistence depends on storage being available.
- evidence: read
- severity: medium
- size: line
- cause: unconditional persistence claim
- confidence: sure

## Files read

apps/draw/src/documentUnits.ts
apps/draw/src/drawDocument.ts
apps/draw/src/drawFeatures.ts
apps/draw/src/drawPrefsDialog.tsx
apps/draw/src/exportPage.ts
apps/draw/src/fileCommands.ts
apps/draw/src/fileNotices.ts
apps/draw/src/firstRunNotice.ts
apps/draw/src/icons.gen.ts
apps/draw/src/icons.table.ts
apps/draw/src/main.tsx
apps/draw/src/menuBar.ts
apps/draw/src/menus.ts
apps/draw/src/modality/chrome/ModeBreadcrumb.module.css
apps/draw/src/modality/chrome/ModeBreadcrumb.tsx
apps/draw/src/modality/chrome/ModeStatusIndicator.tsx
apps/draw/src/modality/enteredGroup.ts
apps/draw/src/modality/modeScope.ts
apps/draw/src/modality/shortcuts.ts
apps/draw/src/modality/useCanvasModes.ts
apps/draw/src/modality/useModality.ts
apps/draw/src/newShapePaint.ts
apps/draw/src/nodeKinds.ts
apps/draw/src/opacityScrub/OpacityHud.module.css
apps/draw/src/opacityScrub/OpacityHud.tsx

<!-- done: 4 findings, files read: 25 -->
