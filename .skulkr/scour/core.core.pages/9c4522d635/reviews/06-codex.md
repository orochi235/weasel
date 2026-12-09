# Weasel single-pass review of core.core.pages

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 11 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Page layout and edits, follower placement, and camera page selection | 1 |

## D1. A page touching the viewport edge can become the current page

- Where `packages/core/src/core/pages/fitViewToPage.ts:27` (`pageInView`)
- Severity low
- Scenario Pan until the viewport and a page share only an edge, with no other page visible. The current-page lookup still returns the page. The editor can therefore show a current page when none of its area is visible.
- Evidence Static trace. `pageInView` delegates to `pageOfBounds`, whose overlap helper accepts edge contact with zero area for placement purposes. The editor reads `pageInView` to choose its current page. No runtime probe.

Stopped after the requested single pass.
