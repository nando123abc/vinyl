/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'coverartarchive.org' },
      { protocol: 'http',  hostname: 'coverartarchive.org' }, // if some URLs are http
      { protocol: 'https', hostname: 'archive.org' },
      { protocol: 'http',  hostname: 'archive.org' },
      { protocol: 'https', hostname: 'i.scdn.co' },
      { protocol: 'https', hostname: 'is1-ssl.mzstatic.com' },
      { protocol: 'https', hostname: 'is2-ssl.mzstatic.com' },
      { protocol: 'https', hostname: 'is3-ssl.mzstatic.com' },
      { protocol: 'https', hostname: 'is4-ssl.mzstatic.com' },
      { protocol: 'https', hostname: 'is5-ssl.mzstatic.com' },
      // Film/TV posters (TMDB) and game covers (IGDB)
      { protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' },
      { protocol: 'https', hostname: 'images.igdb.com', pathname: '/igdb/image/upload/**' },
      // Release images from Discogs
      { protocol: 'https', hostname: 'i.discogs.com' },
      // Book covers from Open Library (redirects to Internet Archive servers)
      { protocol: 'https', hostname: 'covers.openlibrary.org' },
      { protocol: 'https', hostname: '**.archive.org' },
      // Book covers from Open Library (redirects to Internet Archive servers)
      { protocol: 'https', hostname: 'covers.openlibrary.org' },
      { protocol: 'https', hostname: '**.archive.org' },
    ],
  },
};

export default nextConfig;
