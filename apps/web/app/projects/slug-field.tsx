"use client";

import { useState } from "react";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Name input that fills in the URL-safe short name as you type, until you edit it yourself. */
export function SlugField({
  nameLabel,
  namePlaceholder,
  slugLabel,
  nameField = "name",
  slugField = "slug",
  defaultName = "",
  defaultSlug = ""
}: {
  nameLabel: string;
  namePlaceholder: string;
  slugLabel: string;
  nameField?: string;
  slugField?: string;
  defaultName?: string;
  defaultSlug?: string;
}) {
  const [name, setName] = useState(defaultName);
  const [slug, setSlug] = useState(defaultSlug);
  const [edited, setEdited] = useState(Boolean(defaultSlug));
  return (
    <>
      <label>
        <span className="field-label mb-1.5">{nameLabel}</span>
        <input
          required
          name={nameField}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!edited) setSlug(slugify(event.target.value));
          }}
          className="input"
          placeholder={namePlaceholder}
        />
      </label>
      <label>
        <span className="field-label mb-1.5">{slugLabel}</span>
        <input
          required
          name={slugField}
          value={slug}
          onChange={(event) => {
            setEdited(true);
            setSlug(event.target.value);
          }}
          pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
          title="Lowercase letters, numbers and dashes"
          className="input font-mono text-[13px]"
          placeholder={slugify(namePlaceholder)}
        />
      </label>
    </>
  );
}
