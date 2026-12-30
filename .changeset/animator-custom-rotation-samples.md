---
"@weasel-js/animator": patch
---

Custom target tweens reject samples whose rotation is not a unit quaternion. Use quaternion interpolation in place of componentwise linear interpolation between rotations.

<!-- entry: fix -->
