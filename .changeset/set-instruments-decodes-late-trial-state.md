---
'@weasel-js/labkit': patch
---

`setInstruments` carries an open trial across to a new or replaced instrument as a reload would: its state goes through the old instrument's `serialize` and the new one's `deserialize`, so an instrument registered after its trial loaded receives its decoded state rather than the stored form.

A trial the new instrument's `deserialize` throws on is kept as it was.

<!-- entry: fix -->
