---
'@weasel-js/labkit': patch
---

`setInstruments` decodes the state of an open trial for a new or replaced instrument, as a reload would.

Its state goes through the old instrument's `serialize` and the new one's `deserialize`; one the new `deserialize` throws on is kept as it was.

<!-- entry: fix -->
