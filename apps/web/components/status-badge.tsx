import clsx from "clsx";

import type { RunStatus } from "@/lib/types";

const labels: Record<RunStatus, string> = {
  OK: "Completed",
  ERROR: "Error",
  UNSET: "Unknown"
};

export function StatusBadge({ status }: { status: RunStatus }) {
  return (
    <span
      className={clsx(
        "pill ring-1 ring-inset",
        status === "OK" && "bg-emerald-50 text-emerald-800 ring-emerald-200",
        status === "ERROR" && "bg-red-50 text-red-700 ring-red-200",
        status === "UNSET" && "bg-slate-100 text-slate-600 ring-slate-200"
      )}
    >
      <span
        aria-hidden="true"
        className={clsx(
          "h-1.5 w-1.5 rounded-full",
          status === "OK" && "bg-emerald-500",
          status === "ERROR" && "bg-red-500",
          status === "UNSET" && "bg-slate-400"
        )}
      />
      {labels[status]}
    </span>
  );
}
