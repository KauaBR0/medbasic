import { getSubject } from '../data/subjects';
import type { SubjectId } from '../types';

export function SubjectBadge({ subject }: { subject: SubjectId }) {
  const s = getSubject(subject);
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.color}`}
    >
      {s.name}
    </span>
  );
}
