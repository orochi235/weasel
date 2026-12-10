# apps.site_3 single-pass review

Reviewed the six files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo registration, release routing and badges, typography, and visible polling | 1 |

## SITE3-01 · P3 · An invalid version can send readers away from the older release index

At `apps/site/routes.ts:42`, any nonempty version query that fails the older-major check routes to the current release index. The check also returns false for malformed versions, so an older-index link carrying a mistyped version can switch to the current index even though the query names no release. The current index then clears the unknown version, leaving the reader on the other page without explaining the redirect.

Static review only. Stopped after one pass.
