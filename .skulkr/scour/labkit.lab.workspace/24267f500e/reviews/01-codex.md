# labkit.lab.part2_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked workspace identity and layout, unreadable-record notices, fit diagnostics, key and action wiring, menu composition, and lab chrome.

## Findings

- **Contributed header menus have no working entry in the Lab menu** (low). `packages/labkit/src/lab/labMenus.ts:53` emits a command reference for every header item, including a menu. `LabCommands` deliberately skips command registration for menu items because each contains multiple actions. The generated Lab menu therefore has no command or submenu that exposes the contributed menu's actions.
