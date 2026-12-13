import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const downloadRoot = path.join(rootDir, 'storage', 'downloads');
const extractor = path.join(rootDir, '.venv', 'bin', 'yt-dlp');
const app = express();
const port = Number(process.env.PORT || 3001);
const jobs = new Map();
const MAX_ACTIVE_JOBS = 3;
const JOB_TTL = 30 * 60 * 1000;

// Every message a visitor can read has a short code, so the page can show it in the visitor's own language
// (the words live in src/locales under `api.<code>`). The English text here is the fallback.
const MESSAGES = {
  invalidUrl: 'Paste a valid post URL to continue.',
  notAUrl: 'That doesn’t look like a valid URL. Include https:// and try again.',
  onlyHttp: 'Only public http and https links are supported.',
  siteNotSupported: 'This site isn’t supported yet. Try a link from one of the platforms below.',
  extractorTimeout: 'The platform took too long to respond. Please try again.',
  unreadableInfo: 'The media information returned an unreadable response.',
  queueFull: 'The download queue is full. Please try again in a moment.',
  badFormat: 'Choose a valid download format.',
  tooManyLookups: 'Too many media lookups. Please wait a few minutes and try again.',
  tooManyDownloads: 'Too many download requests. Please wait a few minutes and try again.',
  fileNotReady: 'This file is not ready or has expired.',
  jobExpired: 'This download has expired. Please start it again.',
  serverError: 'Something went wrong on our end. Please try again.',
  extractorUnsupported: 'This post URL isn’t supported yet. Try another public post link.',
  extractorPrivate: 'This post is private, unavailable, or requires sign-in. Pull only works with public posts.',
  extractorRateLimited: 'The platform is rate-limiting requests. Please wait a moment and try again.',
  extractorMissing: 'This post could not be found or is no longer available.',
  extractorTooLarge: 'This file is larger than the 500 MB download limit.',
  extractorFailed: 'We couldn’t retrieve this media. Check that the post is public and try again.',
  downloadTimeout: 'The download took too long and was stopped. Please try a smaller file.',
  extractorNotStarted: 'The media extractor could not be started.',
  noFile: 'The download finished, but the media file could not be prepared.',
};

function fail(code, status) {
  return Object.assign(new Error(MESSAGES[code]), { status, code });
}

await mkdir(downloadRoot, { recursive: true });
const staleDownloads = (await readdir(downloadRoot)).filter((name) => /^[0-9a-f-]{36}$/i.test(name));
await Promise.all(staleDownloads.map((name) => rm(path.join(downloadRoot, name), { recursive: true, force: true })));

app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const inspectLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: MESSAGES.tooManyLookups, code: 'tooManyLookups' },
});
const downloadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: MESSAGES.tooManyDownloads, code: 'tooManyDownloads' },
});

const platforms = [
  { id: 'youtube', name: 'YouTube', domains: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] },
  { id: 'instagram', name: 'Instagram', domains: ['instagram.com'] },
  { id: 'tiktok', name: 'TikTok', domains: ['tiktok.com'] },
  { id: 'x', name: 'X', domains: ['x.com', 'twitter.com'] },
  { id: 'facebook', name: 'Facebook', domains: ['facebook.com', 'fb.watch'] },
  { id: 'reddit', name: 'Reddit', domains: ['reddit.com', 'redd.it'] },
  { id: 'pinterest', name: 'Pinterest', domains: ['pinterest.com', 'pin.it'] },
  { id: 'vimeo', name: 'Vimeo', domains: ['vimeo.com'] },
  { id: 'threads', name: 'Threads', domains: ['threads.net'] },
  { id: 'snapchat', name: 'Snapchat', domains: ['snapchat.com'] },
  { id: 'tumblr', name: 'Tumblr', domains: ['tumblr.com'] },
  { id: 'twitch', name: 'Twitch', domains: ['twitch.tv'] },
];

function validatePostUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) {
    throw fail('invalidUrl', 400);
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw fail('notAUrl', 400);
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw fail('onlyHttp', 400);
  }

  const hostname = url.hostname.toLowerCase();
  const platform = platforms.find((item) =>
    item.domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)),
  );

  if (!platform) {
    throw fail('siteNotSupported', 400);
  }

  return { url: url.toString(), platform };
}

function extractorErrorCode(message = '') {
  const text = message.toLowerCase();
  if (text.includes('unsupported url')) return 'extractorUnsupported';
  if (text.includes('private') || text.includes('login') || text.includes('cookies') || text.includes('sign in')) {
    return 'extractorPrivate';
  }
  if (text.includes('429') || text.includes('too many requests')) return 'extractorRateLimited';
  if (text.includes('copyright') || text.includes('removed') || text.includes('not found') || text.includes('404')) {
    return 'extractorMissing';
  }
  if (text.includes('maximum file size') || text.includes('file is larger')) return 'extractorTooLarge';
  return 'extractorFailed';
}

