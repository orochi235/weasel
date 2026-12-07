## An inline font reset on kit text passes the cascade check
- where: packages/ui/src/testing/fontCascade.tsx:123 (strays)
- scenario: A kit component hardcodes style={{ fontFamily: 'Arial' }} on its own text span, with no font prop supplied. The span becomes its own cascade root and the check compares Arial to itself. It should flag a base-font reset authored by the kit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline style treated as proof of consumer ownership
- confidence: sure

## A failed unmount leaves the font probe host attached
- where: packages/ui/src/testing/fontCascade.tsx:246 (caseStrays)
- scenario: A story's effect cleanup throws during unmount. The exception skips host.remove(), leaving a probe container in the page for subsequent cases even though the helper promises to remove it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sequential cleanup in finally
- confidence: sure

## One component export can silently overwrite another's coverage entry
- where: packages/ui/src/testing/fontCascade.tsx:74 (exportedComponents)
- scenario: Two modules each export a distinct component under the same name, for example two module-local Controls components. The second replaces the first in the map. The suite can report full coverage with no case for the first component.
- evidence: read
- severity: low
- fix:
- size: design
- cause: export name used as a globally unique identity
- confidence: sure

## Native story hooks share the harness trial's hook list
- where: packages/ui/src/testing/composeStory.tsx:92 (native)
- scenario: A native decorator initially omits story(), then includes it when a toggle changes. If the story render calls useState or useEffect, the harness adds those hooks to the already mounted Trial and React throws. Forge's StoryHost renders the story through a separate RenderStory component, so revealing it mounts a fresh hook list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: story render invoked directly inside Trial
- confidence: sure

## Direct portal text loses its React ownership during the font check
- where: packages/ui/src/testing/fontCascade.tsx:129 (strays)
- scenario: A kit component portals a bare string into a connected overlay container with the wrong font. drawnRoots returns the portal's text node, but strays checks its DOM parent, which was supplied by the caller and has no owning kit fiber. The text escapes inspection even though its own React fiber identifies the component that produced it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text ownership inferred only from the DOM parent
- confidence: sure

## Teardown pokes the root control twice and can close what it opened
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story renders a single top-level toggle button whose first click opens a panel with a global listener. The same button is firstElementChild and the first query match, so the second synthetic click closes the panel before unmount. The suite can pass even if unmounting the open panel leaks its listener.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate interaction targets
- confidence: sure

## Teardown leaves its host attached when an effect cleanup throws
- where: packages/ui/src/testing/teardown.tsx:81 (cycle)
- scenario: An effect cleanup throws during view.unmount(). The exception skips host.remove(), leaving the host in the document and affecting subsequent DOM residue checks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sequential cleanup in finally
- confidence: sure

## A relative import with whitespace before the URL's closing parenthesis fails
- where: packages/ui/src/testing/readModuleCss.ts:55 (assemble)
- scenario: A sheet contains @import url(./base.css );. The unquoted capture greedily includes the trailing space, so the helper tries to open a file named "base.css " and throws instead of inlining base.css.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unquoted URL capture retains CSS delimiter whitespace
- confidence: sure

## Import-looking content inside CSS strings is treated as a real import
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A rule uses content: "@import './example.css';" to display a CSS example. The global pattern matches inside the string and attempts a file read, throwing if the file is absent or corrupting the content declaration if it exists.
- evidence: read
- severity: low
- fix:
- size: design
- cause: import scanner skips comments but ignores string boundaries
- confidence: sure

## Unconditional transitive imports defeat stylesheet deduplication
- where: packages/ui/src/testing/readModuleCss.ts:59 (assemble)
- scenario: main.css imports a.css and common.css, and a.css unconditionally imports common.css. The same common.css is inlined twice because its condition keys are ":" and "". Both imports are unconditional, so the second copy should be skipped and should not reassert common.css rules after a.css.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty import conditions recorded as nesting levels
- confidence: sure

