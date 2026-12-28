import { it } from 'vitest';

// Twelve at once, so none has timed out when the last starts and none is contained: two more than a run allows.
for (let i = 0; i < 12; i++) it.concurrent(`never settles ${i}`, { timeout: 200 }, () => new Promise(() => {}));
