## Distinct chord modifiers disappear when their display labels match
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:20 (keyLegendsFromChord)
- scenario: Format `Ctrl+Alt+Z` with `labels: { ctrl: 'M', alt: 'M' }`. Only one M chip survives even though Ctrl and Alt are two required keys. Conversely, on Windows, `Mod+Ctrl+Z` with `labels: { mod: 'Primary' }` shows two chips for the same physical Ctrl key.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: modifier identity inferred from display text
- confidence: sure

## Chord parsing discards the DOM space key
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:13 (keyLegendsFromChord)
- scenario: Call `keyLegendsFromChord(' ')` with the Space key's actual `KeyboardEvent.key`. It returns an empty array instead of a Space legend. Interpolating that key into `'Mod+' + event.key` is also misread as the Mod token with a trailing literal plus attached.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: trimming before recognizing the space key
- confidence: sure

## Localized modifier labels lose modifier ordering and separators
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:50 (KeySequence)
- scenario: Feed in the result of `keyLegendsFromChord('Ctrl+Shift+Z', { platform: 'windows', labels: { ctrl: 'Strg' } })` with default joins. The sequence recognizes Shift but treats Strg as a regular key, rendering Shift + Strg + Z instead of Strg Shift + Z.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts, packages/ui/src/components/Keycaps/Keycap.tsx
- size: design
- cause: modifier role inferred from a fixed set of display labels
- confidence: sure

## An empty final shortcut drops its keymap path
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:44 (KeySequence)
- scenario: Render a ShortcutKeys data shortcut with a Loupe leader and an empty key list. formatShortcutParts retains the leader, but the sequence displays only an em dash. It should keep the supplied keymap path with the missing-key placeholder.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: empty-key return runs before leader rendering
- confidence: likely

## A generic fit scope changes keycap behavior outside a KeyBank
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:34 (useLegendFit)
- scenario: Put a square X keycap inside a FitScope whose scale stage controls an unrelated custom property. The key joins that stage and can shrink its other members, while the keycap's CSS reads only --key-legend-scale. A loose F1 there also loses its normal function-key sizing because the hook marks it banked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyBank.tsx, packages/ui/src/components/Keycaps/keyBankContext.ts
- size: design
- cause: bank membership inferred from any active scale stage
- confidence: sure

## A hidden bank key keeps shrinking its visible peers
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:51 (readRoom)
- scenario: Fit a narrow fixed Backspace alongside a roomy A, then hide Backspace with display:none while keeping it mounted. Its resize produces a null measurement, but ScaleStage.flush ignores null and resolves the shared scale using Backspace's last fit. A stays reduced even though Backspace has no room and should be excluded.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitScale.ts, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: function
- cause: no-room measurement leaves the previous fit active
- confidence: sure

## A fixed key keeps the old spelling after a same-size font change
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:42 (useLegendFit)
- scenario: Toggle a class that changes font-family from an installed narrow face to an installed wider face on a fixed-width key. The font prop stays unset, the content box stays the same size, and no web font loads. The stage never measures the wider legend, so it keeps the old spelling and scale even if the text now overflows.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: class and resolved font changes do not invalidate measurement
- confidence: sure

## Bank measurement subtracts border room from a height that already excludes it
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:50 (readRoom)
- scenario: With standard 22px key height and 13px type, a fixed square arrow key has 19px of client height after its 3px border. Its full-size 16.25px icon fits, but the additional 4px deduction leaves 15px in the fitter, shrinking it and the rest of its bank unnecessarily.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: extra border allowance subtracted from client height
- confidence: sure

## A multiword spelling can wrap despite a bank's wrap setting
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:82 (.key)
- scenario: Fit a fixed key labeled `Page Up` in a bank with wrap=false, no shorter spellings, and a high minScale. Give it room for either word but too little for both side by side at that scale. The fitter classifies it as a one-line legend, but normal white-space lets the text break at the space. It can overflow vertically instead of remaining on one line.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: browser soft wrapping remains enabled for one-line legends
- confidence: sure

