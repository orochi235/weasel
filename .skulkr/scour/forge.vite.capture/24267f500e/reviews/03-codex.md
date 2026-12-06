## Checker-rendered prop types lose explicit nullability
- where: packages/forge/src/vite/apiTable.ts:125 (writtenType)
- scenario: A component extends Base<string> where Base<T> declares a required value: T | null. Forge falls back to the checker because the generic declaration differs from the instantiated type, but prints string even though callers can pass null.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts
- size: function
- cause: unconditional removal of both null and undefined
- confidence: sure

## Ref documentation drops all but the first method overload
- where: packages/forge/src/vite/apiTable.ts:187 (memberEntry)
- scenario: A ref handle exposes seek(frame: number) and seek(label: string). The dossier documents only the first call signature, hiding the valid string form.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/apiTable.ts
- size: function
- cause: first-signature destructuring
- confidence: sure

## Compound component members can resolve to unrelated declarations
- where: packages/forge/src/vite/bindings.ts:94 (memberKey)
- scenario: A module defines function Panel() separately and exports Tabs = Object.assign(Root, { Panel: TabPanel }). A Tabs.Panel story is attributed to Panel because the resolver uses the property's spelling to look up a top-level binding, ignoring the actual assignment.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts, packages/forge/src/vite/moduleInfo.ts
- size: design
- cause: property name treated as declaration name
- confidence: sure

## Capture deadlines leave an in-flight external fetch alive
- where: packages/forge/src/vite/capture/browser.ts:87 (passThrough)
- scenario: An allowed image server sends response headers then stalls its response body. The capture hits its 20-second deadline and closes the page, but the Node fetch or body read continues independently, retaining the route and connection. Repeated captures can accumulate those requests.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: function
- cause: fetch has no abort signal tied to capture lifetime
- confidence: sure

## A type-only default export makes ordinary values appear as stories
- where: packages/forge/src/vite/ast.ts:163 (isDefaultExport)
- scenario: A file matched by the stories glob contains an interface Props, export type { Props as default }, and export const fixtures = []. defaultExportOf correctly finds no runtime meta, but isDefaultExport accepts the type-only export and indexProgram indexes fixtures as a story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts
- size: function
- cause: runtime-default presence check ignores export kind
- confidence: sure

## Type assertions hide the component named by story metadata
- where: packages/forge/src/vite/ast.ts:31 (dottedName)
- scenario: Meta uses component: Button as React.ComponentType<Props> and title: 'Controls/Primary'. The index omits componentName, so the dependency graph looks for an import called Primary and leaves the Button story without a source or edges.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts, packages/forge/src/vite/indexFile.ts
- size: function
- cause: component-name extraction stops at type-only wrappers
- confidence: sure

## A namespace re-export hides the component behind its member
- where: packages/forge/src/vite/bindings.ts:72 (declaring)
- scenario: A barrel exports * as Parts from './parts' and a story imports { Parts } and names Parts.Button as its component. ModuleInfo records the namespace export, but declaring returns null before resolving Button, so Forge cannot link the story to its source.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: design
- cause: namespace re-exports discarded before resolving member path
- confidence: sure

## A local alias breaks component dependency matching across imports
- where: packages/forge/src/vite/bindings.ts:68 (declaring)
- scenario: An index imports Button, assigns export const PrimaryButton = Button, and a story uses PrimaryButton. Another documented component imports Button directly and renders it. The story is keyed to the barrel's alias and the consumer reaches Button's original key, so the graph omits the edge.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: existing local alias information ignored during binding resolution
- confidence: sure

## Idle shutdown can overlap the launch of a replacement Chromium
- where: packages/forge/src/vite/capture/browser.ts:165 (shut)
- scenario: The idle timer starts closing Chromium, then a capture arrives before Browser.close settles. Since shut already cleared the saved promise, the capture starts a second Chromium while the first is still closing. Calling close during that same interval also returns without waiting for the original shutdown.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/capture/browser.ts
- size: function
- cause: in-flight close is cleared from shared state before it settles
- confidence: sure

## Redirected capture assets can request their final URL twice
- where: packages/forge/src/vite/capture/browser.ts:97 (passThrough)
- scenario: An allowed image CDN redirects to a one-time download URL. Node fetches that URL and cancels its successful body, then Forge sends Chromium a synthetic redirect to the same URL. A second GET can fail after the first consumed the token, leaving the image absent from the capture.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: design
- cause: terminal redirect response discarded before browser follows it
- confidence: sure

## Capture redirects discard cookies set on the redirect response
- where: packages/forge/src/vite/capture/browser.ts:101 (passThrough)
- scenario: An allowed asset URL responds to GET with 303 and Set-Cookie, and its destination expects that cookie. Forge follows the redirect without applying the cookie and sends a synthetic 302 stripped of Set-Cookie, so Chromium never receives the cookie the destination expects.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/browser.ts
- size: design
- cause: intermediate redirect headers discarded
- confidence: sure

## Capture availability still reports ready after endpoint teardown
- where: packages/forge/src/vite/capture/endpoint.ts:231 (status)
- scenario: A middleware-mode host keeps serving while its Vite instance shuts down. GET continues to return available when Playwright is installed, because close leaves the middleware mounted and status ignores closed. POST on the same route answers that the dev server is closing.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/capture/endpoint.ts
- size: function
- cause: readiness check ignores endpoint lifecycle
- confidence: sure

## Files read

packages/forge/src/vite/apiTable.ts
packages/forge/src/vite/ast.ts
packages/forge/src/vite/autoTitle.ts
packages/forge/src/vite/bindings.ts
packages/forge/src/vite/build.ts
packages/forge/src/vite/capture/browser.ts
packages/forge/src/vite/capture/cache.ts
packages/forge/src/vite/capture/endpoint.ts
packages/forge/src/vite/capture/entries.ts
packages/forge/src/vite/capture/payload.ts
packages/forge/src/vite/componentGraph.ts
<!-- done: 12 findings, files read: 11 -->
