import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Disc3,
  Heart,
  ListMusic,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getBuiltInTracks, parseTrackFilename } from './audio/tracks';
import { deleteTrackFromStore, loadSavedTracks, saveTrackToStore } from './audio/localStore';
import Visualizer from './components/Visualizer';
import EqualizerPanel from './components/EqualizerPanel';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const LOCAL_GRADIENTS = [
  'linear-gradient(135deg, #1e1b4b 0%, #4338ca 50%, #38bdf8 100%)',
  'linear-gradient(135deg, #3f0e40 0%, #9d174d 50%, #fb923c 100%)',
  'linear-gradient(135deg, #064e3b 0%, #059669 50%, #a3e635 100%)',
];

export default function App() {
  const [tracks, setTracks] = useState(() => getBuiltInTracks());
  const [currentId, setCurrentId] = useState(() => getBuiltInTracks()[0]?.id ?? null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('all'); // 'off' | 'all' | 'one'
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'favorites' | 'local' | 'demo'
  const [vizMode, setVizMode] = useState('bars'); // 'bars' | 'wave' | 'orb'
  const [showEq, setShowEq] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [eq, setEq] = useState({ bass: 0, mid: 0, treble: 0 });
  const [favorites, setFavorites] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('aether_favorites') || '[]'));
    } catch {
      return new Set();
    }
  });

  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const audioGraphRef = useRef(null);
  const [analyserNode, setAnalyserNode] = useState(null);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentId) || tracks[0] || null,
    [tracks, currentId]
  );

  useEffect(() => {
    let active = true;
    loadSavedTracks().then((saved) => {
      if (!active || !saved.length) return;
      setTracks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const unique = saved.filter((t) => !existingIds.has(t.id));
        return [...unique, ...prev];
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('aether_favorites', JSON.stringify([...favorites]));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [favorites]);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioGraphRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);

      const bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 120;

      const midFilter = ctx.createBiquadFilter();
      midFilter.type = 'peaking';
      midFilter.frequency.value = 1000;
      midFilter.Q.value = 1;

      const trebleFilter = ctx.createBiquadFilter();
      trebleFilter.type = 'highshelf';
      trebleFilter.frequency.value = 8000;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;

      source.connect(bassFilter);
      bassFilter.connect(midFilter);
      midFilter.connect(trebleFilter);
      trebleFilter.connect(analyser);
      analyser.connect(ctx.destination);

      audioGraphRef.current = { ctx, bassFilter, midFilter, trebleFilter, analyser };
      setAnalyserNode(analyser);
    }

    if (audioGraphRef.current.ctx.state === 'suspended') {
      audioGraphRef.current.ctx.resume().catch(() => {});
    }
  }, []);

  // Sync EQ gains
  useEffect(() => {
    const graph = audioGraphRef.current;
    if (!graph) return;
    graph.bassFilter.gain.value = eq.bass;
    graph.midFilter.gain.value = eq.mid;
    graph.trebleFilter.gain.value = eq.treble;
  }, [eq]);

  // Sync volume, mute, playback rate
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
    audio.playbackRate = speed;
  }, [volume, muted, speed]);

  // Sync track source when currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    const shouldResume = isPlaying;
    audio.src = currentTrack.url;
    audio.load();
    audio.playbackRate = speed;
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);
    if (shouldResume) {
      ensureAudioGraph();
      audio.play().catch(() => setIsPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  const playTrack = useCallback(
    (track) => {
      if (!track) return;
      ensureAudioGraph();
      if (track.id === currentTrack?.id) {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.paused) {
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        } else {
          audio.pause();
          setIsPlaying(false);
        }
        return;
      }
      setIsPlaying(true);
      setCurrentId(track.id);
    },
    [currentTrack?.id, ensureAudioGraph]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    ensureAudioGraph();
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureAudioGraph]);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((track) => {
      if (activeTab === 'favorites' && !favorites.has(track.id)) return false;
      if (activeTab === 'local' && !track.isLocal) return false;
      if (activeTab === 'demo' && track.isLocal) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.album.toLowerCase().includes(q) ||
        track.genre.toLowerCase().includes(q)
      );
    });
  }, [tracks, activeTab, favorites, search]);

  const handleNext = useCallback(
    (auto = false) => {
      if (!tracks.length) return;
      const pool = filteredTracks.length ? filteredTracks : tracks;
      const idx = pool.findIndex((t) => t.id === currentTrack?.id);

      if (auto && repeat === 'one') {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
        return;
      }

      if (shuffle && pool.length > 1) {
        let nextIdx = idx;
        while (nextIdx === idx) {
          nextIdx = Math.floor(Math.random() * pool.length);
        }
        setIsPlaying(true);
        setCurrentId(pool[nextIdx].id);
        return;
      }

      const nextIdx = idx + 1;
      if (nextIdx >= pool.length) {
        if (repeat === 'all' || !auto) {
          setIsPlaying(true);
          setCurrentId(pool[0].id);
        } else {
          setIsPlaying(false);
        }
      } else {
        setIsPlaying(true);
        setCurrentId(pool[nextIdx].id);
      }
    },
    [tracks, filteredTracks, currentTrack?.id, repeat, shuffle]
  );

  const handlePrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const pool = filteredTracks.length ? filteredTracks : tracks;
    if (!pool.length) return;
    const idx = pool.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    setIsPlaying(true);
    setCurrentId(pool[prevIdx].id);
  }, [filteredTracks, tracks, currentTrack?.id]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleFilesAdded = useCallback(
    (fileList) => {
      const audioFiles = Array.from(fileList || []).filter(
        (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name)
      );
      if (!audioFiles.length) return;

      const added = audioFiles.map((file, i) => {
        const parsed = parseTrackFilename(file.name);
        const track = {
          id: `local-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          title: parsed.title,
          artist: file.name.includes(' - ') ? parsed.artist : 'Saved Upload',
          album: 'Saved in Browser',
          genre: 'Uploaded Audio',
          accent: '#38bdf8',
          gradient: LOCAL_GRADIENTS[i % LOCAL_GRADIENTS.length],
          url: URL.createObjectURL(file),
          duration: 0,
          isLocal: true,
        };
        saveTrackToStore(track, file);
        return track;
      });

      setTracks((prev) => [...added, ...prev]);
      setCurrentId(added[0].id);
      setIsPlaying(true);
      ensureAudioGraph();
    },
    [ensureAudioGraph]
  );

  const removeLocalTrack = (id) => {
    deleteTrackFromStore(id);
    setTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.isLocal) URL.revokeObjectURL(target.url);
      const remaining = prev.filter((t) => t.id !== id);
      if (currentId === id) {
        setCurrentId(remaining[0]?.id ?? null);
        setIsPlaying(false);
      }
      return remaining;
    });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        if (audioRef.current) audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => Math.min(1, +(v + 0.05).toFixed(2)));
        setMuted(false);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, +(v - 0.05).toFixed(2)));
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'n') {
        handleNext(false);
      } else if (e.key.toLowerCase() === 'p') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, duration, handleNext, handlePrev]);

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={`app-shell ${isDragging ? 'is-dragging' : ''}`}
      style={{ '--accent': currentTrack?.accent || '#8b5cf6' }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFilesAdded(e.dataTransfer.files);
      }}
    >
      <div className="ambient-glow" />

      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
            if (currentTrack?.id) {
              setTracks((prev) =>
                prev.map((t) => (t.id === currentTrack.id && t.duration !== d ? { ...t, duration: d } : t))
              );
            }
          }
        }}
        onEnded={() => handleNext(true)}
      />

      <header className="top-bar">
        <div className="brand">
          <div className="brand-mark">
            <AudioWaveform size={20} />
          </div>
          <div>
            <h1>Aether</h1>
            <span className="brand-sub">Studio Web Player</span>
          </div>
        </div>

        <div className="top-actions">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search tracks, artists, genres..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            hidden
            onChange={(e) => {
              handleFilesAdded(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="upload-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            <span>Add Music</span>
          </button>
        </div>
      </header>

      <main className="main-grid">
        <section className="stage-card">
          <div className="stage-top">
            <span className="pill-badge">{currentTrack?.genre || 'Audio'}</span>
            <div className="viz-switcher" role="group" aria-label="Visualizer mode">
              {['bars', 'wave', 'orb'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`chip-btn ${vizMode === mode ? 'active' : ''}`}
                  onClick={() => setVizMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="artwork-wrap">
            <div
              className={`album-art ${isPlaying ? 'spinning' : ''}`}
              style={{ background: currentTrack?.gradient }}
            >
              <div className="vinyl-ring" />
              <Disc3 size={68} className="vinyl-icon" />
            </div>
          </div>

          <div className="track-hero">
            <div className="track-meta">
              <h2>{currentTrack?.title || 'No Track Selected'}</h2>
              <p>
                {currentTrack?.artist} · <span>{currentTrack?.album}</span>
              </p>
            </div>
            {currentTrack && (
              <button
                type="button"
                className={`icon-btn fav-btn ${favorites.has(currentTrack.id) ? 'is-fav' : ''}`}
                onClick={() => toggleFavorite(currentTrack.id)}
                title="Toggle Favorite"
              >
                <Heart size={20} fill={favorites.has(currentTrack.id) ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>

          <div className="visualizer-box">
            <Visualizer
              analyser={analyserNode}
              isPlaying={isPlaying}
              accent={currentTrack?.accent}
              mode={vizMode}
            />
          </div>

          <p className="shortcut-hint">
            Drag & drop MP3/WAV/FLAC anywhere · Space: Play/Pause · ←/→: Seek · ↑/↓: Volume
          </p>
        </section>

        <section className="library-card">
          <div className="library-header">
            <div className="library-title">
              <ListMusic size={18} />
              <h3>Queue & Library</h3>
              <span className="count-pill">{filteredTracks.length}</span>
            </div>

            <div className="filter-tabs">
              {[
                { id: 'all', label: 'All' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'demo', label: 'Stored' },
                { id: 'local', label: 'Uploaded' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="track-list">
            {filteredTracks.length === 0 ? (
              <div className="empty-state">
                <Music2 size={32} />
                <p>No matching tracks found.</p>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setSearch('');
                    setActiveTab('all');
                  }}
                >
                  Show all tracks
                </button>
              </div>
            ) : (
              filteredTracks.map((track, index) => {
                const active = track.id === currentTrack?.id;
                const fav = favorites.has(track.id);
                return (
                  <div
                    key={track.id}
                    className={`track-row ${active ? 'active' : ''}`}
                    onClick={() => playTrack(track)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') playTrack(track);
                    }}
                  >
                    <div className="track-index">
                      {active && isPlaying ? (
                        <span className="eq-bars" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>

                    <div className="track-thumb" style={{ background: track.gradient }}>
                      <Music2 size={15} />
                    </div>

                    <div className="track-info">
                      <div className="track-name">{track.title}</div>
                      <div className="track-sub">
                        {track.artist} · {track.genre}
                      </div>
                    </div>

                    <div className="track-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`icon-btn small ${fav ? 'is-fav' : ''}`}
                        onClick={() => toggleFavorite(track.id)}
                        title="Favorite"
                      >
                        <Heart size={15} fill={fav ? 'currentColor' : 'none'} />
                      </button>
                      {track.isLocal && (
                        <button
                          type="button"
                          className="icon-btn small"
                          onClick={() => removeLocalTrack(track.id)}
                          title="Remove track"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                      <span className="track-dur">
                        {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      <footer className="player-dock">
        <div className="dock-left">
          <div className="dock-art" style={{ background: currentTrack?.gradient }}>
            <Music2 size={18} />
          </div>
          <div className="dock-meta">
            <strong>{currentTrack?.title || 'Ready'}</strong>
            <span>{currentTrack?.artist || 'Select a track'}</span>
          </div>
        </div>

        <div className="dock-center">
          <div className="transport-btns">
            <button
              type="button"
              className={`icon-btn ${shuffle ? 'is-active' : ''}`}
              onClick={() => setShuffle((s) => !s)}
              title="Shuffle"
            >
              <Shuffle size={17} />
            </button>
            <button type="button" className="icon-btn" onClick={handlePrev} title="Previous">
              <SkipBack size={20} />
            </button>
            <button
              type="button"
              className="play-btn"
              onClick={togglePlayPause}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={22} /> : <Play size={22} style={{ marginLeft: 2 }} />}
            </button>
            <button type="button" className="icon-btn" onClick={() => handleNext(false)} title="Next">
              <SkipForward size={20} />
            </button>
            <button
              type="button"
              className={`icon-btn ${repeat !== 'off' ? 'is-active' : ''}`}
              onClick={cycleRepeat}
              title={`Repeat: ${repeat}`}
            >
              {repeat === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
            </button>
          </div>

          <div className="scrubber-row">
            <span className="time-label">{formatTime(currentTime)}</span>
            <input
              type="range"
              className="scrubber"
              min="0"
              max={duration || 1}
              step="0.1"
              value={Math.min(currentTime, duration || 1)}
              style={{ '--progress': `${progressPct}%` }}
              onChange={(e) => {
                const nextTime = Number(e.target.value);
                setCurrentTime(nextTime);
                if (audioRef.current) audioRef.current.currentTime = nextTime;
              }}
            />
            <span className="time-label">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="dock-right">
          <div className="eq-anchor">
            <button
              type="button"
              className={`icon-btn ${showEq ? 'is-active' : ''}`}
              onClick={() => setShowEq((s) => !s)}
              title="Equalizer & Speed"
            >
              <SlidersHorizontal size={18} />
            </button>
            {showEq && (
              <EqualizerPanel
                eq={eq}
                onChange={setEq}
                speed={speed}
                onSpeedChange={setSpeed}
              />
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <input
            type="range"
            className="volume-slider"
            min="0"
            max="1"
            step="0.01"
            value={muted ? 0 : volume}
            style={{ '--progress': `${(muted ? 0 : volume) * 100}%` }}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              setMuted(false);
            }}
            aria-label="Volume"
          />
        </div>
      </footer>

      {isDragging && (
        <div className="drop-overlay">
          <Upload size={44} />
          <p>Drop audio files to add them to your queue</p>
        </div>
      )}
    </div>
  );
}
