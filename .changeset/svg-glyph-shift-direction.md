---
'@weasel-js/svg': major
'@weasel-js/text': minor
---

A glyph shift is read as spacing only where every glyph reads the paragraph's way, in either direction

Reading a `dx` or `x` list as letter spacing checked that every glyph reads the paragraph's way only in
right-to-left text, so in left-to-right text holding Hebrew or Arabic a shift landed on the wrong side of a glyph.
The check now runs in both directions; plain left-to-right text, holding nothing that reads right to left, is read
as before with no face loaded. A leading shift that opens the text moves the whole line and is now always taken,
measured or not, even where the rest of the list is refused. `@weasel-js/text` exports `holdsRtl(text)`, whether a
string holds anything a bidi engine could read right to left.

<!-- entry: breaking fix api -->
