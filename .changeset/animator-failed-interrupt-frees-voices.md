---
'@weasel-js/animator': patch
---

An animation whose start throws because canceling the one it interrupts threw now leaves none of its voices or its clock running, rather than one of each per failed start.

<!-- entry: rank=-5 fix -->
