## Releasing machine-font access removes a previously enabled local outline
- where: packages/font/src/outline/localFonts.ts:227 (registerLocalFontOutlines)
- scenario: An app calls enableLocalFontOutlines() for Inter, then acquires machine-font access for a menu that includes Inter. The scoped request replaces the existing local registration because the permanent call created no shared hold. Closing the menu releases the replacement and leaves Inter without outlines even though the app's permanent opt-in still applies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permanent registrations have no retainable ownership
- confidence: sure

## Hiragino Sans W0 and W1 compete for one outline slot
- where: packages/font/src/outline/localFonts.ts:102 (numberedWeight)
- scenario: A macOS installation returns both Hiragino Sans W0 and W1. Both map to 100/normal with zero qualifiers, so enumeration order can register the lighter W0 for W1's slot and drop W1. The outline for CSS weight 100 can then be lighter than the canvas face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clamping the two lightest numbered faces to the same weight
- confidence: sure

## A glyph-ready subscriber can make a local request claim an app-owned replacement
- where: packages/font/src/outline/localFonts.ts:240 (registerLocalFontOutlines)
- scenario: A subscriber that reacts to the first outline registration for a family registers the app's preferred outline for that variant and unsubscribes. The registry emits synchronously during registration, so the subsequent slot read marks the app's replacement as local and attaches a release for the retired face. A later enableLocalFontOutlines() call can then overwrite the app's face with replace omitted.
- evidence: read
- severity: low
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: registration identity read after synchronous notification
- confidence: sure

## A collection member's non-default named instances are rejected before instance lookup
- where: packages/font/src/outline/opentypeParser.ts:256 (createOpenTypeParser)
- scenario: Register a variable TTC member's Bold named instance by its PostScript name. The name exists in that member's fvar records, while its name ID 6 identifies the default face. The parser rejects at collection selection before trying the same instance lookup that would succeed on the extracted member.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/sfnt.ts
- size: design
- cause: the same name is used for member selection and subsequent instance selection
- confidence: sure

## A derived instance alias can override another instance's explicit PostScript name
- where: packages/font/src/outline/opentypeParser.ts:324 (requireInstanceCoordinates)
- scenario: A variable font has family prefix Example and lists an instance with subfamily Bold and explicit name Example-TextBold before a different instance explicitly named Example-Bold. Requesting Example-Bold picks the first instance by its synthesized alias and renders and embeds its coordinates instead of the explicitly named instance's coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-instance alias matching takes precedence over exact matches later in the list
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 5 findings, files read: 2 -->
