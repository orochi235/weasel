## Changing Stereo from a side edge to a top or bottom edge remounts its actions

- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)
- scenario: Put an uncontrolled input in `actions`, type into it, and change `stereo({ side: 'left' })` to `stereo({ side: 'top' })` on the mounted frame. The keyed bar moves intact, but the action's parent changes from the bar to a new span, so React replaces the input and loses its value and focus. The side change is documented in the implementation as preserving mounted controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: function
- cause: orientation-dependent action wrapper
- confidence: sure

## Stereo misses writing-mode changes inherited through a memoized subtree

- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:84 (useWriting)
- scenario: Render a left Stereo frame under a parent that switches from horizontal writing to `vertical-rl` through an ancestor style or class. Keep the frame in a memoized child with stable props. The flex axes rotate immediately, but Stereo's layout effect runs only when Stereo commits. Its stale `data-writing` leaves the left bar at the top until Stereo next renders.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: design
- cause: inherited style sampled only on React commits
- confidence: sure

## Moving an already focused Stereo header to the bottom clears keyboard focus

- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:60 (stereo)
- scenario: Focus a heading button in a top Stereo frame, then switch its side to bottom while keeping the same button. React keeps the keyed bar mounted but moves its existing DOM node after the body. The DOM move disconnects the focused descendant and clears focus. The switch from bottom to top can similarly clear focus inside the body when React moves the body after the bar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.tsx
- size: function
- cause: keyed DOM reorder without focus restoration
- confidence: sure

## Folded motifs mistake plain-text help for an empty body

- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:61 (folded box selector)
- scenario: Use `<MotifFrame title="Audio" note="Changes apply on restart" attrs={{ 'data-collapsed': 'true' }}>` with a twisty and a hidden body element. The help is a text node and the selector tests only for visible element children. Tab, Titlebar, and top/bottom Stereo hide the help with the body. Side Stereo strips its body padding. Sheet and Rule similarly remove the gap above a visible plain-text note. Folding the rows should leave the frame's help drawn and spaced as help.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.tsx, packages/ui/src/components/MotifFrame/motifs/titlebar.tsx, packages/ui/src/components/MotifFrame/motifs/stereo.tsx, packages/ui/src/components/MotifFrame/motifs/sheet.tsx, packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: line
- cause: element-only selectors ignore raw note text
- confidence: sure

## Tab drops the PropertyPanel actions width used by ControlMatrix

- where: packages/ui/src/components/MotifFrame/motifs/tab.tsx:33 (tab)
- scenario: Set the default panel motif to `tab()` and render a titled ControlMatrix. Its PropertyPanel supplies the column headings as actions and sets `--wzl-prop-panel-actions-basis` to the value columns' share of the table. Tab inserts the grid bare into a content-sized label, so the headers take their intrinsic width and sit over the wrong columns. The panel's documented actions width should still apply.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/tab.module.css
- size: design
- cause: intrinsic tab width and missing actions sizing hook
- confidence: sure

## Sheet blur extends outside a borderless panel

- where: packages/ui/src/components/MotifFrame/motifs/sheet.module.css:20 (sheet backdrop inset)
- scenario: Give a blurred PropertyPanel `--wzl-panel-border-style: none` and keep a nonzero `--wzl-panel-border-width`, for example 4px. CSS sets the used border width to zero, while the blur layer still expands by the 4px token and blurs content outside the panel's bounds.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: backdrop inset uses declared width instead of used width
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/motifs/rule.tsx
packages/ui/src/components/MotifFrame/motifs/sheet.module.css
packages/ui/src/components/MotifFrame/motifs/sheet.tsx
packages/ui/src/components/MotifFrame/motifs/stereo.module.css
packages/ui/src/components/MotifFrame/motifs/stereo.tsx
packages/ui/src/components/MotifFrame/motifs/tab.module.css
packages/ui/src/components/MotifFrame/motifs/tab.tsx
packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
packages/ui/src/components/MotifFrame/motifs/well.module.css
packages/ui/src/components/MotifFrame/motifs/well.tsx
packages/ui/src/components/MotifFrame/root.ts
packages/ui/src/components/MotifFrame/types.ts

<!-- done: 6 findings, files read: 13 -->
