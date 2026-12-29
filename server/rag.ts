import { createHash } from 'node:crypto';
import {
  createRagChunk,
  deleteStartupRagChunks,
  getExperiences,
  getPublicCertificates,
  getPublicProjects,
  getRagChunksWithEmbeddings,
  getRagKnowledgeBase,
  getSkills,
} from './db';
import { ENV } from './_core/env';

export const LIDET_PROFILE_CONTEXT = `
LIDET ADMASSU - Software Engineer & Cybersecurity Practitioner

Professional summary:
Lidet is a software engineer and cybersecurity practitioner based in Addis Ababa, Ethiopia. He builds full-stack web applications and ERP systems, and reviews them for security weaknesses, with a focus on web security and secure authentication.

Technical skills:
- HTML/CSS: 95%
- JavaScript: 90%
- React: 90%
- TypeScript: 80%
- Django: 90%
- Node.js: 75%
- MySQL: 85%
- PostgreSQL: 80%
- Tailwind CSS, REST APIs, Git/GitHub, Docker, AWS, Next.js, Vite, LLM integration, prompt engineering, embeddings, semantic search, RAG systems, Python data analysis.

Work experience:
Fullstack Web Developer Intern at INSA, 2024-2025. Worked on Sirkuni, a secure government communications tool. Used React, Django, REST APIs, secure authentication and authorization, backend performance optimization, REST API documentation, and cross-functional system architecture work. Improved API response time by 40%.

Education:
- Bachelor of Science in Software Engineering, Adama Science and Technology University (ASTU), 2023-Present.
- BA in Economics, Arsi University, 2024-Present.

Certifications:
- Advanced Frontend Development - Udacity
- UI/UX Design Professional - Udemy
- React Developer Certification - Udemy
- Backend Development with Django - ALX
- Backend Web Development Graduate - ALX Africa
- Frontend Web Development - Coursera/Udemy

Projects:
- AddisPay Financial Technology Website: corporate website for an Ethiopian payment service provider.
- gMSA Guard: Active Directory security auditing and detection tool.
- LostFound: campus lost and found matcher.
- Fua Laundry: full-stack laundry operations platform.

Contact:
Email: lidetadmassu217@outlook.com
Phone: +251-931460438
Location: Addis Ababa, Ethiopia
GitHub: https://github.com/lA12-coder
LinkedIn: https://www.linkedin.com/in/lidtech/
`;

function resolveEmbeddingUrl() {
  if (ENV.huggingFaceEmbeddingUrl.trim()) {
    return ENV.huggingFaceEmbeddingUrl.trim();
  }

  const model = encodeURIComponent(ENV.huggingFaceEmbeddingModel);
  return `https://router.huggingface.co/hf-inference/models/${model}/pipeline/feature-extraction`;
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'number');
}

function meanPool(vectors: number[][]) {
  if (vectors.length === 0) {
    throw new Error('Embedding response did not include vectors');
  }

  const dimension = vectors[0].length;
  const pooled = new Array<number>(dimension).fill(0);

  for (const vector of vectors) {
    if (vector.length !== dimension) {
      throw new Error('Embedding response included inconsistent vector dimensions');
    }
    for (let index = 0; index < dimension; index += 1) {
      pooled[index] += vector[index];
    }
  }

  return pooled.map((value) => value / vectors.length);
}

function normalizeEmbeddingResponse(value: unknown): number[] {
  if (isNumberArray(value)) {
    return value;
  }

  if (Array.isArray(value) && value.every(isNumberArray)) {
    const vectors = value as number[][];
    return vectors.length === 1 ? vectors[0] : meanPool(vectors);
  }

  if (Array.isArray(value) && value.length === 1) {
    return normalizeEmbeddingResponse(value[0]);
  }

  throw new Error('Unexpected embedding response format');
}

