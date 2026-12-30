import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { Input } from '@weasel-js/ui/components/Input';
import { NumberField, UnitField } from '@weasel-js/ui/components/NumberField';
import { Radio, RadioGroup } from '@weasel-js/ui/components/RadioGroup';
import { Switch } from '@weasel-js/ui/components/Switch';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import dialog from './Dialog/Dialog.module.css';
import popover from './Popover/Popover.module.css';
import radio from './RadioGroup/RadioGroup.module.css';
import toggle from './Switch/Switch.module.css';
import tooltip from './Tooltip/Tooltip.module.css';
import p from './Properties/Properties.module.css';

// Whether a hook reaches the property it is for is a cascade question: jsdom
// resolves no `var()`, so only a real browser can say what a face ends up with.

afterEach(cleanup);

const RED = 'inset 1px 1px 0 rgb(255, 0, 0)';
const BLUE = 'inset 2px 2px 0 rgb(0, 0, 255)';
/** How Chromium serializes the two above. */
const RED_SHADOW = 'rgb(255, 0, 0) 1px 1px 0px 0px inset';
const BLUE_SHADOW = 'rgb(0, 0, 255) 2px 2px 0px 0px inset';

function Scope({ vars, children }: { vars?: Record<string, string>; children: ReactNode }) {
  return <div style={vars as CSSProperties}>{children}</div>;
}

const css = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo);
/** A panel's computed face: its sheet paints on `::before`, not on its own box. */
const panelFace = () => css(screen.getByText('x').closest(`.${p.panel}`)!, '::before');

describe('with no hook set', () => {
  test('a button keeps its own face, a field its plain frame, and a panel no shadow', () => {
    render(
      <Scope>
        <Button>Go</Button>
        <Input aria-label="Name" />
        <PropertyPanel title="Panel">x</PropertyPanel>
      </Scope>,
    );
    const button = css(screen.getByRole('button', { name: 'Go' }));
    expect(button.backgroundImage).toMatch(/^linear-gradient/);
    expect(button.boxShadow.split('rgb').length - 1).toBe(6);
    expect(css(screen.getByRole('button', { name: 'Go' }), '::before').opacity).toBe(css(document.documentElement).getPropertyValue('--wzl-gloss').trim());
    const frame = css(screen.getByRole('textbox', { name: 'Name' }).parentElement!);
    expect(frame.boxShadow).toBe('none');
    expect(frame.borderTopWidth).toBe('1px');
    expect(panelFace().boxShadow).toBe('none');
  });
});

describe('--wzl-bevel-raised', () => {
  test('is the shadow of a plain and a confirm button, and of a panel', () => {
    render(
      <Scope vars={{ '--wzl-bevel-raised': RED }}>
        <Button>Plain</Button>
        <Button stance="confirm">Main</Button>
        <PropertyPanel title="Panel">x</PropertyPanel>
      </Scope>,
    );
    expect(css(screen.getByRole('button', { name: 'Plain' })).boxShadow).toBe(RED_SHADOW);
    expect(css(screen.getByRole('button', { name: 'Main' })).boxShadow).toBe(RED_SHADOW);
    expect(panelFace().boxShadow).toBe(RED_SHADOW);
  });

  test('gives way to --wzl-button-confirm-bevel on a confirm button only', () => {
    render(
      <Scope vars={{ '--wzl-bevel-raised': RED, '--wzl-button-confirm-bevel': BLUE }}>
        <Button>Plain</Button>
        <Button stance="confirm">Main</Button>
      </Scope>,
    );
    expect(css(screen.getByRole('button', { name: 'Plain' })).boxShadow).toBe(RED_SHADOW);
    expect(css(screen.getByRole('button', { name: 'Main' })).boxShadow).toBe(BLUE_SHADOW);
  });
});

test('--wzl-bevel-pressed is the shadow of a button that stays down', () => {
  render(
    <Scope vars={{ '--wzl-bevel-raised': RED, '--wzl-bevel-pressed': BLUE }}>
      <Button pressed>Held</Button>
    </Scope>,
  );
  expect(css(screen.getByRole('button', { name: 'Held' })).boxShadow).toBe(BLUE_SHADOW);
});

describe('the button face hooks', () => {
  const FACE = {
    '--wzl-button-surface': 'rgb(1, 2, 3)',
    '--wzl-button-confirm-surface': 'rgb(4, 5, 6)',
    '--wzl-button-confirm-fg': 'rgb(7, 8, 9)',
    '--wzl-button-radius': '0px',
    '--wzl-button-gloss': '0',
    '--wzl-button-text-shadow': 'none',
  };

  test('replace the glass of a plain button with a flat face', () => {
    render(
      <Scope vars={FACE}>
        <Button>Plain</Button>
      </Scope>,
    );
    const el = screen.getByRole('button', { name: 'Plain' });
    expect(css(el).backgroundColor).toBe('rgb(1, 2, 3)');
    expect(css(el).backgroundImage).toBe('none');
    expect(css(el).borderRadius).toBe('0px');
    expect(css(el).textShadow).toBe('none');
    expect(css(el, '::before').opacity).toBe('0');
  });

  test('and of a confirm one, with its own text color', () => {
    render(
      <Scope vars={FACE}>
        <Button stance="confirm">Main</Button>
      </Scope>,
    );
    const el = screen.getByRole('button', { name: 'Main' });
    expect(css(el).backgroundColor).toBe('rgb(4, 5, 6)');
    expect(css(el).backgroundImage).toBe('none');
    expect(css(el).color).toBe('rgb(7, 8, 9)');
    expect(css(el).textShadow).toBe('none');
  });
});

