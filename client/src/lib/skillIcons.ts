import type { ComponentType, CSSProperties } from 'react';
import { Bot, BrainCircuit, Code2, Database, KeyRound, Network, ScanSearch, ShieldCheck, Webhook } from 'lucide-react';
import { FaAws, FaCss3Alt, FaJava } from 'react-icons/fa6';
import {
  SiBootstrap,
  SiCplusplus,
  SiDjango,
  SiDocker,
  SiExpress,
  SiFastapi,
  SiFigma,
  SiFirebase,
  SiFlask,
  SiFlutter,
  SiFramer,
  SiGit,
  SiGithub,
  SiGo,
  SiGraphql,
  SiHtml5,
  SiJavascript,
  SiKubernetes,
  SiLinux,
  SiMongodb,
  SiMysql,
  SiNestjs,
  SiNextdotjs,
  SiNodedotjs,
  SiPhp,
  SiPostgresql,
  SiPostman,
  SiPython,
  SiReact,
  SiRedis,
  SiSupabase,
  SiTailwindcss,
  SiTypescript,
  SiVite,
} from 'react-icons/si';

type SkillIcon = {
  Icon: ComponentType<{ size?: number | string; style?: CSSProperties; 'aria-hidden'?: 'true' }>;
  color: string;
};

// Logos that are black by design follow the theme so they stay visible in dark mode.
const themed = 'var(--foreground)';
const accent = 'var(--accent)';

// First match wins, so specific names come before the broader ones they contain.
const skillIcons: Array<[RegExp, SkillIcon]> = [
  [/\bnext(\.?js)?\b/, { Icon: SiNextdotjs, color: themed }],
  [/\bnest(\.?js)?\b/, { Icon: SiNestjs, color: '#E0234E' }],
  [/\bnode(\.?js)?\b/, { Icon: SiNodedotjs, color: '#5FA04E' }],
  [/\bexpress(\.?js)?\b/, { Icon: SiExpress, color: themed }],
  [/\breact\b/, { Icon: SiReact, color: '#149ECA' }],
  [/tailwind/, { Icon: SiTailwindcss, color: '#06B6D4' }],
  [/bootstrap/, { Icon: SiBootstrap, color: '#7952B3' }],
  [/framer/, { Icon: SiFramer, color: '#0055FF' }],
  [/\bvite\b/, { Icon: SiVite, color: '#8B5CF6' }],
  [/typescript/, { Icon: SiTypescript, color: '#3178C6' }],
  [/javascript/, { Icon: SiJavascript, color: '#F0C419' }],
  [/\bhtml5?\b/, { Icon: SiHtml5, color: '#E34F26' }],
  [/\bcss3?\b/, { Icon: FaCss3Alt, color: '#1572B6' }],
  [/django/, { Icon: SiDjango, color: '#44B78B' }],
  [/fastapi/, { Icon: SiFastapi, color: '#009688' }],
  [/flask/, { Icon: SiFlask, color: themed }],
  [/graphql/, { Icon: SiGraphql, color: '#E10098' }],
  [/postman/, { Icon: SiPostman, color: '#FF6C37' }],
  [/postgres/, { Icon: SiPostgresql, color: '#4169E1' }],
  [/mysql/, { Icon: SiMysql, color: '#4479A1' }],
  [/mongo/, { Icon: SiMongodb, color: '#47A248' }],
  [/redis/, { Icon: SiRedis, color: '#FF4438' }],
  [/supabase/, { Icon: SiSupabase, color: '#3FCF8E' }],
  [/firebase/, { Icon: SiFirebase, color: '#DD2C00' }],
  [/python/, { Icon: SiPython, color: '#3776AB' }],
  [/\bgo\b|\bgolang\b/, { Icon: SiGo, color: '#00ADD8' }],
  [/\bjava\b/, { Icon: FaJava, color: '#E76F00' }],
  [/c\+\+|\bcpp\b/, { Icon: SiCplusplus, color: '#659AD2' }],
  [/\bphp\b/, { Icon: SiPhp, color: '#777BB4' }],
  [/flutter/, { Icon: SiFlutter, color: '#02569B' }],
  [/docker/, { Icon: SiDocker, color: '#2496ED' }],
  [/kubernetes|\bk8s\b/, { Icon: SiKubernetes, color: '#326CE5' }],
  [/github/, { Icon: SiGithub, color: themed }],
  [/\bgit\b/, { Icon: SiGit, color: '#F05032' }],
  [/\baws\b|amazon web services/, { Icon: FaAws, color: '#FF9900' }],
  [/figma/, { Icon: SiFigma, color: '#F24E1E' }],
  [/linux/, { Icon: SiLinux, color: themed }],
  // Concepts rather than products: no logo exists, so use a descriptive icon.
  [/\b(llm|rag|chatbot|prompt)\b/, { Icon: Bot, color: accent }],
  [/\b(ai|ml)\b|machine learning|deep learning/, { Icon: BrainCircuit, color: accent }],
  [/\bauth|\bjwt\b/, { Icon: KeyRound, color: accent }],
  [/web application testing/, { Icon: ScanSearch, color: accent }],
  [/network penetration|penetration testing/, { Icon: Network, color: accent }],
  [/security|cyber|encryption/, { Icon: ShieldCheck, color: accent }],
  [/\b(rest|restful|apis?)\b/, { Icon: Webhook, color: accent }],
  [/\bsql|nosql|database/, { Icon: Database, color: accent }],
];

const defaultIcon: SkillIcon = { Icon: Code2, color: accent };

export function getSkillIcon(name: string): SkillIcon {
  const normalized = name.toLowerCase();
  return skillIcons.find(([pattern]) => pattern.test(normalized))?.[1] ?? defaultIcon;
}
