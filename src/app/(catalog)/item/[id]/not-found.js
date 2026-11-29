import Link from "next/link";

export default function ItemNotFound() {
  return (
    <main>
      {/* Padding lives on the inner div: the global `main { padding… }` rule would override it. */}
      <div className="flex flex-col items-start gap-3 py-16">
        <p className="font-catalog text-xs text-muted">404</p>
        <h1 className="text-[clamp(36px,6vw,56px)] leading-[0.95] font-extrabold tracking-[-0.05em]">
          Not in the catalogue
        </h1>
        <p className="text-muted">This item doesn’t exist, or it has been removed.</p>
        <Link href="/" className="inline-flex min-h-11 items-center font-medium underline underline-offset-[5px]">
          ← Back to the catalogue
        </Link>
      </div>
    </main>
  );
}
