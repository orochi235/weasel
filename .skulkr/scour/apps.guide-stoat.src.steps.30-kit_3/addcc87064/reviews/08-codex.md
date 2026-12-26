## The sidebar fit omits the resize seam's border
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:7 (SEAM)
- scenario: In Chapter 30's standalone page, narrow the frame until the body is 160 + 4 + 240 pixels wide plus the measured sidebar chrome. The hook keeps the side-by-side layout. The resize handle uses default content-box sizing and has a 4px width plus a 1px border, so the canvas column gets 159px instead of the promised minimum of 160px. The same deficit occurs when End sets the sidebar to its frame-limited maximum.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.css if the handle is given border-box sizing in this app
- size: line
- cause: reserved seam width omits the border
- confidence: sure

## The overview overflows the stacked sidebar in a narrow frame
- where: apps/guide-stoat/src/steps/30-kit/shell.ts:5 (OVERVIEW)
- scenario: Open Chapter 30 in a 240px-wide embed. The app's padding alone makes the stacked sidebar narrower than 240px. Its panels switch to 100% width, but the overview canvas still takes the fixed 240px width and its view fit uses that same fixed size. The right edge of the overview requires horizontal scrolling inside the sidebar instead of fitting the available width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx, apps/guide-stoat/src/steps/30-kit/Stoat.css
- size: function
- cause: fixed overview size applied to both sidebar layouts
- confidence: sure

## A file status update can reflow a dock row and move the canvas
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:126 (FileBar)
- scenario: In the default toolbar layout, size the frame so File just fits beside the preceding bars with an empty status. Open a saved document. The status includes the file name and history result, and Bar.Readout keeps it on one line. The Bar includes that cell in its measured natural width, so the wrapping top dock can move File to another line and push the canvas down. Placing the readout last does not keep the workspace still as the comment promises.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.css if the readout is constrained by styling
- size: function
- cause: variable-length status contributes to the dock's wrap width
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/sideFit.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx

<!-- done: 3 findings, files read: 6 -->
