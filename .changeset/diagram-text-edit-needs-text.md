---
"@weasel-js/diagram": minor
---

A text color or size set on a connector with no label no longer marks it as the author's, so the label it gets later follows the theme.

`setDiagramColor` (`text`) and `setDiagramFontSize` now leave alone a connector with no label, and `setDiagramFontSize` a shape with no text; a shape with no text still holds a text color. The new `diagramTextEditable(scene, id, 'color' | 'size')` says whether either edit has text to reach, for a panel to disable its field.

<!-- entry: fix api -->
