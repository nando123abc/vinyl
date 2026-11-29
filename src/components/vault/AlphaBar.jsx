import { indexLetter } from "@/lib/media";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export const letterAnchorId = (letter) => `letter-${letter === "#" ? "num" : letter}`;

/** Mono A–Z jump bar. Letters with no visible items are greyed out and not links. */
export default function AlphaBar({ items }) {
  const have = new Set(items.map(indexLetter));
  const letters = have.has("#") ? ["#", ...LETTERS] : LETTERS;

  return (
    <nav aria-label="Jump to letter" className="-mx-4 overflow-x-auto px-4 pt-3 md:mx-0 md:px-0">
      <ul className="flex gap-0.5 font-catalog text-xs md:flex-wrap">
        {letters.map((ch) => (
          <li key={ch}>
            {have.has(ch) ? (
              <a
                href={`#${letterAnchorId(ch)}`}
                className="inline-flex h-11 w-[26px] items-center justify-center md:h-7"
              >
                {ch}
              </a>
            ) : (
              <span aria-hidden="true" className="inline-flex h-11 w-[26px] items-center justify-center text-faint md:h-7">
                {ch}
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
