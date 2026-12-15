import clsx from "clsx";

import type { EvaluationStatus } from "@/lib/types";

const styles: Record<EvaluationStatus, string> = {
  PASS: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  FAIL: "bg-red-50 text-red-700 ring-red-200",
  ERROR: "bg-amber-50 text-amber-800 ring-amber-200"
};

const labels: Record<EvaluationStatus, string> = {
  PASS: "Pass",
  FAIL: "Fail",
  ERROR: "Error"
};

export function EvaluationStatusBadge({ status }: { status: EvaluationStatus }) {
  return <span className={clsx("pill ring-1 ring-inset", styles[status])}>{labels[status]}</span>;
}
