"use client";

import { useId, type ReactNode } from "react";
import { ArrowUpRight, LockKeyhole, Upload } from "lucide-react";

export function DiaryUpload({
  disabled,
  busy,
  onOpen,
  formatsId,
}: {
  disabled: boolean;
  busy: boolean;
  status?: ReactNode;
  onOpen: (file: File) => void;
  formatsId?: string;
}) {
  const generatedId = useId();
  const resolvedId = formatsId ?? generatedId;
  return (
    <label
      className="upload search-secondary"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (!disabled && file) onOpen(file);
      }}
    >
      <Upload size={17} aria-hidden="true" />
      {busy ? "Opening your diary…" : "Upload diary export"}
      <input
        aria-label="Upload your diary"
        aria-describedby={resolvedId}
        type="file"
        accept=".csv,.zip"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onOpen(file);
          event.target.value = "";
        }}
      />
    </label>
  );
}

export function DiaryUploadMeta({
  formatsId,
  status,
}: {
  formatsId: string;
  status: ReactNode;
}) {
  return (
    <>
      <div className="search-export-meta" id={formatsId}>
        <span className="import-note">
          <LockKeyhole size={14} aria-hidden="true" />
          Full 4-act recap via ZIP or diary.csv · Processed on this device
        </span>
        <span className="meta-dot" aria-hidden="true">
          ·
        </span>
        <a
          className="help"
          href="https://letterboxd.com/settings/data/"
          target="_blank"
          rel="noreferrer"
        >
          Get my export <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
      {status}
    </>
  );
}
