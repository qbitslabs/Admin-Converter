import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { formatDate, formatINR } from "../lib/format";
import type { Invoice, InvoiceFilters, Paginated } from "../lib/types";
import { useToast } from "./Toast";
import { Alert, Button, Input, Modal, Spinner } from "./ui";

const initialFilters: InvoiceFilters = { search: "", page: 1, pageSize: 20 };
const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-3 text-sm text-slate-700 align-top";

export default function InvoicesPanel({ onViewUser }: { onViewUser: (id: string) => void }) {
  const toast = useToast();
  const [filters, setFilters] = useState<InvoiceFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [result, setResult] = useState<Paginated<Invoice> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Invoice | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await api.listInvoices(filters));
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

  async function openInvoice(id: string) {
    try {
      setOpen((await api.getInvoice(id)).invoice);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function resend(id: string) {
    setResending(true);
    try {
      const { invoice } = await api.resendInvoice(id);
      setOpen(invoice);
      toast(`Invoice ${invoice.number} emailed to ${invoice.billToEmail}`);
      await load();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setResending(false);
    }
  }

  const pg = result?.pagination;

  return (
    <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-3">
        <div className="min-w-64 flex-1">
          <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search invoice, name, email or reference…" aria-label="Search invoices" />
        </div>
      </div>
      {error && (
        <div className="p-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="relative overflow-x-auto">
        {loading && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-white/60">
            <Spinner />
          </div>
        )}
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Invoice</th>
              <th className={th}>Date</th>
              <th className={th}>Customer</th>
              <th className={th}>Email</th>
              <th className={th}>Description</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={th}>Email status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result?.items.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-slate-50/70">
                <td className={`${td} whitespace-nowrap font-mono text-xs font-semibold text-slate-900`}>{invoice.number}</td>
                <td className={`${td} whitespace-nowrap`}>{formatDate(invoice.issuedAt)}</td>
                <td className={td}>
                  {invoice.userId ? (
                    <button className="font-medium text-slate-900 hover:text-indigo-600" onClick={() => onViewUser(invoice.userId!)}>
                      {invoice.billToName}
                    </button>
                  ) : (
                    invoice.billToName
                  )}
                </td>
                <td className={`${td} font-mono text-xs`}>{invoice.billToEmail}</td>
                <td className={`${td} max-w-64 whitespace-pre-line text-slate-600`}>{invoice.description}</td>
                <td className={`${td} text-right tabular-nums`}>{formatINR(invoice.amount)}</td>
                <td className={td}>
                  {invoice.emailedAt ? (
                    <span className="text-emerald-700">Sent {formatDate(invoice.emailedAt, true)}</span>
                  ) : (
                    <span className="text-amber-700">{invoice.emailError ? "Not sent" : "Queued"}</span>
                  )}
                </td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Button size="sm" variant="ghost" onClick={() => void openInvoice(invoice.id)}>
                    View
                  </Button>
                </td>
              </tr>
            ))}
            {result && result.items.length === 0 && !loading && (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-sm text-slate-500">
                  No invoices yet. An invoice is emailed when a customer payment is recorded.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pg && pg.total > 0 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2.5 text-sm text-slate-500">
          <span>
            Showing {(pg.page - 1) * pg.pageSize + 1}–{Math.min(pg.page * pg.pageSize, pg.total)} of {pg.total}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={pg.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
              Previous
            </Button>
            <Button size="sm" variant="secondary" disabled={pg.page >= pg.totalPages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
              Next
            </Button>
          </div>
        </div>
      )}

      {open?.html && (
        <Modal
          title={open.number}
          onClose={() => setOpen(null)}
          width="max-w-3xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setOpen(null)} disabled={resending}>
                Close
              </Button>
              <Button loading={resending} onClick={() => void resend(open.id)}>
                Email again
              </Button>
            </>
          }
        >
          <iframe title={open.number} sandbox="" srcDoc={open.html} className="h-[640px] w-full rounded-lg border border-slate-200 bg-slate-100" />
        </Modal>
      )}
    </section>
  );
}
