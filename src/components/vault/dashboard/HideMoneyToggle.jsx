"use client";
import { useState } from "react";

const HIDE_MONEY_COOKIE = "vault_hide_money"; // read by the dashboard page
const TARGET_ID = "vault-dashboard";

/**
 * Eye button that masks every `.money` figure on the dashboard as "$•••" (for screenshots).
 * The choice is kept in a cookie so the server renders it hidden on the next visit (no flash).
 */
export default function HideMoneyToggle({ initialHidden = false }) {
  const [hidden, setHidden] = useState(initialHidden);

  const toggle = () => {
    const next = !hidden;
    setHidden(next);
    document.getElementById(TARGET_ID)?.classList.toggle("money-hidden", next);
    document.cookie = `${HIDE_MONEY_COOKIE}=${next ? "1" : ""}; path=/; max-age=${next ? 60 * 60 * 24 * 365 : 0}; samesite=lax`;
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={hidden ? "Show amounts" : "Hide amounts"}
      title={hidden ? "Show amounts" : "Hide amounts (for screenshots)"}
      className="inline-flex min-h-11 items-center gap-2 font-catalog text-xs text-ink hover:text-signal md:min-h-8"
    >
      {hidden ? (
        // eye-off
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 3l18 18" />
          <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2.5 12S6 19 12 19a9.9 9.9 0 0 0 5.4-1.6" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </svg>
      ) : (
        // eye
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
      <span>{hidden ? "Amounts hidden" : "Hide amounts"}</span>
    </button>
  );
}