function runExtractor(url) {
  return new Promise((resolve, reject) => {
    const child = spawn(extractor, [
      '--ignore-config',
      '--dump-single-json',
      '--yes-playlist',
      '--playlist-items', '1',
      '--no-warnings',
      '--socket-timeout', '15',
      '--retries', '2',
      '--extractor-retries', '2',
      '--js-runtimes', 'node',
      '--', url,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    let stdout = '';
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(fail('extractorTimeout', 504));
    }, 60000);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < 20_000_000) stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 1_000_000) stderr += chunk.toString();
    });
    child.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(fail(extractorErrorCode(stderr), 422));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(fail('unreadableInfo', 500));
      }
    });
  });
}

function normalizeMedia(info, platform, sourceUrl) {
  const media = info.entries?.find(Boolean) || info;
  const imageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
  const isImage = imageExtensions.includes(String(media.ext || '').toLowerCase())
    || (media.vcodec === 'none' && media.acodec === 'none');
  const heights = (media.formats || [])
    .map((format) => format.height)
    .filter((height) => Number.isFinite(height));
  const thumbnails = media.thumbnails || [];
  const thumbnail = media.thumbnail || thumbnails.at(-1)?.url || info.thumbnail || null;

  return {
    id: String(media.id || info.id || randomUUID()),
    title: String(media.title || info.title || 'Untitled post').replace(/\s+/g, ' ').trim(),
    creator: media.uploader || media.channel || media.creator || info.uploader || info.channel || '',
    platform: platform.name,
    platformId: platform.id,
    sourceUrl: media.webpage_url || info.webpage_url || sourceUrl,
    thumbnail,
    duration: Number(media.duration || info.duration || 0),
    mediaType: isImage ? 'image' : 'video',
    itemCount: info.entries?.length || 1,
    maxHeight: heights.length ? Math.max(...heights) : 0,
    viewCount: media.view_count || info.view_count || null,
  };
}

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    progress: job.progress,
    speed: job.speed,
    eta: job.eta,
    fileName: job.fileName,
    title: job.title,
    mediaType: job.mediaType,
    error: job.error,
    errorCode: job.errorCode,
  };
}

async function findDownloadedFile(directory) {
  const files = await readdir(directory, { withFileTypes: true });
  const file = files.find((entry) => entry.isFile() && !/\.(part|ytdl|temp|tmp)$/i.test(entry.name));
  return file ? path.join(directory, file.name) : null;
}

async function cleanupJob(job) {
  clearTimeout(job.cleanupTimer);
  await rm(job.directory, { recursive: true, force: true }).catch(() => {});
  jobs.delete(job.id);
}

function scheduleCleanup(job) {
  clearTimeout(job.cleanupTimer);
  job.cleanupTimer = setTimeout(() => cleanupJob(job), JOB_TTL);
  job.cleanupTimer.unref();
}

