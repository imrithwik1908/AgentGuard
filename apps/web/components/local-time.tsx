"use client";

import { useEffect, useState } from "react";

const absolute = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function relative(date: Date): string {
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return absolute.format(date);
}

/**
 * Dates are rendered on the server, which runs in UTC. This shows them in the
 * reader's own time zone once the page reaches the browser.
 */
export function LocalTime({ value, mode = "absolute" }: { value: string | null | undefined; mode?: "absolute" | "relative" }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!value) return;
    const date = new Date(value);
    setText(mode === "relative" ? relative(date) : absolute.format(date));
  }, [value, mode]);
  if (!value) return <span>—</span>;
  return (
    <time dateTime={value} title={new Date(value).toISOString()} suppressHydrationWarning>
      {text ?? absolute.format(new Date(value))}
    </time>
  );
}
