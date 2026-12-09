import axios, { AxiosError } from "axios";
import type {
  Admin,
  AuditFilters,
  AuditLogEntry,
  CreateUserInput,
  Device,
  Invoice,
  InvoiceFilters,
  LicenseStatus,
  Paginated,
  PaymentFilters,
  PaymentRecord,
  Stats,
  User,
  UserDetails,
  UserFilters,
  UserProfileInput,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }

  /** Field-level validation messages keyed by field path. */
  get fieldErrors(): Record<string, string> {
    if (this.code !== "VALIDATION_ERROR" || !Array.isArray(this.details)) return {};
    const out: Record<string, string> = {};
    for (const d of this.details as Array<{ path: string; message: string }>) if (!out[d.path]) out[d.path] = d.message;
    return out;
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
  timeout: 20_000,
  headers: { "X-Requested-With": "XMLHttpRequest" },
});

const unauthorizedListeners = new Set<() => void>();
export function onUnauthorized(fn: () => void) {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

http.interceptors.response.use(
  (res) => res,
  async (err: AxiosError<{ error?: { code: string; message: string; details?: unknown } }>) => {
    const status = err.response?.status ?? 0;
    // File downloads (responseType "blob") deliver error bodies as a Blob.
    if (err.response && (err.response.data as unknown) instanceof Blob) {
      try {
        err.response.data = JSON.parse(await (err.response.data as unknown as Blob).text());
      } catch {
        err.response.data = {};
      }
    }
    const body = err.response?.data?.error;
    const apiError = body
      ? new ApiError(status, body.code, body.message, body.details)
      : new ApiError(status, "NETWORK_ERROR", status ? `Request failed (${status})` : "Cannot reach the licensing server");
    if (status === 401 && !err.config?.url?.endsWith("/admin/login")) unauthorizedListeners.forEach((fn) => fn());
    return Promise.reject(apiError);
  },
);

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

export const api = {
  login: (email: string, password: string) => unwrap<{ admin: Admin }>(http.post("/admin/login", { email, password })),
  logout: () => unwrap<{ loggedOut: boolean }>(http.post("/admin/logout")),
  me: () => unwrap<{ admin: Admin }>(http.get("/admin/me")),

  stats: () => unwrap<Stats>(http.get("/admin/stats")),
  listUsers: (f: UserFilters) => unwrap<Paginated<User>>(http.get("/admin/users", { params: userParams(f) })),
  getUser: (id: string) => unwrap<UserDetails>(http.get(`/admin/users/${id}`)),
  sendSignupCode: (email: string) => unwrap<{ email: string; expiresInSeconds: number; resendAfterSeconds: number }>(http.post("/admin/users/email-code", { email })),
  createUser: (input: CreateUserInput) => unwrap<{ user: User }>(http.post("/admin/users", input)),
  updateUser: (id: string, input: UserProfileInput) => unwrap<{ user: User }>(http.put(`/admin/users/${id}`, input)),
  deleteUser: (id: string, confirmEmail: string) => unwrap<{ deleted: boolean }>(http.delete(`/admin/users/${id}`, { data: { confirmEmail } })),
  updatePayment: (id: string, input: { paymentDone: boolean; paymentValue: string; transactionId?: string; note?: string }) =>
    unwrap<{ user: User }>(http.patch(`/admin/users/${id}/payment`, input)),
  updateStatus: (id: string, input: { licenseStatus: LicenseStatus; authorizeUnpaid?: boolean; reason?: string }) =>
    unwrap<{ user: User }>(http.patch(`/admin/users/${id}/status`, input)),
  listDevices: (id: string) => unwrap<{ devices: Device[]; activeDevices: number; maxDevices: number }>(http.get(`/admin/users/${id}/devices`)),
  revokeDevice: (deviceId: string, reason?: string) =>
    unwrap<{ device: Device; activeDevices: number }>(http.post(`/admin/devices/${deviceId}/revoke`, reason ? { reason } : {})),
  listInvoices: (f: InvoiceFilters) => unwrap<Paginated<Invoice>>(http.get("/admin/invoices", { params: { search: f.search || undefined, page: f.page, pageSize: f.pageSize } })),
  getInvoice: (id: string) => unwrap<{ invoice: Invoice }>(http.get(`/admin/invoices/${id}`)),
  resendInvoice: (id: string) => unwrap<{ invoice: Invoice }>(http.post(`/admin/invoices/${id}/resend`)),
  listAuditLogs: (f: AuditFilters) => unwrap<Paginated<AuditLogEntry>>(http.get("/admin/audit-logs", { params: auditParams(f) })),
  listPayments: (f: PaymentFilters) =>
    unwrap<Paginated<PaymentRecord> & { unmatchedCount: number }>(http.get("/admin/payments", { params: paymentParams(f) })),
  assignPayment: (id: string, email: string) => unwrap<PaymentRecord>(http.post(`/admin/payments/${id}/assign`, { email })),

  /** Downloads an .xlsx of every row matching the filters (paging is ignored). Returns the row count. */
  exportExcel: async (kind: ExportKind, filters: UserFilters | PaymentFilters | AuditFilters) => {
    const params = kind === "users" ? userParams(filters as UserFilters) : kind === "payments" ? paymentParams(filters as PaymentFilters) : auditParams(filters as AuditFilters);
    delete params.page;
    delete params.pageSize;
    const res = await http.get<Blob>(`/admin/export/${kind}`, { params, responseType: "blob", timeout: 120_000 });
    const filename = /filename="([^"]+)"/.exec(res.headers["content-disposition"] ?? "")?.[1] ?? `qbits-${kind}.xlsx`;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return Number(res.headers["x-export-rows"] ?? 0);
  },
};

export type ExportKind = "users" | "payments" | "audit-logs";

type Params = Record<string, string | number>;

function userParams(f: UserFilters): Params {
  const params: Params = { page: f.page, pageSize: f.pageSize };
  if (f.search.trim()) params.search = f.search.trim();
  if (f.userType) params.userType = f.userType;
  if (f.payment) params.payment = f.payment;
  if (f.license) params.license = f.license;
  return params;
}

function auditParams(f: AuditFilters): Params {
  const params: Params = { page: f.page, pageSize: f.pageSize };
  if (f.search.trim()) params.search = f.search.trim();
  if (f.category) params.category = f.category;
  if (f.actorType) params.actorType = f.actorType;
  return params;
}

function paymentParams(f: PaymentFilters): Params {
  const params: Params = { page: f.page, pageSize: f.pageSize };
  if (f.search.trim()) params.search = f.search.trim();
  if (f.source) params.source = f.source;
  if (f.status) params.status = f.status;
  if (f.unmatched) params.unmatched = "true";
  return params;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong";
}
