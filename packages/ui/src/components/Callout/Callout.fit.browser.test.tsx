import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Button } from '@weasel-js/ui/components/Button';
import { Callout } from '@weasel-js/ui/components/Callout';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('dir');
});

const URL_TEXT = `https://example.com/${'documents'.repeat(12)}`;

for (const dir of ['ltr', 'rtl']) {
  test(`a callout keeps a long URL and two long footer buttons inside it (${dir})`, async () => {
    document.documentElement.dir = dir;
    renderWithIcons(
      <Callout
        open
        anchorRect={{ x: 300, y: 200, width: 40, height: 20 }}
        title={URL_TEXT}
        footer={(
          <>
            <Button>Änderungen verwerfen</Button>
            <Button>Weiter bearbeiten und speichern</Button>
          </>
        )}
      >
        {URL_TEXT}
      </Callout>,
    );
    await new Promise((r) => requestAnimationFrame(r));
    const dialog = screen.getByRole('dialog');
    expect(dialog.children).toHaveLength(3);
    for (const section of [dialog, ...dialog.children]) {
      expect(section.scrollWidth, section.tagName).toBeLessThanOrEqual(section.clientWidth);
    }
    const buttons = [...dialog.querySelectorAll('footer button')];
    for (const b of buttons) expect(b.querySelector('span')!.scrollWidth).toBeLessThanOrEqual(Math.ceil(b.clientWidth));
    expect(buttons[1]!.getBoundingClientRect().top).toBeGreaterThan(buttons[0]!.getBoundingClientRect().top);
  });
}
