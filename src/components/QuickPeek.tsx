"use client";

import { ArrowRight, Search } from "lucide-react";
import type { ReactNode } from "react";

export function QuickPeek({
  disabled,
  busy,
  status,
  secondaryAction,
  exportMeta,
  onLookup,
}: {
  disabled: boolean;
  busy: boolean;
  status: ReactNode;
  secondaryAction?: ReactNode;
  exportMeta?: ReactNode;
  onLookup: (username: string) => void;
}) {
  return (
    <div className="search-box">
      <form
        className="profile-lookup"
        role="search"
        aria-label="Find a Letterboxd recap"
        onSubmit={(event) => {
          event.preventDefault();
          const username = String(
            new FormData(event.currentTarget).get("username") ?? "",
          ).trim();
          if (!disabled && username) onLookup(username);
        }}
      >
        <label htmlFor="letterboxd-username" className="sr-only">Letterboxd username</label>
        <div className="search-pill">
          <Search size={19} className="search-icon" aria-hidden="true" />
          <input
            id="letterboxd-username"
            type="search"
            name="username"
            placeholder="Search by username"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={32}
            disabled={disabled}
          />
        </div>
        <div className="search-actions">
          <button className="primary search-submit" type="submit" disabled={disabled}>
            {busy ? "Opening your recap…" : "See my recap"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          {secondaryAction}
        </div>
      </form>
      {status}
      {exportMeta}
    </div>
  );
}
