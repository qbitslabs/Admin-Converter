import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import AuditLogPanel from "../components/AuditLogPanel";
import ExportButton from "../components/ExportButton";
import LicenseActionDialog from "../components/LicenseActionDialog";
import InvoicesPanel from "../components/InvoicesPanel";
import PaymentsPanel from "../components/PaymentsPanel";
import StatsGrid from "../components/StatsGrid";
import { useToast } from "../components/Toast";
import UserDrawer from "../components/UserDrawer";
import UserFormModal from "../components/UserFormModal";
import UserTable from "../components/UserTable";
import { Alert, Button, ConfirmDialog, Input, Logo, Select, cx } from "../components/ui";
import { api, ApiError, errorMessage } from "../lib/api";
import type { LicenseStatus, Paginated, Stats, User, UserFilters } from "../lib/types";

const initialFilters: UserFilters = { search: "", userType: "", payment: "", license: "", page: 1, pageSize: 20 };

export default function DashboardPage() {
  const { admin, logout } = useAuth();
  const toast = useToast();

  const [filters, setFilters] = useState<UserFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [result, setResult] = useState<Paginated<User> | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formUser, setFormUser] = useState<User | "new" | null>(null);
  const [viewUserId, setViewUserId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [licenseAction, setLicenseAction] = useState<{ user: User; to: LicenseStatus } | null>(null);
  const [tab, setTab] = useState<"users" | "payments" | "invoices" | "audit">("users");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  // Debounce search typing.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await api.listUsers(filters));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.stats());
    } catch {
      /* stats are non-critical; the table shows load errors */
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);
  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const refreshAll = useCallback(() => {
    void loadUsers();
    void loadStats();
  }, [loadUsers, loadStats]);

  const setFilter = <K extends keyof UserFilters>(k: K, v: UserFilters[K]) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));
  const hasFilters = filters.search || filters.userType || filters.payment || filters.license;

  async function doDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.deleteUser(deleting.id, deleteConfirm);
      toast(`${deleting.name} deleted`);
      setDeleting(null);
      if (viewUserId === deleting.id) setViewUserId(null);
      refreshAll();
    } catch (err) {
      setDeleteError(err instanceof ApiError && err.code === "USER_HAS_ACTIVE_DEVICES" ? `${err.message}. Open the user's details to revoke them.` : errorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  async function doLogout() {
    setLogoutBusy(true);
    try {
      await logout();
    } finally {
      setLogoutBusy(false);
    }
  }

  const pg = result?.pagination;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:inline">{admin?.email}</span>
            <Button variant="secondary" size="sm" onClick={() => setConfirmLogout(true)}>
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
        <nav className="flex gap-1 border-b border-slate-200" role="tablist">
          {(
            [
              ["users", "Users & licenses"],
              ["payments", "Payments"],
              ["invoices", "Invoices"],
              ["audit", "Audit logs"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === key ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "payments" ? (
          <>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Payments</h1>
              <p className="text-sm text-slate-500">Razorpay transactions (received automatically) and manually recorded payments, with transaction IDs.</p>
            </div>
            <PaymentsPanel onViewUser={setViewUserId} onChanged={refreshAll} />
          </>
        ) : tab === "invoices" ? (
          <>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Invoices</h1>
              <p className="text-sm text-slate-500">A QBITS Labs invoice is created and emailed to the customer whenever a payment is recorded.</p>
            </div>
            <InvoicesPanel onViewUser={setViewUserId} />
          </>
        ) : tab === "audit" ? (
          <>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Audit logs</h1>
              <p className="text-sm text-slate-500">Every admin and customer action: customers added or deleted, payments, suspensions, sign-ins and devices.</p>
            </div>
            <AuditLogPanel onViewUser={setViewUserId} />
          </>
        ) : (
        <>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Users &amp; licenses</h1>
            <p className="text-sm text-slate-500">Customers, payments, license status and registered devices.</p>
          </div>
          <Button onClick={() => setFormUser("new")}>
            <span className="text-lg leading-none">+</span> Add user
          </Button>
        </div>

        <StatsGrid stats={stats} />

        <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
            <div className="relative min-w-60 flex-1">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.45 4.39l3.08 3.08a.75.75 0 1 1-1.06 1.06l-3.08-3.08A7 7 0 0 1 2 9Z" clipRule="evenodd" />
              </svg>
              <Input aria-label="Search users" className="pl-9" placeholder="Search name, email or phone…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <Select aria-label="User type" className="w-auto" value={filters.userType} onChange={(e) => setFilter("userType", e.target.value as UserFilters["userType"])}>
              <option value="">All types</option>
              <option value="STUDENT">Students</option>
              <option value="EMPLOYEE">Employees</option>
              <option value="BUSINESS">Business</option>
            </Select>
            <Select aria-label="Payment" className="w-auto" value={filters.payment} onChange={(e) => setFilter("payment", e.target.value as UserFilters["payment"])}>
              <option value="">All payments</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </Select>
            <Select aria-label="License" className="w-auto" value={filters.license} onChange={(e) => setFilter("license", e.target.value as UserFilters["license"])}>
              <option value="">All licenses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="EXPIRED">Expired</option>
            </Select>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  setFilters(initialFilters);
                }}
              >
                Clear
              </Button>
            )}
            <ExportButton kind="users" filters={filters} />
          </div>

          {loadError && (
            <div className="p-3">
              <Alert>{loadError}</Alert>
            </div>
          )}

          <UserTable
            users={result?.items ?? []}
            loading={loading}
            onView={(u) => setViewUserId(u.id)}
            onEdit={(u) => setFormUser(u)}
            onDelete={(u) => {
              setDeleteConfirm("");
              setDeleteError(null);
              setDeleting(u);
            }}
            onLicenseAction={(user, to) => setLicenseAction({ user, to })}
          />

          {pg && pg.total > 0 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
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
        </section>
        </>
        )}
      </main>

      {licenseAction && (
        <LicenseActionDialog
          user={licenseAction.user}
          to={licenseAction.to}
          onClose={() => setLicenseAction(null)}
          onDone={() => {
            setLicenseAction(null);
            refreshAll();
          }}
        />
      )}

      {formUser && (
        <UserFormModal
          user={formUser === "new" ? undefined : formUser}
          onClose={() => setFormUser(null)}
          onSaved={(u) => {
            toast(formUser === "new" ? `${u.name} added` : "Changes saved");
            setFormUser(null);
            refreshAll();
            if (viewUserId === u.id) {
              setViewUserId(null);
              setTimeout(() => setViewUserId(u.id), 0);
            }
          }}
        />
      )}

      {viewUserId && (
        <UserDrawer
          userId={viewUserId}
          onClose={() => setViewUserId(null)}
          onChanged={refreshAll}
          onEdit={() => {
            const u = result?.items.find((x) => x.id === viewUserId);
            if (u) setFormUser(u);
            else api.getUser(viewUserId).then((d) => setFormUser(d.user)).catch((err) => toast(errorMessage(err), "error"));
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete user?"
          tone="danger"
          confirmLabel="Delete permanently"
          busy={deleteBusy}
          confirmDisabled={deleteConfirm.trim().toLowerCase() !== deleting.email}
          onCancel={() => setDeleting(null)}
          onConfirm={doDelete}
          message={
            <>
              This permanently deletes <strong>{deleting.name}</strong>, their payment record and device history. Audit logs are retained. Users with active devices must have them revoked first.
            </>
          }
        >
          <div className="space-y-2">
            {deleteError && <Alert>{deleteError}</Alert>}
            <label className="block text-sm text-slate-600">
              Type <span className="font-mono font-medium text-slate-900">{deleting.email}</span> to confirm
            </label>
            <Input aria-label="Confirm email" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} autoFocus />
          </div>
        </ConfirmDialog>
      )}

      {confirmLogout && (
        <ConfirmDialog
          title="Log out?"
          message="You will be signed out of the Qbits Convert admin dashboard on this browser."
          confirmLabel="Log out"
          busy={logoutBusy}
          onCancel={() => setConfirmLogout(false)}
          onConfirm={doLogout}
        />
      )}
    </div>
  );
}
