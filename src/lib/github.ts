const API = 'https://api.github.com';
const VERSION = '2022-11-28';

/** repo = public app + workflows; storage = private repository holding ZIPs and results. */
export type GitHubConfig = { owner: string; repo: string; storage: string; branch: string; token: string };

/** Error whose message is already written for the end user. */
export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

/** Turns a GitHub API status + raw message into something the user can act on. status 0 = network failure. */
export function explainError(status: number, raw: string): string {
  const lower = raw.toLowerCase();
  if (status === 0) return 'Cannot reach GitHub. Check your internet connection and try again.';
  if (status === 401) return 'GitHub rejected the token (it may be expired, revoked or mistyped). Create a new token and test the connection again.';
  if (status === 403 || status === 429) {
    if (lower.includes('rate limit')) return 'GitHub rate limit reached. Wait a few minutes and try again.';
    return 'The token does not have permission for this action. It needs access to both repositories, with Contents: Read and write and Actions: Read and write.';
  }
  if (status === 404) return 'GitHub could not find a repository, the branch, or render.yml. Check the owner, both repository names and the branch in Settings, and that the token has access to both repositories.';
  if (status === 409) return 'GitHub reported a conflict while saving. Wait a moment and try again.';
  if (status === 422) return `GitHub could not process the request${raw ? `: ${raw}` : '.'}`;
  if (status >= 500) return `GitHub is having problems (${status}). Try again in a few minutes.`;
  return raw || `GitHub API error (${status})`;
}

