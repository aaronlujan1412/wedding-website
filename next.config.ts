import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No image optimizer: every <Image> is served as the file it points at.
  // Vercel's optimizer counts each new source × width × format against a
  // monthly allowance, and 300+ guest photos used up Hobby's within a week of
  // the wedding. After that every image on the site, our own included, 402'd.
  // So files are sized before they're served instead: guest photos are
  // resized in the browser on upload (plus a thumbnail for the grid), and
  // public/media is kept web-sized and EXIF-free by hand. The optimizer
  // stripped EXIF too, and five of those photos carried GPS coordinates.
  images: { unoptimized: true },
  // The party games (`lib/party-games.ts`) are single-file pages in public/.
  // Next serves a public file only at its exact path, so the bare URL is
  // pointed at index.html. They stay at the root on purpose: the pages link
  // `../games/shim.js` and `../api/`, which resolve the same from `/bride-quest`
  // and `/bride-quest/` only because `..` can't climb above the root.
  async rewrites() {
    return [
      { source: "/aaronpardy", destination: "/aaronpardy/index.html" },
      { source: "/bride-quest", destination: "/bride-quest/index.html" },
      // OAuth discovery for the honeymoon connector (`app/api/mcp`). The
      // well-known paths are fixed by RFC 8414 and RFC 9728; the handlers live
      // under app/api so no route has to sit in a dot-folder. The `:path*`
      // forms are the path-suffixed lookups clients try first.
      {
        source: "/.well-known/oauth-authorization-server/:path*",
        destination: "/api/oauth/metadata",
      },
      {
        source: "/.well-known/oauth-protected-resource/:path*",
        destination: "/api/oauth/resource",
      },
    ];
  },
  async headers() {
    const gamePage = [
      // The first visit carries ?key= until the shim strips it.
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      // Unlisted: reached by a link someone was sent, never by a search.
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ];
    return [
      { source: "/:game(aaronpardy|bride-quest)", headers: gamePage },
      { source: "/:game(aaronpardy|bride-quest)/index.html", headers: gamePage },
    ];
  },
  experimental: {
    serverActions: {
      // Photo uploads go through a server action, whose default body cap is
      // 1 MB. The browser resizes to roughly 500 KB first, so this is headroom
      // for the occasional photo that resists compression — not the target.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
