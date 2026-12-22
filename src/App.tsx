import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import JSZip from 'jszip';
import {
  ArrowDownToLine, ArrowRight, Ban, Bell, Check, CircleAlert, Clapperboard, Clock3, Cloud, CloudUpload, Download, ExternalLink, FileArchive,
  Github, History as HistoryIcon, House, KeyRound, Layers3, LoaderCircle, LockKeyhole, Moon, RefreshCw, Settings as SettingsIcon, ShieldCheck,
  Smartphone, Sun, Trash2, Video, WifiOff, X,
} from 'lucide-react';
import { deleteJob, dispatchRender, getRunFailure, listReleases, listRuns, uploadArchive, verifyConnection, type GitHubConfig, type Release, type WorkflowRun } from './lib/github';
import { EmptyState, ErrorState, Row, Segmented, Skeleton, StatusChip, Switch, type Tone } from './components/ui';
import { checkForUpdate, notificationsEnabled, notificationsSupported, setNotificationsPref, showNotification, useAppUpdate, useInstall, useOnline } from './pwa';
import { useTheme, type ThemePref } from './theme';

const APP_VERSION = '1.1.0';
const CONFIG_KEY = 'render-mw-config';
const jobIdOf = (run: WorkflowRun) => /^Render (\S+) ·/.exec(run.display_title || '')?.[1] ?? '';
const releaseTag = (run: WorkflowRun) => `render-${jobIdOf(run)}`;
type Engine = 'hyperframes' | 'remotion';
type Tab = 'home' | 'render' | 'history' | 'settings';
type Notice = { type: 'success' | 'error' | 'info'; text: string };

