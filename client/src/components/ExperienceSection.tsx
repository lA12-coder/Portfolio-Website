import React from 'react';
import { Plus } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import SectionHeading from '@/components/SectionHeading';
import { practiceTracks } from '@/lib/practiceTrack';

function parseList(value: string | string[]) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : value.split(',').map((item) => item.trim()).filter(Boolean);
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
}

export default function ExperienceSection() {
  const { data: dbExperiences, isLoading } = trpc.portfolio.getExperiences.useQuery();
  const experiences = dbExperiences ?? [];

  return (
    <section id="experience" className="portfolio-section">
      <div className="space-y-16">
        <SectionHeading title="Work" muted="experience." />

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-lg border border-white/10 bg-white/5" />
            ))}
          </div>
        ) : experiences.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground">
            No work experience yet.
          </div>
        ) : (
          <div className="border-b border-foreground/10">
            {experiences.map((experience, index) => {
              const technologies = parseList(experience.technologies);
              const tracks = practiceTracks(experience.title, experience.organization, experience.description);

              return (
                <details key={experience.id} open={index === 0} className="group border-t border-foreground/10">
                  <summary className="flex cursor-pointer list-none items-start gap-4 py-6 [&::-webkit-details-marker]:hidden">
                    <div className="flex-1 md:flex md:items-baseline md:justify-between md:gap-6">
                      <div>
                        <h3 className="text-xl font-semibold text-foreground md:text-2xl">{experience.title}</h3>
                        <p className="mt-1 text-muted-foreground">
                          {experience.organization}
                          {experience.location ? ` · ${experience.location}` : ''}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {tracks.map((track) => (
                            <span key={track} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                              {track}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="mt-2 shrink-0 text-sm text-muted-foreground md:mt-0">
                        {experience.startDate} - {experience.endDate}
                      </p>
                    </div>
                    <Plus size={20} className="mt-1 shrink-0 text-muted-foreground smooth-transition group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <div className="max-w-3xl pb-8">
                    <p className="leading-relaxed text-muted-foreground">{experience.description}</p>
                    {technologies.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {technologies.map((technology) => (
                          <span key={technology} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-muted-foreground">
                            {technology}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
