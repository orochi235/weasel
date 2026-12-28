import { page } from 'vitest/browser';

// `page.viewport` resolves before the window hears of its new size: the `resize` event comes with a later frame, up to
// half a second on, and closes a menu a test has opened by then. So it resolves here once the window has heard.
const WAIT_MS = 5000;
const setViewport = page.viewport.bind(page);
const wait = setTimeout; // Taken now, so a test's fake timers cannot hold it.

page.viewport = async (width, height) => {
  const at = () => window.innerWidth === width && window.innerHeight === height;
  if (at()) return setViewport(width, height);
  let hear!: () => void;
  const heard = new Promise<void>((resolve) => {
    hear = () => { if (at()) resolve(); };
    window.addEventListener('resize', hear);
  });
  try {
    await setViewport(width, height);
    await Promise.race([heard, new Promise<void>((resolve) => {
      wait(() => {
        if (!at()) console.warn(`page.viewport(${width}, ${height}): the window is still ${window.innerWidth} by ${window.innerHeight}`);
        resolve();
      }, WAIT_MS);
    })]);
  } finally {
    window.removeEventListener('resize', hear);
  }
};
