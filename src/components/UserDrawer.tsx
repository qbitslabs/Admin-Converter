import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage } from "../lib/api";
import type { Device, LicenseStatus, UserDetails } from "../lib/types";
import { ACTION_LABELS, EDUCATION_LABELS, PLATFORM_LABELS, USER_TYPE_LABELS, describeMetadata, formatDate, formatINR, maskEmail, maskPhone, timeAgo } from "../lib/format";
import LicenseActionDialog, { LICENSE_ACTION_LABELS } from "./LicenseActionDialog";
import { useToast } from "./Toast";
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  DeviceStatusBadge,
  DeviceUsage,
  Drawer,
  Input,
  LicenseBadge,
  PaymentBadge,
  PaymentSourceBadge,
  PaymentStatusBadge,
  Segmented,
  Spinner,
  cx,
} from "./ui";

interface Props {
  userId: string;
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-white ring-1 ring-slate-200">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function SecretValue({ value, mask }: { value: string; mask: (value: string) => string }) {
  const toast = useToast();
  const [shown, setShown] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied");
    } catch {
      toast("Could not copy", "error");
    }
  }
  return (
    <span className="inline-flex items-center justify-end gap-1">
      <span className="font-mono text-xs">{shown ? value : mask(value)}</span>
      <button
        type="button"
        className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        aria-label={shown ? "Hide" : "Show"}
        onClick={() => setShown((open) => !open)}
      >
        {shown ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6A2 2 0 0 0 12 14a2 2 0 0 0 1.4-.6" />
            <path d="M9.9 5.1A10.8 10.8 0 0 1 12 5c5 0 9.3 3.1 11 7-1 2.2-2.6 4.1-4.6 5.4" />
            <path d="M6.1 6.1C4.2 7.4 2.7 9.3 1.7 12c1.7 3.9 6 7 10.3 7 1.3 0 2.5-.2 3.6-.7" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
      <button
        type="button"
        className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        aria-label="Copy"
        onClick={() => void copy()}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V5h10" />
        </svg>
      </button>
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right text-slate-800">{children}</span>
    </div>
  );
}

