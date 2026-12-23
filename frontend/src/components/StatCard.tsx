interface Props { label: string; value: number | string; hint?: string; }
export function StatCard({ label, value, hint }: Props) {
  return (
    <div className="card stat">
      <span>{label}</span>
      <b>{value}</b>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}
