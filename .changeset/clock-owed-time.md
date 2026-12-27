---
'@weasel-js/clock': minor
'@weasel-js/labkit': minor
---

A clock that is not seekable, reopened at a time its run does not reach yet, goes there once the run grows to it.

A trial or a lab reopened before its content has set the clock's duration no longer loses its place. The clock stands paused at the end of its run while it waits, and `Clock.owed` is the time it waits for, else null.

<!-- entry: new api fix -->
