import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  CheckCircle2,
  Clipboard,
  Clock3,
  Copy,
  Download,
  Film,
  FolderDown,
  Globe2,
  Image as ImageIcon,
  Link2,
  LoaderCircle,
  LockKeyhole,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import {
  FaFacebookF,
  FaInstagram,
  FaPinterestP,
  FaRedditAlien,
  FaSnapchat,
  FaThreads,
  FaTiktok,
  FaTumblr,
  FaTwitch,
  FaVimeoV,
  FaXTwitter,
  FaYoutube,
} from 'react-icons/fa6';
import { LANGS, useI18n } from './i18n.jsx';
import { useReveal } from './lib/reveal.js';
import { useTheme } from './theme.js';

// Where the Opakar home page lives. Change this one line if the address changes.
const OPAKAR_URL = 'https://vyzx-production.up.railway.app';

const PLATFORMS = [
  { id: 'instagram', name: 'Instagram', Icon: FaInstagram, color: '#d9367c', domains: ['instagram.com'] },
  { id: 'tiktok', name: 'TikTok', Icon: FaTiktok, color: '#171917', domains: ['tiktok.com'] },
  { id: 'youtube', name: 'YouTube', Icon: FaYoutube, color: '#ed3026', domains: ['youtube.com', 'youtu.be'] },
  { id: 'x', name: 'X', Icon: FaXTwitter, color: '#171917', domains: ['x.com', 'twitter.com'] },
  { id: 'facebook', name: 'Facebook', Icon: FaFacebookF, color: '#287be0', domains: ['facebook.com', 'fb.watch'] },
  { id: 'reddit', name: 'Reddit', Icon: FaRedditAlien, color: '#ec5427', domains: ['reddit.com', 'redd.it'] },
  { id: 'pinterest', name: 'Pinterest', Icon: FaPinterestP, color: '#c92c35', domains: ['pinterest.com', 'pin.it'] },
  { id: 'vimeo', name: 'Vimeo', Icon: FaVimeoV, color: '#20b8e8', domains: ['vimeo.com'] },
  { id: 'threads', name: 'Threads', Icon: FaThreads, color: '#171917', domains: ['threads.net'] },
  { id: 'snapchat', name: 'Snapchat', Icon: FaSnapchat, color: '#b29b00', domains: ['snapchat.com'] },
  { id: 'tumblr', name: 'Tumblr', Icon: FaTumblr, color: '#34465d', domains: ['tumblr.com'] },
  { id: 'twitch', name: 'Twitch', Icon: FaTwitch, color: '#8757e6', domains: ['twitch.tv'] },
];

function detectPlatform(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return PLATFORMS.find(({ domains }) => domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)));
  } catch {
    return null;
  }
}

function formatDuration(seconds) {
  if (!seconds) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    : `${minutes}:${String(secs).padStart(2, '0')}`;
}

async function apiRequest(path, options) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || ''), { code: data.code || 'serverError' });
  return data;
}

