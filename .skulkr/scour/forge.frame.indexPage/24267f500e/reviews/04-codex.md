## Offscreen cells initialize story state before they are needed
- where: packages/forge/src/frame/index/IndexPage.tsx:98 (IndexSpecimen)
- scenario: Open a component page with several variants below the fold and an initialState callback that builds a scene → every cell builds and retains its scene on the initial index render, before the viewport observer reports anything. The cell should initialize when it first mounts its specimen, then retain its state after scrolling away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport guard follows eager state initialization
- confidence: sure

## Custom index pages can embed stories tagged lab
- where: packages/forge/src/frame/index/IndexPage.tsx:54 (IndexStory), packages/forge/src/frame/index/IndexPage.tsx:118 (IndexVariants)
- scenario: A custom page renders its loaded stories with the supplied Story or Variants helper, including a lab-tagged fullscreen story without isolate → the helper embeds the whole screen as a specimen. The generated page links to the same story without embedding it, as the environment's lab contract requires.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lab exclusion lives only in the generated layout
- confidence: sure

## API tooltips miss declared types with non-ASCII names
- where: packages/forge/src/frame/index/TypeText.tsx:13 (PARTS)
- scenario: A TypeScript component prop is typed as a documented project type named Résumé → TypeText splits the name into ASCII fragments and never looks up the full definition. The API panel should offer the definition as it does for an ASCII type name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ASCII-only identifier tokenizer
- confidence: sure

## A throwing globals cleanup leaves a stopped index mounted
- where: packages/forge/src/frame/index/startIndex.tsx:134 (startIndex stop function)
- scenario: A frame setup registers an onDispose callback that throws during cleanup → globalsTarget.dispose rethrows before root.unmount and wrapper.remove run, leaving the index DOM, React effects and specimen observers alive. The stop function should release the remaining resources and report the cleanup error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown stops at the first error
- confidence: sure

## Inferred boolean controls get no variants
- where: packages/forge/src/frame/index/variants.ts:44 (variantRows)
- scenario: A story declares `f.schema({ on: f.value(true) })`, a shape exercised in labkit's resolve tests → labkit resolves and draws a boolean control, but the index omits the false and true specimens because the builder entry's kind is still null. Variants should use the resolved kind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant selection reads unresolved kinds
- confidence: sure

## Variant visibility ignores the active globals
- where: packages/forge/src/frame/index/IndexPage.tsx:115 (IndexVariants), packages/forge/src/frame/index/IndexPage.tsx:298 (firstOfEachControlSet), packages/forge/src/frame/index/variants.ts:37 (variantRows)
- scenario: A CSF story has a boolean control with `if: { global: 'theme', eq: 'dark' }` and the index is opened in dark mode → its specimen receives the dark global, but variant selection reads the CSF answer source without installing or passing the active globals, so the row is omitted. The generated page and the custom Variants helper should evaluate the same global condition as the story's control panel.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/globalAnswers.ts
- size: design
- cause: variant predicates lack a specimen globals context
- confidence: sure

## A visibility predicate error removes the entire generated index
- where: packages/forge/src/frame/index/IndexPage.tsx:298 (firstOfEachControlSet)
- scenario: A component has two loaded stories and one story's showIf callback throws while evaluating its default config → the generated page calls variantRows before any story boundary exists, so the other story also disappears. The failure should stay with the story whose controls threw, as rendering and initialization failures do.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-story predicates run outside story fault isolation
- confidence: sure

## Fullscreen fitting misses responsive changes to scroll overflow
- where: packages/forge/src/frame/index/useFullscreenFit.ts:29 (useFullscreenFit)
- scenario: A fullscreen story has a fixed-size child whose CSS media query adds a large block-end margin on a narrow screen → resizing the viewport changes the stage's scroll height without changing the child's observed content box or mutating the DOM, so the stage never grows and the specimen gains a scrollbar. The fit should recalculate when the available viewport or trial size changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize observation covers descendant content boxes only
- confidence: likely

## Fixed-position specimen content escapes its fullscreen cell
- where: packages/forge/src/frame/index/index.css:136 (.fg-index-cell--fullscreen > .fg-index-cell__stage)
- scenario: Open a fullscreen story that shows a fixed-position dialog, the case the workshop's trial wrapper explicitly contains → on its index page the dialog anchors to the outer trial and can cover the API and neighboring specimens. The fullscreen stage should contain fixed descendants the way the individual trial does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the stage establishes a containing block only for absolute positioning
- confidence: sure

## A hash-selected frame cannot load a non-ASCII story or index ID
- where: packages/forge/src/frame/mountFrame.tsx:81 (mountFrame)
- scenario: A shell uses the documented handoff without an ID and frames `#ui-résumé:index` → the browser exposes an encoded fragment, so the early lookup and final index load both search for the encoded ID while pageIds preserves the accented letters. The frame should resolve the original ID, as it does when the handoff supplies it directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the raw URL fragment is used as an ID
- confidence: sure

## CSS overrides reject valid custom property names with non-ASCII letters
- where: packages/forge/src/frame/safeOverride.ts:8 (isSafeOverride)
- scenario: A project's stylesheet declares `--café: red` and a user enters `blue` in the CSS Vars panel → the ASCII name test rejects the override before the browser sees it. A valid custom property with an ordinary value should be editable under the documented override rules.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ASCII-only custom property name validation
- confidence: sure

## New story input can clear a globals fault while leaving the document stale
- where: packages/forge/src/frame/storySession.tsx:147 (createStorySession setGlobals)
- scenario: An isolated story initializes, then setup.applyGlobals fails on a theme change → the session has already stored the new globals. Editing a knob triggers a successful render with those globals in the story context and clears the shell's fault, but the setup is never retried, so the document retains its prior theme or a partial update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending globals are marked current before application succeeds
- confidence: sure

## Files read

packages/forge/src/frame/index/IndexApi.tsx
packages/forge/src/frame/index/IndexPage.tsx
packages/forge/src/frame/index/LabBadge.tsx
packages/forge/src/frame/index/LibraryBadge.tsx
packages/forge/src/frame/index/TypeText.tsx
packages/forge/src/frame/index/api.css
packages/forge/src/frame/index/envContext.ts
packages/forge/src/frame/index/index.css
packages/forge/src/frame/index/indexEnv.ts
packages/forge/src/frame/index/startIndex.tsx
packages/forge/src/frame/index/useFullscreenFit.ts
packages/forge/src/frame/index/variants.ts
packages/forge/src/frame/mountFrame.tsx
packages/forge/src/frame/safeOverride.ts
packages/forge/src/frame/storySession.tsx
packages/forge/src/frame/themeTokens.ts

<!-- done: 12 findings, files read: 16 -->
