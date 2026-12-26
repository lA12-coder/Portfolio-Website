import React from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { assetUrl } from '@/lib/api';
import { trpc } from '@/lib/trpc';
import SectionHeading from '@/components/SectionHeading';

export default function ResumeSection() {
  const resumeQuery = trpc.portfolio.getResume.useQuery();
  const resume = resumeQuery.data;
  const resumeUrl = assetUrl(resume?.url);
  const downloadUrl = resumeUrl.includes('/api/resume/pdf') ? `${resumeUrl}?download=1` : resumeUrl;
  const resumeFileName = resume?.fileName ?? 'resume.pdf';

  return (
    <section id="resume" className="portfolio-section">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        {/* Section Header */}
        <SectionHeading title="Resume.">
          A summary of my education, work experience, and skills.
        </SectionHeading>

        {resumeQuery.isLoading ? (
          <div className="h-12 w-64 animate-pulse rounded-lg border border-white/10 bg-white/5" />
        ) : resumeUrl ? (
          <div className="flex flex-col sm:flex-row gap-4">
            <a
              href={downloadUrl}
              download={resumeFileName}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-accent hover:bg-accent/90 text-accent-foreground font-semibold smooth-transition"
            >
              <Download size={20} />
              Download Full Resume
            </a>
            <a
              href={resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-white/20 hover:bg-white/5 text-foreground font-semibold smooth-transition"
            >
              <ExternalLink size={20} />
              Open PDF
            </a>
          </div>
        ) : (
          <div className="rounded-lg border border-white/10 bg-white/5 px-6 py-4 text-sm text-muted-foreground">
            Resume PDF has not been uploaded yet.
          </div>
        )}
      </div>
    </section>
  );
}
