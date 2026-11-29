import Image from "next/image";

// Data-source credits. The TMDB logo + notice are required by TMDB's API terms;
// IGDB (Twitch) asks for attribution too.
export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t-2 border-ink pt-4 text-sm">
      <h2 className="font-catalog text-xs font-normal text-muted">Data sources</h2>
      <div className="mt-3 grid grid-cols-1 gap-6 text-[#4a463f] md:grid-cols-3 md:gap-8">
        <p>
          Music metadata and cover art from{" "}
          <a href="https://musicbrainz.org" className="underline underline-offset-4">MusicBrainz</a>,{" "}
          <a href="https://coverartarchive.org" className="underline underline-offset-4">Cover Art Archive</a>, Spotify
          and Apple Music.
        </p>
        <div className="flex flex-col items-start gap-2">
          <a href="https://www.themoviedb.org" aria-label="The Movie Database (TMDB)" className="inline-flex min-h-11 items-center">
            <Image src="/credits/tmdb.svg" alt="" width={137} height={18} unoptimized />
          </a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </div>
        <p>
          Game data from{" "}
          <a href="https://www.igdb.com" className="underline underline-offset-4">IGDB.com</a>, a Twitch service.
        </p>
      </div>
    </footer>
  );
}
