import { getOwn } from '@weasel-js/registry';

/** A stepper's accessible name, given the name of the field it steps. */
export type StepperLabel = (a: { fieldLabel: string }) => string;

/** A field's stepper names in one locale. */
interface StepperLabels {
  increase: StepperLabel;
  decrease: StepperLabel;
}

// React Aria's own strings for its NumberField's buttons, so the two fields' steppers read alike in every locale.
const LABELS: Readonly<Record<string, StepperLabels>> = {
  'ar-AE': { increase: a => `زيادة ${a.fieldLabel}`, decrease: a => `خفض ${a.fieldLabel}` },
  'bg-BG': { increase: a => `Усилване ${a.fieldLabel}`, decrease: a => `Намаляване ${a.fieldLabel}` },
  'cs-CZ': { increase: a => `Zvýšit ${a.fieldLabel}`, decrease: a => `Snížit ${a.fieldLabel}` },
  'da-DK': { increase: a => `Øg ${a.fieldLabel}`, decrease: a => `Reducer ${a.fieldLabel}` },
  'de-DE': { increase: a => `${a.fieldLabel} erhöhen`, decrease: a => `${a.fieldLabel} verringern` },
  'el-GR': { increase: a => `Αύξηση ${a.fieldLabel}`, decrease: a => `Μείωση ${a.fieldLabel}` },
  'en-US': { increase: a => `Increase ${a.fieldLabel}`, decrease: a => `Decrease ${a.fieldLabel}` },
  'es-ES': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Reducir ${a.fieldLabel}` },
  'et-EE': { increase: a => `Suurenda ${a.fieldLabel}`, decrease: a => `Vähenda ${a.fieldLabel}` },
  'fi-FI': { increase: a => `Lisää ${a.fieldLabel}`, decrease: a => `Vähennä ${a.fieldLabel}` },
  'fr-FR': { increase: a => `Augmenter ${a.fieldLabel}`, decrease: a => `Diminuer ${a.fieldLabel}` },
  'he-IL': { increase: a => `הגדל ${a.fieldLabel}`, decrease: a => `הקטן ${a.fieldLabel}` },
  'hr-HR': { increase: a => `Povećaj ${a.fieldLabel}`, decrease: a => `Smanji ${a.fieldLabel}` },
  'hu-HU': { increase: a => `${a.fieldLabel} növelése`, decrease: a => `${a.fieldLabel} csökkentése` },
  'it-IT': { increase: a => `Aumenta ${a.fieldLabel}`, decrease: a => `Riduci ${a.fieldLabel}` },
  'ja-JP': { increase: a => `${a.fieldLabel}を拡大`, decrease: a => `${a.fieldLabel}を縮小` },
  'ko-KR': { increase: a => `${a.fieldLabel} 증가`, decrease: a => `${a.fieldLabel} 감소` },
  'lt-LT': { increase: a => `Padidinti ${a.fieldLabel}`, decrease: a => `Sumažinti ${a.fieldLabel}` },
  'lv-LV': { increase: a => `Palielināšana ${a.fieldLabel}`, decrease: a => `Samazināšana ${a.fieldLabel}` },
  'nb-NO': { increase: a => `Øk ${a.fieldLabel}`, decrease: a => `Reduser ${a.fieldLabel}` },
  'nl-NL': { increase: a => `${a.fieldLabel} verhogen`, decrease: a => `${a.fieldLabel} verlagen` },
  'pl-PL': { increase: a => `Zwiększ ${a.fieldLabel}`, decrease: a => `Zmniejsz ${a.fieldLabel}` },
  'pt-BR': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Diminuir ${a.fieldLabel}` },
  'pt-PT': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Diminuir ${a.fieldLabel}` },
  'ro-RO': { increase: a => `Creștere ${a.fieldLabel}`, decrease: a => `Scădere ${a.fieldLabel}` },
  'ru-RU': { increase: a => `Увеличение ${a.fieldLabel}`, decrease: a => `Уменьшение ${a.fieldLabel}` },
  'sk-SK': { increase: a => `Zvýšiť ${a.fieldLabel}`, decrease: a => `Znížiť ${a.fieldLabel}` },
  'sl-SI': { increase: a => `Povečajte ${a.fieldLabel}`, decrease: a => `Upadati ${a.fieldLabel}` },
  'sr-SP': { increase: a => `Povećaj ${a.fieldLabel}`, decrease: a => `Smanji ${a.fieldLabel}` },
  'sv-SE': { increase: a => `Öka ${a.fieldLabel}`, decrease: a => `Minska ${a.fieldLabel}` },
  'tr-TR': { increase: a => `${a.fieldLabel} arttır`, decrease: a => `${a.fieldLabel} azalt` },
  'uk-UA': { increase: a => `Збільшити ${a.fieldLabel}`, decrease: a => `Зменшити ${a.fieldLabel}` },
  'zh-CN': { increase: a => `提高 ${a.fieldLabel}`, decrease: a => `降低 ${a.fieldLabel}` },
  'zh-TW': { increase: a => `放大 ${a.fieldLabel}`, decrease: a => `縮小 ${a.fieldLabel}` },
};

/** Whether `label` puts the field's name ahead of its own words, as German does. */
export const startsWithField = (label: StepperLabel): boolean => label({ fieldLabel: '#' }).startsWith('#');

/** The stepper labels for `locale`: its own, else the first for its language, else US English. */
export function stepperLabelsFor(locale: string): StepperLabels {
  const own = getOwn(LABELS, locale);
  if (own) return own;
  const language = locale.split('-')[0];
  const kin = Object.keys(LABELS).find((l) => l.split('-')[0] === language);
  return getOwn(LABELS, kin ?? 'en-US') ?? LABELS['en-US'];
}
