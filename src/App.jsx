import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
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
  RotateCcw,
  ShieldCheck,
  Sparkles,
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

function formatViews(views) {
  if (!views) return '';
  return `${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(views)} views`;
}

async function apiRequest(path, options) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function Brand({ footer = false }) {
  return (
    <a className={`brand ${footer ? 'brand-footer' : ''}`} href="#top" aria-label="Pull home">
      <span className="brand-mark"><ArrowDownToLine size={20} strokeWidth={2.5} /></span>
      <span>pull<span className="brand-dot">.</span></span>
    </a>
  );
}

function App() {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('idle');
  const [media, setMedia] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedType, setSelectedType] = useState('video');
  const [quality, setQuality] = useState('best');
  const [job, setJob] = useState(null);
  const inputRef = useRef(null);
  const autoDownloaded = useRef(null);
  const detectedPlatform = detectPlatform(url);
  const mediaPlatform = PLATFORMS.find((platform) => platform.id === media?.platformId);
  const isWorking = job && ['downloading', 'processing'].includes(job.status);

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
        if (!cancelled) setJob((current) => ({ ...current, status: 'error', error: pollError.message }));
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
      setError('Paste a public post link to get started.');
      inputRef.current?.focus();
      return;
    }
    if (isWorking) await fetch(`/api/jobs/${job.id}`, { method: 'DELETE' }).catch(() => {});
    setStatus('loading');
    setError('');
    setNotice('');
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
      setError(inspectError.message);
      setStatus('error');
    }
  }

  async function handlePaste() {
    setError('');
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setNotice('Your clipboard is empty. Copy a post link first.');
      } else {
        setUrl(text.trim());
        setNotice('Link pasted. You’re ready to go.');
      }
    } catch {
      setNotice('Clipboard access is blocked. Press Ctrl+V or ⌘V instead.');
      inputRef.current?.focus();
    }
  }

  async function handleDownload() {
    if (!media || isWorking) return;
    setError('');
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
      setError(downloadError.message);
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
    setError('');
    setNotice('');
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
    <div className="app" id="top">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className="main-nav" aria-label="Main navigation">
            <a className="nav-active" href="#downloader">Downloader</a>
            <a href="#how-it-works">How it works</a>
            <a href="#platforms">Platforms</a>
          </nav>
          <div className="free-badge"><span /> Free to use</div>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-orb hero-orb-one" />
          <div className="hero-orb hero-orb-two" />
          <div className="hero-eyebrow"><Sparkles size={14} /> YOUR FAVORITES, OFFLINE</div>
          <h1 id="hero-title">Save what moves you.<br />Keep it <span className="highlight">forever.</span></h1>
          <p>Photos and videos from your favorite social platforms,<br className="desktop-break" /> saved to your device in a few simple clicks.</p>
        </section>

        <section className="downloader-section" id="downloader" aria-label="Media downloader">
          <div className={`downloader-card ${media ? 'has-media' : ''}`}>
            <div className="card-heading">
              <div className="card-title"><span className="card-title-icon"><Link2 size={16} /></span> Media downloader</div>
              {detectedPlatform ? (
                <div className="detected-platform">
                  <detectedPlatform.Icon style={{ color: detectedPlatform.color }} />
                  {detectedPlatform.name}
                  <CheckCircle2 size={13} />
                </div>
              ) : (
                <div className="public-label"><Globe2 size={13} /> Public posts only</div>
              )}
            </div>

            <form className="url-form" onSubmit={handleInspect}>
              <div className="input-shell">
                <Link2 className="input-link-icon" size={20} />
                <input
                  ref={inputRef}
                  type="url"
                  value={url}
                  onChange={(event) => { setUrl(event.target.value); setError(''); setNotice(''); }}
                  placeholder="Paste a photo or video link here..."
                  aria-label="Social media post URL"
                  autoComplete="url"
                  spellCheck="false"
                  readOnly={status === 'loading'}
                />
                {url && (
                  <button className="clear-button" type="button" onClick={() => { setUrl(''); inputRef.current?.focus(); }} aria-label="Clear URL">
                    <X size={16} />
                  </button>
                )}
                <button className="paste-button" type="button" onClick={handlePaste}>
                  <Clipboard size={15} /> <span>Paste</span>
                </button>
              </div>
              <button className="fetch-button" type="submit" disabled={status === 'loading'}>
                {status === 'loading' ? <LoaderCircle className="spin" size={19} /> : <Zap size={18} fill="currentColor" />}
                <span>{status === 'loading' ? 'Fetching...' : 'Fetch media'}</span>
                {status !== 'loading' && <ArrowRight size={17} />}
              </button>
            </form>

            {notice && <div className="notice-message"><CheckCircle2 size={15} /> {notice}</div>}
            {error && <div className="error-message" role="alert"><AlertCircle size={18} /> <span>{error}</span></div>}

            {status === 'loading' && (
              <div className="fetching-state">
                <div className="fetching-icon"><LoaderCircle className="spin" size={23} /></div>
                <div><strong>Finding your media</strong><span>Getting the post details and available formats...</span></div>
                <div className="loading-dots"><i /><i /><i /></div>
              </div>
            )}

            {media && (
              <div className="media-result">
                <div className="result-layout">
                  <div className="media-preview">
                    {media.thumbnail ? (
                      <img src={media.thumbnail} alt="Post preview" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                    ) : (
                      <div className="preview-fallback">{media.mediaType === 'image' ? <ImageIcon size={38} /> : <Film size={38} />}</div>
                    )}
                    <div className="preview-shade" />
                    <div className="preview-platform">{mediaPlatform ? <mediaPlatform.Icon /> : <Globe2 size={11} />} {media.platform}</div>
                    {media.duration > 0 && <div className="preview-duration"><Clock3 size={12} /> {formatDuration(media.duration)}</div>}
                    {media.mediaType === 'image' && <div className="preview-duration"><ImageIcon size={12} /> Photo</div>}
                  </div>

                  <div className="media-details">
                    <div className="ready-label"><span /> MEDIA FOUND</div>
                    <h2>{media.title}</h2>
                    <p className="media-byline">
                      {media.creator && <span>{media.creator}</span>}
                      {media.creator && media.viewCount > 0 && <i>•</i>}
                      {media.viewCount > 0 && <span>{formatViews(media.viewCount)}</span>}
                    </p>
                    <a className="source-link" href={media.sourceUrl} target="_blank" rel="noreferrer">View original post <ArrowRight size={12} /></a>
                  </div>
                </div>

                {media.itemCount > 1 && (
                  <div className="carousel-note"><ImageIcon size={15} /> This post has multiple items. The first item will be prepared.</div>
                )}

                <div className="format-panel">
                  {media.mediaType === 'video' ? (
                    <div className="type-tabs" role="tablist" aria-label="Media format">
                      <button type="button" role="tab" aria-selected={selectedType === 'video'} className={selectedType === 'video' ? 'selected' : ''} onClick={() => chooseType('video')} disabled={isWorking}>
                        <Film size={16} /> Video
                      </button>
                      <button type="button" role="tab" aria-selected={selectedType === 'audio'} className={selectedType === 'audio' ? 'selected' : ''} onClick={() => chooseType('audio')} disabled={isWorking}>
                        <AudioLines size={16} /> Audio only
                      </button>
                    </div>
                  ) : (
                    <div className="image-format-label"><ImageIcon size={17} /> Original image <span>Best available quality</span></div>
                  )}

                  {selectedType === 'video' && (
                    <div className="quality-section">
                      <div className="quality-heading"><span>Choose quality</span><span>MP4 · Video + audio</span></div>
                      <div className="quality-grid">
                        {[
                          { id: 'best', label: 'Best', sublabel: media.maxHeight ? `${media.maxHeight}p max` : 'Available' },
                          { id: '1080', label: '1080p', sublabel: 'Full HD', height: 1080 },
                          { id: '720', label: '720p', sublabel: 'HD', height: 720 },
                          { id: '480', label: '480p', sublabel: 'Smaller', height: 480 },
                        ].map((option) => {
                          const unavailable = option.height && media.maxHeight > 0 && media.maxHeight < option.height;
                          return (
                            <button
                              type="button"
                              key={option.id}
                              className={`quality-button ${quality === option.id ? 'selected' : ''}`}
                              onClick={() => { setQuality(option.id); if (job && !isWorking) setJob(null); }}
                              disabled={isWorking || unavailable}
                              title={unavailable ? 'This quality is not available for the post' : ''}
                            >
                              <span>{option.label}{quality === option.id && <Check size={13} />}</span>
                              <small>{unavailable ? 'Unavailable' : option.sublabel}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedType === 'audio' && (
                    <div className="audio-format-card">
                      <div className="audio-icon"><AudioLines size={21} /></div>
                      <div><strong>MP3 audio</strong><span>High quality · Audio only</span></div>
                      <CheckCircle2 size={19} />
                    </div>
                  )}

                  {!job && (
                    <button className="download-button" type="button" onClick={handleDownload}>
                      <Download size={19} /> Download {selectedType === 'audio' ? 'audio' : selectedType === 'image' ? 'image' : 'video'} <ArrowRight size={17} />
                    </button>
                  )}

                  {isWorking && (
                    <div className="progress-card">
                      <div className="progress-topline">
                        <div><LoaderCircle className="spin" size={17} /><strong>{job.status === 'processing' ? 'Preparing your file' : 'Downloading your media'}</strong></div>
                        <span>{job.progress}%</span>
                      </div>
                      <div className="progress-track"><div style={{ width: `${Math.max(3, job.progress)}%` }} /></div>
                      <div className="progress-meta">
                        <span>{job.status === 'processing' ? 'Almost there — finishing the file...' : job.speed ? `${job.speed}${job.eta ? ` · ${job.eta}s left` : ''}` : 'Starting the download...'}</span>
                        <button type="button" onClick={cancelDownload}>Cancel</button>
                      </div>
                    </div>
                  )}

                  {job?.status === 'ready' && (
                    <div className="download-ready">
                      <div className="ready-check"><Check size={23} /></div>
                      <div className="ready-copy"><strong>Your file is ready</strong><span title={job.fileName}>{job.fileName}</span></div>
                      <a href={`/api/jobs/${job.id}/file`} download={job.fileName}><Download size={16} /> Save again</a>
                    </div>
                  )}

                  {job?.status === 'error' && (
                    <div className="job-error">
                      <AlertCircle size={19} />
                      <div><strong>Download didn’t finish</strong><span>{job.error}</span></div>
                      <button type="button" onClick={() => setJob(null)}><RotateCcw size={15} /> Try again</button>
                    </div>
                  )}
                </div>

                <button className="start-over" type="button" onClick={resetDownloader} disabled={isWorking}><RotateCcw size={13} /> Save another post</button>
              </div>
            )}

            {!media && status !== 'loading' && (
              <div className="card-footer">
                <span className="works-with">Works with</span>
                <div className="mini-platforms">
                  {PLATFORMS.slice(0, 7).map(({ id, name, Icon }) => <span key={id} title={name}><Icon /></span>)}
                </div>
                <span className="and-more">and more</span>
                <div className="footer-divider" />
                <span className="no-signup"><LockKeyhole size={12} /> No sign-up</span>
              </div>
            )}
          </div>

          <div className="trust-row">
            <span><CheckCircle2 size={15} /> Original quality</span>
            <span><ShieldCheck size={15} /> Files deleted after 30 min</span>
            <span><Zap size={15} /> No account needed</span>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="section-heading">
            <div className="section-eyebrow">THREE STEPS. THAT’S IT.</div>
            <h2>From your feed to your folder.</h2>
            <p>Keeping a favorite post shouldn’t be complicated.</p>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <div className="step-icon copy-icon"><Copy size={23} /></div>
              <h3>Copy the link</h3>
              <p>Grab the URL of a public photo or video post from your favorite platform.</p>
            </article>
            <article className="step-card featured-step">
              <span className="step-number">02</span>
              <div className="step-icon choose-icon"><Film size={23} /></div>
              <h3>Pick your format</h3>
              <p>Preview the media, then choose your video quality or save just the audio.</p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <div className="step-icon save-icon"><FolderDown size={23} /></div>
              <h3>Save & enjoy</h3>
              <p>Download it straight to your device and keep it for whenever you need it.</p>
            </article>
          </div>
        </section>

        <section className="privacy-strip">
          <div className="privacy-icon"><ShieldCheck size={28} /></div>
          <div><h2>Your media. Your device. Your call.</h2><p>No accounts, no download history, and no permanent file storage.</p></div>
          <div className="privacy-pills"><span><Check size={14} /> No sign-up</span><span><Check size={14} /> Auto-cleanup</span></div>
        </section>

        <section className="platform-section" id="platforms">
          <div className="section-heading platform-heading">
            <div className="section-eyebrow">ALL YOUR FAVORITES</div>
            <h2>One tool. Plenty of platforms.</h2>
            <p>Save public media from the places you already love.</p>
          </div>
          <div className="platform-grid">
            {PLATFORMS.map(({ id, name, Icon, color }) => (
              <div className="platform-item" key={id}>
                <span className="platform-item-icon" style={{ '--platform-color': color }}><Icon /></span>
                <span>{name}</span>
                <CheckCircle2 size={14} />
              </div>
            ))}
          </div>
          <p className="platform-note">Availability varies by post type and region. Private, deleted, sign-in required, and protected media aren’t supported.</p>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand-wrap"><Brand footer /><span>Keep the moments that matter.</span></div>
          <p>Download only content you own or have permission to save.<br />Please respect creators and each platform’s terms.</p>
          <a className="back-to-top" href="#top">Back to top <ArrowRight size={14} /></a>
        </div>
        <div className="footer-bottom"><span>© 2026 Pull</span><span>Made for your saved folder <FolderDown size={13} /></span></div>
      </footer>
    </div>
  );
}

export default App;
