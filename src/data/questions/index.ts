import type { Question } from '../../types';
import { SEED_QUESTIONS } from '../seedQuestions';
import { QUESTIONS_ANATOMIA } from './anatomia';
import { QUESTIONS_BIOQUIMICA } from './bioquimica';
import { QUESTIONS_EMBRIOLOGIA } from './embriologia';
import { QUESTIONS_FARMACOLOGIA } from './farmacologia';
import { QUESTIONS_FISIOLOGIA } from './fisiologia';
import { QUESTIONS_HISTOLOGIA } from './histologia';
import { QUESTIONS_IMUNOLOGIA } from './imunologia';
import { QUESTIONS_MICROBIOLOGIA } from './microbiologia';
import { QUESTIONS_PATOLOGIA } from './patologia';
import { QUESTIONS_AULAS_1SEMESTRE_UFRB } from './aulasPrimeiroSemestreUfrb';
import { QUESTIONS_AULAS_FARMACOLOGIA_UFRB } from './aulasFarmacologiaUfrb';
import { QUESTIONS_AULAS_EMBRIOLOGIA_UFRB_1 } from './aulasEmbriologiaUfrb1';
import { QUESTIONS_AULAS_EMBRIOLOGIA_UFRB_2 } from './aulasEmbriologiaUfrb2';

/**
 * Built-in question bank: original didactic MCQs covering the 9 ciclo-básico
 * subjects, plus questions authored from the student's own class materials.
 * User-created questions live alongside these in localStorage.
 */
export const BUILT_IN_QUESTIONS: Question[] = [
  ...SEED_QUESTIONS,
  ...QUESTIONS_ANATOMIA,
  ...QUESTIONS_BIOQUIMICA,
  ...QUESTIONS_EMBRIOLOGIA,
  ...QUESTIONS_FARMACOLOGIA,
  ...QUESTIONS_FISIOLOGIA,
  ...QUESTIONS_HISTOLOGIA,
  ...QUESTIONS_IMUNOLOGIA,
  ...QUESTIONS_MICROBIOLOGIA,
  ...QUESTIONS_PATOLOGIA,
  ...QUESTIONS_AULAS_1SEMESTRE_UFRB,
  ...QUESTIONS_AULAS_FARMACOLOGIA_UFRB,
  ...QUESTIONS_AULAS_EMBRIOLOGIA_UFRB_1,
  ...QUESTIONS_AULAS_EMBRIOLOGIA_UFRB_2,
];

/** Append any built-in questions missing from an older saved bank, without duplicating IDs. */
export function mergeBuiltInQuestions(stored: Question[]): Question[] {
  const ids = new Set(stored.map((q) => q.id));
  const missing = BUILT_IN_QUESTIONS.filter((q) => !ids.has(q.id));
  return missing.length > 0 ? [...stored, ...missing] : stored;
}
