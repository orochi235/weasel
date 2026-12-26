---
'@weasel-js/svg': major
'@weasel-js/text': minor
---

Justified text keeps its spacing at every word separator the layout widens, in SVG

A justified line was written in chunks starting after JavaScript whitespace, while the layout widens CSS's word
separators, among them U+1361 ETHIOPIC WORDSPACE and three outside the BMP, so an Amharic paragraph lost its
justification in SVG. The writer now starts a chunk after each run of the separators the layout widens.
`@weasel-js/text` exports that test as `separatesWords(codePoint)`.

<!-- entry: breaking fix api -->
