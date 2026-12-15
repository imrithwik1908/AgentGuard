import type {
  ArchitectureLayer,
  ObservedApplicationArchitecture
} from "@/lib/evaluation-explanations";

const layers: Array<{ id: ArchitectureLayer; label: string }> = [
  { id: "request", label: "Request" },
  { id: "orchestration", label: "Application workflow" },
  { id: "context", label: "Context and actions" },
  { id: "generation", label: "Model generation" },
  { id: "response", label: "Response" }
];

function readable(value: string): string {
  return value
    .replaceAll("_", " ")
    .replaceAll(".", " · ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ApplicationArchitecture({
  architecture,
  highlightedLayer,
  title = "Observed application architecture"
}: {
  architecture: ObservedApplicationArchitecture;
  highlightedLayer?: ArchitectureLayer | null;
  title?: string;
}) {
  if (!architecture.nodes.length) {
    return (
      <div className="text-sm text-slate-600">
        This map appears once AgentGuard receives runs that record their steps.
      </div>
    );
  }

  const visibleLayers = layers.filter((layer) =>
    architecture.nodes.some((node) => node.layer === layer.id)
  );
  const labelById = new Map(architecture.nodes.map((node) => [node.id, readable(node.label)]));

  return (
    <section aria-label={title}>
      {title ? (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-base font-bold text-ink-950">{title}</h3>
          <p className="text-xs text-slate-500">
            From {architecture.observedRunCount} recorded {architecture.observedRunCount === 1 ? "run" : "runs"}
          </p>
        </div>
      ) : null}

      <div className="overflow-x-auto pb-3 [scrollbar-width:thin] lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-max items-center gap-1.5">
          {visibleLayers.map((layer, index) => {
            const nodes = architecture.nodes.filter((node) => node.layer === layer.id);
            const highlighted = highlightedLayer === layer.id;
            return (
              <div key={layer.id} className="flex items-center gap-2">
                <div
                  className={`w-40 rounded-xl border p-3 ${
                    highlighted ? "border-amber-400 bg-amber-50/60 ring-4 ring-amber-100" : "border-line bg-slate-50/60"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">{layer.label}</span>
                    {highlighted ? <span className="pill bg-amber-100 px-2 text-[11px] text-amber-800">Look here</span> : null}
                  </div>
                  <div className="space-y-3">
                    {nodes.map((node) => (
                      <div key={node.id} className="rounded-lg bg-white p-2.5 ring-1 ring-line">
                        <div className="font-mono text-[10px] text-accent-700">{node.stereotype.toLowerCase()}</div>
                        <div className="mt-0.5 text-sm font-bold text-ink-950">{readable(node.label)}</div>
                        <div className="mt-1 text-xs leading-4 text-slate-500">{node.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
                {index < visibleLayers.length - 1 ? (
                  <div aria-hidden="true" className="flex w-5 items-center text-slate-400">
                    <span className="h-px flex-1 bg-slate-300" />
                    <span>›</span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {architecture.edges.length ? (
        <details className="mt-3 text-xs text-slate-500">
          <summary className="font-semibold text-slate-600">
            Show recorded connections between components
          </summary>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {architecture.edges.slice(0, 8).map((edge) => (
              <span key={`${edge.source}:${edge.target}`}>
                {labelById.get(edge.source) ?? edge.source} <span className="text-slate-300">→</span> {labelById.get(edge.target) ?? edge.target}
              </span>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}
