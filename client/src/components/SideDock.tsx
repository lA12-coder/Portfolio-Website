import React, { useEffect, useState } from 'react';
import {
  BriefcaseBusiness,
  LayoutGrid,
  MessageCircleMore,
  Moon,
  GitBranch,
  Newspaper,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useTheme } from '@/contexts/ThemeContext';

type NavGroup = {
  id: string;
  label: string;
  Icon: LucideIcon;
  /** Home page sections covered by this entry, in display order; the first is the link target. */
  sections: Array<{ id: string; label: string }>;
};

export const portfolioNavGroups: NavGroup[] = [
  {
    id: 'about',
    label: 'About',
    Icon: UserRound,
    sections: [{ id: 'about', label: 'About me' }],
  },
  {
    id: 'skills',
    label: 'Skills',
    Icon: GitBranch,
    sections: [{ id: 'skills', label: 'Skills' }],
  },
  {
    id: 'career',
    label: 'Career',
    Icon: BriefcaseBusiness,
    sections: [
      { id: 'experience', label: 'Experience' },
      { id: 'certifications', label: 'Certifications' },
      { id: 'resume', label: 'Resume' },
    ],
  },
  {
    id: 'work',
    label: 'Work',
    Icon: LayoutGrid,
    sections: [
      { id: 'projects', label: 'Projects' },
      { id: 'labs', label: 'Interactive lab' },
    ],
  },
  {
    id: 'blog',
    label: 'Blog',
    Icon: Newspaper,
    sections: [{ id: 'blog', label: 'Articles' }],
  },
  {
    id: 'contact',
    label: 'Contact',
    Icon: MessageCircleMore,
    sections: [
      { id: 'feedback', label: 'Client feedback' },
      { id: 'contact', label: 'Get in touch' },
    ],
  },
];

export function findNavGroup(sectionId: string) {
  return portfolioNavGroups.find((group) => group.sections.some((section) => section.id === sectionId));
}

const itemClass =
  'dock-tab relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-foreground/70 hover:bg-foreground/10 hover:text-foreground lg:h-11 lg:w-11';

function DockItem({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function Divider() {
  return <span className="hidden h-6 w-px shrink-0 bg-foreground/15 lg:block lg:h-px lg:w-6" aria-hidden="true" />;
}

function waveMotion(index: number, hoveredIndex: number | null, clicked: boolean, reduceMotion: boolean) {
  if (reduceMotion) {
    return { scale: 1, wave: 0, delay: 0, z: 1 };
  }

  if (clicked) {
    return { scale: 1.22, wave: 8, delay: 0, z: 4 };
  }

  if (hoveredIndex === null) {
    return { scale: 1, wave: 0, delay: 0, z: 1 };
  }

  const distance = Math.abs(index - hoveredIndex);
  const falloff = Math.max(0, 1 - distance / 3.2);
  const wave = Math.cos(distance * 0.95) * falloff * 7;
  const scale = 1 + falloff * (distance === 0 ? 0.24 : 0.16);

  return {
    scale,
    wave,
    delay: distance * 38,
    z: distance === 0 ? 3 : 2,
  };
}

/** Icon menu: a vertical dock on the left on desktop, a bottom bar on smaller screens. */
export default function SideDock({ activeGroup }: { activeGroup: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  const themeLabel = isLight ? 'Dark mode' : 'Light mode';
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [clickedId, setClickedId] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const themeIndex = portfolioNavGroups.length + 1;

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!clickedId) return;
    const timer = window.setTimeout(() => setClickedId(null), 420);
    return () => window.clearTimeout(timer);
  }, [clickedId]);

  const tabStyle = (index: number, id: string): React.CSSProperties => {
    const motion = waveMotion(index, hoveredIndex, clickedId === id, reduceMotion);
    return {
      ['--dock-scale' as string]: motion.scale,
      ['--dock-wave' as string]: motion.wave,
      ['--dock-delay' as string]: `${motion.delay}ms`,
      ['--dock-z' as string]: motion.z,
    };
  };

  const bindTab = (index: number, id: string) => ({
    style: tabStyle(index, id),
    onMouseEnter: () => setHoveredIndex(index),
    onMouseLeave: () => setHoveredIndex(null),
    onFocus: () => setHoveredIndex(index),
    onBlur: () => setHoveredIndex(null),
    onClick: () => setClickedId(id),
  });

  return (
    <div
      className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-px overflow-visible rounded-2xl border border-foreground/10 bg-background/80 p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl lg:bottom-auto lg:left-6 lg:top-1/2 lg:max-w-none lg:-translate-y-1/2 lg:translate-x-0 lg:flex-col lg:gap-1.5 lg:p-2.5"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <nav className="flex shrink-0 items-center gap-px overflow-visible lg:flex-col lg:gap-1.5" aria-label="Portfolio menu">
        <DockItem label="Home">
          <a
            href="/#home"
            aria-label="Home"
            aria-current={activeGroup === 'home' ? 'true' : undefined}
            className={itemClass}
            {...bindTab(0, 'home')}
          >
            <img
              src="/images/lidet-admassu-profile.webp"
              alt=""
              className={`h-8 w-8 rounded-lg object-cover object-[center_18%] lg:h-9 lg:w-9 ${
                activeGroup === 'home' ? 'ring-2 ring-accent' : ''
              }`}
            />
          </a>
        </DockItem>
        <Divider />
        {portfolioNavGroups.map(({ id, label, Icon, sections }, groupIndex) => {
          const isActive = activeGroup === id;
          const index = groupIndex + 1;

          return (
            <DockItem key={id} label={label}>
              <a
                // Contact leads with testimonials, but visitors who pick it want the form.
                href={`/#${id === 'contact' ? 'contact' : sections[0].id}`}
                aria-label={label}
                aria-current={isActive ? 'true' : undefined}
                className={`${itemClass} ${isActive ? 'bg-foreground/10 text-foreground' : ''}`}
                {...bindTab(index, id)}
              >
                <Icon size={20} strokeWidth={1.75} />
                {isActive && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-accent" />}
              </a>
            </DockItem>
          );
        })}
      </nav>
      <Divider />
      <DockItem label={themeLabel}>
        <button
          type="button"
          onClick={(event) => {
            setClickedId('theme');
            toggleTheme?.(event);
          }}
          aria-label={themeLabel}
          className={`${itemClass} shrink-0`}
          style={tabStyle(themeIndex, 'theme')}
          onMouseEnter={() => setHoveredIndex(themeIndex)}
          onMouseLeave={() => setHoveredIndex(null)}
          onFocus={() => setHoveredIndex(themeIndex)}
          onBlur={() => setHoveredIndex(null)}
        >
          {isLight ? <Moon size={20} strokeWidth={1.75} /> : <Sun size={20} strokeWidth={1.75} />}
        </button>
      </DockItem>
    </div>
  );
}
