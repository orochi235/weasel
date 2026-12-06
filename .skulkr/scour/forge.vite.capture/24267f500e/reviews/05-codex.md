## Instantiated nullable props lose null in the API table
- where: packages/forge/src/vite/apiTable.ts:122 (writtenType)
- scenario: A component uses props extending Base<string>, where Base<T> declares value: T | null → the table prints string when the written type cannot be reused. It should show that a required value can be null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional non-nullable conversion
- confidence: sure

## Whitespace inside a prop's string literal type changes in the API table
- where: packages/forge/src/vite/apiTable.ts:125 (writtenType)
- scenario: A prop declared as separator: '  ' → the API table shows a one-space string as the accepted value. It should preserve both spaces.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace normalization inside string literals
- confidence: sure

## Ref tables advertise private and protected class members
- where: packages/forge/src/vite/apiTable.ts:173 (refOf)
- scenario: A component exposes a class instance as its ref and the class has a private cache or protected method → the table lists those members alongside callable public APIs. It should omit members consumers cannot access.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: member filtering checks source files but ignores visibility
- confidence: sure

## Compound component metadata can resolve to an unrelated local
- where: packages/forge/src/vite/bindings.ts:94 (memberKey)
- scenario: A module declares both Panel and TabPanel and exposes Tabs via Object.assign(Root, { Panel: TabPanel }) → a story for Tabs.Panel is attributed to the unrelated Panel binding. It should resolve the actual assigned TabPanel.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: design
- cause: member lookup uses the file's top-level names regardless of assignment
- confidence: sure

## A type-only default export makes a module appear to contain stories
- where: packages/forge/src/vite/ast.ts:163 (isDefaultExport)
- scenario: A globbed module has a named exported helper and `export type { Props as default }` → the static index accepts it as a CSF module and lists the helper even though the runtime module has no default story metadata. It should skip the module.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default-export predicate ignores type-only export kinds
- confidence: sure

## A cast hides the component named in story metadata
- where: packages/forge/src/vite/ast.ts:31 (dottedName)
- scenario: A story imports Button and sets `component: Button as ComponentType<Props>` under the title Forms/Submit → the index omits componentName and the graph cannot find Button by the unrelated title. The cast should preserve the component binding.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/vite/componentOf.ts
- size: function
- cause: expression wrappers hide identifier and member access nodes
- confidence: sure

## The graph can substitute a different component for an explicit import
- where: packages/forge/src/vite/bindings.ts:107 (componentOf)
- scenario: A story titled Forms/Button documents a Button imported as VendorButton from an npm dependency and also imports a local Button for its render → the graph rejects the dependency's path, then uses the title to attribute the story to the local Button. It should leave the source unresolved for the named component.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: title fallback also runs after an explicit import fails to resolve to project source
- confidence: sure

## Redirected capture requests lose cookies set by the redirect
- where: packages/forge/src/vite/capture/browser.ts:99 (passThrough)
- scenario: An allowed asset endpoint returns a same-origin 302 that sets a session or preference cookie for the destination → capture probes the destination without the new cookie and sends Chromium a synthetic redirect with only Location. The destination then renders the wrong variant or denies the resource.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: redirect replay discards response headers and bypasses browser cookie processing
- confidence: sure

## Capture timeouts leave Node asset downloads running
- where: packages/forge/src/vite/capture/browser.ts:87 (passThrough)
- scenario: An allowlisted resource starts sending a body and then stalls past the capture deadline → the capture closes its Chromium context, but the Node fetch and body read can continue holding a connection and buffering data after the queue advances. They should be canceled with the capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Node fetch has no abort signal tied to capture lifetime
- confidence: sure

## A capture can start Chromium while the previous browser is still closing
- where: packages/forge/src/vite/capture/browser.ts:165 (shut)
- scenario: A screenshot request arrives after the idle timeout has started closing Chromium but before close resolves → the capture sees the cleared browser slot and starts a second Chromium. It should wait for the old browser to close.
- evidence: read
- severity: low
- fix:
- size: function
- cause: browser slot is cleared before asynchronous teardown completes
- confidence: sure

## Identical payloads can reuse a capture from a different server origin
- where: packages/forge/src/vite/capture/endpoint.ts:206 (capture)
- scenario: A dev server listening on loopback and LAN receives the same payload on both addresses for a story whose render depends on location.hostname → the second request receives the first address's PNG. It should render or reuse a PNG from its own capture-page origin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache key omits the capture page origin
- confidence: sure

## Ref tables drop alternatives accepted by a union of ref objects
- where: packages/forge/src/vite/apiTable.ts:158 (refOf)
- scenario: A wrapper accepts either React.Ref<HTMLButtonElement> or React.Ref<HTMLAnchorElement> → the table lists only the target of the first ref object type. It should show that the ref can hold either target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early return on the first union constituent with current
- confidence: sure

## Getter-only ref properties appear writable
- where: packages/forge/src/vite/apiTable.ts:195 (memberEntry)
- scenario: A class instance exposed as a ref has `get value() { return this.current; }` and no setter → its value row is marked writable even though assigning to it fails. It should be marked readonly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readonly detection only checks declaration modifiers
- confidence: sure

## Inherited prop counts can go stale when a skipped workspace package changes
- where: packages/forge/src/vite/apiTable.ts:48 (apiTable)
- scenario: A consumer keeps API tables enabled and configures a local workspace package to be skipped. Adding a field to a props interface in that package changes the inherited count, but the early continue leaves its declaration file out of the API table's watched sources. The API table should register that source and refresh its count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: skipped props bypass source tracking
- confidence: likely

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

<!-- done: 14 findings, files read: 11 -->
