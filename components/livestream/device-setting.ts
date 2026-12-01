/**
 * A small value kept on this device (the chat name, pop-ups on or off),
 * read through `useSyncExternalStore` so the server's render and the
 * browser's first one agree, and a second tab picks up a change. A private
 * window that refuses storage still keeps it for this visit.
 */
export function deviceSetting(key: string, fallback: string) {
  const listeners = new Set<() => void>();
  let thisVisit = fallback;

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    read() {
      try {
        return localStorage.getItem(key) ?? thisVisit;
      } catch {
        return thisVisit;
      }
    },
    write(value: string) {
      thisVisit = value;
      try {
        localStorage.setItem(key, value);
      } catch {
        // Kept for this visit only.
      }
      listeners.forEach((listener) => listener());
    },
  };
}

/** The name someone comments under, asked once per device. */
export const chatName = deviceSetting("livestream-chat-name", "");

/** Whether comments float over the video. Some people want the vows clear. */
export const popupsShown = deviceSetting("livestream-popups", "on");
