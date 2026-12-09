import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../lib/api";
import type { EducationLevel, LicenseStatus, User, UserType } from "../lib/types";
import { Alert, Button, DeviceUsage, Field, Input, Modal, Segmented, Select } from "./ui";

interface Props {
  user?: User;
  onClose: () => void;
  onSaved: (user: User) => void;
}

interface FormState {
  name: string;
  phone: string;
  email: string;
  userType: UserType;
  educationLevel: EducationLevel | "";
  profession: string;
  maxDevices: string;
  paymentDone: boolean;
  paymentValue: string;
  transactionId: string;
  activateLicense: boolean;
  authorizeUnpaid: boolean;
  otp: string;
}

function validate(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.name.trim().length < 2) e.name = "Enter the full name";
  if (!/^\+?[0-9][0-9 -]{6,18}[0-9]$/.test(f.phone.trim())) e.phone = "Enter a valid phone number";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address";
  if (f.userType === "STUDENT" && !f.educationLevel) e.educationLevel = "Select the education level";
  if (f.userType === "EMPLOYEE" && !f.profession.trim()) e.profession = "Enter the profession";
  const devices = Number(f.maxDevices);
  if (!/^\d+$/.test(f.maxDevices.trim()) || devices < 1 || devices > 20) e.maxDevices = "Enter a number from 1 to 20";
  if (!/^\d+(\.\d{1,2})?$/.test(f.paymentValue.trim())) e.paymentValue = "Enter a non-negative amount (max 2 decimals)";
  const txn = f.transactionId.trim();
  if (f.paymentDone && txn && !/^[A-Za-z0-9_\-./:#]{3,100}$/.test(txn)) e.transactionId = "3–100 characters: letters, digits and - _ . / : # (no spaces)";
  return e;
}

export default function UserFormModal({ user, onClose, onSaved }: Props) {
  const editing = Boolean(user);
  const [f, setF] = useState<FormState>({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
    userType: user?.userType ?? "STUDENT",
    educationLevel: user?.educationLevel ?? "",
    profession: user?.profession ?? "",
    maxDevices: String(user?.maxDevices ?? 2),
    paymentDone: user?.paymentDone ?? false,
    paymentValue: user ? String(Number(user.paymentValue)) : "0",
    transactionId: "",
    activateLicense: true,
    authorizeUnpaid: false,
    otp: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const profile = () => ({
    name: f.name.trim(),
    phone: f.phone.trim(),
    email: f.email.trim(),
    userType: f.userType,
    educationLevel: f.userType === "STUDENT" ? (f.educationLevel as EducationLevel) : null,
    profession: f.userType === "EMPLOYEE" ? f.profession.trim() : null,
    maxDevices: Number(f.maxDevices),
  });

  async function sendCode() {
    setFormError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
      setErrors((current) => ({ ...current, email: "Enter a valid email address" }));
      return;
    }
    setSendingCode(true);
    try {
      const sent = await api.sendSignupCode(f.email.trim());
      setCodeSentTo(sent.email);
      set("otp", "");
      setErrors((current) => ({ ...current, email: "", otp: "" }));
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_IN_USE") setErrors((current) => ({ ...current, email: err.message }));
      else if (err instanceof ApiError && (err.code === "OTP_COOLDOWN" || err.code === "RATE_LIMITED")) setErrors((current) => ({ ...current, otp: err.message }));
      else setFormError(errorMessage(err));
    } finally {
      setSendingCode(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const v = validate(f);
    setErrors(v);
    if (!editing && !/^\d{6}$/.test(f.otp.trim())) v.otp = "Enter the 6-digit code emailed to this address";
    if (Object.keys(v).length) return;
    if (!editing && f.activateLicense && !f.paymentDone && !f.authorizeUnpaid) {
      setErrors({ authorizeUnpaid: "Confirm that you authorise activation without payment, or leave the license inactive." });
      return;
    }

    const txn = f.transactionId.trim();
    setBusy(true);
    try {
      let saved: User;
      if (user) {
        saved = (await api.updateUser(user.id, profile())).user;
        const paymentChanged =
          f.paymentDone !== user.paymentDone || Number(f.paymentValue) !== Number(user.paymentValue) || (f.paymentDone && txn !== "");
        if (paymentChanged) {
          saved = (await api.updatePayment(user.id, { paymentDone: f.paymentDone, paymentValue: f.paymentValue.trim(), ...(f.paymentDone && txn ? { transactionId: txn } : {}) })).user;
        }
      } else {
        const licenseStatus: LicenseStatus = f.activateLicense ? "ACTIVE" : "SUSPENDED";
        saved = (
          await api.createUser({
            ...profile(),
            paymentDone: f.paymentDone,
            paymentValue: f.paymentValue.trim(),
            ...(f.paymentDone && txn ? { transactionId: txn } : {}),
            licenseStatus,
            authorizeUnpaid: licenseStatus === "ACTIVE" && !f.paymentDone ? f.authorizeUnpaid : false,
            otp: f.otp.trim(),
          })
        ).user;
      }
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      if (err instanceof ApiError && err.code === "EMAIL_IN_USE") setErrors({ email: err.message });
      else if (err instanceof ApiError && err.code.startsWith("OTP_")) setErrors({ otp: err.message });
      else if (err instanceof ApiError && err.code === "TRANSACTION_EXISTS") setErrors({ transactionId: err.message });
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={editing ? `Edit ${user!.name}` : "Add user"}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" loading={busy}>
            {editing ? "Save changes" : "Create user"}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} noValidate className="space-y-6">
        {formError && <Alert>{formError}</Alert>}

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Basic details</h3>
          <Field label="Full name" error={errors.name}>
            {(id) => <Input id={id} value={f.name} invalid={!!errors.name} onChange={(e) => set("name", e.target.value)} autoFocus />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone number" error={errors.phone}>
              {(id) => <Input id={id} type="tel" value={f.phone} invalid={!!errors.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" />}
            </Field>
            <Field label="Email address" error={errors.email}>
              {(id) => <Input id={id} type="email" value={f.email} invalid={!!errors.email} onChange={(e) => set("email", e.target.value)} placeholder="name@example.com" />}
            </Field>
          </div>
          {!editing && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600">Email a 6-digit code from the Qbits Gmail account before creating this user.</p>
                <Button type="button" variant="secondary" size="sm" loading={sendingCode} onClick={sendCode}>
                  {codeSentTo ? "Resend code" : "Send code"}
                </Button>
              </div>
              <Field label="Email code" error={errors.otp}>
                {(id) => (
                  <Input
                    id={id}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="font-mono tracking-[0.3em]"
                    placeholder="000000"
                    value={f.otp}
                    invalid={!!errors.otp}
                    onChange={(e) => set("otp", e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                )}
              </Field>
              {codeSentTo && f.email.trim().toLowerCase() === codeSentTo && (
                <p className="text-xs text-slate-500">Code sent to {codeSentTo}. Enter it here after it arrives in Gmail.</p>
              )}
              {codeSentTo && f.email.trim().toLowerCase() !== codeSentTo && (
                <p className="text-xs text-amber-700">The email changed. Send a new code to this address.</p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">User type</h3>
          <Segmented
            value={f.userType}
            onChange={(v) => set("userType", v)}
            options={[
              { value: "STUDENT", label: "Student" },
              { value: "EMPLOYEE", label: "Employee" },
              { value: "BUSINESS", label: "Business" },
            ]}
          />
          {f.userType === "STUDENT" ? (
            <Field label="Education level" error={errors.educationLevel}>
              {(id) => (
                <Select id={id} value={f.educationLevel} invalid={!!errors.educationLevel} onChange={(e) => set("educationLevel", e.target.value as EducationLevel | "")}>
                  <option value="">Select…</option>
                  <option value="SCHOOL">School</option>
                  <option value="UG">Undergraduate (UG)</option>
                  <option value="PG">Postgraduate (PG)</option>
                </Select>
              )}
            </Field>
          ) : f.userType === "EMPLOYEE" ? (
            <Field label="Profession" error={errors.profession}>
              {(id) => <Input id={id} value={f.profession} invalid={!!errors.profession} onChange={(e) => set("profession", e.target.value)} placeholder="e.g. Software Engineer" />}
            </Field>
          ) : null}
          <Field label="Number of devices" error={errors.maxDevices}>
            {(id) => {
              const count = /^\d+$/.test(f.maxDevices.trim()) ? Number(f.maxDevices) : 0;
              const setCount = (next: number) => set("maxDevices", String(Math.min(20, Math.max(1, next))));
              return (
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="grid h-9 w-9 place-items-center rounded-lg text-lg text-slate-600 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                      aria-label="Fewer devices"
                      onClick={() => setCount((count || 1) - 1)}
                    >
                      −
                    </button>
                    <Input
                      id={id}
                      type="text"
                      inputMode="numeric"
                      className="w-16 text-center"
                      value={f.maxDevices}
                      invalid={!!errors.maxDevices}
                      onChange={(e) => set("maxDevices", e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    />
                    <button
                      type="button"
                      className="grid h-9 w-9 place-items-center rounded-lg text-lg text-slate-600 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                      aria-label="More devices"
                      onClick={() => setCount((count || 0) + 1)}
                    >
                      +
                    </button>
                  </div>
                  {count >= 1 && count <= 20 && <DeviceUsage active={0} max={count} />}
                </div>
              );
            }}
          </Field>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment details</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Payment done">
              {() => (
                <Segmented
                  value={f.paymentDone ? "yes" : "no"}
                  onChange={(v) => set("paymentDone", v === "yes")}
                  options={[
                    { value: "yes", label: "Yes" },
                    { value: "no", label: "No" },
                  ]}
                />
              )}
            </Field>
            <Field label="Payment value (INR)" error={errors.paymentValue}>
              {(id) => (
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400">₹</span>
                  <Input id={id} inputMode="decimal" className="pl-7" value={f.paymentValue} invalid={!!errors.paymentValue} onChange={(e) => set("paymentValue", e.target.value)} />
                </div>
              )}
            </Field>
          </div>
          {f.paymentDone && (
            <Field label="Transaction ID" error={errors.transactionId}>
              {(id) => (
                <>
                  <Input
                    id={id}
                    className="font-mono"
                    value={f.transactionId}
                    invalid={!!errors.transactionId}
                    onChange={(e) => set("transactionId", e.target.value)}
                    placeholder="Razorpay pay_… / UPI ref / bank ref / receipt no."
                    maxLength={100}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {editing && user?.paymentTransactionId
                      ? <>Current: <span className="font-mono">{user.paymentTransactionId}</span>. Enter a new ID only for a new payment.</>
                      : "Optional for cash. Each transaction ID can only be recorded once."}
                  </p>
                </>
              )}
            </Field>
          )}
        </section>

        {!editing && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">License</h3>
            <label className="flex items-start gap-2.5 text-sm text-slate-700">
              <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600" checked={f.activateLicense} onChange={(e) => set("activateLicense", e.target.checked)} />
              <span>Activate license now</span>
            </label>
            {f.activateLicense && !f.paymentDone && (
              <div className="space-y-1.5">
                <Alert tone="amber">
                  <label className="flex items-start gap-2.5">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-600" checked={f.authorizeUnpaid} onChange={(e) => set("authorizeUnpaid", e.target.checked)} />
                    <span>Payment is pending. I explicitly authorise activating this license without payment.</span>
                  </label>
                </Alert>
                {errors.authorizeUnpaid && <p className="text-xs text-rose-600">{errors.authorizeUnpaid}</p>}
              </div>
            )}
          </section>
        )}
      </form>
    </Modal>
  );
}
