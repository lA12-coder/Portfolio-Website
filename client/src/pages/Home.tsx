import React, { Suspense, lazy, useEffect } from 'react';
import PortfolioLayout from '@/components/PortfolioLayout';
import { portfolioNavGroups } from '@/components/SideDock';
import HeroSection from '@/components/HeroSection';
import AboutSection from '@/components/AboutSection';
import SkillsSection, { SecuritySkillsSection } from '@/components/SkillsSection';
import ExperienceSection from '@/components/ExperienceSection';
import PortfolioSection from '@/components/PortfolioSection';
import CertificationsSection from '@/components/CertificationsSection';
import ResumeSection from '@/components/ResumeSection';
import TestimonialsSection from '@/components/TestimonialsSection';
import BlogSection from '@/components/BlogSection';
import ContactSection from '@/components/ContactSection';

const InteractiveFeaturesSection = lazy(() => import('@/components/InteractiveFeaturesSection'));

// Carries the section id so #labs links work before the chunk has loaded.
const labFallback = (
  <section id="labs" className="portfolio-section">
    <div className="h-[60rem] animate-pulse rounded-lg border border-white/10 bg-white/5" />
  </section>
);

/**
 * Browsers resolve the URL hash before React has rendered, so arriving at
 * /#projects from another page needs a manual scroll. Data and lazy sections
 * can still change the height above the target, so stay aligned to it briefly,
 * giving up as soon as the visitor interacts.
 */
function useInitialHashScroll() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    const content = target?.parentElement;
    if (!content) return;

    const align = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    const observer = new ResizeObserver(align);
    Array.from(content.children).forEach((child) => observer.observe(child));
    align();

    const interactions = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      interactions.forEach((name) => window.removeEventListener(name, stop));
    };
    const timer = window.setTimeout(stop, 3000);
    interactions.forEach((name) => window.addEventListener(name, stop, { passive: true }));

    return stop;
  }, []);
}

function Footer() {
  return (
    <footer className="portfolio-section !py-12">
      <div className="flex flex-col gap-10 border-t border-foreground/10 pt-10 md:flex-row md:justify-between">
        <div className="space-y-1 text-sm text-muted-foreground">
          <p className="mb-2 text-lg font-semibold text-foreground">Lidet Admassu</p>
          <p>Addis Ababa, Ethiopia</p>
          <p>+251-931460438</p>
          <p>lidetadmassu217@outlook.com</p>
        </div>

        <nav className="grid grid-cols-2 gap-8 sm:grid-cols-4" aria-label="All sections">
          {portfolioNavGroups.map((group) => (
            <div key={group.id}>
              <p className="mb-2 text-sm font-semibold text-foreground">{group.label}</p>
              <ul className="space-y-1.5">
                {group.sections.map((section) => (
                  <li key={section.id}>
                    <a href={`/#${section.id}`} className="text-sm text-muted-foreground smooth-transition hover:text-foreground">
                      {section.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <p className="mt-10 text-xs text-muted-foreground">
        © {new Date().getFullYear()} Lidet Admassu. All rights reserved.
      </p>
    </footer>
  );
}

export default function Home() {
  useInitialHashScroll();

  return (
    <PortfolioLayout>
      {/* Sections stay in the order of the menu groups in SideDock. */}
      <HeroSection />
      <AboutSection />
      <SkillsSection />
      <SecuritySkillsSection />
      <ExperienceSection />
      <CertificationsSection />
      <ResumeSection />
      <PortfolioSection />
      <Suspense fallback={labFallback}>
        <InteractiveFeaturesSection />
      </Suspense>
      <BlogSection />
      <TestimonialsSection />
      <ContactSection />
      <Footer />
    </PortfolioLayout>
  );
}
