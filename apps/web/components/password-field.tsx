"use client";

import { useState } from "react";

export function PasswordField({
  label,
  name = "password",
  autoComplete,
  placeholder,
  hint
}: {
  label: string;
  name?: string;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = `${name}-field`;
  return (
    <div>
      <label htmlFor={id} className="field-label mb-1.5">{label}</label>
      <div className="relative">
        <input
          id={id}
          className="input py-3 pr-16"
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={autoComplete === "new-password" ? 8 : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-2 my-auto h-8 rounded-md px-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-ink-950"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}
