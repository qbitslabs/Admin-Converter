const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const formatINR = (value: string | number) => inr.format(Number(value));

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export const EDUCATION_LABELS = { SCHOOL: "School", UG: "Undergraduate (UG)", PG: "Postgraduate (PG)" } as const;

export const USER_TYPE_LABELS = { STUDENT: "Student", EMPLOYEE: "Employee", BUSINESS: "Business" } as const;

/** Keeps the start and end visible and hides the middle. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "****";
  const prefix = phone.trim().startsWith("+") ? "+" : "";
  const hidden = Math.min(5, Math.max(3, digits.length - 7));
  return `${prefix}${digits.slice(0, 4)}${"*".repeat(hidden)}${digits.slice(-3)}`;
}

/** Hides the middle of the mailbox name and the middle of the domain. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return maskPhone(email);
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const start = Math.min(3, local.length);
  const end = local.length > 6 ? 2 : 0;
  const maskedLocal = local.slice(0, start) + "*".repeat(Math.min(5, Math.max(3, local.length - start - end))) + (end ? local.slice(-end) : "");
  const dot = domain.lastIndexOf(".");
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : "";
  const maskedHost = host.length <= 2 ? host : `${host.slice(0, 1)}${"*".repeat(Math.min(3, host.length - 2))}${host.slice(-1)}`;
  return `${maskedLocal}@${maskedHost}${tld}`;
}
export const PLATFORM_LABELS = { WINDOWS: "Windows", MACOS: "macOS", LINUX: "Linux" } as const;

export const ACTION_LABELS: Record<string, string> = {
  USER_CREATED: "User created",
  USER_UPDATED: "Profile updated",
  USER_DELETED: "User deleted",
  PAYMENT_UPDATED: "Payment updated",
  LICENSE_ACTIVATED: "License activated",
  LICENSE_SUSPENDED: "License suspended",
  LICENSE_EXPIRED: "License marked expired",
  OTP_REQUESTED: "Sign-in code requested",
  OTP_VERIFIED: "Email verified",
  OTP_FAILED: "Incorrect code entered",
  OTP_LOCKED: "Code locked (too many attempts)",
  DEVICE_REGISTERED: "Device activated",
  DEVICE_LOGIN: "Device signed in",
  DEVICE_LOGOUT: "Device logged out",
  DEVICE_REVOKED: "Device revoked",
  DEVICE_SESSION_EXPIRED: "Device session expired (inactive)",
  DEVICE_LIMIT_REJECTED: "Activation rejected (2-device limit)",
  ACCOUNT_RECOVERY_STARTED: "Device recovery started",
  DEVICE_REPLACED: "Device replaced (recovery)",
  ACCOUNT_RECOVERY_BLOCKED: "Recovery blocked (limit reached)",
  PAYMENT_RECEIVED: "Payment received",
  PAYMENT_FAILED: "Payment failed",
  PAYMENT_REFUNDED: "Payment refunded",
  PAYMENT_ASSIGNED: "Payment assigned to customer",
  DATA_EXPORTED: "Data exported to Excel",
  ADMIN_LOGIN: "Admin signed in",
  ADMIN_LOGIN_FAILED: "Admin sign-in failed",
  ADMIN_LOGOUT: "Admin signed out",
};

export function describeMetadata(m: Record<string, unknown> | null): string {
  if (!m) return "";
  const parts: string[] = [];
  if (m.source === "public_form") parts.push("signed up via website form");
  if (typeof m.export === "string" && typeof m.rows === "number") parts.push(`${m.export} · ${m.rows} rows`);
  if (m.source === "RAZORPAY") parts.push(m.matched === false ? "Razorpay (no matching customer)" : "Razorpay");
  if (typeof m.amount === "string" && !(m.to && typeof m.to === "object")) parts.push(`₹${m.amount}`);
  if (typeof m.transactionId === "string") parts.push(`txn ${m.transactionId}`);
  if (m.partial === true && typeof m.refundAmount === "string") parts.push(`partial refund ₹${m.refundAmount}`);
  if (typeof m.deviceName === "string") parts.push(m.deviceName);
  if (typeof m.oldDeviceName === "string" && typeof m.newDeviceName === "string") parts.push(`${m.oldDeviceName} → ${m.newDeviceName}`);
  const to = m.to as Record<string, unknown> | string | undefined;
  if (to && typeof to === "object" && "paymentValue" in to) parts.push(`${to.paymentDone ? "paid" : "unpaid"} ₹${to.paymentValue}`);
  if (typeof m.from === "string" && typeof to === "string") parts.push(`${m.from.toLowerCase()} → ${to.toLowerCase()}`);
  if (m.unpaidOverride === true) parts.push("unpaid activation authorised");
  if (m.changes && typeof m.changes === "object") parts.push(`changed ${Object.keys(m.changes).join(", ")}`);
  if (typeof m.reason === "string") parts.push(m.reason);
  if (typeof m.note === "string") parts.push(m.note);
  return parts.length ? ` · ${parts.join(" · ")}` : "";
}
