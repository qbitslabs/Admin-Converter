import type { Stats } from "../lib/types";
import { formatINR } from "../lib/format";

function Stat({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tabular-nums ${accent ?? "text-slate-900"}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default function StatsGrid({ stats }: { stats: Stats | null }) {
  const s = stats;
  const v = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("en-IN"));
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-9">
      <Stat label="Total users" value={v(s?.totalUsers)} />
      <Stat label="Students" value={v(s?.students)} />
      <Stat label="Employees" value={v(s?.employees)} />
      <Stat label="Business" value={v(s?.businesses)} />
      <Stat label="Paid" value={v(s?.paidUsers)} accent="text-emerald-600" />
      <Stat label="Unpaid" value={v(s?.unpaidUsers)} accent="text-amber-600" />
      <Stat label="Active licenses" value={v(s?.activeLicenses)} sub={s ? `${s.suspendedLicenses} suspended` : undefined} />
      <Stat label="Collected" value={s ? formatINR(s.totalPaymentCollected) : "—"} accent="text-indigo-600" />
      <Stat label="Active devices" value={v(s?.activeDevices)} />
    </div>
  );
}
