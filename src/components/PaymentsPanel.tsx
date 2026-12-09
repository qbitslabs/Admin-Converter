import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { formatDate, formatINR } from "../lib/format";
import type { Paginated, PaymentFilters, PaymentRecord } from "../lib/types";
import ExportButton from "./ExportButton";
import { useToast } from "./Toast";
import { Alert, Button, ConfirmDialog, Input, PaymentSourceBadge, PaymentStatusBadge, Select, Spinner } from "./ui";

const initialFilters: PaymentFilters = { search: "", source: "", status: "", unmatched: false, page: 1, pageSize: 50 };

const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-3 text-sm text-slate-700 align-top";

export default function PaymentsPanel({ onViewUser, onChanged }: { onViewUser: (id: string) => void; onChanged: () => void }) {
  const toast = useToast();
  const [filters, setFilters] = useState<PaymentFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [result, setResult] = useState<(Paginated<PaymentRecord> & { unmatchedCount: number }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assigning, setAssigning] = useState<PaymentRecord | null>(null);
  const [assignEmail, setAssignEmail] = useState("");
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await api.listPayments(filters));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const setFilter = <K extends keyof PaymentFilters>(k: K, v: PaymentFilters[K]) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));
  const hasFilters = filters.search || filters.source || filters.status || filters.unmatched;
  const pg = result?.pagination;
  const rows = result?.items ?? [];

  async function assign() {
    if (!assigning) return;
    setAssignBusy(true);
    setAssignError(null);
    try {
      const p = await api.assignPayment(assigning.id, assignEmail.trim());
      toast(`Payment ${p.transactionId ?? ""} assigned to ${p.user?.name ?? assignEmail}`);
      setAssigning(null);
      await load();
      onChanged();
    } catch (err) {
      setAssignError(errorMessage(err));
    } finally {
      setAssignBusy(false);
    }
  }

  return (
    <>
      {result && result.unmatchedCount > 0 && !filters.unmatched && (
        <Alert tone="amber">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {result.unmatchedCount} Razorpay payment{result.unmatchedCount === 1 ? "" : "s"} could not be matched to a customer email.
            </span>
            <Button size="sm" variant="secondary" onClick={() => setFilter("unmatched", true)}>Show unmatched</Button>
          </div>
        </Alert>
      )}

      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <div className="min-w-60 flex-1">
            <Input aria-label="Search payments" placeholder="Search transaction ID, order ID, customer or email…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <Select aria-label="Source" className="w-auto" value={filters.source} onChange={(e) => setFilter("source", e.target.value as PaymentFilters["source"])}>
            <option value="">All sources</option>
            <option value="RAZORPAY">Razorpay</option>
            <option value="MANUAL">Manual</option>
          </Select>
          <Select aria-label="Status" className="w-auto" value={filters.status} onChange={(e) => setFilter("status", e.target.value as PaymentFilters["status"])}>
            <option value="">All statuses</option>
            <option value="CAPTURED">Successful</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </Select>
          <label className="flex items-center gap-2 px-1 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4" checked={filters.unmatched} onChange={(e) => setFilter("unmatched", e.target.checked)} />
            Unmatched only
          </label>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={() => { setSearchInput(""); setFilters(initialFilters); }}>Clear</Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => void load()}>Refresh</Button>
          <ExportButton kind="payments" filters={filters} />
        </div>

        {error && <div className="p-3"><Alert>{error}</Alert></div>}

        <div className="relative overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className={th}>Date</th>
                <th className={th}>Transaction ID</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={th}>Source</th>
                <th className={th}>Status</th>
                <th className={th}>Customer</th>
                <th className={th}>Details</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className={`${td} whitespace-nowrap`}>{formatDate(p.paidAt, true)}</td>
                  <td className={td}>
                    <div className="break-all font-mono text-xs text-slate-800">{p.transactionId ?? "—"}</div>
                    {p.orderId && <div className="font-mono text-xs text-slate-400">{p.orderId}</div>}
                  </td>
                  <td className={`${td} whitespace-nowrap text-right font-medium tabular-nums`}>
                    {p.currency === "INR" ? formatINR(p.amount) : `${p.currency} ${p.amount}`}
                  </td>
                  <td className={td}><PaymentSourceBadge source={p.source} /></td>
                  <td className={td}><PaymentStatusBadge status={p.status} /></td>
                  <td className={td}>
                    {p.user ? (
                      <div>
                        <button className="font-medium text-slate-900 hover:text-indigo-600" onClick={() => onViewUser(p.user!.id)}>{p.user.name}</button>
                        <div className="max-w-56 truncate text-xs text-slate-500">{p.user.email}</div>
                      </div>
                    ) : (
                      <div>
                        <span className="text-amber-700">Not matched</span>
                        {p.email && <div className="max-w-56 truncate text-xs text-slate-500">{p.email}</div>}
                      </div>
                    )}
                  </td>
                  <td className={`${td} max-w-64 text-xs text-slate-500`}>
                    {[p.method, p.contact, p.recordedBy && `by ${p.recordedBy}`, p.note].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className={`${td} text-right`}>
                    {!p.user && p.status === "CAPTURED" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAssignEmail(p.email ?? "");
                          setAssignError(null);
                          setAssigning(p);
                        }}
                      >
                        Assign
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-16 text-center text-sm text-slate-500">No payments match the current filters.</td>
                </tr>
              )}
            </tbody>
          </table>
          {loading && (
            <div className="absolute inset-0 grid place-items-center bg-white/60 text-indigo-600">
              <Spinner />
            </div>
          )}
        </div>

        {pg && pg.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
            <span>
              Showing {(pg.page - 1) * pg.pageSize + 1}–{Math.min(pg.page * pg.pageSize, pg.total)} of {pg.total}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={pg.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={pg.page >= pg.totalPages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Next</Button>
            </div>
          </div>
        )}
      </section>

      {assigning && (
        <ConfirmDialog
          title="Assign payment to customer"
          confirmLabel="Assign payment"
          busy={assignBusy}
          confirmDisabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(assignEmail.trim())}
          onCancel={() => setAssigning(null)}
          onConfirm={assign}
          message={
            <>
              {formatINR(assigning.amount)} (<span className="font-mono">{assigning.transactionId}</span>) will be added to the customer's payment and marked paid.
              A customer still awaiting their first payment is activated automatically.
            </>
          }
        >
          <div className="space-y-2">
            {assignError && <Alert>{assignError}</Alert>}
            <Input aria-label="Customer email" placeholder="Customer's registered email" value={assignEmail} onChange={(e) => setAssignEmail(e.target.value)} autoFocus />
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}
