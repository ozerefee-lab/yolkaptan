import { useRef, useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Link2,
  Music2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  MUSIC_STATIONS,
  type CustomTrack,
  type MusicGenreId,
} from '../game/music';

export interface SpotifyEmbedItem {
  title: string;
  subtitle: string;
  embedUrl: string;
  openUrl: string;
}

export const CURATED_SPOTIFY_PLAYLISTS: SpotifyEmbedItem[] = [
  {
    title: 'Hot Hits Türkiye',
    subtitle: 'Güncel Türkçe hitler',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX4JAvHpjipBk?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX4JAvHpjipBk',
  },
  {
    title: 'Türkçe Pop',
    subtitle: 'Popüler yol şarkıları',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DWWwioRaJTGYb?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DWWwioRaJTGYb',
  },
  {
    title: 'Anadolu Rock',
    subtitle: 'Efsane klasik & modern',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX9bvVeeesP1m?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX9bvVeeesP1m',
  },
  {
    title: 'Türkçe Rap',
    subtitle: 'Sokak & yüksek tempo',
    embedUrl: 'https://open.spotify.com/embed/playlist/1kTJS3A4KE0Cf5wQLTOfQO?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/1kTJS3A4KE0Cf5wQLTOfQO',
  },
  {
    title: 'Türkçe Slow',
    subtitle: 'Duygusal & gece sürüşü',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXdLEN7aqioXM',
  },
  {
    title: 'Phonk & Sürüş',
    subtitle: 'Gece otoyolu ritimleri',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
  },
  {
    title: 'Road Trip',
    subtitle: 'Uzun yol alternatif',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX9uKNFjGHGG6?utm_source=generator&theme=0',
    openUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX9uKNFjGHGG6',
  },
];

export function parseSpotifyEmbedInput(raw: string): SpotifyEmbedItem | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match open.spotify.com/(intl-xx/)?(track|playlist|album|artist|episode|show)/ID
  const urlMatch = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|artist|episode|show)\/([A-Za-z0-9]+)/i
  );
  if (urlMatch) {
    const type = urlMatch[1].toLowerCase();
    const id = urlMatch[2];
    const labels: Record<string, string> = {
      track: 'Spotify Şarkı',
      playlist: 'Spotify Çalma Listesi',
      album: 'Spotify Albüm',
      artist: 'Spotify Sanatçı',
      episode: 'Spotify Bölüm',
      show: 'Spotify Podcast',
    };
    return {
      title: labels[type] ?? 'Spotify Oynatıcı',
      subtitle: 'Yapıştırılan bağlantı',
      embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
      openUrl: `https://open.spotify.com/${type}/${id}`,
    };
  }

  // Match spotify:(track|playlist|album|artist|episode|show):ID
  const uriMatch = trimmed.match(
    /^spotify:(track|playlist|album|artist|episode|show):([A-Za-z0-9]+)$/i
  );
  if (uriMatch) {
    const type = uriMatch[1].toLowerCase();
    const id = uriMatch[2];
    return {
      title: 'Spotify Özel Seçim',
      subtitle: 'Spotify URI',
      embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
      openUrl: `https://open.spotify.com/${type}/${id}`,
    };
  }

  return null;
}

interface MusicPlayerModalProps {
  isPlaying: boolean;
  activeGenre: MusicGenreId;
  volume: number;
  customTracks: CustomTrack[];
  activeCustomIdx: number;
  spotifyItem: SpotifyEmbedItem | null;
  onSelectSpotify: (item: SpotifyEmbedItem | null) => void;
  onTogglePlay: () => void;
  onSelectGenre: (genre: Exclude<MusicGenreId, 'custom'>) => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (vol: number) => void;
  onAddFiles: (files: FileList) => void;
  onPlayCustom: (index: number) => void;
  onRemoveCustom: (id: string) => void;
  onClose: () => void;
}

