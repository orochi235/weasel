---
'@weasel-js/clock': major
---

A duration written to `Clock.duration` stays under an override that names no duration, after the override lifts, and through a `declare` that keeps the declared duration.

An override giving only an origin, or `override(null)`, used to put the declared duration back. So did a `declare` repeating the declared duration, which a host re-declaring every render did: a run whose length follows its content now keeps the length written to it until a declaration changes the duration.

<!-- entry: breaking fix -->
