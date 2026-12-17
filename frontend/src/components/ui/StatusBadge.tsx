const STYLE_MAP: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  PRESENT: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  LATE: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  HALF_DAY: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  PROCESSED: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  ON_LEAVE: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  DRAFT: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  ABSENT: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  INACTIVE: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STYLE_MAP[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
