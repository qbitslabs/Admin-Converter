import { useState } from "react";
import { api, errorMessage } from "../lib/api";
import type { LicenseStatus, User } from "../lib/types";
import { useToast } from "./Toast";
import { Alert, ConfirmDialog, Input } from "./ui";

export const LICENSE_ACTION_LABELS: Record<LicenseStatus, string> = {
  ACTIVE: "Unsuspend",
  SUSPENDED: "Suspend",
  EXPIRED: "Mark expired",
};

interface Props {
  user: Pick<User, "id" | "name" | "paymentDone" | "maxDevices" | "licenseStatus">;
  to: LicenseStatus;
  onClose: () => void;
  onDone: () => void;
}

/** Confirms a license status change; unpaid activation requires explicit authorisation. */
export default function LicenseActionDialog({ user, to, onClose, onDone }: Props) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [authorizeUnpaid, setAuthorizeUnpaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = to === "ACTIVE" && user.licenseStatus === "EXPIRED" ? "Reactivate" : LICENSE_ACTION_LABELS[to];
  const needsAuthorisation = to === "ACTIVE" && !user.paymentDone;

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      await api.updateStatus(user.id, {
        licenseStatus: to,
        ...(needsAuthorisation ? { authorizeUnpaid } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      toast(`${user.name}: license ${to === "ACTIVE" ? "active" : to === "SUSPENDED" ? "suspended" : "marked expired"}`);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={`${label} license?`}
      tone={to === "ACTIVE" ? "primary" : "danger"}
      confirmLabel={label}
      busy={busy}
      confirmDisabled={needsAuthorisation && !authorizeUnpaid}
      onCancel={onClose}
      onConfirm={apply}
      message={
        to === "ACTIVE"
          ? `${user.name} will be able to use Qbits Convert on up to ${user.maxDevices} devices.`
          : `${user.name}'s desktop apps will lose access at their next check-in. Registered devices are kept.`
      }
    >
      <div className="space-y-3">
        {error && <Alert>{error}</Alert>}
        {needsAuthorisation && (
          <Alert tone="amber">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" className="mt-0.5 h-4 w-4" checked={authorizeUnpaid} onChange={(e) => setAuthorizeUnpaid(e.target.checked)} />
              <span>Payment is pending. I explicitly authorise activation without payment.</span>
            </label>
          </Alert>
        )}
        <Input placeholder="Reason (optional, recorded in audit log)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </div>
    </ConfirmDialog>
  );
}
