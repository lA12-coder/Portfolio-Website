import React from 'react';
import { trpc } from '@/lib/trpc';
import { getSkillIcon } from '@/lib/skillIcons';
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

// "HTML/CSS" is stored as one skill but has two logos.
function splitCombinedSkills(skill: SkillItem): SkillItem[] {
  return /^html\s*(\/|&|and)\s*css$/i.test(skill.name.trim())
    ? [{ ...skill, name: 'HTML' }, { ...skill, name: 'CSS' }]
    : [skill];
}

function SkillGlyph({ name }: { name: string }) {
  const icon = getSkillIcon(name);

  if (icon.kind === 'image') {
    return (
      <span
        aria-hidden="true"
        className="block h-8 w-8"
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
  return <Icon size={32} style={{ color }} aria-hidden="true" />;
}

function SkillIcon({ name }: { name: string }) {
  return (
    <li className="group relative flex flex-col items-center gap-1.5">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5 smooth-transition group-hover:-translate-y-1 group-hover:border-accent/50 motion-reduce:transform-none">
        <SkillGlyph name={name} />
      </div>
      {/* Tooltip with a mouse; always-visible caption on touch screens, which cannot hover. */}
      <span className="pointer-events-none absolute -top-9 z-10 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:static pointer-coarse:w-16 pointer-coarse:whitespace-normal pointer-coarse:bg-transparent pointer-coarse:p-0 pointer-coarse:text-center pointer-coarse:text-[11px] pointer-coarse:leading-tight pointer-coarse:text-muted-foreground pointer-coarse:opacity-100">
        {name}
      </span>
    </li>
  );
}

function useSkills() {
  const { data: dbSkills, isLoading } = trpc.portfolio.getSkills.useQuery();
  return {
    skills: dbSkills && dbSkills.length > 0 ? dbSkills : fallbackSkills,
    isLoading,
  };
}

function SkillGroups({ categories, skills }: { categories: readonly SkillCategory[]; skills: SkillItem[] }) {
  const groupedSkills = categories
    .map((category) => ({
      category,
      skills: skills.filter((skill) => normalizeSkillCategory(skill) === category).flatMap(splitCombinedSkills),
    }))
    .filter((group) => group.skills.length > 0);

  if (groupedSkills.length === 0) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground">
        No skills yet.
      </div>
    );
  }

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      {groupedSkills.map((group) => (
        <div key={group.category} className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {skillCategoryLabels[group.category]}
          </h3>
          <ul className="flex flex-wrap gap-4">
            {group.skills.map((skill) => (
              <SkillIcon key={skill.name} name={skill.name} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SkillsLoading() {
  return (
    <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="h-16 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
      ))}
    </div>
  );
}

export default function SkillsSection() {
  const { skills, isLoading } = useSkills();

  return (
    <section id="skills" className="portfolio-section">
      <div className="space-y-16">
        <SectionHeading title="Development" muted="skills.">
          The languages, frameworks, and tools I use to design, build, and ship web applications and ERP systems.
        </SectionHeading>
        {isLoading ? <SkillsLoading /> : <SkillGroups categories={developmentCategories} skills={skills} />}
      </div>
    </section>
  );
}

export function SecuritySkillsSection() {
  const { skills, isLoading } = useSkills();
  const securitySkills = skills.filter((skill) => normalizeSkillCategory(skill) === 'CyberSecurity');
  const visibleSkills = securitySkills.length > 0
    ? skills
    : [...skills, ...fallbackSkills.filter((skill) => skill.category === 'CyberSecurity')];

  return (
    <section id="security" className="portfolio-section">
      <div className="space-y-16">
        <SectionHeading title="Cybersecurity" muted="skills.">
          How I protect the applications I build, with a focus on web security and secure authentication.
        </SectionHeading>
        {isLoading ? <SkillsLoading /> : <SkillGroups categories={securityCategories} skills={visibleSkills} />}
      </div>
    </section>
  );
}
