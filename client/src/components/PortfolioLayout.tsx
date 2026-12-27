import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import type { VisualMode, WeatherMood } from '@/components/ThreeMesh';
import SideDock, { findNavGroup } from '@/components/SideDock';

interface PortfolioLayoutProps {
  children: React.ReactNode;
}

const ThreeMesh = React.lazy(() => import('@/components/ThreeMesh'));

/** Look of the 3D background while each menu group is on screen. */
const groupVisuals: Record<string, { mode: VisualMode; color: string }> = {
  home: { mode: 'origin', color: '#fb923c' },
  about: { mode: 'craft', color: '#f472b6' },
  development: { mode: 'systems', color: '#22d3ee' },
  security: { mode: 'ai', color: '#a78bfa' },
  career: { mode: 'ai', color: '#a78bfa' },
  work: { mode: 'systems', color: '#22d3ee' },
  blog: { mode: 'origin', color: '#fb923c' },
  contact: { mode: 'contact', color: '#34d399' },
};

export default function PortfolioLayout({ children }: PortfolioLayoutProps) {
  const [location] = useLocation();
  const contentRef = useRef<HTMLElement>(null);
  const [webglEnabled, setWebglEnabled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [weatherMood] = useState<WeatherMood>(() => {
    const hour = new Date().getHours();
    return hour < 6 || hour >= 19 ? 'night' : 'sunny';
  });
  const activeGroup = findNavGroup(activeSection)?.id ?? 'home';
  const visual = groupVisuals[activeGroup] ?? groupVisuals.home;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    const enable = () => {
      if (!cancelled) setWebglEnabled(true);
    };

    const canIdle = typeof window.requestIdleCallback === 'function';
    const idleId = canIdle
      ? window.requestIdleCallback(enable, { timeout: 1200 })
      : window.setTimeout(enable, 300);

    return () => {
      cancelled = true;
      if (canIdle) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
    };
  }, []);

  useEffect(() => {
    setActiveSection(location === '/' ? 'home' : location.split('/')[1]);

    let frame: number | null = null;
    let last = { top: window.scrollY, time: performance.now() };

    const update = () => {
      frame = null;
      const top = window.scrollY;
      const now = performance.now();
      const velocity = (top - last.top) / Math.max(now - last.time, 16);
      last = { top, time: now };
      window.dispatchEvent(new CustomEvent('portfolio-scroll-velocity', { detail: { velocity } }));

      const sections = Array.from(contentRef.current?.querySelectorAll<HTMLElement>('section[id]') ?? []);
      if (sections.length === 0) return;

      const line = window.innerHeight * 0.42;
      // The last section can end above the line once the page is fully scrolled.
      const atBottom = top > 0 && top + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = atBottom
        ? sections[sections.length - 1]
        : sections.find((section) => {
            const rect = section.getBoundingClientRect();
            return rect.top <= line && rect.bottom > line;
          });
      if (current) setActiveSection(current.id);
    };

    const handleScroll = () => {
      frame ??= window.requestAnimationFrame(update);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [location]);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-background text-foreground">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
      >
        Skip to content
      </a>

      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh" aria-hidden="true">
        {webglEnabled && (
          <Suspense fallback={null}>
            <ThreeMesh weatherMood={weatherMood} visualMode={visual.mode} accentColor={visual.color} />
          </Suspense>
        )}
        {/* Dims the 3D scene behind text-heavy sections; the hero shows it almost in full. */}
        <div
          className={`absolute inset-0 bg-background transition-opacity duration-700 ${
            activeGroup === 'home' ? 'opacity-25' : 'opacity-80'
          }`}
        />
      </div>

      <SideDock activeGroup={activeGroup} />

      <main ref={contentRef} id="content" className="pb-28 lg:px-16 lg:pb-0">
        {children}
      </main>
    </div>
  );
}
