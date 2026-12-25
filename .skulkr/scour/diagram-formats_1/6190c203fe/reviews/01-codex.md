## A generated embed group can reuse an existing shape ID
- where: packages/diagram-formats/src/embeds.ts:53 (embedSpecs)
- scenario: Open a graph document with a node named `sales/group` and a free-standing plot embed named `sales`. The distinct authored IDs become duplicate scene spec IDs because the embed also creates a group named `sales/group`. The generated group needs a free ID so the shape and plot can both be restored.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/toScene.ts
- size: function
- cause: generated group ID is not reserved against document content
- confidence: sure

## Export records an unknown theme ID instead of the fallback used for colors
- where: packages/diagram-formats/src/fromScene.ts:161 (documentFromScene)
- scenario: Export a scene carrying a theme ID from a newer build using a light fallback passed as `opts.theme`. The exporter reads colors against that fallback and omits matching colors, then records the unavailable ID. A writer or importer opening the document without the caller's fallback uses night colors instead of the light colors that were omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: serialization records the raw theme independently of theme resolution
- confidence: sure

## A synthetic page can cut off rotated shapes
- where: packages/diagram-formats/src/fromScene.ts:43 (contentPage)
- scenario: Export a scene with no pages and one wide shape rotated by 90 degrees. The synthesized page uses the pose's unrotated width and height, so it can be much shorter than the shape drawn in document space. Its box should enclose the drawn shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page bounds use pose rectangles directly
- confidence: sure

## Label markup strips text between literal comparison signs
- where: packages/diagram-formats/src/graphRead.ts:33 (markupLines)
- scenario: Import a Mermaid flowchart with a quoted label such as `Check x < 10 and y > 5`. The tag-strip pattern deletes `< 10 and y >`, yielding `Check x  5`. Literal comparisons in a label should survive removal of markup tags.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: any angle-bracketed span is treated as a tag
- confidence: sure

## DOT HTML label tags leak quoted attribute text into labels
- where: packages/diagram-formats/src/graphRead.ts:33 (markupLines)
- scenario: Read a DOT HTML table label with `<TD HREF="https://example.com/?q=a>b">Open</TD>`. The tag stripper stops at the greater-than sign inside the quoted URL and leaves `b">Open` in the label. The whole opening tag should be removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tag matching disregards quoted attributes
- confidence: sure

## Leading whitespace drops explicit opaque alpha from hex colors
- where: packages/diagram-formats/src/graphWrite.ts:269 (hexColor)
- scenario: Write a node color of ` #369f` to DOT. Paint accepts it as an opaque four-digit hex color, but export takes the generic parsing branch and emits `#336699`, while the same color without the leading space becomes `#336699ff`. Both spellings should preserve explicit alpha.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hex branch checks the untrimmed string
- confidence: sure

## Files read

packages/diagram-formats/src/colorCheck.ts
packages/diagram-formats/src/document.ts
packages/diagram-formats/src/embeds.ts
packages/diagram-formats/src/exportPage.ts
packages/diagram-formats/src/formats.ts
packages/diagram-formats/src/fromScene.ts
packages/diagram-formats/src/graphPageMeta.ts
packages/diagram-formats/src/graphRead.ts
packages/diagram-formats/src/graphWrite.ts
<!-- done: 6 findings, files read: 9 -->