export function MusicPlayerModal({
  isPlaying,
  activeGenre,
  volume,
  customTracks,
  activeCustomIdx,
  spotifyItem,
  onSelectSpotify,
  onTogglePlay,
  onSelectGenre,
  onPrev,
  onNext,
  onVolumeChange,
  onAddFiles,
  onPlayCustom,
  onRemoveCustom,
  onClose,
}: MusicPlayerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'spotify' | 'radio'>('spotify');
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const currentStation =
    activeGenre === 'custom'
      ? null
      : MUSIC_STATIONS.find((s) => s.id === activeGenre) ?? MUSIC_STATIONS[0];
  const activeCustom =
    activeGenre === 'custom' ? customTracks[activeCustomIdx] ?? null : null;

  const handleLoadLink = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSpotifyEmbedInput(linkInput);
    if (!parsed) {
      setLinkError('Geçerli bir Spotify şarkı, albüm veya çalma listesi bağlantısı yapıştır.');
      return;
    }
    setLinkError(null);
    onSelectSpotify(parsed);
    setLinkInput('');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-black/72">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kabin Radyo & Spotify Müzik"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-white/14 bg-[#0d121a] text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1db954]/20 border border-[#1db954]/45 flex items-center justify-center">
              <Music2 className="w-5 h-5 text-[#1ed760]" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg tracking-wide leading-tight">
                Kabin Müzik &amp; Spotify
              </h2>
              <p className="text-[11px] text-slate-400">
                Spotify listeleri &amp; bağlantıları + 8 canlı radyo + kendi MP3 dosyaların
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 px-5 pt-4 pb-2 border-b border-white/8">
          <button
            type="button"
            onClick={() => setTab('spotify')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border cursor-pointer transition-colors ${
              tab === 'spotify'
                ? 'bg-[#1db954]/18 border-[#1ed760]/60 text-[#d1fae5]'
                : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-300'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5 text-[#1ed760]" />
            Spotify
          </button>
          <button
            type="button"
            onClick={() => setTab('radio')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border cursor-pointer transition-colors ${
              tab === 'radio'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-300'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            Radyo (İnternetsiz)
          </button>
        </div>

        <div className="p-5 overflow-y-auto sim-scroll space-y-5">
          {tab === 'spotify' ? (
            <>
              {/* Spotify Link / URI Input */}
              <form onSubmit={handleLoadLink} className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Spotify Şarkı / Liste Bağlantısı Yapıştır
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={linkInput}
                      onChange={(e) => {
                        setLinkInput(e.target.value);
                        if (linkError) setLinkError(null);
                      }}
                      placeholder="https://open.spotify.com/playlist/... veya track/..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#141b26] border border-white/12 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#1ed760]/70"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-[#1db954] hover:bg-[#1ed760] text-[#051b0d] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Aç
                  </button>
                </div>
                {linkError && (
                  <p className="text-[11px] text-rose-400">{linkError}</p>
                )}
              </form>

              {/* Curated Spotify Playlists Grid */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2.5">
                  Hazır Spotify Çalma Listeleri
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CURATED_SPOTIFY_PLAYLISTS.map((pl) => {
                    const active = spotifyItem?.embedUrl === pl.embedUrl;
                    return (
                      <button
                        key={pl.embedUrl}
                        type="button"
                        onClick={() => onSelectSpotify(pl)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1db954]/18 border-[#1ed760]/70'
                            : 'bg-white/4 hover:bg-white/8 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#1ed760] shrink-0" />
                          {active && (
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#1ed760]">
                              Seçili
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-100 mt-1.5 truncate">
                          {pl.title}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {pl.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Spotify Notice & Actions */}
              {spotifyItem ? (
                <div className="rounded-xl bg-[#141b26] border border-[#1db954]/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#1ed760]">
                      Spotify Oynatıcı Açık
                    </div>
                    <div className="text-sm font-semibold text-slate-100 truncate">
                      {spotifyItem.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Pencereyi kapatsan bile sol alttaki mini oynatıcıdan çalmaya devam eder. Tam şarkı için tarayıcıda Spotify hesabınla giriş yapabilirsin.
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={spotifyItem.openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Spotify&apos;da Aç
                    </a>
                    <button
                      type="button"
                      onClick={() => onSelectSpotify(null)}
                      className="px-3 py-2 rounded-lg bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap"
                    >
                      Kapat
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-white/4 border border-white/8 p-3.5 text-[11px] text-slate-400 leading-relaxed">
                  Yukarıdaki listelerden birini seç veya Spotify&apos;dan kopyaladığın herhangi bir şarkı/liste bağlantısını yapıştır. Seçtiğin oynatıcı sol alt köşede açılır, böylece yolda sürerken kesintisiz dinleyebilirsin!
                </div>
              )}
            </>
          ) : (
            <>
              {/* Now Playing Deck */}
              <div className="rounded-xl bg-[#141b26] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border border-white/15"
                    style={{
                      backgroundColor: currentStation
                        ? `${currentStation.accent}24`
                        : 'rgba(245, 158, 11, 0.2)',
                    }}
                  >
                    <Disc3
                      className={`w-6 h-6 ${isPlaying ? 'animate-spin' : ''}`}
                      style={{
                        color: currentStation?.accent ?? '#f59e0b',
                        animationDuration: '3.2s',
                      }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                      {isPlaying ? 'Şimdi Çalıyor' : 'Duraklatıldı'}
                    </div>
                    <div className="font-display font-bold text-base truncate">
                      {activeCustom
                        ? activeCustom.name
                        : currentStation?.name ?? 'Türkçe Pop'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {activeCustom
                        ? 'Özel Müzik Listesi'
                        : currentStation?.subtitle}
                    </div>
                  </div>
                </div>

                {/* Playback Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label="Önceki"
                    className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Duraklat' : 'Çal'}
                    className="w-11 h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0b0f14] flex items-center justify-center cursor-pointer shadow-md"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    aria-label="Sonraki"
                    className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Dedicated Music Volume Slider */}
              <div className="flex items-center gap-3 px-1">
                <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs text-slate-300 w-20 shrink-0">Müzik Sesi</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
                  className="flex-1 accent-amber-500 cursor-pointer h-1.5"
                />
                <span className="font-mono-num text-xs text-slate-200 w-10 text-right">
                  %{Math.round(volume * 100)}
                </span>
              </div>

              {/* 8 Built-in Genres Grid */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2.5">
                  Radyo Kanalları (Her Türden Müzik)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MUSIC_STATIONS.map((station) => {
                    const selected = activeGenre === station.id;
                    return (
                      <button
                        key={station.id}
                        type="button"
                        onClick={() => onSelectGenre(station.id)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white/12 border-amber-400/70'
                            : 'bg-white/4 hover:bg-white/8 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: station.accent }}
                          />
                          {selected && isPlaying && (
                            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-300">
                              Açık
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-100 mt-2 truncate">
                          {station.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {station.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom MP3 / Audio Upload Playlist */}
              <div className="border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Kendi Müziğin (MP3 / WAV / OGG)
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Telefondan veya bilgisayardan şarkı seçip yolda dinle
                    </div>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onAddFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Şarkı Ekle
                  </button>
                </div>

                {customTracks.length > 0 ? (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto sim-scroll">
                    {customTracks.map((tr, idx) => {
                      const active = activeGenre === 'custom' && activeCustomIdx === idx;
                      return (
                        <div
                          key={tr.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                              : 'bg-white/4 border-white/8 text-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onPlayCustom(idx)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                            <span className="truncate">{tr.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveCustom(tr.id)}
                            aria-label="Şarkıyı Kaldır"
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 py-2">
                    Henüz şarkı eklenmedi. Yukarıdaki 8 canlı radyo kanalından birini hemen açabilir veya kendi MP3 dosyalarını ekleyebilirsin.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
