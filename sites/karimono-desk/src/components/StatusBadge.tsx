import { STATUS_LABEL, type Status } from '../lib/reservations';

const STYLE: Record<Status, string> = {
  ok: 'bg-ok-soft text-ok border-ok/30',
  out: 'bg-out-soft text-out border-out/30',
  mine: 'bg-mine-soft text-mine border-mine/30',
};

/** The visible label lives alone in its own <span> (tests count exact text). */
export default function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      class={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${STYLE[status]}`}
    >
      <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true" focusable="false">
        {status === 'ok' && <circle cx="5" cy="5" r="4" fill="currentColor" />}
        {status === 'out' && <rect x="1" y="1" width="8" height="8" rx="1" fill="currentColor" />}
        {status === 'mine' && <path d="M5 0.5 9.5 5 5 9.5 0.5 5z" fill="currentColor" />}
      </svg>
      <span>{STATUS_LABEL[status]}</span>
    </span>
  );
}
