## The Ungrouped story ignores its linger control
- where: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:82 (Ungrouped)
- scenario: Set the shared linger slider to two seconds in Ungrouped → the diagram stays visible before any keypress and after release, while the same setting makes the other stories hide it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx
- size: line
- cause: linger argument dropped by the story renderer
- confidence: sure

## An invisible diagram can receive keyboard focus
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:15 (linger visibility)
- scenario: Supply an icon containing a focusable link or button and enable linger → before any key is held or after the fade ends, Tab can land on the invisible control. The diagram also remains available to assistive technology while hidden.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.module.css, packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: opacity alone controls visibility
- confidence: sure

## Dark custom tints make held key legends unreadable
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:86 (held tinted slot)
- scenario: Use a black or deep navy ColorSource tint and hold its key → the key face becomes that dark color and the legend is forced to translucent black. For black the face and legend have identical color. A held legend needs legible foreground ink for the supplied tint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.module.css, packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: fixed dark ink on arbitrary tint backgrounds
- confidence: sure

## Repeated codes in a row can leave a stale keycap after an update
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:101 (KeyDiagram slot)
- scenario: Render a row for A, A, B using two KeyA entries with distinct labels, then replace it with a row for B → both KeyA slots have the same React key. When React maps the old children after the first mismatch, the second KeyA overwrites the first in the map, so the first can escape deletion. The row should contain only B.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: React identity uses code alone
- confidence: sure

## Changing linger restarts the countdown from the edit
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:152 (useLinger)
- scenario: Release a key with linger set to five seconds, wait three seconds, and change linger to two seconds → the diagram stays up for another two seconds even though the new duration measured from release has already elapsed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: timer restarts on prop changes without retaining release time
- confidence: sure

## An empty nested bank inherits its parent bank's shrink
- where: packages/ui/src/components/Keycaps/KeyBank.tsx:39 (KeyBank)
- scenario: Put a bank with a fixed key that shrinks to 0.6 around a nested bank containing only a naturally sized `Tab` key → the inner stage has no shared measurements and writes no scale, so its Tab inherits 0.6. The inner bank has no key that requires shrinking.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: line
- cause: bank wrapper leaves the inherited scale unset
- confidence: sure

## The FromShortcut story only partly applies its platform and legend controls
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:119 (FromShortcut)
- scenario: Select macOS and text in FromShortcut → the optional Shift legend changes to Shift, but the primary modifier remains Ctrl. The displayed shortcut should either follow the controls as a whole or have the platform fixed and the corresponding control disabled.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeySequence.stories.tsx
- size: function
- cause: modifier choices are preformatted for Windows before the shared renderer applies the controls to recognized glyphs
- confidence: sure

## The KeySequence platform control describes the wrong Windows modifier
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:59 (meta)
- scenario: Open the default Cmd+K example and select Windows → the chip reads Ctrl, although the control help says the ⌘ input becomes Win. The shortcut's logical modifier is correctly rendered as Ctrl on Windows and the control help should say so.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeySequence.stories.tsx
- size: line
- cause: control help conflates the platform shortcut modifier with physical Meta
- confidence: sure

## The CustomSeparator story passes a single chord as a two-step example
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:133 (CustomSeparator)
- scenario: Follow the story as an example of two successive keystrokes → its props contain Cmd and K as the two members of one Cmd+K chord, so the custom separator misleadingly renders it as Cmd then K.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeySequence.stories.tsx
- size: line
- cause: story treats the separator as a boundary between chords
- confidence: sure

## A null icon reserves caption space without rendering a caption
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:86 (KeyDiagram caption detection)
- scenario: Provide `marks={{ KeyA: { icon: null } }}` for an otherwise uncaptioned layout, as when a conditional icon is absent → every row gains a caption gutter even though the slot renders no caption. Omitting the icon property keeps the rows compact.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: line
- cause: caption detection treats null as content while slot rendering falls back to the absent caption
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

<!-- done: 10 findings, files read: 8 -->
