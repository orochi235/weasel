---
"@weasel-js/plot": patch
---

A dense xychart switches to its summary when its marks really stand under 2 pixels apart, measured between the slots they stand in, so a chart with more categories than values, or narrow axes, summarizes when it should.

<!-- entry: fix visual -->
