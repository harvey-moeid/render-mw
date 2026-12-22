import fs from 'node:fs';
import path from 'node:path';
import { createRenderJob, executeRenderJob } from '@hyperframes/producer';

const root = process.env.PROJECT_DIR;
const outputDir = process.env.OUTPUT_DIR;
const fps = Number(process.env.RENDER_FPS || 30);
const QUALITIES = ['draft', 'standard', 'high'];
const quality = QUALITIES.includes(process.env.RENDER_QUALITY) ? process.env.RENDER_QUALITY : 'standard';
const jobId = process.env.JOB_ID || process.env.GITHUB_RUN_ID || `local-${Date.now()}`;

// Same rule as the dashboard and README: index.html at the ZIP root or exactly one folder below it.
function findEntry(dir) {
  if (fs.existsSync(path.join(dir, 'index.html'))) return { dir, entryFile: 'index.html' };
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!item.isDirectory() || item.name.startsWith('.') || item.name === 'node_modules' || item.name === '__MACOSX') continue;
    const sub = path.join(dir, item.name);
    if (fs.existsSync(path.join(sub, 'index.html'))) return { dir: sub, entryFile: 'index.html' };
  }
  return null;
}

const project = findEntry(root);
if (!project) throw new Error('HyperFrames ZIP must contain index.html at the ZIP root or one folder below it.');
fs.mkdirSync(outputDir, { recursive: true });
const job = createRenderJob({ fps, quality, format: 'mp4', entryFile: project.entryFile });
await executeRenderJob(job, project.dir, path.join(outputDir, `${jobId}.mp4`), (currentJob, message) => {
  console.log(`${Math.round(currentJob.progress)}% ${message || ''}`);
});
