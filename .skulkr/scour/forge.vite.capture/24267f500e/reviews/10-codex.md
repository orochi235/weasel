## Ref properties lose their nullable value types
- where: packages/forge/src/vite/apiRef.ts:58 (memberEntry)
- scenario: A component exposes an imperative handle with a required property typed `selected: Item | null` → the reference table displays `Item` even though reading it can return null.
- evidence: read
- severity: medium
- size: line
- cause: nullability removed before printing the property signature
- confidence: sure

## Union ref handles lose alternate signatures for shared members
- where: packages/forge/src/vite/apiRef.ts:22 (refOf)
- scenario: A component accepts either `Ref<HandleA>` or `Ref<HandleB>`, where both handles expose `value` but one types it as string and the other as number → the ref table names both targets while documenting only the first value type.
- evidence: read
- severity: medium
- size: design
- cause: members deduplicated by name alone across ref targets
- confidence: sure

## The ref table drops handles from some variants of a discriminated prop union
- where: packages/forge/src/vite/apiTable.ts:37 (apiTable)
- scenario: A component's props union has two modes with different ref types and a third mode without a ref → propsOf supplies each declaring symbol, but the table reads the first one and omits the second handle entirely.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: ref reader called with the representative prop symbol alone
- confidence: sure

## Compound component assignments made through an alias are lost
- where: packages/forge/src/vite/bindings.ts:78 (declaring), packages/forge/src/vite/bindings.ts:119 (memberKey)
- scenario: A module defines Root, exports Tabs as a const alias of Root, and assigns Body via Tabs.Panel → the story meta names Tabs.Panel, but resolution follows Tabs to Root before looking for the assignment recorded under Tabs. The graph misses Body when there is no top-level Panel.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: member assignment owner and lookup owner use different binding names
- confidence: sure

## Local aliases to named imports' compound members lose their graph node
- where: packages/forge/src/vite/bindings.ts:186 (componentOf)
- scenario: A story imports Tabs as a named import, declares `const Featured = Tabs.Panel`, and uses Featured as its component under the title Featured → the runtime renders Panel, but the graph has no source. Directly naming Tabs.Panel in the same meta resolves to the panel's source.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: member aliases normalized only for namespace imports
- confidence: sure

## Each Chromium idle shutdown retains the results of every earlier shutdown
- where: packages/forge/src/vite/capture/browser.ts:195 (shut)
- scenario: A workshop stays open and takes screenshots in bursts more than two minutes apart → each idle close produces a Promise.all result array nesting the previous array, so the launcher retains an unbounded history of completed closes.
- evidence: read
- severity: low
- size: line
- cause: shutdown promise accumulates result values
- confidence: sure

## Redirected external assets lose the cookies set on the first response
- where: packages/forge/src/vite/capture/browser.ts:118 (passThrough)
- scenario: An allowed asset origin redirects within its own site and sets a cookie required to retrieve the image, with browser cookie policy allowing it → fulfillment passes Set-Cookie to Chromium, but Playwright's Request.headers() omits Cookie from the follow-up forwarded to Node, so the resulting capture lacks the image.
- evidence: read
- severity: medium
- size: line
- cause: forwarding the filtered rather than complete request header set
- confidence: likely

## Pixels requests fail when the workshop is served through a TLS-terminating reverse proxy
- where: packages/forge/src/vite/capture/endpoint.ts:114 (ownOrigin)
- scenario: The workshop opens at an HTTPS proxy URL, the proxy forwards HTTP to Vite, and the proxy hostname is in allowedHosts → a same-origin Pixels POST presents the public HTTPS origin, but Forge compares it to the upstream HTTP protocol and rejects the request unless the external origin was separately configured.
- evidence: read
- severity: medium
- size: design
- cause: browser-facing origin compared to upstream socket protocol and port
- confidence: sure

## Story files that export only a default type can acquire phantom stories
- where: packages/forge/src/vite/ast.ts:203 (isDefaultExport)
- scenario: A TypeScript file matched by the stories glob ends with `type MetaInfo = { title: string }; export { MetaInfo as default };` and exports an ordinary named helper → the non-inline type export passes the default-value check, so the helper can get indexed as CSF even though the runtime module has no default metadata.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts
- size: function
- cause: local export specifier classified without consulting its declaration
- confidence: sure

## Files read

packages/forge/src/vite/apiReading.ts
packages/forge/src/vite/apiRef.ts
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

<!-- done: 9 findings, files read: 13 -->