async function request<T>(config: GitHubConfig, path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${config.token}`,
        'X-GitHub-Api-Version': VERSION,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new GitHubError(0, explainError(0, ''));
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new GitHubError(response.status, explainError(response.status, body.message || ''));
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function verifyConnection(config: GitHubConfig) {
  type Repo = { full_name: string; private: boolean; permissions?: { push?: boolean } };
  const app = await request<Repo>(config, `/repos/${config.owner}/${config.repo}`);
  const storage = await request<Repo>(config, `/repos/${config.owner}/${config.storage}`);
  if (!storage.private) throw new GitHubError(422, `The storage repository ${storage.full_name} is public. Make it private first.`);
  return { full_name: app.full_name, storage_name: storage.full_name, canWrite: storage.permissions?.push !== false };
}

function toBase64(bytes: Uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

export async function uploadArchive(config: GitHubConfig, file: File, jobId: string) {
  const content = toBase64(new Uint8Array(await file.arrayBuffer()));
  await request(config, `/repos/${config.owner}/${config.storage}/contents/uploads/${encodeURIComponent(jobId)}.zip`, {
    method: 'PUT',
    body: JSON.stringify({ message: `Upload render input ${jobId}`, content }),
  });
}

export async function dispatchRender(config: GitHubConfig, input: {
  engine: 'hyperframes' | 'remotion'; job_id: string; fps: string;
  composition_id: string; entry_file: string; quality: string;
}) {
  try {
    await request(config, `/repos/${config.owner}/${config.repo}/actions/workflows/render.yml/dispatches`, {
      method: 'POST', body: JSON.stringify({ ref: config.branch, inputs: input }),
    });
  } catch (error) {
    // Only a 4xx proves no run was created. After a network or server error the run may exist and still need the ZIP.
    if (error instanceof GitHubError && error.status >= 400 && error.status < 500) {
      // Best effort: a failed cleanup must not hide the original error.
      await deleteArchive(config, input.job_id).catch(() => undefined);
    }
    throw error;
  }
}

async function deleteArchive(config: GitHubConfig, jobId: string) {
  const zip = `/repos/${config.owner}/${config.storage}/contents/uploads/${encodeURIComponent(jobId)}.zip`;
  const { sha } = await request<{ sha: string }>(config, zip);
  await request(config, zip, { method: 'DELETE', body: JSON.stringify({ message: `Delete render input ${jobId}`, sha }) });
}

export type WorkflowRun = {
  id: number; name: string; display_title: string; status: string; conclusion: string | null;
  html_url: string; created_at: string; updated_at: string; run_number: number;
};
export async function listRuns(config: GitHubConfig) {
  const data = await request<{ workflow_runs: WorkflowRun[] }>(config, `/repos/${config.owner}/${config.repo}/actions/workflows/render.yml/runs?per_page=20`);
  return data.workflow_runs;
}

export type Release = { tag_name: string; body: string | null; html_url: string; assets: { name: string; browser_download_url: string }[] };
/** Results live as releases in the private storage repository (tag render-<job id>). */
export async function listReleases(config: GitHubConfig) {
  return request<Release[]>(config, `/repos/${config.owner}/${config.storage}/releases?per_page=50`);
}

// ---- Delete ----------------------------------------------------------------

/** Removes everything belonging to a finished job: result release, its tag, the ZIP and the run history. */
export async function deleteJob(config: GitHubConfig, runId: number, jobId: string) {
  const storage = `/repos/${config.owner}/${config.storage}`;
  // Already gone counts as deleted, so a half-finished delete can simply be repeated.
  const ignoreMissing = async <T,>(work: Promise<T>): Promise<T | undefined> => {
    try { return await work; } catch (error) {
      // GitHub answers 422 "Reference does not exist" for a missing tag.
      if (error instanceof GitHubError && (error.status === 404 || (error.status === 422 && error.message.includes('does not exist')))) return undefined;
      throw error;
    }
  };
  // Without this check a token that cannot see the repository would look like "already deleted".
  await request(config, storage);
  if (jobId) {
    const tag = `render-${jobId}`;
    const release = await ignoreMissing(request<{ id: number }>(config, `${storage}/releases/tags/${encodeURIComponent(tag)}`));
    if (release) await ignoreMissing(request(config, `${storage}/releases/${release.id}`, { method: 'DELETE' }));
    await ignoreMissing(request(config, `${storage}/git/refs/tags/${encodeURIComponent(tag)}`, { method: 'DELETE' }));
    const zip = `${storage}/contents/uploads/${encodeURIComponent(jobId)}.zip`;
    const file = await ignoreMissing(request<{ sha: string }>(config, zip));
    if (file) await ignoreMissing(request(config, zip, { method: 'DELETE', body: JSON.stringify({ message: `Delete render input ${jobId}`, sha: file.sha }) }));
  }
  // Last, so the job stays in the list (and can be retried) if anything above failed.
  await ignoreMissing(request(config, `/repos/${config.owner}/${config.repo}/actions/runs/${runId}`, { method: 'DELETE' }));
}

// ---- Failure reasons -------------------------------------------------------

const STEP_HINTS: Record<string, string> = {
  'Download ZIP from private storage': 'The workflow could not read the ZIP. Check the STORAGE_TOKEN secret and that the storage repository is private.',
  'Render in sandbox': 'The render failed. Open the log in the storage repository.',
  'Publish result to private storage': 'The result could not be saved. Check that STORAGE_TOKEN has Contents: Read and write and the storage repository has at least one commit.',
};

/** Fallback when the run left no release: explain using the failing step. */
export async function getRunFailure(config: GitHubConfig, runId: number): Promise<string | null> {
  const data = await request<{ jobs: { conclusion: string | null; steps?: { name: string; conclusion: string | null }[] }[] }>(
    config, `/repos/${config.owner}/${config.repo}/actions/runs/${runId}/jobs`,
  );
  const job = data.jobs.find((j) => j.conclusion && j.conclusion !== 'success' && j.conclusion !== 'skipped');
  if (!job) return null;
  const step = job.steps?.find((s) => s.conclusion === 'failure' || s.conclusion === 'timed_out');
  if (step) return `${STEP_HINTS[step.name] ?? 'A step of the render workflow failed.'} (step: ${step.name})`;
  if (job.conclusion === 'timed_out') return 'The render took too long and was stopped by GitHub.';
  return 'The job failed before any step ran. Open the run on GitHub for details.';
}
