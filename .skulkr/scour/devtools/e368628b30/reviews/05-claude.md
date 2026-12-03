# Findings: devtools

## A connection-level `error` (requestId null) leaves in-flight requests pending forever and keeps the roots, unlike `replaced()`
- where: packages/devtools/src/client.ts:133 (createDevtoolsClient, receive, case 'error')
- scenario: the panel is connected over the window channel with requests out (a view's `get-trace` poll, a `get-state`). A second panel speaking another protocol posts `yo`; `serveWindow` closes this panel's session and the new session answers `error` with `requestId: null` and no `session` tag (its tag is set only by a good `yo`). This client accepts the untagged message (`m.session !== undefined` guard), sets `status: 'error'` with "protocol mismatch …", which is false for this panel, and returns. Its pending requests are never rejected: the page session that would have answered them is gone, so each promise hangs until `close()`. `useRootQuery`'s `coalesced` stays `busy` on the hung read, and `followTrace`/`followHistory` chain every later `read()` behind it. `roots` and `kitVersion` are also kept, so `DevtoolsPanel` keeps the picker and mounted views, all of whose new requests reject, where `replaced()` clears `roots` and shows "Not connected.". The `DevtoolsClientState` doc says requests reject in `error`; the in-flight ones should too, and roots should go the way `replaced()` sends them.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: function
- cause: two handlings of a dead connection; null error doesn't rejectAll or clear roots
- confidence: likely

## `.tabPanel { padding: 0 }` ties ui's `Tabs` `.panel` padding on specificity and wins only by stylesheet order
- where: packages/devtools/src/DevtoolsPanel.module.css:72 (.tabPanel)
- scenario: `TabPanel` renders `class="<ui .panel> <devtools .tabPanel>"`. ui's `.panel { padding: var(--wzl-space-6) 0 }` (packages/ui/src/components/Tabs/Tabs.module.css:112) and devtools' `.tabPanel { padding: 0 }` are both one class. The override holds only while devtools' sheet comes after ui's. A consumer bundle that loads `@weasel-js/devtools`'s CSS before ui's Tabs chunk (CSS code-split, or ui's sheet first loaded by a lazy route) gets the ui padding back, and each view's panes lose 2 × space-6 of height inside a panel that is supposed to fill its box exactly. This is the tie `docs/traps/css-theme.md` warns about; the panel's other overrides (`.tabs`, `.tabList`) don't collide on any property, so only this one is exposed.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.module.css, or packages/ui/src/components/Tabs/Tabs.module.css (move `.panel` padding into `:where()`)
- size: line
- cause: override at equal specificity, source-order dependent
- confidence: likely

## Files read
packages/devtools/src/DevtoolsPanel.browser.module.css
packages/devtools/src/DevtoolsPanel.module.css
packages/devtools/src/DevtoolsPanel.stories.module.css
packages/devtools/src/DevtoolsPanel.stories.tsx
packages/devtools/src/DevtoolsPanel.tsx
packages/devtools/src/RootPicker.tsx
packages/devtools/src/client.ts
packages/devtools/src/history.ts
packages/devtools/src/hook.ts
packages/devtools/src/hooks.ts
packages/devtools/src/icons.gen.ts
packages/devtools/src/inPageTransport.ts
packages/devtools/src/index.ts
packages/devtools/src/mount.tsx
packages/devtools/src/protocol.ts
packages/devtools/src/tabs.ts
packages/devtools/src/testing/mountCanvas.tsx
packages/devtools/src/trace.ts

<!-- done: 2 findings, files read: 18 -->
