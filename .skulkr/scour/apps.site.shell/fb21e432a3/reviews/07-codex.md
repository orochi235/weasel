# apps.site_1 single-pass review

Reviewed the site area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`. The manifest contains 25 files.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Site navigation, release history, demo loading, and page chrome | 1 |

## SITE1-01 · P3 · Opening the other release index in a new tab can return to the original index

The release-history link at `apps/site/ReleaseHistory.tsx:106` renders a hash-only destination. The plain-click handler removes the selected version from the query string, while modified clicks follow the rendered link and retain it. The router at `apps/site/routes.ts:38` gives that version priority when choosing the release index. From a version-specific page, opening the link in a new tab can therefore load the index the reader was already on.

Static review only. Stopped after one pass.
