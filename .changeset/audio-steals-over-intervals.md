---
'@weasel-js/audio': patch
---

A full bus steals a voice only where it still sounds at the incoming voice's start, and a steal waits until then: canceling the thief, or a later booking, gives the stolen voice back.

Two notes booked in turn on a one-voice bus now each play until the next starts, where the second used to discard the first. A fade or a release of a stolen voice no longer undoes its cut, a cut never makes a voice end later than its own end, a booked voice that will have played out by then is not stolen from, and a note with no length steals nothing. A worklet voice's processor keeps a steal apart from a stop, so a later stop no longer undoes one.

<!-- entry: fix -->
