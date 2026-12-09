"use client";

import { useState } from "react";
import { AmbientSectionParticles } from "./Particles";

type Capsule = { version: 1; unlock: string; goal: string };

function parseCapsule(raw: string): Capsule {
  const value = JSON.parse(raw);
  if (
    value?.version !== 1 ||
    typeof value.goal !== "string" ||
    value.goal.length < 1 ||
    value.goal.length > 1200 ||
    typeof value.unlock !== "string" ||
    !/^\d{4}-12-01$/.test(value.unlock) ||
    !Number.isFinite(Date.parse(value.unlock))
  ) {
    throw new Error("Choose a valid Letterboxd Wrapped time capsule.");
  }
  return value;
}

export function TimeCapsule() {
  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [status, setStatus] = useState("");
  const [opened, setOpened] = useState(false);
  return (
    <details className="ambient-section">
      <AmbientSectionParticles variant="compact" seed="time-capsule" />
      <summary>Time Capsule</summary>
      <p>
        Save a prediction for next December. The capsule is a local file and
        uses your device’s date to reveal it in the app.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const goal = String(
            new FormData(event.currentTarget).get("prediction"),
          ).trim();
          if (!goal) return;
          const value: Capsule = {
            version: 1,
            unlock: new Date().getFullYear() + 1 + "-12-01",
            goal,
          };
          const url = URL.createObjectURL(
            new Blob([JSON.stringify(value)], { type: "application/json" }),
          );
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = "letterboxd-wrapped-time-capsule.json";
          anchor.click();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          setStatus("Saved. Opens on " + value.unlock + ".");
          event.currentTarget.reset();
        }}
      >
        <label>
          Your cinema prediction
          <textarea name="prediction" required maxLength={1200} rows={3} />
        </label>
        <button>Seal and download</button>
      </form>
      <label>
        Load a capsule
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setOpened(false);
            try {
              if (file.size > 10000)
                throw new Error("Capsule file is too large.");
              const value = parseCapsule(await file.text());
              setCapsule(value);
              setStatus("Capsule loaded. Opens on " + value.unlock + ".");
            } catch {
              setCapsule(null);
              setStatus("Choose a valid Letterboxd Wrapped time capsule.");
            }
          }}
        />
      </label>
      {capsule && (
        <button
          onClick={() => {
            const today = new Date();
            const unlock = new Date(Number(capsule.unlock.slice(0, 4)), 11, 1);
            if (today < unlock)
              setStatus("Still sealed until " + capsule.unlock + ".");
            else {
              setOpened(true);
              setStatus("Capsule unlocked.");
            }
          }}
        >
          Open capsule
        </button>
      )}
      {opened && capsule && <blockquote>{capsule.goal}</blockquote>}
      <p role="status">{status}</p>
    </details>
  );
}
