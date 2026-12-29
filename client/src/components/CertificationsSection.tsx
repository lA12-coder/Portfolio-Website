import React from 'react';
import { ExternalLink } from 'lucide-react';
import { assetUrl } from '@/lib/api';
import { trpc } from '@/lib/trpc';
import SectionHeading from '@/components/SectionHeading';

function parseTags(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0) : [];
  } catch {
    return value.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
}

export default function CertificationsSection() {
  const { data: dbCertificates, isLoading } = trpc.portfolio.getCertificates.useQuery();
  const certificates = dbCertificates ?? [];

  return (
    <section id="certifications" className="portfolio-section">
      <div className="space-y-16">
        <SectionHeading title="Certifications." />

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-64 animate-pulse rounded-lg border border-white/10 bg-white/5" />
            ))}
          </div>
        ) : certificates.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground">
            No certifications yet.
          </div>
        ) : (
        <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
          {certificates.map((certificate) => {
            const tags = parseTags(certificate.tags);
            return (
            <article key={certificate.id} className="flex flex-col rounded-lg border border-white/10 bg-white/5 p-5">
              <div className="mb-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-background">
                {certificate.imageUrl ? (
                  <img
                    src={assetUrl(certificate.imageUrl)}
                    alt={`${certificate.title} logo`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="text-lg font-semibold text-accent">
                    {certificate.title.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              {tags.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <span key={tag} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <h3 className="text-xl font-semibold leading-tight text-foreground">{certificate.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Issued: {certificate.issuedDate}
                {certificate.issuer ? ` · ${certificate.issuer}` : ''}
              </p>
              <details className="mt-4 text-sm text-muted-foreground">
                <summary className="w-fit cursor-pointer font-medium text-foreground/80 hover:text-foreground">What I learned</summary>
                <p className="mt-3 leading-relaxed">{certificate.description}</p>
              </details>
              {certificate.certificateUrl && (
                <a
                  href={certificate.certificateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex w-fit items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground smooth-transition hover:bg-accent/90"
                >
                  View Certificate
                  <ExternalLink size={15} />
                </a>
              )}
            </article>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}