## Quoted parentheses truncate a supports import condition
- where: packages/ui/src/testing/readModuleCss.ts:13 (group)
- scenario: An import uses supports(selector([data-value=")"])). The parser counts the quoted close parenthesis as structural and splits the condition before the selector ends, producing broken supports and media wrappers instead of a single supports wrapper.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parenthesis balancing ignores CSS strings
- confidence: sure

## A nested params row's value is tested against its outer label
- where: packages/ui/src/testing/paramsText.ts:40 (rowTexts)
- scenario: A compound row contains an inner labeled params row. The outer walk collects the inner label and value, then the inner walk collects the value again. If each row's value matches its own label but the inner and outer sizes differ, mismatches falsely reports the inner row against the outer label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant walk crosses nested row boundaries
- confidence: sure

## Textarea rows can report both the stale default and current value
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: A textarea starts with text "Draft" and the user edits its value to "Final". Its child text node remains "Draft". The helper reports both the child text and the live value, even though only "Final" is drawn.
- evidence: read
- severity: low
- fix:
- size: line
- cause: textarea value counted through both DOM representations
- confidence: sure

## A select value starting with “About” makes its real trigger unfindable
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A Page select currently shows the option "About us". Its accessible name is "About us Page", and its aria-labelledby identifies Page. The regular expression rejects the button before that label reference can be checked, so trigger('Page') throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: help exclusion applied to every accessible name with the prefix
- confidence: sure

## Fully transparent text is counted as visible
- where: packages/ui/src/testing/shown.ts:8 (shown)
- scenario: A row retains a fading-out or inactive copy of its value under an ancestor with opacity: 0. The copy still has normal dimensions and computed visibility, so shown returns true and the text checks can flag a font or size that nobody sees.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity omitted from visibility check
- confidence: sure

## A sweep keeps using positions from before the press changed the layout
- where: packages/ui/src/testing/sweep.ts:23 (sweepAcross)
- scenario: Pointer-down on the first switch expands its row and moves the next switch. The helper clicks and moves at coordinates captured before the expansion, so the next pointer move can hit the wrong switch despite its DOM element still being in the supplied path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all hit points measured before dispatch
- confidence: sure

## A missed sweep hit leaves its synthetic press active
- where: packages/ui/src/testing/sweep.ts:27 (sweepAcross)
- scenario: A test sweeps from an on-screen switch toward an offscreen one. The first pointer-down starts a press, then elementFromPoint returns null and the helper throws before it can send pointer-up or pointer-cancel. Document-level gesture state can stay active after the failed sweep.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no cancellation path after pointer-down
- confidence: sure

## The font suite can pass a story that only rendered its Suspense fallback
- where: packages/ui/src/testing/fontCascade.tsx:219 (settle)
- scenario: A lazy story takes longer than the ten waits to resolve. settle returns silently, so caseStrays inspects only the fallback. If another story already covers the same exported components, the final coverage test also passes and the delayed story's text is never checked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settlement timeout treated as success
- confidence: sure

## Teardown never interacts with controls rendered only in a portal
- where: packages/ui/src/testing/teardown.tsx:78 (cycle)
- scenario: An initially open dialog story portals its button to document.body and renders no host descendants. poke receives the empty host and presses nothing. A listener leak triggered by the dialog button can therefore pass both cycles even though the suite promises to exercise the mounted story before checking teardown.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: interaction search limited to the render container
- confidence: sure

## Files read

packages/ui/src/testing/badge.ts
packages/ui/src/testing/composeStory.tsx
packages/ui/src/testing/contextMenu.ts
packages/ui/src/testing/fontCascade.tsx
packages/ui/src/testing/geometry.ts
packages/ui/src/testing/icon.ts
packages/ui/src/testing/labViews.ts
packages/ui/src/testing/paintedContrast.ts
packages/ui/src/testing/paramsText.ts
packages/ui/src/testing/prefs.ts
packages/ui/src/testing/readModuleCss.ts
packages/ui/src/testing/selectRow.ts
packages/ui/src/testing/shown.ts
packages/ui/src/testing/sweep.ts
packages/ui/src/testing/teardown.tsx
packages/ui/src/testing/withIcons.tsx

<!-- done: 19 findings, files read: 16 -->