export default function UserDrawer({ userId, onClose, onChanged, onEdit }: Props) {
  const toast = useToast();
  const [data, setData] = useState<UserDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingPayment, setEditingPayment] = useState(false);
  const [payDone, setPayDone] = useState(false);
  const [payValue, setPayValue] = useState("0");
  const [payNote, setPayNote] = useState("");
  const [payTxn, setPayTxn] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [statusTo, setStatusTo] = useState<LicenseStatus | null>(null);

  const [revoking, setRevoking] = useState<Device | null>(null);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.getUser(userId));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    await load();
    onChanged();
  };

  if (!data) {
    return (
      <Drawer title="User details" onClose={onClose}>
        {error ? <Alert>{error}</Alert> : <div className="grid place-items-center py-20 text-indigo-600"><Spinner /></div>}
      </Drawer>
    );
  }

  const { user, devices, activity, payments } = data;
  const active = devices.filter((d) => d.status === "ACTIVE");
  const history = devices.filter((d) => d.status !== "ACTIVE");

  function startPaymentEdit() {
    setPayDone(user.paymentDone);
    setPayValue(String(Number(user.paymentValue)));
    setPayNote("");
    setPayTxn("");
    setPayError(null);
    setEditingPayment(true);
  }

  async function savePayment() {
    if (!/^\d+(\.\d{1,2})?$/.test(payValue.trim())) {
      setPayError("Enter a non-negative amount (max 2 decimals)");
      return;
    }
    const txn = payTxn.trim();
    if (payDone && txn && !/^[A-Za-z0-9_\-./:#]{3,100}$/.test(txn)) {
      setPayError("Transaction ID: 3–100 characters, letters, digits and - _ . / : # (no spaces)");
      return;
    }
    setPayBusy(true);
    try {
      await api.updatePayment(user.id, {
        paymentDone: payDone,
        paymentValue: payValue.trim(),
        ...(payDone && txn ? { transactionId: txn } : {}),
        ...(payNote.trim() ? { note: payNote.trim() } : {}),
      });
      toast("Payment updated");
      setEditingPayment(false);
      await refresh();
    } catch (err) {
      setPayError(errorMessage(err));
    } finally {
      setPayBusy(false);
    }
  }

  async function revoke() {
    if (!revoking) return;
    setRevokeBusy(true);
    try {
      await api.revokeDevice(revoking.id);
      toast(`${revoking.deviceName} revoked — slot released`);
      setRevoking(null);
      await refresh();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setRevokeBusy(false);
    }
  }

  const statusTargets = (["ACTIVE", "SUSPENDED", "EXPIRED"] as const).filter((s) => s !== user.licenseStatus);

  return (
    <Drawer
      title={user.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          {maskEmail(user.email)}
          <Badge tone={user.userType === "STUDENT" ? "sky" : user.userType === "BUSINESS" ? "amber" : "indigo"}>{USER_TYPE_LABELS[user.userType]}</Badge>
        </span>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <Card title="Profile" action={<Button size="sm" variant="secondary" onClick={onEdit}>Edit</Button>}>
          <Row label="Phone"><SecretValue value={user.phone} mask={maskPhone} /></Row>
          <Row label="Email"><SecretValue value={user.email} mask={maskEmail} /></Row>
          <Row label="Devices"><DeviceUsage active={active.length} max={user.maxDevices} /></Row>
          {user.userType !== "BUSINESS" && (
            <Row label={user.userType === "STUDENT" ? "Education" : "Profession"}>
              {user.userType === "STUDENT" ? (user.educationLevel ? EDUCATION_LABELS[user.educationLevel] : "—") : user.profession}
            </Row>
          )}
          <Row label="Created">{formatDate(user.createdAt, true)}</Row>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Payment" action={!editingPayment && <Button size="sm" variant="secondary" onClick={startPaymentEdit}>Update</Button>}>
            {editingPayment ? (
              <div className="space-y-3">
                {payError && <Alert>{payError}</Alert>}
                <Segmented
                  value={payDone ? "yes" : "no"}
                  onChange={(v) => setPayDone(v === "yes")}
                  options={[{ value: "yes", label: "Paid" }, { value: "no", label: "Unpaid" }]}
                />
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400">₹</span>
                  <Input aria-label="Payment value" inputMode="decimal" className="pl-7" value={payValue} onChange={(e) => setPayValue(e.target.value)} />
                </div>
                {payDone && (
                  <Input
                    aria-label="Transaction ID"
                    className="font-mono"
                    placeholder="Transaction ID (pay_… / UPI / bank ref)"
                    value={payTxn}
                    onChange={(e) => setPayTxn(e.target.value)}
                    maxLength={100}
                  />
                )}
                <Input aria-label="Note" placeholder="Note (optional)" value={payNote} onChange={(e) => setPayNote(e.target.value)} maxLength={500} />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditingPayment(false)} disabled={payBusy}>Cancel</Button>
                  <Button size="sm" onClick={savePayment} loading={payBusy}>Save payment</Button>
                </div>
              </div>
            ) : (
              <>
                <Row label="Status"><PaymentBadge paid={user.paymentDone} /></Row>
                <Row label="Amount"><span className="font-medium tabular-nums">{formatINR(user.paymentValue)}</span></Row>
                <Row label="Transaction ID">
                  {user.paymentTransactionId ? <span className="break-all font-mono text-xs">{user.paymentTransactionId}</span> : "—"}
                </Row>
                <Row label="Last updated">{formatDate(user.paymentUpdatedAt, true)}</Row>
              </>
            )}
          </Card>

          <Card title="License">
            <Row label="Status"><LicenseBadge status={user.licenseStatus} /></Row>
            <Row label="App access">
              {user.licenseEligible ? <Badge tone="green">Allowed</Badge> : <Badge tone="red">Blocked</Badge>}
            </Row>
            {user.allowUnpaidActivation && (
              <Row label="Override"><Badge tone="amber">Unpaid activation authorised</Badge></Row>
            )}
            <Row label="Changed">{formatDate(user.licenseStatusUpdatedAt, true)}</Row>
            {user.licenseStatus === "ACTIVE" && !user.licenseEligible && (
              <div className="mt-2"><Alert tone="amber">Payment is pending, so the desktop app will refuse activation until payment is recorded or the admin authorises it.</Alert></div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {statusTargets.map((to) => (
                <Button
                  key={to}
                  size="sm"
                  variant={to === "ACTIVE" ? "primary" : to === "SUSPENDED" ? "danger" : "secondary"}
                  onClick={() => setStatusTo(to)}
                >
                  {to === "ACTIVE" && user.licenseStatus === "EXPIRED" ? "Reactivate" : LICENSE_ACTION_LABELS[to]}
                </Button>
              ))}
            </div>
          </Card>
        </div>

        <Card
          title="Devices"
          action={
            <DeviceUsage active={active.length} max={user.maxDevices} />
          }
        >
          {active.length === 0 && <p className="text-sm text-slate-500">No active devices.</p>}
          <ul className="space-y-2">
            {active.map((d) => (
              <DeviceItem key={d.id} device={d} action={<Button size="sm" variant="danger" onClick={() => setRevoking(d)}>Revoke</Button>} />
            ))}
          </ul>
          {history.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <button className="text-sm font-medium text-indigo-600 hover:text-indigo-500" onClick={() => setShowHistory((s) => !s)}>
                {showHistory ? "Hide" : "Show"} device history ({history.length})
              </button>
              {showHistory && (
                <ul className="mt-2 space-y-2">
                  {history.map((d) => <DeviceItem key={d.id} device={d} muted />)}
                </ul>
              )}
            </div>
          )}
        </Card>

        <Card title="Payment history">
          {payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payment transactions recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium tabular-nums text-slate-900">{formatINR(p.amount)}</span>
                      <PaymentSourceBadge source={p.source} />
                      <PaymentStatusBadge status={p.status} />
                    </div>
                    <div className="mt-0.5 break-all font-mono text-xs text-slate-600">{p.transactionId ?? "no transaction ID"}</div>
                    <div className="text-xs text-slate-500">
                      {[p.method, p.recordedBy && `by ${p.recordedBy}`, p.note].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <time className="shrink-0 text-xs text-slate-400" title={formatDate(p.paidAt, true)}>{formatDate(p.paidAt, true)}</time>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent activity">
          {activity.length === 0 ? (
            <p className="text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ol className="space-y-2.5">
              {activity.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3 text-sm">
                  <div>
                    <div className="text-slate-800">{ACTION_LABELS[a.action] ?? a.action}</div>
                    <div className="text-xs text-slate-500">
                      {a.actorType === "ADMIN" ? `by ${a.adminEmail ?? "admin"}` : a.actorType === "SYSTEM" ? "system" : "customer"}
                      {describeMetadata(a.metadata)}
                    </div>
                  </div>
                  <time className="shrink-0 text-xs text-slate-400" title={formatDate(a.createdAt, true)}>{timeAgo(a.createdAt)}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {statusTo && (
        <LicenseActionDialog
          user={user}
          to={statusTo}
          onClose={() => setStatusTo(null)}
          onDone={() => {
            setStatusTo(null);
            void refresh();
          }}
        />
      )}

      {revoking && (
        <ConfirmDialog
          title="Revoke device?"
          tone="danger"
          confirmLabel="Revoke device"
          busy={revokeBusy}
          onCancel={() => setRevoking(null)}
          onConfirm={revoke}
          message={
            <>
              <strong>{revoking.deviceName}</strong> ({PLATFORM_LABELS[revoking.platform]}) will be signed out immediately and its slot released. The other device is not affected. The customer can activate again with email verification.
            </>
          }
        />
      )}
    </Drawer>
  );
}

function DeviceItem({ device: d, action, muted }: { device: Device; action?: ReactNode; muted?: boolean }) {
  return (
    <li className={cx("rounded-lg p-3 ring-1 ring-slate-200", muted ? "bg-slate-50" : "bg-white")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900">{d.deviceName}</span>
            <Badge>{PLATFORM_LABELS[d.platform]}</Badge>
            <DeviceStatusBadge status={d.status} />
            {d.revokeReason === "REPLACED" && <Badge tone="amber">Replaced via recovery</Badge>}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">ID {d.maskedDeviceId}</div>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-0.5 text-xs text-slate-500 sm:grid-cols-3">
            <span>Activated: {formatDate(d.activatedAt, true)}</span>
            <span>Last seen: {timeAgo(d.lastSeenAt)}</span>
            {d.loggedOutAt && <span>Logged out: {formatDate(d.loggedOutAt, true)}</span>}
            {d.revokedAt && <span>Revoked: {formatDate(d.revokedAt, true)}</span>}
          </div>
        </div>
        {action}
      </div>
    </li>
  );
}