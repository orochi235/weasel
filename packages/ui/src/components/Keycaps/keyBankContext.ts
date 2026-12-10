import { createContext } from 'react';
import type { FitScale } from '../FitLabel/fitScale';
import type { KeySpellings } from './legendFit';

export interface KeyBankContextValue {
  wrap: boolean;
  spellings: KeySpellings;
  /** The bank's own scale stage, the only one a key joins: not a generic fit scope's, outside a bank or inside it. */
  scale: FitScale | null;
}

export const KeyBankContext = createContext<KeyBankContextValue | null>(null);