describe('a field frame', () => {
  const frameOf = (name: string) => screen.getByRole('textbox', { name }).parentElement!;

  test('takes --wzl-bevel-sunken as its shadow and --wzl-field-border as its border', () => {
    render(
      <Scope vars={{ '--wzl-bevel-sunken': RED, '--wzl-field-border': '0 solid transparent' }}>
        <Input aria-label="Name" />
      </Scope>,
    );
    expect(css(frameOf('Name')).boxShadow).toBe(RED_SHADOW);
    expect(css(frameOf('Name')).borderTopWidth).toBe('0px');
  });

  test('takes --wzl-field-focus-shadow while it holds focus', async () => {
    render(
      <Scope vars={{ '--wzl-bevel-sunken': RED, '--wzl-field-focus-shadow': BLUE }}>
        <Input aria-label="Name" />
      </Scope>,
    );
    screen.getByRole('textbox', { name: 'Name' }).focus();
    // The frame eases its shadow in, so the first read is mid-way.
    await expect.poll(() => css(frameOf('Name')).boxShadow).toBe(BLUE_SHADOW);
  });

  test('draws no bevel around a ghost number field at rest', () => {
    render(
      <Scope vars={{ '--wzl-bevel-sunken': RED }}>
        <NumberField aria-label="Width" ghost hideSteppers defaultValue={1} />
        <UnitField aria-label="Height" ghost value={1} onChange={() => {}} />
      </Scope>,
    );
    for (const name of ['Width', 'Height']) {
      expect(css(screen.getByLabelText(name).parentElement!).boxShadow).toBe('none');
    }
  });
});

describe('the marks and the overlays', () => {
  const marks = (
    <>
      <Checkbox aria-label="Check" />
      <RadioGroup aria-label="Pick"><Radio value="a">A</Radio></RadioGroup>
      <Switch aria-label="Flip" />
    </>
  );
  const overlays = (
    <>
      <div className={popover.surface} data-testid="popover" />
      <div className={tooltip.tooltip} data-testid="tooltip" />
      <Dialog inline title="Box">body</Dialog>
    </>
  );
  const shadowOf = (selector: string) => css(document.querySelector(selector)!).boxShadow;

  test('with no hook set, a mark has no shadow and an overlay keeps its drop shadow', () => {
    render(<Scope>{marks}{overlays}</Scope>);
    expect(css(screen.getByRole('checkbox', { name: 'Check' })).boxShadow).toBe('none');
    expect(shadowOf(`.${radio.dot}`)).toBe('none');
    expect(shadowOf(`.${toggle.track}`)).toBe('none');
    expect(shadowOf(`.${toggle.thumb}`)).toBe('none');
    for (const el of [screen.getByTestId('popover'), screen.getByTestId('tooltip'), document.querySelector(`.${dialog.inline}`)!]) {
      expect(css(el).boxShadow).toMatch(/^rgba?\(.*\) 0px \d+px \d+px 0px$/);
    }
  });

  test('--wzl-bevel-sunken is the shadow of a checkbox, a radio, and a switch track', () => {
    render(<Scope vars={{ '--wzl-bevel-sunken': RED, '--wzl-bevel-raised': BLUE }}>{marks}</Scope>);
    expect(css(screen.getByRole('checkbox', { name: 'Check' })).boxShadow).toBe(RED_SHADOW);
    expect(shadowOf(`.${radio.dot}`)).toBe(RED_SHADOW);
    expect(shadowOf(`.${toggle.track}`)).toBe(RED_SHADOW);
    expect(shadowOf(`.${toggle.thumb}`)).toBe(BLUE_SHADOW);
  });

  test('a focused checkbox keeps its bevel under the focus ring', async () => {
    render(<Scope vars={{ '--wzl-bevel-sunken': RED }}>{marks}</Scope>);
    const box = screen.getByRole('checkbox', { name: 'Check' });
    box.focus();
    await expect.poll(() => (box.matches(':focus-visible') ? css(box).boxShadow : 'unfocused')).toMatch(
      /^rgb\(255, 0, 0\) 1px 1px 0px 0px inset, rgba?\(.*\) 0px 0px 0px 2px$/,
    );
  });

  test('--wzl-bevel-raised is the shadow of a popover, a tooltip, and a dialog', () => {
    render(<Scope vars={{ '--wzl-bevel-raised': RED }}>{overlays}</Scope>);
    expect(css(screen.getByTestId('popover')).boxShadow).toBe(RED_SHADOW);
    expect(css(screen.getByTestId('tooltip')).boxShadow).toBe(RED_SHADOW);
    expect(shadowOf(`.${dialog.inline}`)).toBe(RED_SHADOW);
  });
});
