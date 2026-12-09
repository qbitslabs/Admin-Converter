import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { ACTION_LABELS, describeMetadata, formatDate, timeAgo } from "../lib/format";
import type { AuditFilters, AuditLogEntry, Paginated } from "../lib/types";
import ExportButton from "./ExportButton";
import { Alert, Badge, Button, Input, Select, Spinner } from "./ui";

const initialFilters: AuditFilters = { search: "", category: "", actorType: "", page: 1, pageSize: 50 };

const CATEGORY_OPTIONS: { value: AuditFilters["category"]; label: string }[] = [
  { value: "", label: "All events" },
  { value: "users", label: "Customers added / edited / deleted" },
  { value: "payments", label: "Payments" },
  { value: "licenses", label: "License status (suspend / unsuspend)" },
  { value: "admin", label: "Admin sign-ins" },
  { value: "devices", label: "Devices" },
  { value: "recovery", label: "Device recovery" },
  { value: "otp", label: "Email codes (OTP)" },
];

const TONE: Record<string, "green" | "red" | "amber" | "sky" | "indigo" | "slate"> = {
  USER_CREATED: "green",
  USER_DELETED: "red",
  PAYMENT_UPDATED: "indigo",
  LICENSE_ACTIVATED: "green",
  LICENSE_SUSPENDED: "red",
  LICENSE_EXPIRED: "amber",
  ADMIN_LOGIN: "sky",
  ADMIN_LOGIN_FAILED: "red",
  ADMIN_LOGOUT: "slate",
  DEVICE_REVOKED: "amber",
  DEVICE_LIMIT_REJECTED: "amber",
  ACCOUNT_RECOVERY_BLOCKED: "amber",
  OTP_LOCKED: "red",
  OTP_FAILED: "amber",
};

const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-3 text-sm text-slate-700 align-top";

function subject(l: AuditLogEntry) {
  if (l.user) return { name: l.user.name, email: l.user.email, deleted: false };
  const email = typeof l.metadata?.email === "string" ? l.metadata.email : null;
  const name = typeof l.metadata?.name === "string" ? l.metadata.name : null;
  if (!email && !name) return null;
  return { name: name ?? email!, email, deleted: l.action !== "ADMIN_LOGIN_FAILED" };
}

function actor(l: AuditLogEntry) {
  if (l.actorType === "ADMIN") return l.adminEmail ?? "Admin";
  if (l.actorType === "SYSTEM") return "System";
  return "Customer";
}

export default function AuditLogPanel({ onViewUser }: { onViewUser: (id: string) => void }) {
  const [filters, setFilters] = useState<AuditFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [result, setResult] = useState<Paginated<AuditLogEntry> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await api.listAuditLogs(filters));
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

  const setFilter = <K extends keyof AuditFilters>(k: K, v: AuditFilters[K]) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));
  const hasFilters = filters.search || filters.category || filters.actorType;
  const pg = result?.pagination;
  const logs = result?.items ?? [];

  return (
    <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <div className="min-w-60 flex-1">
          <Input aria-label="Search audit logs" placeholder="Search customer name / email or admin email…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <Select aria-label="Event type" className="w-auto" value={filters.category} onChange={(e) => setFilter("category", e.target.value as AuditFilters["category"])}>
          {CATEGORY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
        <Select aria-label="Performed by" className="w-auto" value={filters.actorType} onChange={(e) => setFilter("actorType", e.target.value as AuditFilters["actorType"])}>
          <option value="">Anyone</option>
          <option value="ADMIN">Admin</option>
          <option value="CUSTOMER">Customer</option>
          <option value="SYSTEM">System</option>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={() => { setSearchInput(""); setFilters(initialFilters); }}>
            Clear
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={() => void load()}>Refresh</Button>
        <ExportButton kind="audit-logs" filters={filters} />
      </div>

      {error && <div className="p-3"><Alert>{error}</Alert></div>}

      <div className="relative overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>When</th>
              <th className={th}>Event</th>
              <th className={th}>Customer</th>
              <th className={th}>Performed by</th>
              <th className={th}>Details</th>
              <th className={th}>IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {logs.map((l) => {
              const s = subject(l);
              return (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className={`${td} whitespace-nowrap`}>
                    <div>{formatDate(l.createdAt, true)}</div>
                    <div className="text-xs text-slate-400">{timeAgo(l.createdAt)}</div>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <Badge tone={TONE[l.action] ?? "slate"}>{ACTION_LABELS[l.action] ?? l.action}</Badge>
                  </td>
                  <td className={td}>
                    {s ? (
                      <div className="min-w-0">
                        {l.user ? (
                          <button className="font-medium text-slate-900 hover:text-indigo-600" onClick={() => onViewUser(l.user!.id)}>{s.name}</button>
                        ) : (
                          <span className="font-medium text-slate-900">{s.name}</span>
                        )}
                        {s.deleted && <span className="ml-1.5 text-xs text-slate-400">(deleted)</span>}
                        {s.email && s.email !== s.name && <div className="max-w-56 truncate text-xs text-slate-500">{s.email}</div>}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className={`${td} max-w-56 truncate`}>
                    <span className={l.actorType === "ADMIN" ? "text-slate-800" : "text-slate-500"}>{actor(l)}</span>
                  </td>
                  <td className={`${td} max-w-80 text-slate-600`}>{describeMetadata(l.metadata).replace(/^ · /, "") || "—"}</td>
                  <td className={`${td} whitespace-nowrap font-mono text-xs text-slate-500`}>{l.ip ?? "—"}</td>
                </tr>
              );
            })}
            {!loading && logs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-16 text-center text-sm text-slate-500">No audit events match the current filters.</td>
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
  );
}
