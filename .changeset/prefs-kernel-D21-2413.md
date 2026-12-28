---
"@weasel-js/prefs-kernel": major
"@weasel-js/ui": major
"@weasel-js/labkit": major
---

Standalone preference actions receive a path. Actions on a surface with a source also receive both value accessors.

Narrow the context by checking `read` before using either accessor. Supply a source when rendering a standalone labkit config action.

<!-- entry: rank=10 breaking fix -->