function App() {
  useReveal();
  const { lang, setLang, t } = useI18n();
  const { theme, toggle } = useTheme();
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('idle');
  const [media, setMedia] = useState(null);
  // A message is `{ key }` for our own words, or `{ code, text }` for a message that came from the server.
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [selectedType, setSelectedType] = useState('video');
  const [quality, setQuality] = useState('best');
  const [job, setJob] = useState(null);
  const inputRef = useRef(null);
  const autoDownloaded = useRef(null);
  const detectedPlatform = detectPlatform(url);
  const mediaPlatform = PLATFORMS.find((platform) => platform.id === media?.platformId);
  const isWorking = job && ['downloading', 'processing'].includes(job.status);
  const themeLabel = theme === 'dark' ? t('theme.toLight') : t('theme.toDark');

  // A message from the server carries a code; `api.<code>` is its translation, and the server's own words are the fallback.
  const tr = (code, fallback) => {
    if (!code) return fallback;
    const key = `api.${code}`;
    const text = t(key);
    return text === key ? fallback : text;
  };
  const show = (item) => {
    if (!item) return '';
    if (item.key) return t(item.key);
    return tr(item.code, item.text);
  };
  const formatViews = (views) => {
    if (!views) return '';
    return t('result.views', { n: new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(views) });
  };

  useEffect(() => { document.title = t('title'); }, [t]);

  useEffect(() => {
    if (!job?.id || !['downloading', 'processing'].includes(job.status)) return undefined;
    let cancelled = false;
    let timer;

    const poll = async () => {
      try {
        const data = await apiRequest(`/api/jobs/${job.id}`);
        if (cancelled) return;
        setJob(data.job);
        if (['downloading', 'processing'].includes(data.job.status)) timer = setTimeout(poll, 700);
      } catch (pollError) {
        if (!cancelled) setJob((current) => ({ ...current, status: 'error', error: pollError.message, errorCode: pollError.code }));
      }
    };

    timer = setTimeout(poll, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [job?.id, job?.status]);

  useEffect(() => {
    if (job?.status !== 'ready' || autoDownloaded.current === job.id) return;
    autoDownloaded.current = job.id;
    const link = document.createElement('a');
    link.href = `/api/jobs/${job.id}/file`;
    link.download = job.fileName || 'pull-download';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [job?.status, job?.id, job?.fileName]);

  async function handleInspect(event) {
    event?.preventDefault();
    if (status === 'loading') return;
    if (!url.trim()) {
      setError({ key: 'error.noLink' });
      inputRef.current?.focus();
      return;
    }
    if (isWorking) await fetch(`/api/jobs/${job.id}`, { method: 'DELETE' }).catch(() => {});
    setStatus('loading');
    setError(null);
    setNotice(null);
    setMedia(null);
    setJob(null);
    autoDownloaded.current = null;

    try {
      const data = await apiRequest('/api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      setMedia(data.media);
      setSelectedType(data.media.mediaType === 'image' ? 'image' : 'video');
      setQuality(data.media.mediaType === 'image' ? 'image' : 'best');
      setStatus('success');
    } catch (inspectError) {
      setError({ code: inspectError.code, text: inspectError.message });
      setStatus('error');
    }
  }

  async function handlePaste() {
    setError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setNotice({ key: 'notice.clipboardEmpty' });
      } else {
        setUrl(text.trim());
        setNotice({ key: 'notice.pasted' });
      }
    } catch {
      setNotice({ key: 'notice.clipboardBlocked' });
      inputRef.current?.focus();
    }
  }

  async function handleDownload() {
    if (!media || isWorking) return;
    setError(null);
    const selectedQuality = selectedType === 'audio' ? 'audio' : selectedType === 'image' ? 'image' : quality;
    try {
      const data = await apiRequest('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: media.sourceUrl, quality: selectedQuality, title: media.title }),
      });
      autoDownloaded.current = null;
      setJob(data.job);
    } catch (downloadError) {
      setError({ code: downloadError.code, text: downloadError.message });
    }
  }

  async function cancelDownload() {
    if (job?.id) await fetch(`/api/jobs/${job.id}`, { method: 'DELETE' }).catch(() => {});
    setJob(null);
  }

  function resetDownloader() {
    if (isWorking) fetch(`/api/jobs/${job.id}`, { method: 'DELETE' }).catch(() => {});
    setUrl('');
    setMedia(null);
    setJob(null);
    setError(null);
    setNotice(null);
    setStatus('idle');
    autoDownloaded.current = null;
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function chooseType(type) {
    setSelectedType(type);
    setQuality(type === 'audio' ? 'audio' : type === 'image' ? 'image' : 'best');
    if (job && !isWorking) setJob(null);
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href={OPAKAR_URL} aria-label={t('brand.home')}>
            <img className="logo-img" src="/opakar-logo.png" alt="Opakar" width="608" height="384" />
          </a>
          <span className="header-note">{t('header.note')}</span>
          <div className="header-tools">
            <div className="lang-switch" role="group" aria-label={t('lang.label')}>
              {LANGS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  lang={item.id}
                  className={`lang-btn${lang === item.id ? ' is-on' : ''}`}
                  aria-pressed={lang === item.id}
                  onClick={() => setLang(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button type="button" className="theme-btn" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
              {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className="container main">
        <a className="back" href={`${OPAKAR_URL}/#tools`}>
          <ArrowLeft size={16} aria-hidden="true" /> {t('common.allTools')}
        </a>
        <header className="tool-head">
          <h1>Pull</h1>
          <p>{t('head.desc')}</p>
          <p className="tool-note">{t('head.note')}</p>
        </header>

        <section className="pull-card" aria-label="Media downloader" data-reveal="4">
          <div className="field-row">
            <label className="field-label" htmlFor="pull-url">{t('field.label')}</label>
            {detectedPlatform ? (
              <span className="chip is-found">
                <span className="chip-tile" style={{ color: detectedPlatform.color }}>
                  <detectedPlatform.Icon aria-hidden="true" />
                </span>
                {detectedPlatform.name}
                <CheckCircle2 size={14} aria-hidden="true" />
              </span>
            ) : (
              <span className="chip"><Globe2 size={14} aria-hidden="true" /> {t('field.publicOnly')}</span>
            )}
          </div>

          <form className="url-form" onSubmit={handleInspect}>
            <div className="input-wrap">
              <Link2 className="input-icon" size={20} aria-hidden="true" />
              <input
                id="pull-url"
                className="input"
                ref={inputRef}
                type="url"
                value={url}
                onChange={(event) => { setUrl(event.target.value); setError(null); setNotice(null); }}
                placeholder="https://..."
                aria-label={t('field.urlLabel')}
                autoComplete="url"
                spellCheck="false"
                readOnly={status === 'loading'}
              />
              {url && (
                <button className="clear" type="button" onClick={() => { setUrl(''); inputRef.current?.focus(); }} aria-label={t('field.clear')}>
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="url-actions">
              <button className="btn btn-ghost" type="button" onClick={handlePaste}>
                <Clipboard size={16} aria-hidden="true" /> {t('field.paste')}
              </button>
              <button className="btn btn-primary" type="submit" disabled={status === 'loading'}>
                {status === 'loading' ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : <Zap size={18} aria-hidden="true" />}
                <span>{status === 'loading' ? t('field.fetching') : t('field.fetch')}</span>
              </button>
            </div>
          </form>

          {notice && <p className="msg is-ok" role="status" data-enter><CheckCircle2 size={16} aria-hidden="true" /> <span>{show(notice)}</span></p>}
          {error && <p className="msg is-error" role="alert" data-enter><AlertCircle size={18} aria-hidden="true" /> <span>{show(error)}</span></p>}

          {status === 'loading' && (
            <p className="load-line" role="status" data-enter>
              <LoaderCircle className="spin" size={18} aria-hidden="true" />
              <span>{t('loading.finding')}</span>
            </p>
          )}

          {media && (
            <div className="media-result" data-enter>
              <div className="result-layout">
                <div className="media-preview">
                  {media.thumbnail ? (
                    <img src={media.thumbnail} alt={t('result.previewAlt')} referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <div className="preview-fallback">{media.mediaType === 'image' ? <ImageIcon size={38} aria-hidden="true" /> : <Film size={38} aria-hidden="true" />}</div>
                  )}
                  <span className="preview-tag">
                    {mediaPlatform ? <mediaPlatform.Icon aria-hidden="true" /> : <Globe2 size={12} aria-hidden="true" />} {media.platform}
                  </span>
                  {media.duration > 0 && <span className="preview-tag is-right"><Clock3 size={12} aria-hidden="true" /> {formatDuration(media.duration)}</span>}
                  {media.mediaType === 'image' && <span className="preview-tag is-right"><ImageIcon size={12} aria-hidden="true" /> {t('result.photo')}</span>}
                </div>

                <div className="media-details">
                  <span className="ready-label">{t('result.found')}</span>
                  <h2>{media.title}</h2>
                  <p className="media-byline">
                    {media.creator && <span>{media.creator}</span>}
                    {media.creator && media.viewCount > 0 && <i aria-hidden="true">·</i>}
                    {media.viewCount > 0 && <span>{formatViews(media.viewCount)}</span>}
                  </p>
                  <a className="source-link" href={media.sourceUrl} target="_blank" rel="noreferrer">
                    {t('result.source')} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {media.itemCount > 1 && (
                <p className="msg is-warn"><ImageIcon size={16} aria-hidden="true" /> <span>{t('result.multi')}</span></p>
              )}

              <div className="format-panel">
                {media.mediaType === 'video' ? (
                  <div className="seg" role="tablist" aria-label={t('format.label')}>
                    <button type="button" role="tab" aria-selected={selectedType === 'video'} className={`seg-btn${selectedType === 'video' ? ' is-on' : ''}`} onClick={() => chooseType('video')} disabled={isWorking}>
                      <Film size={16} aria-hidden="true" /> {t('format.video')}
                    </button>
                    <button type="button" role="tab" aria-selected={selectedType === 'audio'} className={`seg-btn${selectedType === 'audio' ? ' is-on' : ''}`} onClick={() => chooseType('audio')} disabled={isWorking}>
                      <AudioLines size={16} aria-hidden="true" /> {t('format.audio')}
                    </button>
                  </div>
                ) : (
                  <div className="format-card">
                    <span className="format-icon" style={{ '--tile': 'var(--blue)' }}><ImageIcon size={20} aria-hidden="true" /></span>
                    <div><strong>{t('format.image')}</strong><span>{t('format.imageSub')}</span></div>
                  </div>
                )}

                {selectedType === 'video' && (
                  <div className="quality-section" key="video">
                    <div className="quality-heading"><span>{t('quality.title')}</span><span>{t('quality.sub')}</span></div>
                    <div className="quality-grid">
                      {[
                        { id: 'best', label: t('quality.best'), sublabel: media.maxHeight ? t('quality.max', { h: media.maxHeight }) : t('quality.available') },
                        { id: '1080', label: '1080p', sublabel: t('quality.fullHd'), height: 1080 },
                        { id: '720', label: '720p', sublabel: t('quality.hd'), height: 720 },
                        { id: '480', label: '480p', sublabel: t('quality.smaller'), height: 480 },
                      ].map((option) => {
                        const unavailable = option.height && media.maxHeight > 0 && media.maxHeight < option.height;
                        return (
                          <button
                            type="button"
                            key={option.id}
                            className={`quality-button${quality === option.id ? ' selected' : ''}`}
                            aria-pressed={quality === option.id}
                            onClick={() => { setQuality(option.id); if (job && !isWorking) setJob(null); }}
                            disabled={isWorking || unavailable}
                            title={unavailable ? t('quality.notAvailable') : ''}
                          >
                            <span>{option.label}{quality === option.id && <Check size={14} aria-hidden="true" />}</span>
                            <small>{unavailable ? t('quality.unavailable') : option.sublabel}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedType === 'audio' && (
                  <div className="format-card" key="audio">
                    <span className="format-icon" style={{ '--tile': 'var(--blue)' }}><AudioLines size={20} aria-hidden="true" /></span>
                    <div><strong>{t('format.audioTitle')}</strong><span>{t('format.audioSub')}</span></div>
                    <CheckCircle2 size={19} aria-hidden="true" />
                  </div>
                )}

                {!job && (
                  <button className="btn btn-primary btn-wide" type="button" onClick={handleDownload}>
                    <Download size={18} aria-hidden="true" /> {t(`download.${selectedType}`)} <ArrowRight size={17} aria-hidden="true" />
                  </button>
                )}

                {isWorking && (
                  <div className="progress-card" role="status" data-enter>
                    <div className="progress-topline">
                      <span><LoaderCircle className="spin" size={18} aria-hidden="true" /> {job.status === 'processing' ? t('progress.preparing') : t('progress.downloading')}</span>
                      <strong>{job.progress}%</strong>
                    </div>
                    <div className="meter" role="progressbar" aria-label={t('progress.label')} aria-valuenow={job.progress} aria-valuemin={0} aria-valuemax={100}>
                      <i style={{ '--pct': `${Math.max(3, job.progress)}%` }} />
                    </div>
                    <div className="progress-meta">
                      <span>
                        {job.status === 'processing'
                          ? t('progress.finishing')
                          : job.speed
                            ? (job.eta ? t('progress.speed', { speed: job.speed, eta: job.eta }) : job.speed)
                            : t('progress.starting')}
                      </span>
                      <button className="btn btn-ghost btn-small" type="button" onClick={cancelDownload}>{t('progress.cancel')}</button>
                    </div>
                  </div>
                )}

                {job?.status === 'ready' && (
                  <div className="download-ready" role="status" data-enter>
                    <span className="ready-check"><Check size={22} aria-hidden="true" /></span>
                    <div className="ready-copy"><strong>{t('ready.title')}</strong><span title={job.fileName}>{job.fileName}</span></div>
                    <a className="btn btn-small" href={`/api/jobs/${job.id}/file`} download={job.fileName}>
                      <Download size={16} aria-hidden="true" /> {t('ready.again')}
                    </a>
                  </div>
                )}

                {job?.status === 'error' && (
                  <div className="job-error" role="alert" data-enter>
                    <AlertCircle size={20} aria-hidden="true" />
                    <div><strong>{t('jobError.title')}</strong><span>{tr(job.errorCode, job.error)}</span></div>
                    <button className="btn btn-small" type="button" onClick={() => setJob(null)}>
                      <RotateCcw size={15} aria-hidden="true" /> {t('jobError.tryAgain')}
                    </button>
                  </div>
                )}
              </div>

              <button className="btn btn-ghost btn-small start-over" type="button" onClick={resetDownloader} disabled={isWorking}>
                <RotateCcw size={14} aria-hidden="true" /> {t('result.another')}
              </button>
            </div>
          )}

          {!media && status !== 'loading' && (
            <div className="card-footer">
              <span>{t('card.worksWith')}</span>
              <div className="mini-platforms">
                {PLATFORMS.slice(0, 7).map(({ id, name, Icon }, index) => <span key={id} title={name} style={{ '--i': index }}><Icon aria-hidden="true" /></span>)}
              </div>
              <span>{t('card.andMore')}</span>
              <span className="no-signup"><LockKeyhole size={14} aria-hidden="true" /> {t('card.noSignup')}</span>
            </div>
          )}
        </section>

        <p className="pull-rule" data-reveal="5">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>{t('rule')}</span>
        </p>

        <div className="trust-row">
          <span data-reveal="5"><CheckCircle2 size={15} aria-hidden="true" /> {t('trust.quality')}</span>
          <span data-reveal="6"><ShieldCheck size={15} aria-hidden="true" /> {t('trust.deleted')}</span>
          <span data-reveal="7"><Zap size={15} aria-hidden="true" /> {t('trust.noAccount')}</span>
        </div>

        <section className="pull-section" id="how-it-works" aria-labelledby="how-title">
          <h2 id="how-title">{t('how.title')}</h2>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <span className="step-icon" style={{ '--tile': 'var(--lime)', '--tilt': '-2deg' }}><Copy size={22} aria-hidden="true" /></span>
              <h3>{t('how.s1')}</h3>
              <p>{t('how.s1p')}</p>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <span className="step-icon" style={{ '--tile': 'var(--pink)', '--tilt': '1.5deg' }}><Film size={22} aria-hidden="true" /></span>
              <h3>{t('how.s2')}</h3>
              <p>{t('how.s2p')}</p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <span className="step-icon" style={{ '--tile': 'var(--blue)', '--tilt': '-1deg' }}><FolderDown size={22} aria-hidden="true" /></span>
              <h3>{t('how.s3')}</h3>
              <p>{t('how.s3p')}</p>
            </article>
          </div>
        </section>

        <section className="privacy-strip" aria-labelledby="privacy-title">
          <div className="privacy-head">
            <ShieldCheck size={24} aria-hidden="true" />
            <h2 id="privacy-title">{t('privacy.title')}</h2>
          </div>
          <div className="privacy-body">
            <p>{t('privacy.body')}</p>
            <div className="privacy-pills">
              <span><Check size={14} aria-hidden="true" /> {t('privacy.noSignup')}</span>
              <span><Check size={14} aria-hidden="true" /> {t('privacy.cleanup')}</span>
              <span><Check size={14} aria-hidden="true" /> {t('privacy.noHistory')}</span>
            </div>
          </div>
        </section>

        <section className="pull-section" id="platforms" aria-labelledby="platforms-title">
          <h2 id="platforms-title">{t('platforms.title')}</h2>
          <div className="platform-grid">
            {PLATFORMS.map(({ id, name, Icon, color }) => (
              <div className="platform-item" key={id}>
                <span className="platform-icon" style={{ color }}><Icon aria-hidden="true" /></span>
                <span>{name}</span>
                <CheckCircle2 size={15} aria-hidden="true" />
              </div>
            ))}
          </div>
          <p className="platform-note">{t('platforms.note')}</p>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <img className="logo-img" src="/opakar-logo.png" alt="Opakar" width="608" height="384" style={{ '--logo-size': '30px' }} />
          <div className="footer-copy">
            <p>{t('footer.line1')}</p>
            <p>{t('footer.line2')}</p>
          </div>
        </div>
      </footer>
    </>
  );
}

export default App;
