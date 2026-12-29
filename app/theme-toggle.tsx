"use client";

import { useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem("theme");
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/** <html data-theme> is the source of truth. The script in layout.tsx sets it first. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  // Follow the system until the visitor chooses, and choices made in other tabs.
  const sync = () =>
    applyTheme(savedTheme() ?? (systemDark().matches ? "dark" : "light"));
  const media = systemDark();
  media.addEventListener("change", sync);
  window.addEventListener("storage", sync);

  return () => {
    observer.disconnect();
    media.removeEventListener("change", sync);
    window.removeEventListener("storage", sync);
  };
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );

  // Match the browser's own toolbar to the page.
  useEffect(() => {
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue("--page")
      .trim();
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => (meta.content = color));
  }, [dark]);

  function toggle() {
    const theme = dark ? "light" : "dark";
    applyTheme(theme);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage can be blocked. The switch still works until the page reloads.
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={toggle}
      className="flex h-11 w-20 items-center rounded-full border-2 border-ink p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <span className="theme-knob flex size-8 items-center justify-center rounded-full bg-ink text-page">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="theme-sun size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="4" fill="currentColor" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="theme-moon size-5"
          fill="currentColor"
        >
          <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7Z" />
        </svg>
      </span>
    </button>
  );
}