/**
 * Generate embedding for text using Hugging Face feature extraction.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    if (!ENV.huggingFaceApiKey) {
      throw new Error('HUGGINGFACE_API_KEY is not configured');
    }

    const response = await fetch(resolveEmbeddingUrl(), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${ENV.huggingFaceApiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        inputs: text,
        normalize: true,
        truncate: true,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Hugging Face embedding failed: ${response.status} ${response.statusText}${detail ? ` - ${detail}` : ''}`);
    }

    return normalizeEmbeddingResponse(await response.json());
  } catch (error) {
    console.error('[RAG] Failed to generate embedding:', error);
    throw error;
  }
}

export function searchTextChunks(query: string, chunks: Array<{ content: string }>, limit: number = 5) {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'about', 'tell', 'what', 'are', 'you', 'your',
    'from', 'that', 'this', 'have', 'has', 'was', 'were', 'did', 'does', 'how',
    'who', 'whom', 'his', 'her', 'him', 'she', 'me', 'my', 'our', 'any', 'can',
    'lidet', 'lidets', 'please', 'which', 'use', 'uses', 'using',
  ]);
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/i)
    .filter((term) => term.length > 2 && !stopWords.has(term));

  const documentFrequency = (term: string) =>
    chunks.filter((chunk) => chunk.content.toLowerCase().includes(term)).length;

  return chunks
    .map((chunk) => {
      const content = chunk.content.toLowerCase();
      const score = terms.reduce((sum, term) => {
        const matches = content.match(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'));
        const count = matches?.length ?? 0;
        if (count === 0) return sum;
        const rarity = Math.log(1 + chunks.length / Math.max(1, documentFrequency(term)));
        return sum + count * rarity;
      }, 0);

      return { ...chunk, similarity: score };
    })
    .filter((chunk) => chunk.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Search knowledge base using vector similarity
 */
export async function searchKnowledgeBase(
  queryEmbedding: number[],
  limit: number = 5
) {
  try {
    const chunks = await getRagChunksWithEmbeddings();

    // Calculate similarity scores
    const scored = chunks
      .map((chunk) => {
        const embedding = JSON.parse(chunk.embedding || '[]') as number[];
        return {
          ...chunk,
          similarity: cosineSimilarity(queryEmbedding, embedding),
        };
      })
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);

    return scored;
  } catch (error) {
    console.error('[RAG] Failed to search knowledge base:', error);
    throw error;
  }
}

/**
 * Chunk text into smaller pieces for embedding
 */
export function chunkText(text: string, chunkSize: number = 500): string[] {
  const matches = Array.from(text.matchAll(/[^.!?]+[.!?]+/g));
  const sentences = matches.map((match) => match[0]);
  const lastMatch = matches.at(-1);
  const leftover = lastMatch
    ? text.slice((lastMatch.index ?? 0) + lastMatch[0].length).trim()
    : text.trim();
  if (leftover) sentences.push(leftover);
  if (sentences.length === 0) return [];

  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if ((currentChunk + trimmed).length <= chunkSize) {
      currentChunk += ' ' + trimmed;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
      }
      currentChunk = trimmed;
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter((chunk) => chunk.length > 0);
}

/**
 * Generate a unique chunk ID
 */
export function generateChunkId(index: number, timestamp: number): string {
  return `chunk_${timestamp}_${index}`;
}

async function embeddingFor(text: string) {
  if (!ENV.huggingFaceApiKey) return null;

  try {
    return JSON.stringify(await generateEmbedding(text));
  } catch (error) {
    console.warn('[RAG] Saving chunk without embedding:', error);
    return null;
  }
}

