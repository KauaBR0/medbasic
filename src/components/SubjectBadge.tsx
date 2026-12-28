import { getSubject } from '../data/subjects';
import type { Subject, SubjectId } from '../types';

export function SubjectBadge({
  subject,
  subjects,
}: {
  subject: SubjectId;
  subjects?: readonly Subject[];
}) {
  const s = getSubject(subject, subjects);
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.color}`}
    >
      {s.name}
    </span>
  );
}
