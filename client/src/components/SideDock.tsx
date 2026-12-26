import React from 'react';
import {
  BriefcaseBusiness,
  Code2,
  LayoutGrid,
  MessageCircleMore,
  Moon,
  Newspaper,
  ShieldCheck,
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
    id: 'development',
    label: 'Development',
    Icon: Code2,
    sections: [{ id: 'skills', label: 'Development skills' }],
  },
  {
    id: 'security',
    label: 'Security',
    Icon: ShieldCheck,
    sections: [{ id: 'security', label: 'Cybersecurity skills' }],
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
  'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-foreground/70 smooth-transition hover:bg-foreground/10 hover:text-foreground lg:h-11 lg:w-11';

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

/** Icon menu: a vertical dock on the left on desktop, a bottom bar on smaller screens. */
export default function SideDock({ activeGroup }: { activeGroup: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  const themeLabel = isLight ? 'Dark mode' : 'Light mode';

  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-px overflow-x-auto rounded-2xl border border-foreground/10 bg-background/80 p-1 shadow-xl shadow-black/10 backdrop-blur-xl lg:bottom-auto lg:left-6 lg:top-1/2 lg:max-w-none lg:-translate-y-1/2 lg:translate-x-0 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:p-2">
      <nav className="flex shrink-0 items-center gap-px lg:flex-col lg:gap-1.5" aria-label="Portfolio menu">
        <DockItem label="Home">
          <a href="/#home" aria-label="Home" aria-current={activeGroup === 'home' ? 'true' : undefined} className={itemClass}>
            <img
              src="/images/lidet-admassu-profile.webp"
              alt=""
              className={`h-8 w-8 rounded-lg object-cover object-[center_18%] smooth-transition lg:h-9 lg:w-9 ${
                activeGroup === 'home' ? 'ring-2 ring-accent' : ''
              }`}
            />
          </a>
        </DockItem>
        <Divider />
        {portfolioNavGroups.map(({ id, label, Icon, sections }) => {
          const isActive = activeGroup === id;

          return (
            <DockItem key={id} label={label}>
              <a
                // Contact leads with testimonials, but visitors who pick it want the form.
                href={`/#${id === 'contact' ? 'contact' : sections[0].id}`}
                aria-label={label}
                aria-current={isActive ? 'true' : undefined}
                className={`${itemClass} ${isActive ? 'bg-foreground/10 text-foreground' : ''}`}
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
        <button type="button" onClick={toggleTheme} aria-label={themeLabel} className={`${itemClass} shrink-0`}>
          {isLight ? <Moon size={20} strokeWidth={1.75} /> : <Sun size={20} strokeWidth={1.75} />}
        </button>
      </DockItem>
    </div>
  );
}
