import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Theme = "light" | "dark";

type ThemeOrigin = {
  clientX: number;
  clientY: number;
  currentTarget?: EventTarget | null;
};

interface ThemeContextType {
  theme: Theme;
  toggleTheme?: (origin?: ThemeOrigin) => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
}

const REVEAL_MS = 900;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyThemeClass(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

function getToggleTarget(origin?: ThemeOrigin) {
  if (origin?.currentTarget instanceof HTMLElement) {
    return origin.currentTarget;
  }

  return document.querySelector<HTMLElement>(
    'button[aria-label="Dark mode"], button[aria-label="Light mode"], button[aria-label="Switch to dark mode"], button[aria-label="Switch to light mode"]',
  );
}

function getRevealGeometry(origin?: ThemeOrigin) {
  const rect = getToggleTarget(origin)?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.ceil(
    Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 16,
  );

  return { x, y, radius };
}

function setRevealVars(x: number, y: number, radius: number) {
  const root = document.documentElement;
  root.style.setProperty("--theme-origin-x", `${x}px`);
  root.style.setProperty("--theme-origin-y", `${y}px`);
  root.style.setProperty("--theme-reveal-radius", `${radius}px`);
}

function playOverlayReveal(x: number, y: number, radius: number, coverColor: string) {
  const overlay = document.createElement("div");
  overlay.className = "theme-reveal-overlay";
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.background = coverColor;
  overlay.style.setProperty("--theme-origin-x", `${x}px`);
  overlay.style.setProperty("--theme-origin-y", `${y}px`);
  overlay.style.setProperty("--theme-reveal-radius", `${radius}px`);
  document.body.appendChild(overlay);

  const cleanup = () => overlay.remove();
  overlay.addEventListener("animationend", cleanup, { once: true });
  window.setTimeout(cleanup, REVEAL_MS + 120);
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  switchable = true,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (switchable) {
      // A new key so an earlier automatic dark choice does not override the light default.
      const stored = localStorage.getItem("theme-preference");
      if (stored === "light" || stored === "dark") {
        return stored;
      }

      return defaultTheme;
    }
    return defaultTheme;
  });
  const revealingRef = useRef(false);

  useEffect(() => {
    applyThemeClass(theme);

    if (switchable) {
      localStorage.setItem("theme-preference", theme);
    }
  }, [theme, switchable]);

  const toggleTheme = switchable
    ? (origin?: ThemeOrigin) => {
        if (revealingRef.current) return;

        const nextTheme = theme === "light" ? "dark" : "light";
        const root = document.documentElement;
        const { x, y, radius } = getRevealGeometry(origin);
        const coverColor = getComputedStyle(document.body).backgroundColor;
        setRevealVars(x, y, radius);

        const commit = () => {
          flushSync(() => setTheme(nextTheme));
          applyThemeClass(nextTheme);
        };

        if (prefersReducedMotion()) {
          commit();
          return;
        }

        const startViewTransition = (
          document as Document & {
            startViewTransition?: (update: () => void) => {
              ready: Promise<void>;
              finished: Promise<void>;
            };
          }
        ).startViewTransition;

        revealingRef.current = true;
        root.classList.add("theme-animating");
        const clearAnimation = () => {
          revealingRef.current = false;
          root.classList.remove("theme-animating");
        };

        if (typeof startViewTransition === "function") {
          const transition = startViewTransition.call(document, commit);
          transition.finished.finally(clearAnimation);
          window.setTimeout(clearAnimation, REVEAL_MS + 800);
          return;
        }

        commit();
        playOverlayReveal(x, y, radius, coverColor);
        window.setTimeout(clearAnimation, REVEAL_MS + 800);
      }
    : undefined;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, switchable }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