export async function buildFallbackLabContext() {
  const sections = [LIDET_PROFILE_CONTEXT.trim()];

  try {
    const [skillRows, experienceRows, projectRows, certificateRows] = await Promise.all([
      getSkills(),
      getExperiences(),
      getPublicProjects(),
      getPublicCertificates(),
    ]);

    if (skillRows.length > 0) {
      sections.push(`Published skills:\n${skillRows.map((skill) => `- ${skill.name}${skill.category ? ` (${skill.category})` : ''}`).join('\n')}`);
    }

    if (experienceRows.length > 0) {
      sections.push(`Published experience:\n${experienceRows.map((item) => `- ${item.title} at ${item.organization} (${item.startDate} - ${item.endDate}): ${item.description}`).join('\n')}`);
    }

    if (projectRows.length > 0) {
      sections.push(`Published projects:\n${projectRows.map((project) => `- ${project.title} [${project.category}]: ${project.description}`).join('\n')}`);
    }

    if (certificateRows.length > 0) {
      sections.push(`Published certificates:\n${certificateRows.map((certificate) => `- ${certificate.title}${certificate.issuer ? ` from ${certificate.issuer}` : ''} (${certificate.issuedDate})`).join('\n')}`);
    }
  } catch (error) {
    console.warn('[RAG] Live portfolio context unavailable, using profile summary:', error);
  }

  return sections.filter(Boolean).join('\n\n');
}

export async function getLabKnowledgeChunks() {
  const chunks = await getRagKnowledgeBase();
  if (chunks.length > 0) return chunks;

  const content = await buildFallbackLabContext();
  return content.trim()
    ? [{ chunkId: 'live-profile', content, embedding: null }]
    : [];
}

function contextHash(content: string) {
  return createHash('sha256').update(content).digest('hex');
}

function isStartupChunk(metadata: string | null | undefined) {
  return (metadata ?? '').includes('"source":"startup"');
}

async function seedKnowledgeBase(liveContext: string) {
  const chunks = chunkText(liveContext, 500);
  const timestamp = Date.now();
  const hash = contextHash(liveContext);

  for (let i = 0; i < chunks.length; i++) {
    await createRagChunk({
      chunkId: generateChunkId(i, timestamp),
      content: chunks[i],
      embedding: await embeddingFor(chunks[i]),
      metadata: JSON.stringify({
        type: 'resume',
        source: 'startup',
        chunkIndex: i,
        totalChunks: chunks.length,
        contentHash: hash,
      }),
    });
  }

  return chunks.length;
}

/**
 * Initialize knowledge base with Lidet's resume
 */
