## Focus scopes lose track of focus in same-origin iframes and popouts
- where: packages/ui/src/createDomFocusScope.ts:56 (focusedIn)
- scenario: Create a scope around a same-origin iframe's form from the parent window, then focus a button in the form → focus succeeds, but focused reads null and moving focus starts over. The same realm mismatch suppresses focus-in notifications, misreports internal focus-out transitions and bypasses radio grouping.
- evidence: read
- severity: medium
- size: function
- cause: instanceof checks use the caller's window constructors
- confidence: sure

## Focus scopes inside a shadow root report successful focus as failure
- where: packages/ui/src/createDomFocusScope.ts:60 (focusEl)
- scenario: Mount a toolbar inside a web component's shadow root and call moveFocus('next') → each button takes focus in succession and the method returns null because document.activeElement is the shadow host. The focused getter and explicit focus(null) also miss the active button.
- evidence: read
- severity: medium
- size: function
- cause: focus reads ignore the containing ShadowRoot
- confidence: sure

## Tab traversal skips editable hosts with no explicit tabindex
- where: packages/ui/src/createDomFocusScope.ts:16 (tabIndexOf)
- scenario: Put a button before and after a top-level <div contenteditable="true"> used as a rich-text editor → the browser tabs into the editor, but the scope rejects it because the element's tabIndex getter returns -1 without an attribute.
- evidence: read
- severity: medium
- size: function
- cause: DOM tabIndex getter used as the full default focusability rule
- confidence: sure

## Tab traversal from a programmatically focused element can skip the next button
- where: packages/ui/src/createDomFocusScope.ts:81 (moveFocus)
- scenario: In document order place a default button, a programmatically focused div with tabindex="-1", a default button B, and a final button C with tabindex="1" → forward movement picks C. C belongs before the default cohort, so forward movement from the div should pick B. The starting element is absent from the tab order and the fallback scans the sorted list using document order alone.
- evidence: read
- severity: medium
- size: function
- cause: fallback compares DOM position without accounting for tabindex order
- confidence: sure

## An unchecked radio group's tab stop can ignore positive tabindex
- where: packages/ui/src/createDomFocusScope.ts:63 (orderFor)
- scenario: Put a default radio before an unchecked radio with the same name and tabindex="1", with both unchecked → forward traversal retains only the default radio. The positive-index group member comes first in the scope's declared tab order and should represent the unchecked group in forward traversal.
- evidence: read
- severity: low
- size: function
- cause: radio representative chosen before sorting by tabindex
- confidence: likely

## Measuring an element from a document without a window throws
- where: packages/ui/src/createDomMeasureEnv.ts:12 (createDomMeasureEnv)
- scenario: Pass a template-content element before insertion, or an element created with document.implementation.createHTMLDocument → ownerDocument.defaultView is null and constructing the environment throws before its text fallback can run.
- evidence: read
- severity: low
- size: function
- cause: ownerDocument.defaultView assumed non-null
- confidence: sure

## The cursor rotation gallery overflows narrow viewports
- where: packages/ui/src/cursors/cursors.stories.module.css:86 (.angles)
- scenario: Open Rotations in a 375px story viewport → eight 48px images plus seven 8px gaps require at least 440px inside the padded wrapper, so several angles extend outside the viewport instead of wrapping.
- evidence: read
- severity: low
- size: line
- cause: fixed eight-column grid with intrinsic image minimum widths
- confidence: sure

## Proof-size cursor grounds overflow their grid cells
- where: packages/ui/src/cursors/cursors.stories.module.css:62 (.proof)
- scenario: Open AtProofSize with 652px available inside the wrapper → two 320px tracks fit with their 12px gap, but each foreground comparison needs 350px for three 96px images, 60px padding, and 2px border. The two comparison cells overlap by 18px.
- evidence: read
- severity: low
- size: line
- cause: proof track minimum is smaller than the rendered comparison
- confidence: sure

## The hue comparison labels rectangular color ramps as using longer hue
- where: packages/ui/src/color/ColorRamp.stories.tsx:91 (EachSpace)
- scenario: Compare the two red-to-blue examples in EachInterpolationSpace → the longer-hue heading also describes the OKLab, sRGB, and linear sRGB strips, whose interpolation ignores hue direction and is identical in both examples. The example should identify the polar rows where the option takes effect.
- evidence: read
- severity: low
- size: function
- cause: hue option label applied to all interpolation spaces
- confidence: sure

## Tree drop depth changes when the pointer enters the gap after a subtree
- where: packages/ui/src/dropTarget.ts:58 (resolveDrop)
- scenario: Use 20px rows for an expanded folder, its last child, and the next top-level sibling, with a 4px vertical gap after the child. At the child's indentation, y=39 drops as another child, but y=41 silently changes to an insertion before the root-level sibling. The same pointer depth should remain available between the subtree and its next sibling.
- evidence: read
- severity: medium
- size: function
- cause: between-row gaps bypass indentation resolution
- confidence: sure

## Focus scopes give inconsistent answers for focusable SVG descendants
- where: packages/ui/src/createDomFocusScope.ts:63 (orderFor)
- scenario: Place an inline SVG with tabindex="0" before a button → the SVG is included as an HTMLElement in tabOrder, and moveFocus can return it when the browser focuses it. The focused getter then reads null, subscribeFocus skips the entry, and the next forward move can start at the same SVG again.
- evidence: read
- severity: medium
- size: function
- cause: selector admits SVG targets that focus reads and notifications reject
- confidence: sure

## Files read
packages/ui/src/alongTrack.ts
packages/ui/src/byRank.ts
packages/ui/src/color/ColorRamp.stories.module.css
packages/ui/src/color/ColorRamp.stories.tsx
packages/ui/src/createDomFocusScope.ts
packages/ui/src/createDomMeasureEnv.ts
packages/ui/src/cssPx.ts
packages/ui/src/cursors/cursors.stories.module.css
packages/ui/src/cursors/cursors.stories.tsx
packages/ui/src/dlog.ts
packages/ui/src/dropTarget.ts
packages/ui/src/fontCascade.fixtures.tsx
packages/ui/src/handles.ts

<!-- done: 11 findings, files read: 13 -->
