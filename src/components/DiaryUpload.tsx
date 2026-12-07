"use client";

import { useId, type ReactNode } from "react";
import { ArrowUpRight, LockKeyhole, Upload } from "lucide-react";

export function DiaryUpload({
  disabled,
  busy,
  status,
  onOpen,
}: {
  disabled: boolean;
  busy: boolean;
  status: ReactNode;
  onOpen: (file: File) => void;
}) {
  const formats = useId();
  return (
    <details className="diary-upgrade">
      <summary>Want to know more about your year?</summary>
      <p>
        Upload your Letterboxd diary for a recap based on every screening in your export.
      </p>
      <div className="import-actions">
        <label
          className="upload"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (!disabled && file) onOpen(file);
          }}
        >
          <Upload size={18} aria-hidden="true" />
          {busy ? "Opening your diary" : "Upload your diary"}
          <input
            aria-label="Upload your diary"
            aria-describedby={formats}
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
        <a
          className="help"
          href="https://letterboxd.com/settings/data/"
          target="_blank"
          rel="noreferrer"
        >
          Get my export <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
      <small id={formats} className="import-note">
        <LockKeyhole size={14} aria-hidden="true" />
        ZIP or diary.csv. Processed on this device.
      </small>
      {status}
    </details>
  );
}
