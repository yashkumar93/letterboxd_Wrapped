"use client";

import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export function QuickPeek({
  disabled,
  busy,
  status,
  onLookup,
}: {
  disabled: boolean;
  busy: boolean;
  status: ReactNode;
  onLookup: (username: string) => void;
}) {
  return (
    <form
      className="profile-lookup"
      onSubmit={(event) => {
        event.preventDefault();
        const username = String(new FormData(event.currentTarget).get("username") ?? "").trim();
        if (!disabled && username) onLookup(username);
      }}
    >
      <label htmlFor="letterboxd-username">Letterboxd username</label>
      <div className="profile-lookup-actions">
        <input
          id="letterboxd-username"
          name="username"
          placeholder="Your username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={32}
          disabled={disabled}
          aria-describedby="profile-lookup-note"
        />
        <button className="primary" disabled={disabled}>
          {busy ? "Opening your recap" : "See my recap"}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
      <p id="profile-lookup-note">
        Uses recent public entries. Your username is sent to Credits and Letterboxd.
      </p>
      {status}
    </form>
  );
}

