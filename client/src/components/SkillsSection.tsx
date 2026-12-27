import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, GitBranch, ShieldCheck } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { getSkillIcon, preloadSkillIcons } from '@/lib/skillIcons';
import SectionHeading from '@/components/SectionHeading';

const developmentCategories = ['Frontend', 'Backend', 'Database', 'Language', 'Tools', 'AI/ML'] as const;
const securityCategories = ['CyberSecurity'] as const;

type SkillCategory = (typeof developmentCategories)[number] | (typeof securityCategories)[number];
type SkillItem = {
  name: string;
  category?: string | null;
};

const skillCategoryLabels: Record<SkillCategory, string> = {
  Frontend: 'Frontend',
  Backend: 'Backend',
  Database: 'Database',
  Language: 'Languages',
  Tools: 'Tools',
  'AI/ML': 'AI/ML',
  CyberSecurity: 'Focus areas',
};

const fallbackSkills: SkillItem[] = [
  { name: 'HTML/CSS', category: 'Frontend' },
  { name: 'React', category: 'Frontend' },
  { name: 'Next.js', category: 'Frontend' },
  { name: 'Tailwind CSS', category: 'Frontend' },
  { name: 'TypeScript', category: 'Frontend' },
  { name: 'Django', category: 'Backend' },
  { name: 'Node.js', category: 'Backend' },
  { name: 'Go', category: 'Backend' },
  { name: 'REST APIs', category: 'Backend' },
  { name: 'PostgreSQL', category: 'Database' },
  { name: 'MongoDB', category: 'Database' },
  { name: 'JavaScript', category: 'Language' },
  { name: 'Python', category: 'Language' },
  { name: 'Java', category: 'Language' },
  { name: 'C++', category: 'Language' },
  { name: 'Docker', category: 'Tools' },
  { name: 'Kubernetes', category: 'Tools' },
  { name: 'Git & Version Control', category: 'Tools' },
  { name: 'AWS', category: 'Tools' },
  { name: 'Figma', category: 'Tools' },
  { name: 'AI/ML', category: 'AI/ML' },
  { name: 'LLM & RAG Integration', category: 'AI/ML' },
  { name: 'Web Security', category: 'CyberSecurity' },
  { name: 'Secure Authentication', category: 'CyberSecurity' },
  { name: 'Web Application Testing', category: 'CyberSecurity' },
  { name: 'API Security', category: 'CyberSecurity' },
  { name: 'Network Penetration Testing', category: 'CyberSecurity' },
];

function normalizeSkillCategory(skill: SkillItem): SkillCategory {
  const category = skill.category?.trim().toLowerCase();
  const name = skill.name.toLowerCase();

  if (category === 'frontend') return 'Frontend';
  if (category === 'backend') return 'Backend';
  if (category === 'database' || category === 'databases') return 'Database';
  if (category === 'language' || category === 'languages') return 'Language';
  if (category === 'tools' || category === 'tooling') return 'Tools';
  if (category === 'ai/ml' || category === 'ai' || category === 'machine learning') return 'AI/ML';
  if (category === 'cybersecurity' || category === 'security' || category === 'cyber security') return 'CyberSecurity';

  if (/(security|auth|cyber|encryption|penetration)/.test(name)) return 'CyberSecurity';
  if (/(react|html|css|tailwind|frontend|ui|figma)/.test(name)) return 'Frontend';
  if (/(django|node|express|api|backend|server)/.test(name)) return 'Backend';
  if (/(sql|postgres|mysql|mongo|database|supabase|nosql)/.test(name)) return 'Database';
  if (/(javascript|typescript|python|java|go|c\+\+|language)/.test(name)) return 'Language';
  if (/(ai|ml|llm|rag|embedding|machine learning|model)/.test(name)) return 'AI/ML';

  return 'Tools';
}

function splitCombinedSkills(skill: SkillItem): SkillItem[] {
  return /^html\s*(\/|&|and)\s*css$/i.test(skill.name.trim())
    ? [{ ...skill, name: 'HTML' }, { ...skill, name: 'CSS' }]
    : [skill];
}

function groupSkills(categories: readonly SkillCategory[], skills: SkillItem[]) {
  return categories
    .map((category) => ({
      category,
      label: skillCategoryLabels[category],
      skills: skills.filter((skill) => normalizeSkillCategory(skill) === category).flatMap(splitCombinedSkills),
    }))
    .filter((group) => group.skills.length > 0);
}

function TreeOrb({
  delay = '0s',
  duration = '4.4s',
  reverse = false,
  size = 'md',
  edge = 'center',
}: {
  delay?: string;
  duration?: string;
  reverse?: boolean;
  size?: 'sm' | 'md';
  edge?: 'center' | 'start';
}) {
  return (
    <span
      aria-hidden="true"
      className={`skill-tree-orb ${size === 'sm' ? 'skill-tree-orb-sm' : ''} ${
        edge === 'start' ? 'skill-tree-orb-start' : ''
      } ${reverse ? 'skill-tree-orb-reverse' : ''}`}
      style={{ animationDelay: delay, animationDuration: duration }}
    />
  );
}

