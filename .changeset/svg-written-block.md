---
'@weasel-js/svg': minor
---

`@weasel-js/svg` exports `writtenBlock`, which gives a stylesheet rule's declarations as its source writes them

A browser gives no text for the rest of a `var()` shorthand once a later longhand in the same rule overrides part of it, as in `background: var(--bg); background-size: cover`. `writtenBlock(rule)` reads such a rule from its `<style>`. For linked and imported sheets, await `readLinkedSources(document.styleSheets)` first. It answers `null` where there is no source to read.

<!-- entry: api -->
