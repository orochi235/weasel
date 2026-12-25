---
'@weasel-js/labkit': patch
---

Writing `AUTO` at a setting that never opted into auto, or at an object's field, changes nothing, and writing a field of an auto object pins the object at the values it showed, with the edit kept.

<!-- entry: fix -->
