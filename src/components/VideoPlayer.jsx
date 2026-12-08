import { useRef, useState, useEffect } from 'react';
import { Play, RotateCcw, Film, RefreshCw, Maximize2, Upload } from 'lucide-react';

const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm'];

export default function VideoPlayer({ src, title, durationLabel = '~10s demonstration clip' }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  const [hasError, setHasError] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [measuredSeconds, setMeasuredSeconds] = useState(null);
  const [customVideoUrl, setCustomVideoUrl] = useState(null);
  const [customVideoName, setCustomVideoName] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    return () => {
      if (customVideoUrl) {
        URL.revokeObjectURL(customVideoUrl);
      }
    };
  }, [customVideoUrl]);

  const activeSrc = customVideoUrl || src;

  const handleReplay = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = 0;
    videoRef.current.play().catch(() => {});
  };

  const handleRetry = () => {
    setHasError(false);
    setMeasuredSeconds(null);
  };

  const handleFullscreen = () => {
    const target = videoRef.current || containerRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {
        setIsExpanded((prev) => !prev);
      });
    } else if (target.webkitEnterFullscreen) {
      target.webkitEnterFullscreen();
    } else {
      setIsExpanded((prev) => !prev);
    }
  };

  const handleUploadVideo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setUploadError('Please choose an MP4 or WebM video.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('That video is larger than 300 MB.');
      return;
    }
    setUploadError('');
    if (customVideoUrl) {
      URL.revokeObjectURL(customVideoUrl);
    }
    const url = URL.createObjectURL(file);
    setCustomVideoUrl(url);
    setCustomVideoName(file.name);
    setHasError(false);
    setMeasuredSeconds(null);
  };

  return (
    <div ref={containerRef} className={`video-player-shell ${isExpanded ? 'expanded' : ''}`}>
      {hasError ? (
        <div className="video-fallback">
          <Film size={28} color="var(--primary)" />
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
            Demonstration video file not found
          </div>
          <p className="subtitle" style={{ fontSize: '0.77rem', maxWidth: 300 }}>
            Place the MP4 clip at <code>public{src}</code> or upload a full video below.
          </p>
          <div className="row-center" style={{ gap: 8 }}>
            <button type="button" className="btn-secondary" onClick={handleRetry}>
              <RefreshCw size={14} /> Retry
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Upload Video
            </button>
          </div>
        </div>
      ) : (
        <video
          ref={videoRef}
          className="video-element"
          src={activeSrc}
          controls
          playsInline
          loop={isLooping}
          preload="metadata"
          aria-label={`${title} yoga demonstration video`}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setMeasuredSeconds(Math.round(dur));
            }
          }}
          onError={() => setHasError(true)}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm"
        style={{ display: 'none' }}
        onChange={handleUploadVideo}
      />

      {uploadError ? (
        <p className="muted-note" role="alert" style={{ padding: '4px 8px' }}>
          {uploadError}
        </p>
      ) : null}

      <div className="video-meta-bar" style={{ flexWrap: 'wrap' }}>
        <div className="row-center" style={{ gap: 6 }}>
          <Play size={13} color="var(--primary)" />
          <span>
            {customVideoName
              ? `Custom: ${customVideoName}`
              : measuredSeconds
                ? `${measuredSeconds}s video`
                : durationLabel}
          </span>
        </div>

        <div className="row-center" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '4px 8px', fontSize: '0.73rem' }}
            onClick={() => fileInputRef.current?.click()}
            title="Upload a custom or full-length yoga video"
          >
            <Upload size={12} /> Upload
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '4px 8px', fontSize: '0.73rem' }}
            onClick={() => setIsLooping((prev) => !prev)}
          >
            Loop: {isLooping ? 'On' : 'Off'}
          </button>
          {!hasError ? (
            <>
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '4px 8px', fontSize: '0.73rem' }}
                onClick={handleReplay}
              >
                <RotateCcw size={12} /> Replay
              </button>
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '4px 8px', fontSize: '0.73rem' }}
                onClick={handleFullscreen}
                title="View video in full screen"
              >
                <Maximize2 size={12} /> Full Screen
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
