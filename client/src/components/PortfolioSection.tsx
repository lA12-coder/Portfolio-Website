import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { assetUrl } from '@/lib/api';
import { trpc } from '@/lib/trpc';
import { ExternalLink, Github, Lock } from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';
import { tracksFromCategory, type PracticeTrack } from '@/lib/practiceTrack';

const palettes = [
  'from-rose-400/30 via-orange-400/20 to-amber-300/10',
  'from-emerald-400/30 via-cyan-400/20 to-lime-300/10',
  'from-sky-400/30 via-violet-400/20 to-orange-300/10',
  'from-amber-400/30 via-slate-300/15 to-teal-300/10',
];

function parseTechnologies(value: string | string[]) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : value.split(',').map((item) => item.trim()).filter(Boolean);
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
}

function ProjectPreview({
  imageUrl,
  title,
  category,
  visual,
  palette,
}: {
  imageUrl: string | null;
  title: string;
  category: string;
  visual: string;
  palette: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !imageFailed;

  return (
    <div className={`relative h-64 md:h-72 overflow-hidden bg-gradient-to-br ${palette}`}>
      {showImage ? (
        <>
          <img
            src={assetUrl(imageUrl)}
            alt={`${title} preview`}
            className="absolute inset-0 h-full w-full object-cover smooth-transition group-hover:scale-105"
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-background/15 to-transparent" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:28px_28px]" />
          <div className="absolute left-6 top-6 right-6 rounded-lg border border-white/10 bg-background/55 p-4 backdrop-blur-sm group-hover:translate-y-1 smooth-transition">
            <div className="mb-4 flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-400" />
              <span className="h-3 w-3 rounded-full bg-amber-400" />
              <span className="h-3 w-3 rounded-full bg-emerald-400" />
            </div>
            <div className="space-y-3">
              <div className="h-3 w-2/3 rounded-full bg-white/30" />
              <div className="h-3 w-full rounded-full bg-white/15" />
              <div className="h-3 w-4/5 rounded-full bg-white/15" />
            </div>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
        </>
      )}
      <div className="absolute bottom-6 left-6 rounded-lg border border-white/10 bg-background/70 px-4 py-3 backdrop-blur-sm">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{category}</p>
        <p className="text-2xl font-bold text-foreground">{visual}</p>
      </div>
    </div>
  );
}

function ProjectLinks({
  projectUrl,
  githubUrl,
}: {
  projectUrl: string | null;
  githubUrl: string | null;
}) {
  const hasProjectUrl = Boolean(projectUrl && projectUrl !== '#');
  const hasGithubUrl = Boolean(githubUrl && githubUrl !== '#');
  if (!hasProjectUrl && !hasGithubUrl) return null;

  return (
    <div className="flex flex-wrap gap-3 pt-4">
      {hasProjectUrl && (
        <a
          href={projectUrl ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-accent-foreground font-medium smooth-transition"
        >
          View Project
          <ExternalLink size={16} />
        </a>
      )}
      {hasGithubUrl && (
        <a
          href={githubUrl ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/20 hover:bg-white/5 text-foreground font-medium smooth-transition"
        >
          GitHub
          <Github size={16} />
        </a>
      )}
    </div>
  );
}

function ProjectSummary({
  description,
  onReadMore,
}: {
  description: string;
  onReadMore: () => void;
}) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [truncated, setTruncated] = useState(description.trim().length > 160);

  useEffect(() => {
    const node = textRef.current;
    if (!node) return;

    const measure = () => {
      setTruncated(node.scrollHeight > node.clientHeight + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [description]);

  return (
    <div className="space-y-2">
      <p ref={textRef} className="text-muted-foreground leading-relaxed line-clamp-3">
        {description}
      </p>
      {truncated && (
        <button
          type="button"
          onClick={onReadMore}
          className="text-sm font-medium text-accent hover:underline"
        >
          Read more
        </button>
      )}
    </div>
  );
}

type PortfolioProject = {
  id: number;
  title: string;
  description: string;
  category: string;
  technologies: string[];
  imageUrl: string | null;
  projectUrl: string | null;
  githubUrl: string | null;
  githubPrivate?: boolean;
  visual: string;
  palette: string;
  tracks: PracticeTrack[];
};

export default function PortfolioSection() {
  const [selectedTrack, setSelectedTrack] = useState<'All' | PracticeTrack>('All');
  const [detailProject, setDetailProject] = useState<PortfolioProject | null>(null);
  const { data: dbProjects, isLoading } = trpc.portfolio.getProjects.useQuery();
  const { data: visibility } = trpc.portfolio.getProjectVisibility.useQuery(undefined, {
    enabled: Boolean(dbProjects),
  });
  const privateById = useMemo(
    () => new Map((visibility ?? []).map((item) => [item.id, item.githubPrivate])),
    [visibility],
  );

  const projects = (dbProjects ?? []).map((project, index) => ({
    ...project,
    githubPrivate: privateById.get(project.id) ?? project.githubPrivate,
    technologies: parseTechnologies(project.technologies),
    imageUrl: project.imageUrl?.trim() || null,
    visual: project.title.split(/\s+/).slice(0, 2).join(' '),
    palette: palettes[index % palettes.length],
  }));
  const projectsWithTracks = useMemo(
    () => projects.map((project) => ({
      ...project,
      tracks: tracksFromCategory(project.category),
    })),
    [projects]
  );
  const tracks = ['All', 'Development', 'Security'] as const;

  const filteredProjects = selectedTrack === 'All'
    ? projectsWithTracks
    : projectsWithTracks.filter((project) => project.tracks.includes(selectedTrack));

  return (
    <section id="projects" className="portfolio-section">
      <div className="space-y-16">
        {/* Section Header */}
        <SectionHeading title="Selected" muted="projects.">
          Development work and security-focused work, shown separately so each side of the practice is easy to scan.
        </SectionHeading>

        <div className="flex flex-wrap gap-2">
          {tracks.map((track) => (
            <Button
              key={track}
              onClick={() => setSelectedTrack(track)}
              variant={selectedTrack === track ? 'default' : 'outline'}
              className={`rounded-full smooth-transition ${
                selectedTrack === track
                  ? 'bg-accent text-accent-foreground'
                  : 'border-white/20 hover:bg-white/5'
              }`}
            >
              {track}
            </Button>
          ))}
        </div>

        {/* Projects Grid */}
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {[0, 1].map((item) => (
              <div key={item} className="h-72 animate-pulse rounded-lg border border-white/10 bg-white/5" />
            ))}
          </div>
        ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {projects.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground md:col-span-2">
              No projects yet.
            </div>
          )}
          {projects.length > 0 && filteredProjects.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground md:col-span-2">
              No projects in this track yet.
            </div>
          )}

          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="group rounded-lg overflow-hidden border border-white/10 hover:border-accent/50 bg-white/5 hover:bg-white/10 smooth-transition"
            >
              <ProjectPreview
                imageUrl={project.imageUrl}
                title={project.title}
                category={project.category}
                visual={project.visual}
                palette={project.palette}
              />

              {/* Project Info */}
              <div className="p-6 md:p-8 space-y-4">
                <div>
                  <div className="mb-2 flex flex-wrap gap-2">
                    {project.tracks.map((track) => (
                      <span key={track} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                        {track}
                      </span>
                    ))}
                    {project.githubPrivate && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-800 dark:text-amber-200">
                        <Lock size={12} />
                        Private repo
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-bold text-foreground mb-2 group-hover:text-accent smooth-transition">
                    {project.title}
                  </h3>
                  <ProjectSummary
                    description={project.description}
                    onReadMore={() => setDetailProject(project)}
                  />
                </div>

                {/* Technologies */}
                <div className="flex flex-wrap gap-2">
                  {project.technologies.map((tech) => (
                    <Badge
                      key={tech}
                      variant="secondary"
                      className="bg-white/10 text-foreground hover:bg-white/20 smooth-transition"
                    >
                      {tech}
                    </Badge>
                  ))}
                </div>

                <ProjectLinks projectUrl={project.projectUrl} githubUrl={project.githubUrl} />
              </div>
            </div>
          ))}
        </div>
        )}

        <Dialog open={Boolean(detailProject)} onOpenChange={(open) => { if (!open) setDetailProject(null); }}>
          <DialogContent className="max-h-[85vh] overflow-y-auto border-white/10 bg-background sm:max-w-2xl">
            {detailProject && (
              <>
                <DialogHeader>
                  <DialogTitle className="pr-8 text-2xl">{detailProject.title}</DialogTitle>
                  <DialogDescription className="sr-only">
                    Full details for {detailProject.title}
                  </DialogDescription>
                </DialogHeader>
                {detailProject.imageUrl && (
                  <img
                    src={assetUrl(detailProject.imageUrl)}
                    alt={`${detailProject.title} preview`}
                    className="h-52 w-full rounded-lg object-cover"
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  {detailProject.tracks.map((track) => (
                    <span key={track} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                      {track}
                    </span>
                  ))}
                  {detailProject.githubPrivate && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-800 dark:text-amber-200">
                      <Lock size={12} />
                      Private repo
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">
                  {detailProject.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {detailProject.technologies.map((tech) => (
                    <Badge
                      key={tech}
                      variant="secondary"
                      className="bg-white/10 text-foreground hover:bg-white/20"
                    >
                      {tech}
                    </Badge>
                  ))}
                </div>
                <ProjectLinks projectUrl={detailProject.projectUrl} githubUrl={detailProject.githubUrl} />
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
