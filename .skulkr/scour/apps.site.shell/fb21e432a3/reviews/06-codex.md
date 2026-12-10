# Single review pass for `apps.site`

> Dealt by skulkr from a review of `apps.site`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 46 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Navigation, release history, filtering, and page failure handling | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Opening the other release index in a new tab can reopen the current index

[ReleaseHistory.tsx](apps/site/ReleaseHistory.tsx#L105) · Low · Source-traced

The link between current and older releases uses a fragment-only URL. A normal click clears the version query parameter through a custom handler. Opening the link in a new tab uses the actual URL, which retains the current version parameter. On a version deep link, the router then uses that retained version to select the original index, so the new tab opens the same index instead of the one named by the link.

No runtime tests were run.
