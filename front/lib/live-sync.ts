"use client";

import { useEffect } from "react";

const WINDOW_EVENT = "lastcall:marketplace-sync";
const CHANNEL_NAME = "lastcall_marketplace_sync";

export function notifyMarketplaceChanged(): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new CustomEvent(WINDOW_EVENT));

  if ("BroadcastChannel" in window) {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ type: "sync", timestamp: Date.now() });
      channel.close();
    } catch {
      // Ignore environments where BroadcastChannel is restricted
    }
  }
}

export function useMarketplaceSync(onSync: () => void): void {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleEvent = () => {
      onSync();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        onSync();
      }
    };

    window.addEventListener(WINDOW_EVENT, handleEvent);
    window.addEventListener("focus", handleEvent);
    document.addEventListener("visibilitychange", handleVisibility);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.addEventListener("message", handleEvent);
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener(WINDOW_EVENT, handleEvent);
      window.removeEventListener("focus", handleEvent);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel) {
        channel.removeEventListener("message", handleEvent);
        channel.close();
      }
    };
  }, [onSync]);
}
