## The Ungrouped story ignores its linger control
- where: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:84 (Ungrouped)
- scenario: Set Linger to 2 in the Ungrouped story → the diagram stays visible before any keypress and after release because this renderer drops the argument that the other two stories forward.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story omits prop forwarding
- confidence: sure

## A visually hidden diagram still exposes its keys and captions
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:15 (.diagram[data-lingers])
- scenario: Open the Marked story at rest with a screen reader → an invisible diagram's key legends and captions remain available in the reading order. The linger state should hide the diagram from assistive technology as well as sighted users.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: line
- cause: opacity is the only hiding mechanism
- confidence: sure

## Holding a key with a dark tint makes its legend unreadable
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:86 (.slot[data-tinted][data-held])
- scenario: Mark KeyA with a literal black tint and hold it → its fill and border become black and the 85%-opaque black legend disappears into the fill. The held legend needs ink that contrasts with the tint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed dark ink on arbitrary-color fills
- confidence: sure

## Changing linger during the countdown restarts it from the change
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:152 (useLinger)
- scenario: Release the last key with linger set to 5, wait three seconds, then change linger to 2 → the diagram stays up for another two seconds, even though the new two-second interval measured from release has already elapsed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timeout tracks prop updates instead of release time
- confidence: sure

## Repeated key codes can leave stale caps when a diagram updates
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:101 (KeyDiagram)
- scenario: Render a row with two separately labeled Enter caps followed by Escape, then change the list to Escape alone → the first old Enter can remain in the DOM. On the first-child mismatch React indexes the remaining old children by key, so the second Enter overwrites the first in that lookup and the first is missed during deletion. Both Enter entries are accepted by the row API and should be removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event code doubles as sibling identity
- confidence: likely

## FromShortcut shows platform and legend controls that cannot change its Ctrl cap
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:117 (FromShortcut)
- scenario: Select macOS or switch the legend to Symbol in FromShortcut → the modifier stays Ctrl. The story constructs Windows labels before render, then inherits controls whose relabeler cannot translate Ctrl. The story's stated Windows pin should be reflected in its controls, and a legend control should produce the requested legend.
- evidence: read
- severity: low
- fix:
- size: function
- cause: formatted labels are passed to glyph-only relabeling
- confidence: sure

## Platform-switching examples promise the Windows or Super key but show Ctrl
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:59 (meta)
- scenario: Select Windows in Default, or Windows/Linux in KeyCap's Modifier story → the input ⌘ renders Ctrl in Auto or Text, while the control description and modifier story promise Win or Super. The helper maps ⌘ through logical mod, which is Control on those platforms.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.stories.tsx
- size: line
- cause: story copy conflates logical mod with physical Meta
- confidence: sure

## The chord separator example shows the modifier and key as successive steps
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:134 (CustomSeparator)
- scenario: Read CustomSeparator as an example of a two-step shortcut → it prints ⌘ then K using the same two legends as the Cmd+K example. This places the step delimiter inside a chord and teaches a release between the modifier and its key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: two-step example uses a single modified keystroke
- confidence: sure

## Files read

packages/ui/src/components/Keycaps/KeyBank.stories.tsx
packages/ui/src/components/Keycaps/KeyBank.tsx
packages/ui/src/components/Keycaps/KeyDiagram.module.css
packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx
packages/ui/src/components/Keycaps/KeyDiagram.tsx
packages/ui/src/components/Keycaps/KeySequence.stories.tsx
packages/ui/src/components/Keycaps/KeyboardLayout.stories.tsx
packages/ui/src/components/Keycaps/Keycap.stories.tsx

<!-- done: 8 findings, files read: 8 -->
