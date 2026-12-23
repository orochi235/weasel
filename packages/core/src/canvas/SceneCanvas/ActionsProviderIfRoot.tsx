import type { ReactNode } from 'react';
import { ActionsScope } from '@weasel-js/routing/react';

/** Hand down the actions registry in scope, or one of its own where none is. */
export function ActionsProviderIfRoot({ children }: { children: ReactNode }) {
  return <ActionsScope>{children}</ActionsScope>;
}
