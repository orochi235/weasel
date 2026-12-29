---
"@weasel-js/animator": minor
"@weasel-js/core": patch
---

Undoing a rewinding pose move preserves its pause and moves toward the undone pose at the same pace after playback resumes.

Hosts can read the effective clock direction through `Animator.playbackDirection()`.

<!-- entry: api fix visual -->
