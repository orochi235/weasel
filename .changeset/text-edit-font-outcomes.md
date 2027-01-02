---
"@weasel-js/font": patch
"@weasel-js/text-dom": patch
---

The text editor reports failed font loads as fallback, including when an open edit moves to another document.

Use `cssOutlineFaceOutcome` to read the result of a registered outline face load or await it while pending.

<!-- entry: rank=10 fix api -->
