## Moving a duplicated cut splits one boundary into two
- where: packages/ui-logic/src/cuts.ts:102 (withCutMoved)
- scenario: With rows a,b,c,d and cuts [b,b], the displayed list has one boundary above b because cutPlacesIn explicitly deduplicates names. Move that boundary above c and the result [c,b] displays both boundaries. The move should relocate the one logical boundary while retaining its slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: movement rewrites only the first occurrence of a deduplicated cut
- confidence: sure

## Menu shortcut measurement drops tabular digit widths
- where: packages/ui-logic/src/menuPanel.ts:120 (measureMenuPanel)
- scenario: A menu shortcut containing a digit, such as Ctrl+1, is drawn by the DOM shortcut class with tabular numerals. In a proportional-digit font whose tabular 1 is wider, the measured trailing column uses the proportional advance even when the theme sets the same numeric font family. A menu sized from that advance allocates too little room to the shortcut.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/measure.ts, packages/ui-logic/src/menuPanel.ts, packages/ui/src, packages/hud/src/menu
- size: design
- cause: font specification carries family and weight but no numeric variant
- confidence: sure

## Group headings miss line breaks inside unspaced text
- where: packages/ui-logic/src/rowListParts.ts:97 (wrapWords)
- scenario: Give a vertical list a sidebar-width box and a group heading such as 最近使用したファイルとフォルダー. The DOM head can break between characters. The shared measurement emits one overwide line, so the HUD truncates it and reserves one line of height. The same wrapper misses breaks after hyphens in text such as “Read-only” and affects empty-state messages too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ASCII space is the only recognized line-break opportunity
- confidence: sure

## List measurement skips a visible group heading when reporting the first baseline
- where: packages/ui-logic/src/rowList.ts:271 (measureRowList)
- scenario: Measure a vertical list with a “Layers” head before the first row. The first text line is in that head, but the returned baseline is the first row label's baseline. A host aligning the list using Measured.baseline therefore aligns below the list's first line of text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: baseline calculated from the first row instead of the first text-bearing part
- confidence: sure

## An empty message reserves a phantom text line
- where: packages/ui-logic/src/rowList.ts:212 (measureEmpty)
- scenario: Pass rows: [] and empty: '' to suppress the default em dash while keeping the padded empty state. wrapWords returns [''], so measurement reserves a line and reports a text baseline. The matching DOM empty block has only its vertical padding, and the textless measurement should give its bottom edge as the baseline.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/rowListParts.ts
- size: function
- cause: empty normalized text unconditionally produces a line
- confidence: sure

## A whitespace-only cut label removes a line segment and its spacing in measurement
- where: packages/ui-logic/src/rowListParts.ts:116 (barPieces)
- scenario: A cut-label callback returns a space, for example from an editable group name. DOM CutBar sees a truthy label and lays out a label slot, the line on each side, and their gaps. Measurement sees the collapsed empty string and uses one continuous line with neither gap. It should use the same slot-presence rule as CutBar.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/CutBar.tsx
- size: function
- cause: whitespace normalization changes the measured part list only
- confidence: sure

## Files read

packages/ui-logic/src/button.ts
packages/ui-logic/src/controlSize.ts
packages/ui-logic/src/cuts.ts
packages/ui-logic/src/focus.ts
packages/ui-logic/src/hold.ts
packages/ui-logic/src/index.ts
packages/ui-logic/src/measure.ts
packages/ui-logic/src/menuPanel.ts
packages/ui-logic/src/pbt.fixture.ts
packages/ui-logic/src/rowList.ts
packages/ui-logic/src/rowListParts.ts

<!-- done: 6 findings, files read: 11 -->

