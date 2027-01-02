---
"@weasel-js/prefs": major
---

Preference stylesheets use store readings for every selector option, including selectors retained in older records.

Callers that provide a custom source to `prefsCssAttributes` must include its `scope` method so it can find the same selectors as `prefsCss`. Custom sources should also honor the selection passed to `get`.

<!-- entry: breaking fix visual -->
