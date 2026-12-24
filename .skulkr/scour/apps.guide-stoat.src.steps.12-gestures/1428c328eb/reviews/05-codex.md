## Opening a foreign scene can crash the editor after replacing the document
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:29 (openFromFile)
- scenario: Open a Weasel scene document with a mark on the boxes layer whose data is null or absent → decoding accepts the envelope and installs the scene, then listedOf reads data.role and throws during render. An incompatible document should be refused while the current scene and history are intact.
- evidence: read
- severity: high
- fix: packages/core/src/core/persistence/sceneDocument.ts
- size: design
- cause: unchecked application data in generic document decode
- confidence: sure

## The canvas stops fitting the page once the sidebar clips its viewport
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:235 (StoatEditor)
- scenario: Use the editor in a 500px pane or widen the sidebar on a larger pane, then choose Fit page → the physical canvas is still 560px wide and its stage scrolls, so Fit leaves the right side of the page offscreen. Fit should size the view for the visible canvas area, and Zoom in and Zoom out should anchor to its visible center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.css, apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: design
- cause: fixed canvas size used as the visible viewport
- confidence: sure

## Activating a locked or hidden box row clears a valid selection
- where: apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx:40 (SelectionList)
- scenario: Lock Work in Paint order, select Start, then click Work's row in Boxes without modifiers → the list sends a replace-selection click, the scene filters out Work, and Start is deselected. A row for a node the scene will refuse should prevent activation and preserve the current selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: function
- cause: row activation bypasses scene selection eligibility
- confidence: sure

## Wildcard drag queries miss secondary and middle drags
- where: apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:28 (readRoute)
- scenario: Make a secondary-button drag, then enter `[*:*] drag(*)` in Match route → the field accepts the wildcard, but the row is unmarked. The route converter drops the wildcard argument and matchPress defaults the missing button to primary.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/routeToSpec.ts
- size: line
- cause: wildcard button converted to primary default
- confidence: sure

## The gesture watcher keeps a pending press after the canvas window loses focus
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)
- scenario: Start a touch or pen hold and switch windows before it reaches the hold threshold. If the browser blurs the window without delivering pointercancel or pointerup, the log still fires the long-press timer and may show a context-menu gesture. The canvas dispatcher cancels its held pointers on blur.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: missing focus-loss reset
- confidence: sure

## Keyboard context menus are absent from the gesture log
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)
- scenario: With the canvas focused, use Shift+F10 on a browser that raises a native contextmenu for that shortcut → the dispatcher receives a context-menu gesture, but the watcher only records keydown because its recognizer synthesizes context menus from pointer samples alone.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: no listener for context menus without a pointer press
- confidence: sure

## Short editor frames can collapse the gesture list to zero height
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:112 (.stoat-gestures ol)
- scenario: Put the editor in a short frame where the toolbar and the fixed 320px canvas consume nearly all the height → the route field and explanation can still overflow into view, but the flexing log list shrinks to zero. The wide layout has no enclosing scroll pane to recover its rows.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: zero minimum list height inside a fixed-height layout
- confidence: sure

## Earlier file reads can overwrite a more recent Open
- where: apps/guide-stoat/src/steps/12-gestures/commands.ts:52 (commandsOf)
- scenario: Choose a large saved document, then use Open again while its file text is still loading and pick a small document → the small document can load first, then the older request replaces it, including any intervening edits, and overwrites the status. The earlier request should be superseded or the second Open should wait.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/file.ts
- size: function
- cause: no ordering guard across asynchronous opens
- confidence: sure

## Files read

apps/guide-stoat/src/steps/12-gestures/ActionButton.tsx
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx
apps/guide-stoat/src/steps/12-gestures/PageCaption.tsx
apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/TreePanel.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/drawBox.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/menus.ts
apps/guide-stoat/src/steps/12-gestures/paint.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts
<!-- done: 8 findings, files read: 15 -->
