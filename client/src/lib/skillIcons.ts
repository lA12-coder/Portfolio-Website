import type { ComponentType, CSSProperties } from 'react';
import { Bot, BrainCircuit, Code2, Database, KeyRound, Network, ScanSearch, ShieldCheck, Webhook } from 'lucide-react';

type LucideIcon = ComponentType<{ size?: number | string; style?: CSSProperties; 'aria-hidden'?: 'true' }>;

export type SkillIcon =
  | { kind: 'image'; src: string; color: string }
  | { kind: 'lucide'; Icon: LucideIcon; color: string };

// Logos that are black by design follow the theme so they stay visible in dark mode.
const themed = 'var(--foreground)';
const accent = 'var(--accent)';

const image = (file: string, color: string): SkillIcon => ({
  kind: 'image',
  src: `/images/skills/${file}.svg`,
  color,
});

const lucide = (Icon: LucideIcon, color: string): SkillIcon => ({
  kind: 'lucide',
  Icon,
  color,
});

// First match wins, so specific names come before the broader ones they contain.
const skillIcons: Array<[RegExp, SkillIcon]> = [
  [/\bnext(\.?js)?\b/, image('nextdotjs', themed)],
  [/\bnest(\.?js)?\b/, image('nestjs', '#E0234E')],
  [/\bnode(\.?js)?\b/, image('nodedotjs', '#5FA04E')],
  [/\bexpress(\.?js)?\b/, image('express', themed)],
  [/\breact\b/, image('react', '#149ECA')],
  [/tailwind/, image('tailwindcss', '#06B6D4')],
  [/bootstrap/, image('bootstrap', '#7952B3')],
  [/framer/, image('framer', '#0055FF')],
  [/\bvite\b/, image('vite', '#8B5CF6')],
  [/typescript/, image('typescript', '#3178C6')],
  [/javascript/, image('javascript', '#F0C419')],
  [/\bhtml5?\b/, image('html5', '#E34F26')],
  [/\bcss3?\b/, image('css3', '#1572B6')],
  [/django/, image('django', '#44B78B')],
  [/fastapi/, image('fastapi', '#009688')],
  [/flask/, image('flask', themed)],
  [/graphql/, image('graphql', '#E10098')],
  [/postman/, image('postman', '#FF6C37')],
  [/postgres/, image('postgresql', '#4169E1')],
  [/mysql/, image('mysql', '#4479A1')],
  [/mongo/, image('mongodb', '#47A248')],
  [/redis/, image('redis', '#FF4438')],
  [/supabase/, image('supabase', '#3FCF8E')],
  [/firebase/, image('firebase', '#DD2C00')],
  [/python/, image('python', '#3776AB')],
  [/\bgo\b|\bgolang\b/, image('go', '#00ADD8')],
  [/\bjava\b/, image('java', '#E76F00')],
  [/c\+\+|\bcpp\b/, image('cplusplus', '#659AD2')],
  [/\bphp\b/, image('php', '#777BB4')],
  [/flutter/, image('flutter', '#02569B')],
  [/docker/, image('docker', '#2496ED')],
  [/kubernetes|\bk8s\b/, image('kubernetes', '#326CE5')],
  [/github/, image('github', themed)],
  [/\bgit\b/, image('git', '#F05032')],
  [/\baws\b|amazon web services/, image('aws', '#FF9900')],
  [/figma/, image('figma', '#F24E1E')],
  [/linux/, image('linux', themed)],
  // Concepts rather than products: no logo exists, so use a descriptive icon.
  [/\b(llm|rag|chatbot|prompt)\b/, lucide(Bot, accent)],
  [/\b(ai|ml)\b|machine learning|deep learning/, lucide(BrainCircuit, accent)],
  [/\bauth|\bjwt\b/, lucide(KeyRound, accent)],
  [/web application testing/, lucide(ScanSearch, accent)],
  [/network penetration|penetration testing/, lucide(Network, accent)],
  [/security|cyber|encryption/, lucide(ShieldCheck, accent)],
  [/\b(rest|restful|apis?)\b/, lucide(Webhook, accent)],
  [/\bsql|nosql|database/, lucide(Database, accent)],
];

const defaultIcon: SkillIcon = lucide(Code2, accent);

export function getSkillIcon(name: string): SkillIcon {
  const normalized = name.toLowerCase();
  return skillIcons.find(([pattern]) => pattern.test(normalized))?.[1] ?? defaultIcon;
}

const preloadedSkillIcons = new Set<string>();

export function preloadSkillIcons() {
  if (typeof window === 'undefined') return;

  for (const [, icon] of skillIcons) {
    if (icon.kind !== 'image' || preloadedSkillIcons.has(icon.src)) continue;
    preloadedSkillIcons.add(icon.src);
    const image = new Image();
    image.src = icon.src;
  }
}
