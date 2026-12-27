## A mouse button chord keeps a released stepper press repeating
- where: packages/gestures/src/ui/pointerEnd.ts:23 (onPointerEnd)
- scenario: Press and hold a NumberField stepper with the primary mouse button, press the secondary button while holding primary, and then release primary first. The browser reports that release as a pointermove with buttons=2. The stepper keeps repeating until the secondary button comes up, even though the button that started it is up. The drag session's isMissedRelease already checks the intersection with the original press's buttons.
- evidence: read
- severity: medium
- size: line
- cause: checking for an empty current button mask instead of checking the original buttons
- confidence: sure

## A second pointer can erase the pending native menu claim of a released pointer
- where: packages/gestures/src/ui/nativeMenus.ts:51 (nativeMenus)
- scenario: On a system that delivers contextmenu after release, a secondary mouse drag releases and queues its menu. A pen barrel-button press on the same surface is processed before that menu. pressed clears the pending release even though the pen has a different pointer ID. The delayed mouse contextmenu then escapes suppression despite naming the mouse pointer that made it. Pending releases need to survive unrelated presses. Two interleaved releases can likewise overwrite each other.
- evidence: read
- severity: low
- size: function
- cause: a single pending release shared across pointer IDs
- confidence: likely

## A hidden sibling stops a page-level channel from recognizing a modal
- where: packages/gestures/src/ui/modal.ts:66 (isHidden)
- scenario: An ARIA dialog omits aria-modal and makes its page wrapper inert. A separate sibling is an ordinary hidden DOM panel, for example a closed native dialog with its default rendering. When a page-level keyboard dispatcher has no canvas, hiddenOutside sees the already hidden sibling as visible and returns false. A key from inside the active dialog can then reach the page shortcut even though everything outside the dialog is hidden.
- evidence: read
- severity: medium
- size: function
- cause: hiddenOutside only recognizes inert and aria-hidden as evidence that sibling content is hidden
- confidence: sure

## A shifted non-ASCII digit-row symbol also fires the shortcut for the digit
- where: packages/gestures/src/ui/keyLetter.ts:32 (chordKey)
- scenario: On a UK keyboard, Ctrl+Shift+3 reports key "£" and code "Digit3". A key spec for "3" with Ctrl and Shift required matches this event as well as a spec for "£". A US keyboard's Ctrl+Shift+3 reports "#" and only matches the symbol spec. The documented digit-row fallback applies to unshifted punctuation and says a shifted symbol keeps what it typed.
- evidence: read
- severity: low
- size: line
- cause: the non-ASCII fallback runs before the shifted digit-row check
- confidence: sure

## Canvas shortcuts can take the arrow keys from a focused menu bar
- where: packages/gestures/src/ui/keyOwner.ts:113 (menuOwnsKeys)
- scenario: With a capture-phase canvas keyboard dispatcher still holding keys, focus the File title of the kit's MenuBar. Its titleKey handler uses Left and Right to move focus through the titles. A matching canvas arrow shortcut can run first because the titles sit inside role="menubar" and the ownership walk only recognizes role="menu". Space and Enter already bypass the dispatcher through focusedControlOwnsKey, but the arrows do not.
- evidence: read
- severity: medium
- size: line
- cause: ownership selector omits the menu bar role
- confidence: likely

## AltGr type-ahead can reach page bindings while a native select has focus
- where: packages/gestures/src/ui/keyOwner.ts:91 (selectOwnsKey)
- scenario: Focus a native select with a Łódź option, then type ł using AltGr+L on a Polish keyboard. The Ctrl and Alt flags cause selectOwnsKey to reject the printable character as a chord. The keyboard dispatcher can then consume it through a binding for ł on its AltGr text retry. Type-ahead should get that character, just as it gets letters typed with Shift.
- evidence: read
- severity: low
- size: line
- cause: the select checks modifier flags without recognizing AltGr text
- confidence: likely

## A union covering both global phases buys precedence without filtering any events
- where: packages/gestures/src/ui/specificity.ts:75 (phaseRank)
- scenario: Two same-tier click bindings share a target. One omits phase, and the other uses [*:initial,*:engaged] to express that it can run before or during another interaction. The union matches every possible engagement set, exactly as [*:*] does, but ranks 1 and wins over the unqualified binding regardless of registration order. The documented rule against buying precedence with an unconstraining phase does not apply consistently to equivalent global phase forms.
- evidence: read
- severity: low
- size: function
- cause: minimum of atom ranks misses complementary any-channel phases
- confidence: sure

## Files read

packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts
packages/gestures/src/ui/match.ts
packages/gestures/src/ui/matchTarget.ts
packages/gestures/src/ui/modal.ts
packages/gestures/src/ui/nativeMenus.ts
packages/gestures/src/ui/ownElements.ts
packages/gestures/src/ui/phase.ts
packages/gestures/src/ui/platform.ts
packages/gestures/src/ui/pointerEnd.ts
packages/gestures/src/ui/pressButton.ts
packages/gestures/src/ui/releaseListeners.ts
packages/gestures/src/ui/spec.ts
packages/gestures/src/ui/specificity.ts
packages/gestures/src/ui/stylus.ts
packages/gestures/src/ui/usLayout.ts

<!-- done: 7 findings, files read: 18 -->
