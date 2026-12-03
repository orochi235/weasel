---
'@weasel-js/quantity': patch
---

A unit named in a spelling the catalog knows (`′` for `ft`, `″` for `in`) resolves everywhere a unit is looked up — `resolveUnit`, `formatUnit`, `resolveScoped`, `QuantityView.to` — as it already did inside a unit expression.

<!-- entry: fix -->
