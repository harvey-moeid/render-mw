import type { ReactNode } from 'react';
import { CircleAlert, RefreshCw } from 'lucide-react';

export type Tone = 'good' | 'bad' | 'warn' | 'live';

export const Skeleton = ({ w = '100%', h = 14, r = 8 }: { w?: number | string; h?: number; r?: number }) =>
  <span className="skeleton" style={{ width: w, height: h, borderRadius: r }} aria-hidden="true" />;

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="state"><div className="state-icon">{icon}</div><b>{title}</b><p>{text}</p>{action}</div>;
}

export function ErrorState({ title, text, onRetry, busy }: { title: string; text: string; onRetry: () => void; busy?: boolean }) {
  return <div className="state error" role="alert">
    <div className="state-icon"><CircleAlert size={26} /></div><b>{title}</b><p>{text}</p>
    <button className="btn btn-tonal" onClick={onRetry} disabled={busy}><RefreshCw size={18} className={busy ? 'spin' : ''} /> Try again</button>
  </div>;
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: ReactNode; sub?: string }[]; onChange: (value: T) => void; label: string;
}) {
  return <div className="segmented" role="radiogroup" aria-label={label}>
    {options.map((option) => <button key={option.id} type="button" role="radio" aria-checked={value === option.id} className={value === option.id ? 'on' : ''} onClick={() => onChange(option.id)}>
      <span>{option.label}</span>{option.sub && <small>{option.sub}</small>}
    </button>)}
  </div>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><i /></button>;
}

export const StatusChip = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`chip ${tone}`}>{children}</span>;

export function Row({ icon, title, text, end, onClick }: { icon: ReactNode; title: string; text?: string; end?: ReactNode; onClick?: () => void }) {
  const body = <>
    <span className="row-icon">{icon}</span>
    <span className="row-text"><b>{title}</b>{text && <small>{text}</small>}</span>
    {end}
  </>;
  return onClick ? <button type="button" className="row" onClick={onClick}>{body}</button> : <div className="row">{body}</div>;
}
