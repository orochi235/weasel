## Releasing a machine-font hold removes outlines enabled through the public local-font API
- where: packages/font/src/outline/localFonts.ts:227 (registerLocalFontOutlines)
- scenario: An app calls enableLocalFontOutlines for Georgia, then a mounted font menu calls holdMachineFontOutlines for its enrolled Georgia. The permanent registration is in registeredHere but has no sharedHolds entry, so the menu replaces it. Releasing the menu's hold now drops the slot, sending Georgia back to SDF even though the first caller's enablement is still in effect.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: scoped acquisition replaces persistent local registrations
- confidence: sure

## Named instances inside variable font collections cannot be selected by their PostScript names
- where: packages/font/src/outline/opentypeParser.ts:256 (createOpenTypeParser)
- scenario: Register an installed Bold instance whose blob is a TTC containing a variable member with name ID 6 "Family-Regular" and an fvar Bold instance named "Family-Bold". Collection selection compares "Family-Bold" only to member name ID 6 values and rejects before the parser gets to instance resolution. It should select the member containing the named instance and draw its Bold coordinates.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts, packages/font/src/outline/sfnt.ts
- size: design
- cause: collection selection conflates member and instance names
- confidence: sure

## A derived instance name can shadow another instance's explicit PostScript name
- where: packages/font/src/outline/opentypeParser.ts:324 (requireInstanceCoordinates)
- scenario: A variable family has an earlier Bold instance explicitly named "Family-TextBold", followed by a different instance explicitly named "Family-Bold". Asking for "Family-Bold" selects the first instance via its synthesized name and uses its outlines and metrics. The exact name the font assigns to the second instance should win.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: function
- cause: aliases and explicit names share a first-match lookup
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 2 -->
