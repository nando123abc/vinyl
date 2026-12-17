import { indexLetter } from "@/lib/media";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export const letterAnchorId = (letter) => `letter-${letter === "#" ? "num" : letter}`;

/**
 * Mono A–Z jump bar. Letters with no visible items are greyed out and not links.
 * Phones: a vertical rail fixed to the right edge (like the iOS contacts index).
 */
export default function AlphaBar({ items, byTitle = false }) {
  const have = new Set(items.map((r) => indexLetter(r, byTitle)));
  const letters = have.has("#") ? ["#", ...LETTERS] : LETTERS;

  return (
    <nav
      aria-label="Jump to letter"
      className="fixed top-1/2 right-[max(2px,env(safe-area-inset-right))] z-20 -translate-y-1/2 bg-paper/85 px-0.5 py-1 md:static md:z-auto md:translate-y-0 md:bg-transparent md:px-0 md:py-0 md:pt-3"
    >
      <ul className="flex flex-col items-center font-catalog text-[9px] leading-[1.55] md:flex-row md:flex-wrap md:items-start md:gap-0.5 md:text-xs md:leading-normal">
        {letters.map((ch) => (
          <li key={ch}>
            {have.has(ch) ? (
              <a
                href={`#${letterAnchorId(ch)}`}
                className="inline-flex w-4 items-center justify-center md:h-7 md:w-[26px]"
              >
                {ch}
              </a>
            ) : (
              <span aria-hidden="true" className="inline-flex w-4 items-center justify-center text-faint md:h-7 md:w-[26px]">
                {ch}
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
