---
'@weasel-js/ui': patch
---

`PrefsForm` no longer warns that a renderer named for a field in an entry of a list or a map (`'phases.0.gain'`) draws nothing; it warns of `'phases.gain'`, which does draw nothing. The keys it remembers having warned of are bounded.

<!-- entry: fix -->
