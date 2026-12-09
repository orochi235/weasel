# core.core.pages review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Compared all 11 area files with the prior reviewed state and inspected changed code and its callers. Checked the new page creation and replacement helpers, including their batching contract and the supplied replacement tests. The existing page-selection finding still applies. No runtime tests run.

### Low — A page only touching the viewport can become current

`packages/core/src/core/pages/fitViewToPage.ts:27` delegates to a page lookup that accepts zero-area edge contact. The current-page indicator can therefore name a page even when no area of that page is visible.
