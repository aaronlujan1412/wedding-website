import { connection } from "next/server";

import { readLivestream } from "@/app/actions/livestream";
import { readChat } from "@/app/actions/livestream-chat";
import { LivestreamView } from "@/components/livestream/LivestreamView";

/**
 * The ceremony, for everyone who couldn't make the canyon. Open to anyone
 * with the link: the people it's for are on a tablet that has never seen
 * this site, so a guest-session gate would lock out exactly them.
 *
 * Renders per request (it asks Mux, and reads the helpers' cookie to show
 * rehearsals to the people running them); `LivestreamView` keeps asking.
 */
export default async function LivestreamPage() {
  // Said up front, so the build never prerenders it and Next's own
  // "this reads cookies" signal never lands in readLivestream's catch.
  await connection();
  const [stream, chat] = await Promise.all([readLivestream(), readChat()]);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 pt-40 pb-24">
      <header className="mb-10 text-center md:mb-12">
        <p className="font-raleway text-xs uppercase tracking-[0.3em] text-primary">
          Livestream
        </p>
        <h1 className="mt-3 font-corinthia text-7xl text-pop md:text-8xl">
          Watch With Us
        </h1>
        <p className="mx-auto mt-4 max-w-xl font-garamond text-xl italic text-muted-foreground md:text-2xl">
          For everyone celebrating from afar.
        </p>
      </header>
      <LivestreamView initial={stream.data} initialChat={chat.data} />
    </main>
  );
}
