import { useState } from "react";
import { api, errorMessage, type ExportKind } from "../lib/api";
import type { AuditFilters, PaymentFilters, UserFilters } from "../lib/types";
import { useToast } from "./Toast";
import { Button } from "./ui";

/** Downloads every row matching the current filters as an Excel file. */
export default function ExportButton({ kind, filters }: { kind: ExportKind; filters: UserFilters | PaymentFilters | AuditFilters }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const rows = await api.exportExcel(kind, filters);
      toast(`Exported ${rows} row${rows === 1 ? "" : "s"} to Excel`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={run} loading={busy} title="Download all rows matching the current filters as .xlsx">
      {!busy && (
        <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
          <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
        </svg>
      )}
      Export to Excel
    </Button>
  );
}
