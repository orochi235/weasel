---
'@weasel-js/plot': major
---

Packet edits refuse new overflow past bit 4095 and still let you repair imported overflow.

Handle a RangeError from structural packet edits that add overflow. The field table keeps the current data.

<!-- entry: rank=40 breaking fix -->