function SkillGlyph({ name }: { name: string }) {
  const icon = getSkillIcon(name);

  if (icon.kind === 'image') {
    return (
      <span
        aria-hidden="true"
        className="block h-5 w-5"
        style={{
          backgroundColor: icon.color,
          maskImage: `url(${icon.src})`,
          WebkitMaskImage: `url(${icon.src})`,
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
        }}
      />
    );
  }

  const { Icon, color } = icon;
  return <Icon size={18} style={{ color }} aria-hidden="true" />;
}

function SkillLeaf({ name, index, visible }: { name: string; index: number; visible: boolean }) {
  return (
    <li
      className={`skill-tree-leaf group relative flex items-center gap-2 rounded-full border border-foreground/10 bg-background/80 px-2.5 py-1.5 text-sm text-foreground/90 shadow-sm shadow-black/5 backdrop-blur-sm transition duration-500 hover:-translate-y-0.5 hover:border-accent/45 hover:bg-background motion-reduce:transform-none motion-reduce:transition-none ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
      }`}
      style={{ transitionDelay: visible ? `${220 + index * 40}ms` : '0ms' }}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/[0.05] transition duration-300 group-hover:bg-accent/10 motion-reduce:transition-none">
        <SkillGlyph name={name} />
      </span>
      <span>{name}</span>
    </li>
  );
}

function CategoryNode({
  label,
  skills,
  index,
  visible,
}: {
  label: string;
  skills: SkillItem[];
  index: number;
  visible: boolean;
}) {
  return (
    <div
      className={`skill-tree-category relative pl-8 transition duration-500 motion-reduce:transform-none motion-reduce:transition-none ${
        visible ? 'translate-x-0 opacity-100' : 'translate-x-3 opacity-0'
      }`}
      style={{ transitionDelay: visible ? `${140 + index * 90}ms` : '0ms' }}
    >
      <span
        className={`absolute left-0 top-[0.95rem] h-px origin-left bg-foreground/40 transition duration-500 motion-reduce:transition-none ${
          visible ? 'w-7 scale-x-100' : 'w-7 scale-x-0'
        }`}
        aria-hidden="true"
      />
      <span
        className={`absolute left-[1.7rem] top-[0.7rem] h-2 w-2 rounded-full border border-accent/50 bg-background transition duration-500 motion-reduce:transition-none ${
          visible ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        }`}
        aria-hidden="true"
      />
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </div>
      <ul className="relative ml-3 flex flex-wrap gap-2 border-l border-foreground/20 pl-4">
        {visible && (
          <TreeOrb delay={`${0.4 + index * 0.35}s`} duration={`${3.8 + index * 0.25}s`} reverse={index % 2 === 1} size="sm" edge="start" />
        )}
        {skills.map((skill, skillIndex) => (
          <SkillLeaf key={skill.name} name={skill.name} index={index * 4 + skillIndex} visible={visible} />
        ))}
      </ul>
    </div>
  );
}

function SkillBranch({
  title,
  icon: Icon,
  groups,
  visible,
  delayMs,
}: {
  title: string;
  icon: typeof Code2;
  groups: ReturnType<typeof groupSkills>;
  visible: boolean;
  delayMs: number;
}) {
  if (groups.length === 0) return null;

  return (
    <div
      className={`relative transition duration-700 motion-reduce:transform-none motion-reduce:transition-none ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      }`}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
    >
      <div className="mb-2 flex items-center gap-3 lg:justify-center">
        <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-foreground/10 bg-background text-accent shadow-sm">
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
      </div>

      <div className="relative mb-6 hidden h-8 lg:block" aria-hidden="true">
        <span
          className={`absolute left-1/2 top-0 h-4 w-px origin-top -translate-x-1/2 bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
            visible ? 'scale-y-100' : 'scale-y-0'
          }`}
        />
        <span
          className={`absolute left-0 top-4 h-px origin-right bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
            visible ? 'right-1/2 scale-x-100' : 'right-1/2 scale-x-0'
          }`}
        />
        <span className="absolute left-0 top-4 h-4 w-3 -translate-x-1/2">
          <span
            className={`absolute left-1/2 top-0 h-4 w-px origin-top -translate-x-1/2 bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
              visible ? 'scale-y-100' : 'scale-y-0'
            }`}
          />
          {visible && <TreeOrb delay="0.8s" duration="2.6s" reverse size="sm" />}
        </span>
      </div>

      <div className="relative space-y-8 border-l border-foreground/30 pl-1">
        {visible && (
          <>
            <TreeOrb delay="0.15s" duration="5.6s" edge="start" />
            <TreeOrb delay="1.8s" duration="6.4s" reverse size="sm" edge="start" />
          </>
        )}
        {groups.map((group, index) => (
          <CategoryNode
            key={group.category}
            label={group.label}
            skills={group.skills}
            index={index}
            visible={visible}
          />
        ))}
      </div>
    </div>
  );
}

