const MODIFIER_KEYS = new Set([
  'Alt', 'AltGraph', 'CapsLock', 'Control', 'Fn', 'FnLock', 'Hyper', 'Meta', 'NumLock',
  'ScrollLock', 'Shift', 'Super', 'Symbol', 'SymbolLock',
]);

export const cmdWithholdsKeyup = (apple: boolean, key: string): boolean =>
  apple && !MODIFIER_KEYS.has(key);
