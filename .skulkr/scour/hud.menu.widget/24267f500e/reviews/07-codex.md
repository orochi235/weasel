## Alpha-preserving palettes can mark two swatches checked
- where: packages/hud/src/menu/colorPicker.ts:63 (withColorPickers)
- scenario: Give an alpha-enabled picker a palette containing `#ff0000` and `#ff000080` while it holds `#ff000080`. Both palette rows remain because their deduplication keys differ, but both render and write the held color and both advertise themselves as checked radios. Only one row should represent the held color.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: deduplication ignores the held alpha that swatch writes inherit
- confidence: sure

## A read-only color with a disabled reason loses its explanation
- where: packages/hud/src/menu/accessibleMenu.ts:17 (descriptionOf)
- scenario: Supply a color row with a value and a disabledReason, omitting the optional setter and disabled flag. Its accessible node is disabled through isChoosable, but drops the reason because descriptionOf checks only the explicit disabled flag.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: disabled state and description use different predicates
- confidence: sure

## Committing a text row can make the same click run the wrong command
- where: packages/hud/src/menu/menuPointer.ts:99 (pressRow)
- scenario: Edit a text row and click Apply. If the text setter synchronously redraws the menu and inserts a row before Apply, typing.leave commits first and c.press then looks up the old index in the new entries, potentially running the inserted command. The activation should stay with Apply or be canceled if Apply is gone.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: row index survives a reentrant text setter
- confidence: sure

## Scrolling a submenu's parent row out of view leaves the submenu open
- where: packages/hud/src/menu/menuWidget.ts:187 (scrollTo)
- scenario: Open a submenu in a tall parent panel, then wheel over the parent until the opener is fully clipped. The HUD repositions the child against the invisible row and leaves its commands interactive. The controller documents collapse for this case and the DOM menu calls it.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts
- size: function
- cause: placement keeps children of fully clipped rows
- confidence: sure

## A redraw can move a draft to another submenu's field
- where: packages/hud/src/menu/menuWidget.ts:212 (createMenuWidget)
- scenario: Give two sibling submenus a text row keyed `name`, open the second, and type a draft. Redraw with fresh entries. The global key search attaches the draft to the first submenu's Name, then leaveHidden commits it to that field because the first submenu is closed. The second submenu should retain its draft.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: draft lookup matches keys across unrelated levels
- confidence: sure

## Redrawing a color picker can restore the old color
- where: packages/hud/src/menu/colorPicker.ts:60 (withColorPickers)
- scenario: Open a picker at black, choose red, then redraw the menu with a fresh color entry that still has the original opening value, black. The displayed swatch and checked row revert to black even though the setter wrote red. The controller's redraw contract keeps the written value when the replacement still supplies the original opening value.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: design
- cause: the color entry holding the written value is absent from the controller's carried rows
- confidence: sure

## The HUD ignores the menu opener's explicit reading direction
- where: packages/hud/src/menu/menuWidget.ts:229 (createMenuWidget)
- scenario: Open a menu from an RTL trigger on an LTR HUD using `dir: 'rtl'`. The HUD uses LTR placement, row layout and submenu arrow keys. The DOM host honors the explicit opener direction.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: direction comes only from the HUD draw context
- confidence: sure

## The accessible root drops the menu's supplied name
- where: packages/hud/src/menu/menuWidget.ts:205 (createMenuWidget)
- scenario: Open a named menu such as Layers from chrome. The widget and its accessible menu tree both call it Context menu. The DOM host uses the supplied name, which lets users distinguish menus.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/accessibleMenu.ts
- size: function
- cause: fixed accessible labels ignore OpenMenu.label
- confidence: sure

## Space starts text editing during a matching multiword typeahead search
- where: packages/hud/src/menu/menuWidget.ts:132 (menuKey)
- scenario: Type `f` to highlight a text row called Fill color, then press Space while the search is active. The widget starts editing Fill color. When a label such as F stop would match the extended search, the controller would give Space to typeahead first.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: text activation bypasses the controller's key planner
- confidence: sure

## A held chip can repeat into a different submenu
- where: packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)
- scenario: Hold the plus chip on Width in a submenu, then use the keyboard to close that submenu and open a sibling with its own Width row keyed `width`. If those panels overlap at the stationary pointer before the repeat fires, it increments the sibling's Width. The hold should end when its original panel closes.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: repeat identity compares the row key and direction without its submenu path
- confidence: sure

## The initial keyboard highlight can be outside the visible row window
- where: packages/hud/src/menu/menuWidget.ts:160 (createMenuWidget)
- scenario: Open a tall menu by keyboard with several leading separators followed by the first command on a short canvas. The controller highlights that command, but scroll begins at zero and showHighlight runs only on subsequent keys. The active command should be visible as soon as the menu opens.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: initial highlight bypasses scroll reveal
- confidence: sure

## Opposing scroll indicators can consume the entire hit area
- where: packages/hud/src/menu/menuScroll.ts:25 (rowWindow)
- scenario: In a HUD canvas shorter than one row, open a long menu and wheel to a position between the two ends. Both half-row indicators are reserved, making the row window zero or negative in height. Even the portion of a row that could fit is neither visible nor clickable until the user scrolls all the way to an end.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/panelCommands.ts
- size: function
- cause: fixed indicator heights are not bounded by the available panel height
- confidence: sure

## Files read

packages/hud/src/menu/accessibleMenu.ts
packages/hud/src/menu/attachMenuHost.ts
packages/hud/src/menu/chipRepeat.ts
packages/hud/src/menu/colorPicker.ts
packages/hud/src/menu/menu.fixture.ts
packages/hud/src/menu/menuEnv.ts
packages/hud/src/menu/menuPointer.ts
packages/hud/src/menu/menuScroll.ts
packages/hud/src/menu/menuWidget.ts
packages/hud/src/menu/panelCommands.ts

<!-- done: 12 findings, files read: 10 -->
