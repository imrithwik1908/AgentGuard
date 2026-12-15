import type { ApplicationStage, ObservedApplicationStage } from "@/lib/evaluation-explanations";

export function ApplicationFlow({
  stages,
  highlightedStage,
  title = "Observed application flow"
}: {
  stages: ObservedApplicationStage[];
  highlightedStage?: ApplicationStage | null;
  title?: string;
}) {
  if (!stages.length) {
    return (
      <div className="text-sm text-slate-600">
        The step-by-step map appears once this run records its steps with the SDK.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <h2 className="section-title">{title}</h2>
        <div className="hidden text-xs text-slate-500 sm:block">Built from the steps this run recorded</div>
      </div>
      <div className="mt-5 overflow-x-auto pb-2">
        <ol className="flex min-w-max items-start">
          {stages.map((stage, index) => {
            const highlighted = stage.id === highlightedStage;
            const errored = stage.status === "ERROR";
            return (
              <li key={stage.id} className="flex items-start">
                <div className="w-40">
                  <div className="flex items-center">
                    <span
                      className={`h-3 w-3 rounded-full ring-4 ${
                        highlighted
                          ? "bg-amber-500 ring-amber-100"
                          : errored
                            ? "bg-red-500 ring-red-100"
                            : "bg-cyan-600 ring-cyan-50"
                      }`}
                    />
                    {index < stages.length - 1 ? <span className="h-px flex-1 bg-slate-200" /> : null}
                  </div>
                  <div className={`mt-3 pr-5 ${highlighted ? "text-amber-900" : "text-ink-950"}`}>
                    <div className="text-sm font-semibold">{stage.label}</div>
                    <div className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{stage.detail}</div>
                    {highlighted ? (
                      <div className="mt-2 pill bg-amber-100 px-2 text-[11px] text-amber-800">First failing check points here</div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
