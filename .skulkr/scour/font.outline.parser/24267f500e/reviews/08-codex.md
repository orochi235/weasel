## A disposable machine-font request can lose its outlines when local fonts are enabled
- where: packages/font/src/outline/localFonts.ts:227 (registerLocalFontOutlines)
- scenario: Mount a consumer that calls holdMachineFontOutlines, enable the same family permanently with enableLocalFontOutlines, then call holdMachineFontOutlines from a second consumer. The permanent call replaces the original shared slot with one absent from sharedHolds. The second consumer replaces that permanent slot with a disposable one and releasing its hold removes the outlines even though the permanent enable succeeded and the first consumer still holds them.
- evidence: read
- severity: medium
- size: design
- cause: ownership is tracked only for shared requests and is lost on replacement
- confidence: sure

## A glyph-ready subscriber can make local registration reject after registering a face
- where: packages/font/src/outline/localFonts.ts:240 (registerLocalFontOutlines)
- scenario: A glyph-ready subscriber reconciles outline registrations against a font menu that has disabled a family and unregisters the new slot as soon as it is announced. registerFontOutlines emits synchronously before returning. The subsequent outlineCssSource returns null and reading registration throws. Any earlier faces in this request remain registered and the caller gets no release for them. If the subscriber installs an app face in the slot instead, the lookup marks that app face as a local registration, and a later call can replace it with replace omitted.
- evidence: read
- severity: low
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: registration identity is recovered by lookup after synchronous notification
- confidence: sure

## Case differences in family names block local outline upgrades
- where: packages/font/src/outline/localFonts.ts:205 (registerLocalFontOutlines)
- scenario: An app renders CSS family arial and calls enableLocalFontOutlines with families set to ['arial']. Chromium can render Arial by that spelling and returns the installed face with family Arial, but the case-sensitive filter skips it. Registering against the requested family spelling would allow the app's outline lookup to find the face.
- evidence: read
- severity: medium
- size: function
- cause: exact string matching for a CSS family name
- confidence: sure

## Named instances inside variable collections fail before instance lookup
- where: packages/font/src/outline/opentypeParser.ts:256 (createOpenTypeParser)
- scenario: A caller passes a variable TTC and the PostScript name of a nondefault instance of one member, as local registration does for a named face. Collection selection compares that name to the members' default PostScript names only. It throws before reading fvar, even when one member explicitly names the requested instance.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/sfnt.ts
- size: design
- cause: member selection happens before named-instance resolution
- confidence: sure

## A synthesized instance name can override an explicit PostScript name
- where: packages/font/src/outline/opentypeParser.ts:324 (requireInstanceCoordinates)
- scenario: A variable font with family prefix Example lists a Bold instance first with explicit PostScript name Example-TextBold, and a second instance at a different weight explicitly named Example-Bold. A caller requests Example-Bold from the font's published face names. The first instance's synthesized alias matches before the second instance's explicit name is considered, so advances, paths and any cut font come from the wrong weight.
- evidence: read
- severity: low
- size: function
- cause: generated aliases and authoritative names share a first-match scan
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 5 findings, files read: 2 -->
