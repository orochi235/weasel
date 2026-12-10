# Single review pass for `apps.devtools-extension`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 28 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Panel reconnect, page navigation, badge updates, and packaging | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A delayed badge probe can undo the navigation reset

[badge.ts](apps/devtools-extension/src/background/badge.ts#L30) · Low · Source-traced

Starting a navigation invalidates probes already in flight and clears the toolbar badge. Delayed probes scheduled when the outgoing page finished loading remain active. If one fires while that page is still installed during a slow navigation, it obtains a fresh probe token and can restore the outgoing page's canvas count until another probe updates it. The navigation reset should also invalidate probes still waiting on timers from the outgoing page.

No runtime tests were run.
