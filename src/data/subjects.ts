import type { Subject, SubjectId } from '../types';

export const DEFAULT_SUBJECTS: Subject[] = [
  {
    id: 'anatomia',
    name: 'Anatomia',
    short: 'ANATO',
    color: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    accentHex: '#e11d48',
  },
  {
    id: 'fisiologia',
    name: 'Fisiologia',
    short: 'FISIO',
    color: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
    accentHex: '#0d9488',
  },
  {
    id: 'bioquimica',
    name: 'Bioquímica',
    short: 'BIOQ',
    color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    accentHex: '#d97706',
  },
  {
    id: 'histologia',
    name: 'Histologia',
    short: 'HISTO',
    color: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
    accentHex: '#9333ea',
  },
  {
    id: 'farmacologia',
    name: 'Farmacologia',
    short: 'FARMA',
    color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    accentHex: '#2563eb',
  },
  {
    id: 'microbiologia',
    name: 'Microbiologia',
    short: 'MICRO',
    color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    accentHex: '#059669',
  },
  {
    id: 'patologia',
    name: 'Patologia',
    short: 'PATO',
    color: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
    accentHex: '#dc2626',
  },
  {
    id: 'imunologia',
    name: 'Imunologia',
    short: 'IMUNO',
    color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    accentHex: '#4f46e5',
  },
  {
    id: 'embriologia',
    name: 'Embriologia',
    short: 'EMBRIO',
    color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
    accentHex: '#0891b2',
  },
];

export const SUBJECTS = DEFAULT_SUBJECTS;

export function getSubject(id: SubjectId, subjects: readonly Subject[] = DEFAULT_SUBJECTS): Subject {
  return (
    subjects.find((subject) => subject.id === id) ?? {
      id,
      name: id,
      short: id.slice(0, 6).toUpperCase(),
      color: 'bg-slate-100 text-slate-800 dark:bg-slate-950/60 dark:text-slate-300',
      accentHex: '#64748b',
    }
  );
}
