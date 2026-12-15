"use client";

export function RetryButton({ label = "Try again" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.location.reload()} className="btn-dark">
      {label}
    </button>
  );
}
