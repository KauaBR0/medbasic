import type { ExamPlan, PomodoroLog } from '../types';
import { addDaysISO, formatLocalDateTime, todayISO } from '../lib/fsrs';

const today = todayISO();

export const SEED_EXAMS: ExamPlan[] = [
  {
    id: 'exam-1',
    subject: 'fisiologia',
    title: 'P1 — Sistema Cardiovascular e Respiratório',
    examDate: addDaysISO(today, 14),
    topics: [
      { id: 't-1', name: 'Potencial de ação cardíaco', confidence: 'alta', done: true },
      { id: 't-2', name: 'Ciclo cardíaco e bulhas', confidence: 'media', done: false },
      { id: 't-3', name: 'Mecânica ventilatória e complacência', confidence: 'baixa', done: false },
      { id: 't-4', name: 'Relação V/Q e transporte de O₂/CO₂', confidence: 'baixa', done: false },
    ],
  },
  {
    id: 'exam-2',
    subject: 'anatomia',
    title: 'Prática — Tórax e Mediastino',
    examDate: addDaysISO(today, 21),
    topics: [
      { id: 't-5', name: 'Coração: câmaras, valvas e coronárias', confidence: 'media', done: false },
      { id: 't-6', name: 'Brônquios, hilos e lobos pulmonares', confidence: 'alta', done: true },
      { id: 't-7', name: 'Mediastino superior e vasos da base', confidence: 'baixa', done: false },
    ],
  },
];

export const SEED_POMODORO_LOGS: PomodoroLog[] = [
  {
    id: 'pom-1',
    subject: 'fisiologia',
    minutes: 25,
    completedAt: formatLocalDateTime(new Date()),
  },
  {
    id: 'pom-2',
    subject: 'anatomia',
    minutes: 25,
    completedAt: formatLocalDateTime(new Date()),
  },
];
