import { defineAction } from '@weasel-js/routing';
import { icon } from '../../icons.gen';

/** A second registrant of Stoat's Paint, under the same id. It refuses whatever is selected, so while it is live the
 *  toolbar's Paint button, a menu row, and a key bound to the id all find it and stay disabled. Releasing it uncovers
 *  Stoat's Paint, which was never removed. */
export const LOCKED_PAINT = defineAction({
  id: 'stoat.paint',
  label: 'Paint (locked)',
  icon: icon('ui:lock'),
  enabled: () => 'Painting is locked',
  invoker: { timing: 'immediate', run: () => {} },
});
