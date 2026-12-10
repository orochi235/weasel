# apps.draw.src.part2_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered the opacity HUD update, session opening, SVG file commands, page styling, the loupe, and paint controls.

## An earlier SVG Open can replace a newer document after its file read finishes

Medium severity. Confirmed by source inspection in `apps/draw/src/openSvg.ts` at `pickAndRead` and `openSvgFile`, and the command callbacks in `apps/draw/src/fileCommands.ts`. After the picker closes, Open awaits the file text without tracking whether another document action has since run. A slow read can therefore resume after a second Open or New has already replaced the document and then replace that document, reset its filename, and move the view. Apply the asynchronous result only while its Open request still owns the document replacement.
