export type UserType = "STUDENT" | "EMPLOYEE" | "BUSINESS";
export type EducationLevel = "SCHOOL" | "UG" | "PG";
export type LicenseStatus = "ACTIVE" | "SUSPENDED" | "EXPIRED";
export type DeviceStatus = "ACTIVE" | "LOGGED_OUT" | "REVOKED";
export type Platform = "WINDOWS" | "MACOS" | "LINUX";

export interface Admin {
  id: string;
  email: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  userType: UserType;
  educationLevel: EducationLevel | null;
  profession: string | null;
  paymentDone: boolean;
  paymentValue: string;
  paymentUpdatedAt: string | null;
  paymentTransactionId: string | null;
  licenseStatus: LicenseStatus;
  allowUnpaidActivation: boolean;
  licenseStatusUpdatedAt: string | null;
  licenseEligible: boolean;
  activeDevices: number;
  maxDevices: number;
  createdAt: string;
  updatedAt: string;
}

export interface Device {
  id: string;
  deviceName: string;
  maskedDeviceId: string;
  platform: Platform;
  status: DeviceStatus;
  keyAlgorithm: string;
  activatedAt: string;
  lastSeenAt: string;
  loggedOutAt: string | null;
  revokedAt: string | null;
  revokeReason: "ADMIN" | "REPLACED" | "LICENSE_DELETED" | null;
  replacedById: string | null;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  action: string;
  actorType: "ADMIN" | "CUSTOMER" | "SYSTEM";
  adminEmail: string | null;
  deviceId: string | null;
  ip: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditLogEntry extends ActivityEntry {
  user: { id: string; name: string; email: string } | null;
}

export type AuditCategory = "admin" | "users" | "payments" | "licenses" | "devices" | "recovery" | "otp";

export interface AuditFilters {
  search: string;
  category: "" | AuditCategory;
  actorType: "" | ActivityEntry["actorType"];
  page: number;
  pageSize: number;
}

export interface PaymentRecord {
  id: string;
  source: "RAZORPAY" | "MANUAL";
  transactionId: string | null;
  orderId: string | null;
  amount: string;
  currency: string;
  status: "CAPTURED" | "FAILED" | "REFUNDED";
  method: string | null;
  email: string | null;
  contact: string | null;
  note: string | null;
  paidAt: string;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
  recordedBy: string | null;
}

export interface PaymentFilters {
  search: string;
  source: "" | PaymentRecord["source"];
  status: "" | PaymentRecord["status"];
  unmatched: boolean;
  page: number;
  pageSize: number;
}

export interface UserDetails {
  user: User;
  devices: Device[];
  payments: PaymentRecord[];
  activity: ActivityEntry[];
}

export interface Stats {
  totalUsers: number;
  students: number;
  employees: number;
  businesses: number;
  paidUsers: number;
  unpaidUsers: number;
  activeLicenses: number;
  suspendedLicenses: number;
  totalPaymentCollected: string;
  activeDevices: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Invoice {
  id: string;
  number: string;
  issuedAt: string;
  billToName: string;
  billToEmail: string;
  billToPhone: string | null;
  description: string;
  amount: string;
  currency: string;
  transactionId: string | null;
  paymentSource: "RAZORPAY" | "MANUAL";
  userId: string | null;
  emailedAt: string | null;
  emailError: string | null;
  html?: string;
}

export interface InvoiceFilters {
  search: string;
  page: number;
  pageSize: number;
}

export interface UserFilters {
  search: string;
  userType: "" | UserType;
  payment: "" | "paid" | "unpaid";
  license: "" | LicenseStatus;
  page: number;
  pageSize: number;
}

export interface UserProfileInput {
  name: string;
  phone: string;
  email: string;
  userType: UserType;
  educationLevel: EducationLevel | null;
  profession: string | null;
  maxDevices: number;
}

export interface CreateUserInput extends UserProfileInput {
  paymentDone: boolean;
  paymentValue: string;
  transactionId?: string;
  licenseStatus?: LicenseStatus;
  authorizeUnpaid?: boolean;
  otp: string;
}