export async function initializeKnowledgeBase() {
  try {
    const existingChunks = await getRagKnowledgeBase();
    const liveContext = await buildFallbackLabContext();
    const liveHash = liveContext.trim() ? contextHash(liveContext) : '';
    const onlyStartupChunks = existingChunks.length > 0 && existingChunks.every((chunk) => isStartupChunk(chunk.metadata));
    const startupHash = onlyStartupChunks
      ? existingChunks.map((chunk) => {
          try {
            return JSON.parse(chunk.metadata || '{}').contentHash as string | undefined;
          } catch {
            return undefined;
          }
        }).find(Boolean)
      : undefined;

    if (existingChunks.length > 0 && !onlyStartupChunks) {
      console.log('[RAG] Knowledge base already initialized');
      return;
    }

    if (onlyStartupChunks && startupHash && startupHash === liveHash) {
      console.log('[RAG] Knowledge base already initialized');
      return;
    }

    if (onlyStartupChunks) {
      const removed = await deleteStartupRagChunks();
      console.log(`[RAG] Refreshing ${removed} startup knowledge chunks`);
    }

    if (liveContext.trim()) {
      const chunkCount = await seedKnowledgeBase(liveContext);
      console.log(`[RAG] Knowledge base initialized with ${chunkCount} chunks`);
      return;
    }

    // Lidet's resume content
    const resumeContent = `
LIDET ADMASSU - Software Engineer & Cybersecurity Practitioner

PROFESSIONAL SUMMARY
I am a software engineer and cybersecurity practitioner. I build web applications and ERP systems, then review them for security weaknesses. My development work covers frontend frameworks, backend systems, and AI integration. My security work focuses on web security and secure authentication.

TECHNICAL SKILLS
Frontend Development:
- HTML/CSS: 95% - Advanced semantic HTML, modern CSS3, responsive design, accessibility
- JavaScript: 90% - ES6+, async/await, functional programming, DOM manipulation
- React: 90% - Hooks, Context API, performance optimization, component architecture
- TypeScript: 80% - Type safety, interfaces, generics, strict mode

Backend Development:
- Django: 90% - REST APIs, ORM, authentication, middleware, deployment
- Node.js: 75% - Express, async patterns, middleware, server optimization
- MySQL: 85% - Database design, optimization, complex queries
- PostgreSQL: 80% - Advanced features, JSON support, performance tuning

Tools & Technologies:
- Git & GitHub - Version control, collaboration, CI/CD
- Docker - Containerization, deployment, orchestration
- AWS - EC2, S3, Lambda, RDS
- Tailwind CSS - Utility-first CSS, responsive design
- Next.js - SSR, static generation, API routes
- Vite - Fast build tool, HMR, optimization

AI & Machine Learning:
- LLM Integration - Prompt engineering, API integration, streaming
- Vector Databases - Embeddings, semantic search, RAG systems
- Data Analysis - Python, pandas, NumPy, visualization

WORK EXPERIENCE

Fullstack Web Developer Intern - INSA (2024-2025)
Information Network Security Administration
- Developed and optimized the backend layer of Sirkuni, a secure government communications tool
- Worked with React, Django, REST APIs, and implemented complex features for enhanced security and performance
- Optimized backend performance, reducing API response time by 40%
- Implemented secure authentication and authorization systems
- Developed comprehensive REST API documentation
- Collaborated with cross-functional teams to improve system architecture

EDUCATION

Bachelor of Science in Software Engineering (2023-Present)
Adama Science and Technology University (ASTU)
- Comprehensive program focusing on software development, algorithms, data structures
- Engaged in various projects to apply theoretical knowledge in real-world scenarios
- GPA: 3.8/4.0

BA in Economics (2024-Present)
Arsi University
- Learning fundamental economic principles, financial analysis, business planning
- Developing analytical skills applicable to technology and business strategy

CERTIFICATIONS
- Advanced Frontend Development - Udacity
- UI/UX Design Professional - Udemy
- React Developer Certification - Udemy
- Backend Development with Django - ALX
- Backend Web Development Graduate - ALX Africa
- Frontend Web Development - Coursera (Udemy)

PROJECTS

AddisPay Financial Technology Website
- Corporate website for an Ethiopian payment service provider

gMSA Guard
- Active Directory security auditing and detection tool

LostFound
- Campus lost and found matcher

Fua Laundry
- Full-stack laundry operations platform

ABOUT ME
I'm passionate about building elegant solutions that solve real problems. I believe in writing clean, maintainable code and creating intuitive user experiences. I'm constantly learning new technologies and best practices to stay at the forefront of web development and AI integration.

When I'm not coding, I enjoy exploring new technologies, contributing to open-source projects, and sharing knowledge with the developer community. I'm based in Addis Ababa, Ethiopia, and available for freelance projects and full-time opportunities.

CONTACT INFORMATION
Email: lidetadmassu217@outlook.com
Phone: +251-931460438
Location: Addis Ababa, Ethiopia
GitHub: https://github.com/lA12-coder
LinkedIn: https://www.linkedin.com/in/lidtech/
    `;

    // Chunk the content
    const chunks = chunkText(resumeContent, 500);
    const timestamp = Date.now();

    // Generate embeddings and save chunks
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const chunkId = generateChunkId(i, timestamp);

      try {
        await createRagChunk({
          chunkId,
          content: chunk,
          embedding: await embeddingFor(chunk),
          metadata: JSON.stringify({
            type: 'resume',
            chunkIndex: i,
            totalChunks: chunks.length,
          }),
        });

        console.log(`[RAG] Saved chunk ${i + 1}/${chunks.length}`);
      } catch (error) {
        console.error(`[RAG] Failed to process chunk ${i}:`, error);
      }
    }

    console.log('[RAG] Knowledge base initialized successfully');
  } catch (error) {
    console.error('[RAG] Failed to initialize knowledge base:', error);
  }
}
