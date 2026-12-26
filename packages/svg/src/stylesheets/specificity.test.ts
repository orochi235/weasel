import { describe, it, expect } from 'vitest';
import { specificity } from './specificity';

describe('specificity escapes', () => {
  it('ends a hex escape at its terminating whitespace, inside the identifier', () => {
    expect(specificity('.\\31 foo')).toEqual([0, 1, 0]);
    expect(specificity('#\\000031 a')).toEqual([1, 0, 0]);
    expect(specificity('.\\31  rect')).toEqual([0, 1, 1]);
  });

  it('skips an escaped bracket inside an attribute selector', () => {
    expect(specificity('[data-name=a\\]b]')).toEqual([0, 1, 0]);
  });

  it('weighs an escaped functional pseudo-class name as the name it spells', () => {
    expect(specificity(':w\\68 ere(rect)')).toEqual([0, 0, 0]);
    expect(specificity(':\\69 s(#a, rect)')).toEqual([1, 0, 0]);
  });

  it('adds the selector list after an escaped of', () => {
    expect(specificity(':nth-child(1 \\6f f #r)')).toEqual([1, 1, 0]);
    expect(specificity(':nth-child(1/**/of#r)')).toEqual([1, 1, 0]);
    expect(specificity(':nth-child(2n+1)')).toEqual([0, 1, 0]);
  });
});

describe('specificity of shadow tree selectors', () => {
  it('adds the argument of ::slotted(), :host(), and :host-context() to their own', () => {
    expect(specificity('::slotted(.active)')).toEqual([0, 1, 1]);
    expect(specificity(':host(#a.b) rect')).toEqual([1, 2, 1]);
    expect(specificity(':host-context(.a)')).toEqual([0, 2, 0]);
    expect(specificity(':host')).toEqual([0, 1, 0]);
    expect(specificity('::part(label)')).toEqual([0, 0, 1]);
  });
});

describe('specificity around a pipe', () => {
  it('counts the type before a column combinator, and not a namespace prefix', () => {
    expect(specificity('col||td')).toEqual([0, 0, 2]);
    expect(specificity('svg|rect')).toEqual([0, 0, 1]);
    expect(specificity('col||svg|rect')).toEqual([0, 0, 2]);
  });
});