## Increasing the fitted scale slightly can be ignored even when it changes whether a legend fits
- where: packages/ui/src/components/Keycaps/legendFit.ts:46 (pickSpelling)
- scenario: With wrap enabled and minScale set to 0.8, let two eligible wrapped spellings fit at 0.81 and 0.819 in preference order. The first wins despite the documented largest-type fallback. With wrap disabled, two single-line spellings fitting at 0.795 and 0.804 cause the first to win and then overflow at the floor, although the second would fit.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixed scale tolerance overrides fit ordering
- confidence: sure

## Stopped key-up propagation can leave a key lit until blur
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:39 (useHeldKeys)
- scenario: Press a key in a focused editor whose keydown bubbles, then release it where a child keyup handler stops propagation. The window hook adds the key but never receives its release. The diagram keeps it lit through later interactions while focus stays in the window.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: held-state tracking uses bubbling listeners
- confidence: sure

## An iframe target listens for blur on the wrong window
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:41 (useHeldKeys)
- scenario: From a parent page call useHeldKeys with a same-origin iframe's contentWindow. Press a key in the frame and move focus to the parent before releasing it. The focus loss happens on the iframe window, but the blur listener is on the parent window, so the key can stay lit after its release reaches the parent.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: blur listener hardcodes the module's window
- confidence: sure

## A full custom layout loses its authored leading offsets
- where: packages/ui/src/components/Keycaps/keyboardLayout.ts:152 (placeKeys)
- scenario: Place a full layout with one bank at x=2, y=1 and one KeyA, without an only filter. KeyA is placed at (0,0) in a 1×1 diagram instead of preserving the declared offsets and occupying a 3×2 diagram. The documented crop applies to filtered subsets.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: subset normalization also runs for full layouts
- confidence: sure

## An explicit two-line legend collapses on a fluid bank key
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:45 (useLegendFit)
- scenario: Render `<KeyBank wrap><KeyCap label={'Page\nUp'} /></KeyBank>`. The key is wide and has no fixed width, so the early return marks it unwrapped. CSS collapses the newline and displays Page Up on one line. Honoring an explicit line break does not require measuring the key.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: newline rendering depends on getting a measurement
- confidence: sure

## An inner bank without shared measurements inherits the outer bank's shrink
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:105 (.key legend size)
- scenario: Nest a KeyBank containing a fluid Home cap inside a bank held at 0.6 by a narrow fixed key. The inner bank publishes no scale because Home is fluid, so Home inherits the outer bank's 0.6 custom property despite belonging to a different bank with no constraint.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the bank's shared custom property has no local default
- confidence: sure

## Decomposed accented letters keep their lowercase legend
- where: packages/ui/src/components/Keycaps/keyGlyph.ts:7 (keyGlyph)
- scenario: Pass a layout-supplied lowercase e followed by a combining acute accent. It is one visible letter, but the delegated formatter checks UTF-16 length and leaves it lowercase. The precomposed lowercase é prints uppercase, so equivalent key labels produce different legends.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: function
- cause: single-character detection counts UTF-16 code units
- confidence: sure

## Files read

packages/ui/src/components/Keycaps/Keycap.tsx
packages/ui/src/components/Keycaps/Keycaps.module.css
packages/ui/src/components/Keycaps/Keycaps.stories.module.css
packages/ui/src/components/Keycaps/Keycaps.tsx
packages/ui/src/components/Keycaps/ShortcutKeys.stories.tsx
packages/ui/src/components/Keycaps/ShortcutKeys.tsx
packages/ui/src/components/Keycaps/index.ts
packages/ui/src/components/Keycaps/keyBankContext.ts
packages/ui/src/components/Keycaps/keyGlyph.ts
packages/ui/src/components/Keycaps/keyLegendsFromChord.ts
packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts
packages/ui/src/components/Keycaps/keyboardLayout.ts
packages/ui/src/components/Keycaps/keycapFonts.story.ts
packages/ui/src/components/Keycaps/keycapLegends.story.ts
packages/ui/src/components/Keycaps/legendFit.ts
packages/ui/src/components/Keycaps/legendIcons.ts
packages/ui/src/components/Keycaps/legendMeasure.ts
packages/ui/src/components/Keycaps/useHeldKeys.ts
packages/ui/src/components/Keycaps/useLegendFit.ts
packages/ui/src/components/Keycaps/variantIcons.ts

<!-- done: 16 findings, files read: 20 -->
