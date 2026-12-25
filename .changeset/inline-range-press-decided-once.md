---
'@weasel-js/ui': patch
---

An `InlineRange` drag keeps the behavior it started with when the range is held and released, or given edit callbacks mid-drag

A drag the range is held under reaches none of the caller's input handlers until its release, and a surrounding property row keeps refusing its own steps until then.

<!-- entry: fix -->
