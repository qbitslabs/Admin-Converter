import type { LicenseStatus, User } from "../lib/types";
import { EDUCATION_LABELS, USER_TYPE_LABELS, formatDate, formatINR, maskEmail, maskPhone } from "../lib/format";
import { Badge, Button, DeviceUsage, LicenseBadge, PaymentBadge, Spinner } from "./ui";

interface Props {
  users: User[];
  loading: boolean;
  onView: (u: User) => void;
  onEdit: (u: User) => void;
  onDelete: (u: User) => void;
  onLicenseAction: (u: User, to: LicenseStatus) => void;
}

const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-3 text-sm text-slate-700 align-middle";

export default function UserTable({ users, loading, onView, onEdit, onDelete, onLicenseAction }: Props) {
  return (
    <div className="relative overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Phone</th>
            <th className={th}>Email</th>
            <th className={th}>Type</th>
            <th className={th}>Education / Profession</th>
            <th className={th}>Payment</th>
            <th className={`${th} text-right`}>Amount</th>
            <th className={th}>Devices</th>
            <th className={th}>License</th>
            <th className={th}>Created</th>
            <th className={`${th} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-slate-50/70">
              <td className={td}>
                <button className="font-medium text-slate-900 hover:text-indigo-600" onClick={() => onView(u)}>
                  {u.name}
                </button>
              </td>
              <td className={`${td} whitespace-nowrap font-mono text-xs`}>{maskPhone(u.phone)}</td>
              <td className={`${td} max-w-56 truncate font-mono text-xs`}>{maskEmail(u.email)}</td>
              <td className={td}>
                <Badge tone={u.userType === "STUDENT" ? "sky" : u.userType === "BUSINESS" ? "amber" : "indigo"}>{USER_TYPE_LABELS[u.userType]}</Badge>
              </td>
              <td className={`${td} max-w-44 truncate`}>
                {u.userType === "STUDENT" ? (u.educationLevel ? EDUCATION_LABELS[u.educationLevel] : "—") : u.userType === "EMPLOYEE" ? u.profession : "—"}
              </td>
              <td className={td}>
                <PaymentBadge paid={u.paymentDone} />
              </td>
              <td className={`${td} text-right tabular-nums`}>{formatINR(u.paymentValue)}</td>
              <td className={td}>
                <DeviceUsage active={u.activeDevices} max={u.maxDevices} />
              </td>
              <td className={td}>
                <div className="flex items-center gap-1.5">
                  <LicenseBadge status={u.licenseStatus} />
                  {u.licenseStatus === "ACTIVE" && !u.licenseEligible && (
                    <span title="Active but payment pending and not authorised — the app will not activate" className="text-amber-500">
                      ⚠
                    </span>
                  )}
                </div>
              </td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(u.createdAt)}</td>
              <td className={`${td} whitespace-nowrap text-right`}>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => onView(u)}>
                    View
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onEdit(u)}>
                    Edit
                  </Button>
                  {u.licenseStatus === "ACTIVE" ? (
                    <Button size="sm" variant="ghost" className="text-amber-700 hover:bg-amber-50" onClick={() => onLicenseAction(u, "SUSPENDED")}>
                      Suspend
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-emerald-700 hover:bg-emerald-50" onClick={() => onLicenseAction(u, "ACTIVE")}>
                      {u.licenseStatus === "SUSPENDED" ? "Unsuspend" : "Reactivate"}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => onDelete(u)}>
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
          {!loading && users.length === 0 && (
            <tr>
              <td colSpan={11} className="px-3 py-16 text-center text-sm text-slate-500">
                No users match the current filters.
              </td>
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
  );
}
