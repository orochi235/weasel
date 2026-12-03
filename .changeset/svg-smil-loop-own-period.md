---
'@weasel-js/svg': minor
---

An imported SMIL animation repeating forever on its own period keeps repeating, as a nested timeline looping its pass, and the clip plays for good.

Where every animation repeats forever from 0 on one period the clip still loops on it, as before. A SMIL loop beside CSS animations that do not share its period now nests the same way rather than playing once.

<!-- entry: new data -->
