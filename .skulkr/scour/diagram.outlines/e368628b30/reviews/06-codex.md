# diagram.outlines — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of built-in outlines, content bounds, custom SVG path conversion, and outline registration.

## A move-only closed path passes the empty-outline check

`packages/diagram/src/outlines/fromD.ts:13` rejects paths containing only move commands. Closing a subpath at the point where it began adds a close command without adding any drawable segment. A path made only of such empty subpaths therefore passes validation and registers an outline with no visible silhouette. Recognize close commands on empty subpaths as nondrawing in the validation.
