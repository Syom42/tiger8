import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Android's hardware Back button closes the app when the WebView has no history.
 * Close the open sheet first, then return to the home screen, and only then background the app.
 */
export function useAndroidBackButton(onBack: () => boolean) {
  const handler = useRef(onBack);
  handler.current = onBack;

  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;
    let removed = false;
    let remove: (() => void) | undefined;

    void import("@capacitor/app").then(({ App }) =>
      App.addListener("backButton", () => {
        const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
        if (dialog) {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          return;
        }
        if (!handler.current()) void App.minimizeApp();
      }).then(handle => {
        if (removed) void handle.remove();
        else remove = () => void handle.remove();
      }));

    return () => {
      removed = true;
      remove?.();
    };
  }, []);
}
