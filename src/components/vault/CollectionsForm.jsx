"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCollections } from "@/app/admin-actions";
import { CATEGORIES } from "@/lib/media";

const OPTIONS = CATEGORIES.map(({ id, label, note }) => ({ id, label, note }));

/** Pick which collections appear across the catalogue, dashboard, Add and Manage. */
export default function CollectionsForm({ initial = ["music", "video", "game", "print"], next = "", submitLabel = "Save" }) {
  const router = useRouter();
  const [selected, setSelected] = useState(initial);
  const [message, setMessage] = useState(null);
  const [pending, startTransition] = useTransition();
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const submit = (e) => {
    e.preventDefault();
    if (!selected.length) {
      setMessage({ error: true, text: "Pick at least one collection." });
      return;
    }
    startTransition(async () => {
      const res = await saveCollections(selected);
      if (!res.ok) {
        setMessage({ error: true, text: res.error });
        return;
      }
      if (next) router.push(next);
      else setMessage({ error: false, text: "Saved." });
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <legend className="sr-only">Collections</legend>
        {OPTIONS.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o.id)}
              className={`flex min-h-28 flex-col justify-between gap-3 border-2 p-4 text-left sm:min-h-32 sm:p-5 ${
                on ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink"
              }`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-[30px] leading-[0.95] font-extrabold tracking-[-0.05em] sm:text-[40px]">{o.label}</span>
                <span aria-hidden="true" className="font-catalog text-xs">
                  {on ? "✓ On" : "Off"}
                </span>
              </span>
              <span className={`font-catalog text-xs ${on ? "text-rule" : "text-muted"}`}>{o.note}</span>
            </button>
          );
        })}
      </fieldset>
      <p className="font-catalog text-[11px] text-muted">
        Turning a collection off only hides it. Nothing is deleted, and exports still include everything.
      </p>
      {message ? (
        <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-signal" : ""}`}>
          {message.text}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full bg-ink px-[22px] font-semibold text-paper hover:bg-signal disabled:opacity-60 sm:w-auto sm:self-start"
      >
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
