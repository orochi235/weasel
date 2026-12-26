---
'@weasel-js/audio': major
---

A scheduler stopped from inside a callback keeps the unfired rest of its batch ahead of later bookings, however large the batch

Tied events fire in the order they were booked after a restart, and a batch of hundreds of thousands of entries is put back whole.

<!-- entry: fix -->
