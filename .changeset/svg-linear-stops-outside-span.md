---
'@weasel-js/svg': patch
'@weasel-js/lottie': patch
---

SMIL and Lottie export, and a cut in any format, write a linear() easing whose stops lie before 0% or after 100% as the part of the curve within the span, so SMIL key times stay valid.

<!-- entry: fix data -->