const TABS: { id: Tab; label: string; title: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', title: 'Render Studio', icon: House },
  { id: 'render', label: 'Render', title: 'New render', icon: Clapperboard },
  { id: 'history', label: 'History', title: 'Render history', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', title: 'Settings', icon: SettingsIcon },
];
const isTab = (value: unknown): value is Tab => TABS.some((tab) => tab.id === value);

const fmtSize = (n: number) => n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
const shortDate = (s: string) => new Date(s).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const FAILED_CONCLUSIONS = new Set(['failure', 'timed_out', 'startup_failure']);
const CONCLUSION_LABELS: Record<string, string> = {
  success: 'Completed', failure: 'Failed', timed_out: 'Timed out', startup_failure: 'Failed to start',
  cancelled: 'Cancelled', skipped: 'Skipped', action_required: 'Needs approval', neutral: 'Neutral', stale: 'Expired',
};
const FALLBACK_REASON = 'The reason could not be loaded. Open the run on GitHub for the full log.';
const runTitle = (run: WorkflowRun) => run.display_title || `Run #${run.run_number}`;

const statusTone = (run: WorkflowRun): Tone => {
  if (run.status !== 'completed') return 'live';
  if (run.conclusion === 'success') return 'good';
  if (run.conclusion && !FAILED_CONCLUSIONS.has(run.conclusion)) return 'warn';
  return 'bad';
};
const statusText = (run: WorkflowRun) => run.status === 'completed'
  ? (CONCLUSION_LABELS[run.conclusion || ''] ?? run.conclusion ?? 'Failed')
  : run.status === 'in_progress' ? 'Rendering' : run.status === 'queued' ? 'Queued' : run.status;
const StatusIcon = ({ tone }: { tone: Tone }) => tone === 'live' ? <LoaderCircle size={20} className="spin" /> : tone === 'good' ? <Check size={20} /> : tone === 'warn' ? <Ban size={20} /> : <X size={20} />;

function RunCard({ run, reason, release, deleting, onDelete }: { run: WorkflowRun; reason: string; release?: Release; deleting: boolean; onDelete: (run: WorkflowRun) => void }) {
  const tone = statusTone(run);
  const video = release?.assets.find((asset) => asset.name.endsWith('.mp4'));
  return <article className="card run">
    <div className="run-top">
      <div className={`run-icon ${tone}`}><StatusIcon tone={tone} /></div>
      <div className="run-main"><b>{run.display_title || run.name}</b><small>Run #{run.run_number} · {shortDate(run.created_at)}</small></div>
      <StatusChip tone={tone}>{statusText(run)}</StatusChip>
    </div>
    {reason && <p className={`run-reason ${tone}`}>{reason}</p>}
    <div className="run-actions">
      <a className="btn btn-tonal" href={release?.html_url ?? run.html_url} target="_blank" rel="noreferrer"><ExternalLink size={18} /> {release ? 'Files & log' : 'GitHub'}</a>
      {video && <a className="btn btn-primary" href={video.browser_download_url} target="_blank" rel="noreferrer"><ArrowDownToLine size={18} /> Download</a>}
    </div>
    {run.status === 'completed' && <button className="btn btn-text btn-delete" onClick={() => onDelete(run)} disabled={deleting}>
      {deleting ? <LoaderCircle size={18} className="spin" /> : <Trash2 size={18} />} {deleting ? 'Deleting…' : 'Delete'}
    </button>}
  </article>;
}

const RunSkeletons = () => <>{[0, 1, 2].map((i) => <div className="card run" key={i} aria-hidden="true">
  <div className="run-top"><Skeleton w={40} h={40} r={12} /><div className="run-main"><Skeleton w="70%" h={15} /><Skeleton w="45%" h={12} /></div><Skeleton w={68} h={26} r={13} /></div>
  <div className="run-actions"><Skeleton h={48} r={14} /></div>
</div>)}</>;

export default function App() {
  const [tab, setTab] = useState<Tab>(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    return isTab(requested) ? requested : 'home';
  });
  const [engine, setEngine] = useState<Engine>('hyperframes');
  const [file, setFile] = useState<File | null>(null);
  const [validating, setValidating] = useState(false);
  const [zipInfo, setZipInfo] = useState('');
  const [fps, setFps] = useState('30');
  const [quality, setQuality] = useState('standard');
  const [compositionId, setCompositionId] = useState('');
  const [entryFile, setEntryFile] = useState('src/index.ts');
  const [owner, setOwner] = useState('harvey-moeid');
  const [repo, setRepo] = useState('render-mw');
  const [storage, setStorage] = useState('render-mw-storage');
  const [releases, setReleases] = useState<Record<string, Release>>({});
  const [branch, setBranch] = useState('main');
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [runsLoaded, setRunsLoaded] = useState(false);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [deleting, setDeleting] = useState<number[]>([]);
  const [failures, setFailures] = useState<Record<number, string>>({});
  const [waiting, setWaiting] = useState(false); // a render was just dispatched and its run has not shown up yet
  const [tick, setTick] = useState(0); // bumped after every refresh so polling keeps going, even after an error
  const [notifyOn, setNotifyOn] = useState(notificationsEnabled);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRef = useRef<Tab>(tab);
  const prevActive = useRef<Set<number>>(new Set());
  const requestedReasons = useRef<Set<number>>(new Set());
  const pending = useRef<{ jobId: string; deadline: number } | null>(null);
  const pollErrors = useRef(0);
  tabRef.current = tab;

  const [themePref, setThemePref] = useTheme();
  const online = useOnline();
  const applyUpdate = useAppUpdate();
  const { canInstall, installed, install } = useInstall();

  const config = useMemo<GitHubConfig>(() => ({ owner: owner.trim(), repo: repo.trim(), storage: storage.trim(), branch: branch.trim() || 'main', token }), [owner, repo, storage, branch, token]);
  const isConfigured = Boolean(owner.trim() && repo.trim() && storage.trim() && branch.trim() && token);

  // ---- Navigation: real browser history so the Android back button behaves like a native app.
  useEffect(() => {
    window.history.replaceState({ tab: tabRef.current }, '');
    const onPop = (event: PopStateEvent) => setTab(isTab(event.state?.tab) ? event.state.tab : 'home');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = useCallback((next: Tab) => {
    if (tabRef.current !== next) {
      window.history.pushState({ tab: next }, '', `?tab=${next}`);
      tabRef.current = next;
      setTab(next);
    }
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(CONFIG_KEY);
    if (saved) {
      try { const parsed = JSON.parse(saved); setOwner(parsed.owner || ''); setRepo(parsed.repo || ''); setStorage(parsed.storage || ''); setBranch(parsed.branch || 'main'); }
      catch { localStorage.removeItem(CONFIG_KEY); }
    }
  }, []);

  // Snackbar auto-dismiss (errors stay a little longer).
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.type === 'error' ? 9000 : 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const setSelectedFile = async (next: File | null) => {
    setFile(null); setZipInfo(''); setNotice(null);
    if (!next) return;
    if (!next.name.toLowerCase().endsWith('.zip')) { setNotice({ type: 'error', text: 'Choose a .zip file.' }); return; }
    if (next.size > 25 * 1024 * 1024) { setNotice({ type: 'error', text: 'Browser uploads are limited to 25 MB. For a larger ZIP, upload it to the repository directly or use external storage.' }); return; }
    setValidating(true);
    try {
      const zip = await JSZip.loadAsync(next);
      const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir && !name.startsWith('__MACOSX/'));
      if (!names.length) throw new Error('This ZIP is empty.');
      if (engine === 'hyperframes' && !names.some((name) => { const parts = name.split('/'); return parts.at(-1) === 'index.html' && parts.length <= 2; })) {
        throw new Error('A HyperFrames ZIP must contain index.html at the ZIP root or one folder below it.');
      }
      if (engine === 'remotion' && !names.some((name) => name.split('/').at(-1) === 'package.json')) {
        throw new Error('A Remotion ZIP must include package.json.');
      }
      if (names.some((name) => { const normalized = name.replaceAll('\\', '/'); return normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.split('/').includes('..'); })) throw new Error('This ZIP contains unsafe paths (absolute or containing "..").');
      setFile(next); setZipInfo(`${names.length} files · ${fmtSize(next.size)}`);
    } catch (error) { setNotice({ type: 'error', text: error instanceof Error ? error.message : 'This file is not a valid ZIP.' }); }
    finally { setValidating(false); }
  };

  const connect = async () => {
    setNotice(null);
    if (!isConfigured) { setNotice({ type: 'error', text: 'Fill in owner, both repositories, branch, and Personal Access Token.' }); return; }
    setBusy(true); setBusyLabel('Connecting…');
    try {
      const data = await verifyConnection(config);
      setRepoName(data.full_name); setConnected(true);
      localStorage.setItem(CONFIG_KEY, JSON.stringify({ owner, repo, storage, branch }));
      if (!data.canWrite) {
        setNotice({ type: 'error', text: `Connected, but this token cannot write to ${data.storage_name}. Renders will fail until it has Contents: Read and write.` });
      } else {
        setNotice({ type: 'success', text: `Connected to ${data.full_name}. The token is kept in this tab’s memory only.` });
      }
      await refreshRuns();
    } catch (error) { setConnected(false); setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not connect to GitHub.' }); }
    finally { setBusy(false); setBusyLabel(''); }
  };

  // Called with the freshly loaded runs. Tells the user when a run they were waiting on has finished.
  const announceFinished = (next: WorkflowRun[], found: Record<string, Release>) => {
    const pendingJob = pending.current;
    const wasActive = prevActive.current;
    const nowActive = new Set<number>();
    const finished: WorkflowRun[] = [];
    let foundPending = false;
    for (const run of next) {
      const isPending = Boolean(pendingJob && run.display_title?.includes(pendingJob.jobId));
      if (isPending) foundPending = true;
      if (run.status !== 'completed') { nowActive.add(run.id); continue; }
      if (wasActive.has(run.id) || isPending) finished.push(run);
    }
    prevActive.current = nowActive;
    if (foundPending) { pending.current = null; setWaiting(false); }
    if (!finished.length) return;

    // Local notification only when the app is in the background; in the foreground the snackbar is enough.
    const alert = (title: string, body: string) => { if (document.hidden && notificationsEnabled()) void showNotification(title, body); };

    const bad = finished.find((run) => run.conclusion !== 'success' && run.conclusion !== 'cancelled');
    if (bad) {
      requestedReasons.current.add(bad.id);
      void getRunFailure(config, bad.id).catch(() => null).then((hint) => {
        // The workflow writes the exact reason into the private release; the step hint is only a fallback.
        const reason = found[releaseTag(bad)]?.body?.trim() || hint;
        setFailures((prev) => ({ ...prev, [bad.id]: reason || FALLBACK_REASON }));
        setNotice({ type: 'error', text: `Render failed: ${runTitle(bad)}. ${reason || 'Open Render history for details.'}` });
        alert('Render failed', runTitle(bad));
      });
      return;
    }
    const cancelled = finished.find((run) => run.conclusion === 'cancelled');
    if (cancelled) { setNotice({ type: 'info', text: `Render cancelled: ${runTitle(cancelled)}.` }); return; }
    setNotice({ type: 'success', text: `Render finished: ${runTitle(finished[0])}. Open History to download the video.` });
    alert('Render finished', runTitle(finished[0]));
  };

  // If the dispatched run never shows up, say so instead of waiting silently.
  const expirePending = () => {
    const p = pending.current;
    if (p && Date.now() > p.deadline) {
      pending.current = null; setWaiting(false);
      setNotice({ type: 'info', text: 'The render was sent, but GitHub has not listed the run yet. If it does not appear soon, check your repository on GitHub.' });
    }
  };

  const refreshRuns = async (silent = false) => {
    if (!isConfigured) return;
    if (!silent) setLoadingRuns(true);
    try {
      const [next, found] = await Promise.all([listRuns(config), listReleases(config)]);
      const byTag = Object.fromEntries(found.map((release) => [release.tag_name, release]));
      setReleases(byTag);
      pollErrors.current = 0;
      announceFinished(next, byTag);
      setRuns(next); setRunsError(null);
    } catch (error) {
      // Background polling only complains after 3 failures in a row, so one hiccup does not spam the snackbar.
      pollErrors.current += 1;
      const message = error instanceof Error ? error.message : 'Could not load render history.';
      if (!silent) setRunsError(message);
      if (silent && pollErrors.current === 3) setNotice({ type: 'error', text: message });
    } finally {
      setRunsLoaded(true);
      expirePending();
      if (!silent) setLoadingRuns(false);
      setTick((value) => value + 1);
    }
  };

  // Load the reason for runs that failed (once per run). The list holds at most 20 runs, so every failed run gets its reason.
  useEffect(() => {
    if (!connected) return;
    const targets = runs.filter((run) => run.status === 'completed' && run.conclusion && run.conclusion !== 'success' && run.conclusion !== 'cancelled' && run.conclusion !== 'skipped' && !requestedReasons.current.has(run.id)).slice(0, 20);
    for (const run of targets) {
      requestedReasons.current.add(run.id);
      getRunFailure(config, run.id)
        .then((reason) => setFailures((prev) => ({ ...prev, [run.id]: reason || FALLBACK_REASON })))
        .catch(() => setFailures((prev) => ({ ...prev, [run.id]: FALLBACK_REASON })));
    }
  }, [runs, connected]);

  // Keep refreshing while a run is queued/rendering or while a just-dispatched run has not appeared yet.
  const hasActiveRun = runs.some((run) => run.status !== 'completed');
  useEffect(() => {
    if (!connected || !(hasActiveRun || waiting)) return;
    const timer = window.setTimeout(() => { void refreshRuns(true); }, hasActiveRun ? 10000 : 4000);
    return () => window.clearTimeout(timer);
  }, [connected, hasActiveRun, waiting, tick]);

  // Coming back online: reload the list automatically.
  useEffect(() => { if (online && connected && runsError) void refreshRuns(); }, [online]);

  const startRender = async () => {
    setNotice(null);
    if (!connected) { setNotice({ type: 'error', text: 'Connect GitHub in Settings first.' }); go('settings'); return; }
    if (!file) { setNotice({ type: 'error', text: 'Choose a composition ZIP first.' }); return; }
    if (engine === 'remotion' && !compositionId.trim()) { setNotice({ type: 'error', text: 'Enter the Remotion composition ID.' }); return; }
    setBusy(true);
    const jobId = makeId();
    try {
      setBusyLabel('Uploading ZIP…');
      await uploadArchive(config, file, jobId);
      setBusyLabel('Starting render…');
      await dispatchRender(config, { engine, job_id: jobId, fps, composition_id: compositionId.trim(), entry_file: entryFile.trim() || 'src/index.ts', quality });
      pending.current = { jobId, deadline: Date.now() + 120000 };
      setWaiting(true);
      setNotice({ type: 'success', text: `Render started. Job ${jobId} is queued.` });
      go('history');
      window.setTimeout(() => { void refreshRuns(true); }, 2500);
    } catch (error) { setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not start the render.' }); }
    finally { setBusy(false); setBusyLabel(''); }
  };

  const handleDelete = async (run: WorkflowRun) => {
    if (!window.confirm(`Delete "${runTitle(run)}"?\n\nThis removes the video, log, uploaded ZIP and job history. It cannot be undone.`)) return;
    setDeleting((prev) => [...prev, run.id]);
    try {
      await deleteJob(config, run.id, jobIdOf(run));
      setRuns((prev) => prev.filter((item) => item.id !== run.id));
      setNotice({ type: 'success', text: `Deleted ${runTitle(run)}.` });
    } catch (error) { setNotice({ type: 'error', text: `Could not delete: ${error instanceof Error ? error.message : 'unknown error'}` }); }
    finally { setDeleting((prev) => prev.filter((id) => id !== run.id)); }
  };

  const reasonFor = (run: WorkflowRun) => {
    if (run.status !== 'completed' || run.conclusion === 'success' || run.conclusion === 'skipped') return '';
    if (run.conclusion === 'cancelled') return 'This run was cancelled on GitHub.';
    return releases[releaseTag(run)]?.body?.trim() || (failures[run.id] ?? 'Checking what went wrong…');
  };

  // ---- PWA actions
  const handleInstall = async () => {
    const accepted = await install();
    if (accepted) setNotice({ type: 'success', text: 'Render Studio is being added to your home screen.' });
  };
  const toggleNotifications = async (next: boolean) => {
    if (!next) { setNotificationsPref(false); setNotifyOn(false); return; }
    if (!notificationsSupported()) { setNotice({ type: 'error', text: 'This browser does not support notifications.' }); return; }
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') { setNotice({ type: 'error', text: 'Notifications are blocked. Allow them in Chrome’s site settings, then try again.' }); return; }
    setNotificationsPref(true); setNotifyOn(true);
    void showNotification('Notifications are on', 'You will be told when a render finishes.');
  };
  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    const result = await checkForUpdate();
    setCheckingUpdate(false);
    setNotice(result === 'available' ? { type: 'info', text: 'A new version is ready. Tap Update at the top.' }
      : result === 'latest' ? { type: 'success', text: `You’re on the latest version (v${APP_VERSION}).` }
      : result === 'error' ? { type: 'error', text: 'Could not check for updates. Check your connection.' }
      : { type: 'info', text: 'Updates are checked automatically in the installed app.' });
  };

  const counts = useMemo(() => ({
    running: runs.filter((run) => run.status !== 'completed').length,
    done: runs.filter((run) => run.status === 'completed' && run.conclusion === 'success').length,
    failed: runs.filter((run) => run.status === 'completed' && run.conclusion && FAILED_CONCLUSIONS.has(run.conclusion)).length,
  }), [runs]);

  const current = TABS.find((item) => item.id === tab)!;
  const latest = runs[0];

  // ---- Screens ---------------------------------------------------------------
  const homeScreen = <>
    <section className="hero">
      <span className="hero-kicker"><Cloud size={14} /> Cloud renderer</span>
      <h1>Render videos from your phone</h1>
      <p>Upload a HyperFrames or Remotion ZIP. GitHub Actions renders the MP4 for you.</p>
      <button className="btn btn-light" onClick={() => go('render')}>New render <ArrowRight size={20} /></button>
    </section>

    {canInstall && !installed && <section className="card banner-card">
      <span className="row-icon"><Smartphone size={22} /></span>
      <div><b>Install the app</b><small>Add Render Studio to your home screen for faster access.</small></div>
      <button className="btn btn-primary btn-sm" onClick={() => void handleInstall()}>Install</button>
    </section>}

    {!connected ? <section className="card">
      <div className="card-head"><span className="row-icon"><Github size={22} /></span><div><h2>Connect GitHub</h2><p>Link the render repository and its private storage.</p></div></div>
      <button className="btn btn-primary btn-block" onClick={() => go('settings')}>Set up connection <ArrowRight size={20} /></button>
    </section> : <>
      <section className="stats" aria-label="Render summary">
        {[{ label: 'Running', value: counts.running, tone: 'live' }, { label: 'Completed', value: counts.done, tone: 'good' }, { label: 'Failed', value: counts.failed, tone: 'bad' }].map((stat) =>
          <div className="card stat" key={stat.label}>{runsLoaded ? <strong className={stat.tone}>{stat.value}</strong> : <Skeleton w={28} h={28} r={8} />}<small>{stat.label}</small></div>)}
      </section>
      <div className="section-title"><h2>Latest job</h2>{runs.length > 1 && <button className="link" onClick={() => go('history')}>See all</button>}</div>
      {!runsLoaded ? <RunSkeletons /> : runsError && !latest ? <ErrorState title="Couldn’t load jobs" text={runsError} onRetry={() => void refreshRuns()} busy={loadingRuns} />
        : latest ? <RunCard run={latest} reason={reasonFor(latest)} release={releases[releaseTag(latest)]} deleting={deleting.includes(latest.id)} onDelete={(r) => void handleDelete(r)} />
        : <EmptyState icon={<Clapperboard size={26} />} title="No renders yet" text="Your first render will show up here." action={<button className="btn btn-tonal" onClick={() => go('render')}>Create a render</button>} />}
    </>}
  </>;

  const renderScreen = <>
    <section className="card">
      <div className="card-head"><span className="step">1</span><div><h2>Engine</h2><p>Pick how your composition is built.</p></div></div>
      <div className="engines">
        <button className={`engine ${engine === 'hyperframes' ? 'on' : ''}`} onClick={() => { setEngine('hyperframes'); setFile(null); setZipInfo(''); }} aria-pressed={engine === 'hyperframes'}>
          <span className="engine-icon"><Layers3 size={22} /></span><b>HyperFrames</b><small>HTML / CSS</small>{engine === 'hyperframes' && <Check size={18} className="engine-check" />}
        </button>
        <button className={`engine ${engine === 'remotion' ? 'on' : ''}`} onClick={() => { setEngine('remotion'); setFile(null); setZipInfo(''); }} aria-pressed={engine === 'remotion'}>
          <span className="engine-icon"><Video size={22} /></span><b>Remotion</b><small>React</small>{engine === 'remotion' && <Check size={18} className="engine-check" />}
        </button>
      </div>
    </section>

    <section className="card">
      <div className="card-head"><span className="step">2</span><div><h2>Composition ZIP</h2><p>{engine === 'hyperframes' ? 'Needs index.html plus your assets.' : 'Needs package.json and your Remotion source.'}</p></div></div>
      <input ref={fileRef} type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden onChange={(e) => { void setSelectedFile(e.target.files?.[0] || null); e.target.value = ''; }} />
      <div className={`drop ${file ? 'has-file' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void setSelectedFile(e.dataTransfer.files?.[0] || null); }}
        onClick={() => fileRef.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}>
        <div className="drop-icon">{validating ? <LoaderCircle className="spin" size={26} /> : file ? <FileArchive size={26} /> : <CloudUpload size={26} />}</div>
        <b>{validating ? 'Checking ZIP…' : file ? file.name : 'Tap to choose a ZIP'}</b>
        <span>{file ? zipInfo : 'Max 25 MB · source and assets included'}</span>
      </div>
      {file && <button className="btn btn-text" onClick={() => void setSelectedFile(null)}><X size={18} /> Remove file</button>}
      {engine === 'remotion' && <div className="fields">
        <label className="field">Composition ID<input value={compositionId} onChange={(e) => setCompositionId(e.target.value)} placeholder="e.g. MyVideo" autoCapitalize="off" autoCorrect="off" /></label>
        <label className="field">Entry file<input value={entryFile} onChange={(e) => setEntryFile(e.target.value)} placeholder="src/index.ts" autoCapitalize="off" autoCorrect="off" /></label>
      </div>}
    </section>

    <section className="card">
      <div className="card-head"><span className="step">3</span><div><h2>Output</h2><p>MP4 · H.264, playable almost everywhere.</p></div></div>
      {engine === 'hyperframes' && <div className="group"><span className="label">Frame rate</span>
        <Segmented label="Frame rate" value={fps} onChange={setFps} options={['24', '25', '30', '50', '60'].map((value) => ({ id: value, label: value, sub: 'fps' }))} /></div>}
      {engine === 'remotion' && <p className="hint"><ShieldCheck size={16} /> Remotion uses the frame rate set in your composition.</p>}
      <div className="group"><span className="label">Quality</span>
        <Segmented label="Quality" value={quality} onChange={setQuality} options={[{ id: 'draft', label: 'Draft', sub: 'Faster' }, { id: 'standard', label: 'Standard', sub: 'Balanced' }, { id: 'high', label: 'High', sub: 'Best' }]} /></div>
      <Row icon={<Cloud size={20} />} title={connected ? repoName : 'Cloud renderer'} text={connected ? `Branch: ${branch}` : 'Connect GitHub in Settings'} />
    </section>
  </>;

  const historyScreen = <>
    <div className="section-title"><h2>Recent jobs</h2><button className="icon-btn" onClick={() => void refreshRuns()} disabled={loadingRuns || !connected} aria-label="Refresh"><RefreshCw size={22} className={loadingRuns ? 'spin' : ''} /></button></div>
    {!connected ? <EmptyState icon={<Github size={26} />} title="Connect your repository" text="Connect GitHub to see your render jobs." action={<button className="btn btn-primary" onClick={() => go('settings')}>Open settings</button>} />
      : !runsLoaded || (loadingRuns && !runs.length) ? <RunSkeletons />
      : runsError && !runs.length ? <ErrorState title="Couldn’t load history" text={runsError} onRetry={() => void refreshRuns()} busy={loadingRuns} />
      : !runs.length ? <EmptyState icon={<Clock3 size={26} />} title="No render jobs yet" text="Your renders will appear here after you start one." action={<button className="btn btn-primary" onClick={() => go('render')}>Create first render</button>} />
      : <>{runs.map((run) => <RunCard key={run.id} run={run} reason={reasonFor(run)} release={releases[releaseTag(run)]} deleting={deleting.includes(run.id)} onDelete={(r) => void handleDelete(r)} />)}<p className="footnote">Showing the latest 20 jobs.</p></>}
  </>;

  const settingsScreen = <>
    <section className="card">
      <div className="card-head"><span className="row-icon"><Github size={22} /></span><div><h2>GitHub connection</h2><p>Use a fine-grained token for both repositories.</p></div>
        <StatusChip tone={connected ? 'good' : 'warn'}>{connected ? 'Connected' : 'Not connected'}</StatusChip></div>
      <div className="fields">
        <label className="field">Repository owner<input value={owner} onChange={(e) => { setOwner(e.target.value); setConnected(false); }} placeholder="your-github-username" autoComplete="off" autoCapitalize="off" autoCorrect="off" /></label>
        <label className="field">Private storage repository<input value={storage} onChange={(e) => { setStorage(e.target.value); setConnected(false); }} placeholder="video-render-storage" autoComplete="off" autoCapitalize="off" autoCorrect="off" /></label>
        <label className="field">Render repository<input value={repo} onChange={(e) => { setRepo(e.target.value); setConnected(false); }} placeholder="video-render-project" autoComplete="off" autoCapitalize="off" autoCorrect="off" /></label>
        <label className="field">Branch<input value={branch} onChange={(e) => { setBranch(e.target.value); setConnected(false); }} placeholder="main" autoCapitalize="off" autoCorrect="off" /></label>
        <label className="field">Personal Access Token
          <span className="token"><KeyRound size={20} /><input type={showToken ? 'text' : 'password'} value={token} onChange={(e) => { setToken(e.target.value); setConnected(false); }} placeholder="github_pat_…" autoComplete="off" autoCapitalize="off" autoCorrect="off" /><button type="button" onClick={() => setShowToken(!showToken)}>{showToken ? 'Hide' : 'Show'}</button></span>
        </label>
      </div>
      <details className="perms"><summary><ShieldCheck size={18} /> Required token permissions</summary>
        <ul>
          <li><code>Contents: Read and write</code> saves the ZIP and reads results in the storage repository.</li>
          <li><code>Actions: Read and write</code> starts renders and reads history.</li>
          <li><code>Metadata: Read</code> reads repository info.</li>
        </ul>
        <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a fine-grained token <ExternalLink size={14} /></a>
      </details>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={() => void connect()} disabled={busy}>{busy ? <><LoaderCircle size={18} className="spin" /> {busyLabel || 'Connecting…'}</> : <><Github size={18} /> Test connection</>}</button>
        {connected && <button className="btn btn-tonal" onClick={() => { setConnected(false); setToken(''); setNotice({ type: 'info', text: 'Token cleared from this tab.' }); }}>Disconnect</button>}
      </div>
    </section>

    <section className="card">
      <div className="card-head"><div><h2>Appearance</h2><p>Match your phone or pick a theme.</p></div></div>
      <Segmented<ThemePref> label="Theme" value={themePref} onChange={setThemePref} options={[
        { id: 'system', label: <><Smartphone size={18} /> Auto</> }, { id: 'light', label: <><Sun size={18} /> Light</> }, { id: 'dark', label: <><Moon size={18} /> Dark</> }]} />
    </section>

    <section className="card list">
      <div className="card-head"><div><h2>App</h2></div></div>
      {installed ? <Row icon={<Check size={20} />} title="Installed" text="Running as an app on your device." />
        : canInstall ? <Row icon={<Download size={20} />} title="Install app" text="Add to your home screen." end={<button className="btn btn-primary btn-sm" onClick={() => void handleInstall()}>Install</button>} />
        : <Row icon={<Download size={20} />} title="Install app" text="In Chrome, open the ⋮ menu and choose Install app." />}
      {notificationsSupported() && <Row icon={<Bell size={20} />} title="Render notifications" text="Alert me when a render finishes while the app is in the background." end={<Switch checked={notifyOn} onChange={(next) => void toggleNotifications(next)} label="Render notifications" />} />}
      <Row icon={<RefreshCw size={20} className={checkingUpdate ? 'spin' : ''} />} title={`Version ${APP_VERSION}`} text={applyUpdate ? 'A new version is ready.' : 'Check for the latest version.'}
        end={<button className="btn btn-tonal btn-sm" onClick={() => applyUpdate ? applyUpdate() : void handleCheckUpdate()} disabled={checkingUpdate}>{applyUpdate ? 'Update' : 'Check'}</button>} />
    </section>

    <section className="card note"><LockKeyhole size={20} /><div><b>Security note</b><p>The token is kept in memory for this tab only. It is never saved or embedded in the site. Limit it to these two repositories and revoke the token when you no longer need it.</p></div></section>
  </>;

  const screens: Record<Tab, ReactNode> = { home: homeScreen, render: renderScreen, history: historyScreen, settings: settingsScreen };

  return <div className="app">
    <div className="top">
      <header className="appbar">
        <div className="appbar-title"><img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={32} height={32} /><h1>{current.title}</h1></div>
        <button className="pill" onClick={() => go('settings')} aria-label={connected ? `Connected to ${repoName}` : 'GitHub not connected'}><i className={connected ? 'on' : ''} />{connected ? 'Connected' : 'Not connected'}</button>
      </header>
      {!online && <div className="banner offline" role="status"><WifiOff size={18} /> You’re offline. Showing what was last loaded.</div>}
      {applyUpdate && <div className="banner update" role="status"><RefreshCw size={18} /> A new version is ready. <button onClick={applyUpdate}>Update</button></div>}
    </div>

    <main className={`screen ${tab === 'render' ? 'has-action' : ''}`} key={tab}>{screens[tab]}</main>

    {tab === 'render' && <div className="action-bar">
      <button className="btn btn-primary btn-lg btn-block" onClick={() => void startRender()} disabled={busy || validating}>
        {busy ? <><LoaderCircle size={22} className="spin" /> {busyLabel || 'Processing…'}</> : connected ? <>Start render <ArrowRight size={22} /></> : <>Connect GitHub to render <ArrowRight size={22} /></>}
      </button>
    </div>}

    {notice && <div className={`snackbar ${notice.type} ${tab === 'render' ? 'above-action' : ''}`} role="status">
      <span className="snack-icon">{notice.type === 'success' ? <Check size={20} /> : notice.type === 'error' ? <CircleAlert size={20} /> : <Clock3 size={20} />}</span>
      <p>{notice.text}</p><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={20} /></button>
    </div>}

    <nav className="nav" aria-label="Main">
      <div className="nav-inner">
        {TABS.map(({ id, label, icon: Icon }) => <button key={id} className="nav-item" aria-current={tab === id ? 'page' : undefined}
          onClick={() => { go(id); if (id === 'history' && connected) void refreshRuns(true); }}>
          <span className="nav-pill"><Icon size={24} strokeWidth={tab === id ? 2.4 : 2} />{id === 'history' && counts.running > 0 && <em className="nav-badge">{counts.running}</em>}</span>{label}
        </button>)}
      </div>
    </nav>
  </div>;
}