function startDownload(job, url, quality) {
  const args = [
    '--ignore-config',
    '--newline',
    '--yes-playlist',
    '--playlist-items', '1',
    '--max-filesize', '500M',
    '--socket-timeout', '20',
    '--retries', '2',
    '--extractor-retries', '2',
    '--js-runtimes', 'node',
    '--windows-filenames',
    '--trim-filenames', '120',
    '--paths', job.directory,
    '--output', '%(title).70B-%(id)s.%(ext)s',
    '--progress-template', 'download:PULL_PROGRESS:%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s',
    '--print', 'after_move:PULL_FILE:%(filepath)s',
  ];

  if (quality === 'audio') {
    args.push('-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '0');
  } else if (quality === 'image') {
    args.push('-f', 'best');
  } else {
    const heightFilter = ['1080', '720', '480'].includes(quality) ? `[height<=${quality}]` : '';
    args.push('-f', `bv*${heightFilter}+ba/b${heightFilter}`, '--merge-output-format', 'mp4');
  }
  args.push('--', url);

  const child = spawn(extractor, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  job.child = child;
  job.status = 'downloading';
  let stderr = '';

  const handleOutput = (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.includes('PULL_PROGRESS:')) {
        const progressText = line.split('PULL_PROGRESS:')[1] || '';
        const [percent = '', speed = '', eta = ''] = progressText.split('|');
        const parsed = Number.parseFloat(percent.replace('%', ''));
        if (Number.isFinite(parsed)) job.progress = Math.min(99, Math.max(0, Math.round(parsed)));
        job.speed = speed.trim() === 'Unknown B/s' ? '' : speed.trim();
        job.eta = eta.trim();
      } else if (/\[download]\s+([\d.]+)%/.test(line)) {
        job.progress = Math.min(99, Math.round(Number(RegExp.$1)));
      }
      if (line.includes('[Merger]') || line.includes('[ExtractAudio]') || line.includes('[VideoConvertor]')) {
        job.status = 'processing';
        job.progress = 99;
      }
    }
  };

  child.stdout.on('data', handleOutput);
  child.stderr.on('data', (chunk) => {
    const text = chunk.toString();
    stderr = `${stderr}${text}`.slice(-1_000_000);
    handleOutput(text);
  });

  const timeout = setTimeout(() => {
    child.kill('SIGKILL');
    job.errorCode = 'downloadTimeout';
    job.error = MESSAGES.downloadTimeout;
  }, 10 * 60 * 1000);

  child.on('error', () => {
    clearTimeout(timeout);
    job.status = 'error';
    job.errorCode = 'extractorNotStarted';
    job.error = MESSAGES.extractorNotStarted;
    scheduleCleanup(job);
  });

  child.on('close', async (code) => {
    clearTimeout(timeout);
    delete job.child;
    if (job.status === 'cancelled') return;

    if (code === 0 || code === 101) {
      try {
        const filePath = await findDownloadedFile(job.directory);
        if (!filePath) throw new Error('No media file was created.');
        const fileStats = await stat(filePath);
        job.filePath = filePath;
        job.fileName = path.basename(filePath);
        job.fileSize = fileStats.size;
        job.progress = 100;
        job.status = 'ready';
        job.speed = '';
        job.eta = '';
      } catch {
        job.status = 'error';
        job.errorCode = 'noFile';
        job.error = MESSAGES.noFile;
      }
    } else {
      console.error(`[pull] Download ${job.id} exited with code ${code}: ${stderr.trim()}`);
      job.status = 'error';
      if (!job.errorCode) job.errorCode = extractorErrorCode(stderr);
      job.error = job.error || MESSAGES[job.errorCode];
    }
    scheduleCleanup(job);
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, activeJobs: [...jobs.values()].filter((job) => ['downloading', 'processing'].includes(job.status)).length });
});

app.post('/api/inspect', inspectLimiter, async (req, res, next) => {
  try {
    const { url, platform } = validatePostUrl(req.body.url);
    const info = await runExtractor(url);
    res.json({ media: normalizeMedia(info, platform, url) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/jobs', downloadLimiter, async (req, res, next) => {
  try {
    const { url, platform } = validatePostUrl(req.body.url);
    const quality = String(req.body.quality || 'best');
    if (!['best', '1080', '720', '480', 'audio', 'image'].includes(quality)) {
      throw fail('badFormat', 400);
    }
    const activeJobs = [...jobs.values()].filter((job) => ['downloading', 'processing'].includes(job.status)).length;
    if (activeJobs >= MAX_ACTIVE_JOBS) {
      throw fail('queueFull', 429);
    }

    const id = randomUUID();
    const directory = path.join(downloadRoot, id);
    await mkdir(directory, { recursive: false });
    const job = {
      id,
      directory,
      status: 'downloading',
      progress: 0,
      speed: '',
      eta: '',
      title: String(req.body.title || `${platform.name} media`).slice(0, 160),
      mediaType: quality === 'audio' ? 'audio' : quality === 'image' ? 'image' : 'video',
      createdAt: Date.now(),
    };
    jobs.set(id, job);
    startDownload(job, url, quality);
    res.status(202).json({ job: publicJob(job) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: MESSAGES.jobExpired, code: 'jobExpired' });
  res.json({ job: publicJob(job) });
});

app.get('/api/jobs/:id/file', async (req, res, next) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'ready' || !job.filePath) {
    return res.status(404).json({ error: MESSAGES.fileNotReady, code: 'fileNotReady' });
  }
  scheduleCleanup(job);
  res.download(job.filePath, job.fileName, (error) => {
    if (error && !res.headersSent) next(error);
  });
});

app.delete('/api/jobs/:id', async (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(204).end();
  job.status = 'cancelled';
  job.child?.kill('SIGTERM');
  await cleanupJob(job);
  res.status(204).end();
});

if (process.env.NODE_ENV === 'production') {
  // The theme script is tiny and must never be stale, or a dark phone could see a flash of the light page.
  app.get('/theme.js', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(rootDir, 'dist', 'theme.js'));
  });
  app.use(express.static(path.join(rootDir, 'dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(rootDir, 'dist', 'index.html')));
}

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status === 500) console.error(error);
  // A known code keeps its own message; anything else (a crash, a broken request) gets the plain fallback.
  const code = error.code && MESSAGES[error.code] ? error.code : 'serverError';
  res.status(status).json({ error: MESSAGES[code], code });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Pull API listening on http://0.0.0.0:${port}`);
});
