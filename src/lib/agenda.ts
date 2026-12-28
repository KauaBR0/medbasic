import type { AgendaItem, AgendaReminderId } from '../types';

const REMINDER_DAYS: { id: AgendaReminderId; daysBefore: number }[] = [
  { id: '3-days', daysBefore: 3 },
  { id: '2-days', daysBefore: 2 },
  { id: '1-day', daysBefore: 1 },
];

export const AGENDA_REMINDER_LABELS: Record<AgendaReminderId, string> = {
  '3-days': '3 dias antes',
  '2-days': '2 dias antes',
  '1-day': '1 dia antes',
  '1-hour': '1 hora antes',
};

function isSameLocalDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function getDueAgendaReminders(item: AgendaItem, now: Date): AgendaReminderId[] {
  const startsAt = new Date(item.startsAt);
  if (startsAt.getTime() <= now.getTime()) return [];

  const due: AgendaReminderId[] = [];
  for (const reminder of REMINDER_DAYS) {
    if (item.remindersSent.includes(reminder.id)) continue;
    const reminderAt = new Date(startsAt);
    reminderAt.setDate(reminderAt.getDate() - reminder.daysBefore);
    reminderAt.setHours(9, 0, 0, 0);
    if (now.getTime() >= reminderAt.getTime() && isSameLocalDay(now, reminderAt)) {
      due.push(reminder.id);
    }
  }

  if (
    !item.remindersSent.includes('1-hour') &&
    now.getTime() >= startsAt.getTime() - 60 * 60 * 1000
  ) {
    due.push('1-hour');
  }

  return due;
}
