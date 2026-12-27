import React from 'react';
import { ArrowDown, BadgeCheck, Github, Linkedin, Mail, MapPin, Send } from 'lucide-react';

const socialLinks = [
  { label: 'GitHub', href: 'https://github.com/lA12-coder', icon: <Github size={18} /> },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/lidtech/', icon: <Linkedin size={18} /> },
  { label: 'Telegram', href: 'https://t.me/LA1623', icon: <Send size={18} /> },
  { label: 'LeetCode', href: 'https://leetcode.com/LILAD1/', icon: <span className="text-xs font-bold">LC</span> },
  { label: 'Email', href: 'mailto:lidetadmassu217@outlook.com', icon: <Mail size={18} /> },
];

const stats = [
  { value: '4+', label: 'Years of experience' },
  { value: '6+', label: 'Projects completed' },
  { value: '100%', label: 'Client satisfaction' },
];

export default function HeroSection() {
  return (
    <section id="home" className="portfolio-section flex min-h-svh flex-col justify-center">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div>
          <p className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">Lidet Admassu</p>
          <p className="mt-2 text-xl font-medium text-foreground md:text-2xl">Software Engineer & Penetration Tester</p>

          {/* This headline is longer than a short name, so the type stays a step smaller. */}
          <h1 className="mt-8 max-w-3xl text-[clamp(1.9rem,4.5vw,4.25rem)] font-bold leading-[1.05] tracking-tighter">
            <span className="block whitespace-nowrap">Turning What If?</span>
            {/* Padding keeps the clipped gradient from cutting off the glyph edges. */}
            <span className="text-gradient block whitespace-nowrap pb-[0.1em]">Into It's Live!</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/75">
             I build systems. I break assumptions. I make software more secure.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#projects"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 font-semibold text-background smooth-transition hover:bg-foreground/85"
            >
              See my work
              <ArrowDown size={18} />
            </a>
            <a
              href="#contact"
              className="inline-flex items-center rounded-full border border-foreground/15 bg-background/60 px-6 py-3 font-semibold smooth-transition hover:bg-foreground/10"
            >
              Contact me
            </a>
          </div>

          <ul className="mt-6 flex gap-2">
            {socialLinks.map(({ label, href, icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-foreground/15 bg-background/60 text-foreground/70 smooth-transition hover:bg-foreground/10 hover:text-foreground"
                >
                  {icon}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="portrait-enter w-full max-w-sm lg:max-w-none">
          <div className="portrait-frame">
            <span className="portrait-corner left-2 top-2 border-l-2 border-t-2 rounded-tl-md" aria-hidden="true" />
            <span className="portrait-corner right-2 top-2 border-r-2 border-t-2 rounded-tr-md" aria-hidden="true" />
            <span className="portrait-corner bottom-2 left-2 border-b-2 border-l-2 rounded-bl-md" aria-hidden="true" />
            <span className="portrait-corner bottom-2 right-2 border-b-2 border-r-2 rounded-br-md" aria-hidden="true" />
            <picture className="portrait-frame-photo">
              <source srcSet="/images/lidet-admassu-profile.webp" type="image/webp" />
              <img
                src="/images/lidet-admassu-profile.png"
                alt="Professional portrait of Lidet Admassu"
                width={768}
                height={1024}
                className="aspect-[3/4] w-full object-cover object-top"
                loading="eager"
                fetchPriority="high"
              />
            </picture>
          </div>
          <div className="mt-4 space-y-1.5 text-sm text-foreground/75">
            <p className="flex items-center gap-2">
              <MapPin size={15} className="text-accent" />
              Addis Ababa, Ethiopia
            </p>
            <p className="flex items-center gap-2">
              <BadgeCheck size={15} className="text-accent" />
              Available for projects
            </p>
          </div>
        </div>
      </div>

      <dl className="mt-12 grid max-w-xl grid-cols-3 gap-4">
        {stats.map(({ value, label }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-sm text-foreground/70">{label}</dt>
            <dd className="text-3xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
