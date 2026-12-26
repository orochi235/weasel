---
'@weasel-js/audio': patch
---

A bus mixing node and worklet voices holds its voice limit in start order: a node voice that starts late after a stall takes its place among worklet voices the processor already began, and a node play and a worklet play booked for one instant resolve in booking order.

<!-- entry: fix -->