function useSkills() {
  const { data: dbSkills } = trpc.portfolio.getSkills.useQuery();

  useEffect(() => {
    preloadSkillIcons();
  }, []);

  const skills = dbSkills && dbSkills.length > 0 ? dbSkills : fallbackSkills;
  const securitySkills = skills.filter((skill) => normalizeSkillCategory(skill) === 'CyberSecurity');

  return securitySkills.length > 0
    ? skills
    : [...skills, ...fallbackSkills.filter((skill) => skill.category === 'CyberSecurity')];
}

export default function SkillsSection() {
  const skills = useSkills();
  const treeRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  const developmentGroups = useMemo(() => groupSkills(developmentCategories, skills), [skills]);
  const securityGroups = useMemo(() => groupSkills(securityCategories, skills), [skills]);

  useEffect(() => {
    const node = treeRef.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="skills" className="portfolio-section">
      <span id="security" className="sr-only">
        Cybersecurity skills
      </span>
      <div className="space-y-12">
        <SectionHeading title="Skills.">
          A single map of the development and cybersecurity skills I use to design, ship, and protect software.
        </SectionHeading>

        {developmentGroups.length === 0 && securityGroups.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground">
            No skills yet.
          </div>
        ) : (
          <div
            ref={treeRef}
            className="relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-background/55 p-6 shadow-[0_30px_80px_-48px_rgba(0,0,0,0.45)] backdrop-blur-md md:p-10"
          >
            <div
              className="pointer-events-none absolute inset-x-10 top-24 h-40 rounded-full bg-accent/10 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative mb-2 flex flex-col items-center">
              <div
                className={`relative z-10 flex items-center gap-2 rounded-full border border-accent/35 bg-accent/10 px-4 py-2 text-sm font-semibold tracking-wide text-foreground shadow-[0_0_24px_-12px_oklch(0.78_0.14_70)] transition duration-500 motion-reduce:transition-none ${
                  visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
                }`}
              >
                <GitBranch size={16} className="text-accent" />
                Skills
              </div>
              <span className="relative flex h-8 w-3 justify-center" aria-hidden="true">
                <span
                  className={`h-8 w-px origin-top bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                    visible ? 'scale-y-100' : 'scale-y-0'
                  }`}
                />
                {visible && <TreeOrb delay="0s" duration="2.4s" />}
              </span>

              <div className="relative h-8 w-full lg:hidden" aria-hidden="true">
                <span
                  className={`absolute left-0 right-1/2 top-0 h-px origin-right bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                    visible ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
                <span className="absolute left-0 top-0 h-8 w-3 -translate-x-1/2">
                  <span
                    className={`absolute left-1/2 top-0 h-8 w-px origin-top -translate-x-1/2 bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                      visible ? 'scale-y-100' : 'scale-y-0'
                    }`}
                  />
                  {visible && <TreeOrb delay="0.4s" duration="2.8s" reverse size="sm" />}
                </span>
              </div>

              <div className="relative hidden h-8 w-full lg:block" aria-hidden="true">
                <span
                  className={`absolute top-0 h-px origin-center bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                    visible ? 'scale-x-100' : 'scale-x-0'
                  }`}
                  style={{ left: 'calc((100% - 3rem) / 4)', right: 'calc((100% - 3rem) / 4)' }}
                />
                <span
                  className="absolute top-0 h-8 w-3 -translate-x-1/2"
                  style={{ left: 'calc((100% - 3rem) / 4)' }}
                >
                  <span
                    className={`absolute left-1/2 top-0 h-8 w-px origin-top -translate-x-1/2 bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                      visible ? 'scale-y-100' : 'scale-y-0'
                    }`}
                  />
                  {visible && <TreeOrb delay="0.5s" duration="2.8s" />}
                </span>
                <span
                  className="absolute top-0 h-8 w-3 translate-x-1/2"
                  style={{ right: 'calc((100% - 3rem) / 4)' }}
                >
                  <span
                    className={`absolute left-1/2 top-0 h-8 w-px origin-top -translate-x-1/2 bg-foreground/40 transition duration-700 motion-reduce:transition-none ${
                      visible ? 'scale-y-100' : 'scale-y-0'
                    }`}
                  />
                  {visible && <TreeOrb delay="1.1s" duration="3.1s" reverse />}
                </span>
              </div>
            </div>

            <div className="relative grid gap-0 lg:grid-cols-2 lg:gap-12">
              <SkillBranch
                title="Development"
                icon={Code2}
                groups={developmentGroups}
                visible={visible}
                delayMs={90}
              />
              <div id="security-branch" className="relative pt-10 lg:pt-0">
                <span className="absolute left-0 top-0 h-10 w-3 -translate-x-1/2 lg:hidden" aria-hidden="true">
                  <span
                    className={`absolute left-1/2 top-0 h-10 w-px -translate-x-1/2 bg-foreground/35 ${
                      visible ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  {visible && <TreeOrb delay="1.4s" duration="3.2s" size="sm" />}
                </span>
                <SkillBranch
                  title="Cybersecurity"
                  icon={ShieldCheck}
                  groups={securityGroups}
                  visible={visible}
                  delayMs={180}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
