import { useEffect, useState } from 'react';
import { Copy, Plug, PlugZap, Users, X } from 'lucide-react';
import type { MultiplayerStatus } from '../game/multiplayer';
import type { RemotePlayerState } from '../game/types';

interface MultiplayerModalProps {
  status: MultiplayerStatus;
  room: string;
  driverName: string;
  players: RemotePlayerState[];
  onConnect: (room: string, name: string) => void;
  onDisconnect: () => void;
  onCopyLink: (room: string) => void;
  onClose: () => void;
}

export function MultiplayerModal({
  status,
  room,
  driverName,
  players,
  onConnect,
  onDisconnect,
  onCopyLink,
  onClose,
}: MultiplayerModalProps) {
  const [nameInput, setNameInput] = useState(driverName);
  const [roomInput, setRoomInput] = useState(room);

  useEffect(() => {
    setNameInput(driverName);
  }, [driverName]);

  useEffect(() => {
    setRoomInput(room);
  }, [room]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(roomInput.trim().toUpperCase() || 'ISTANBUL', nameInput.trim() || 'Şoför');
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 11, 16, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Konvoy Multiplayer"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/12 bg-[#0e131b] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-base tracking-wide">
                Konvoy · Çevrimiçi Sürüş
              </h2>
              <p className="text-xs text-slate-400">
                Aynı oda koduna giren telefon ve bilgisayarlar aynı yolda buluşur.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Status line */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white/5 border border-white/10 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  status === 'connected'
                    ? 'bg-emerald-400'
                    : status === 'connecting'
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
              <span className="font-medium">
                {status === 'connected'
                  ? `Bağlı · Oda: ${room}`
                  : status === 'connecting'
                  ? 'Sunucuya bağlanılıyor…'
                  : 'Bağlı değil'}
              </span>
            </div>
            <span className="text-slate-400 tabular-nums">
              {status === 'connected' ? `${players.length + 1} sürücü` : 'Çevrimdışı'}
            </span>
          </div>

          <form onSubmit={handleJoin} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300 font-medium">Sürücü Adı</span>
                <input
                  type="text"
                  maxLength={20}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Örn: KaptanEfe"
                  className="w-full h-10 px-3 rounded-md bg-[#161e2b] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300 font-medium">Konvoy Oda Kodu</span>
                <input
                  type="text"
                  maxLength={12}
                  value={roomInput}
                  onChange={(e) =>
                    setRoomInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                  }
                  placeholder="ISTANBUL"
                  className="w-full h-10 px-3 rounded-md bg-[#161e2b] border border-white/15 text-sm font-mono text-white uppercase focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-w-[140px] h-10 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <PlugZap className="w-4 h-4" />
                <span>{status === 'connected' ? 'Odayı Güncelle' : 'Konvoya Katıl'}</span>
              </button>

              {status !== 'disconnected' && (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="h-10 px-3.5 rounded-md bg-red-950/70 hover:bg-red-900/70 border border-red-500/40 text-red-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Plug className="w-3.5 h-3.5" />
                  <span>Ayrıl</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onCopyLink(roomInput.trim().toUpperCase() || room)}
                className="h-10 px-3.5 rounded-md bg-white/8 hover:bg-white/12 border border-white/12 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Davet Linki</span>
              </button>
            </div>
          </form>

          {/* Active players list */}
          <div className="border-t border-white/10 pt-3">
            <div className="text-xs font-medium text-slate-400 mb-2">
              Odadaki Diğer Sürücüler ({players.length})
            </div>
            {players.length === 0 ? (
              <div className="text-xs text-slate-500 py-3 text-center rounded-md bg-white/3 border border-white/5">
                {status === 'connected'
                  ? 'Henüz başka sürücü yok. Davet linkini arkadaşına gönder!'
                  : 'Bağlandığında aynı odadaki tırlar burada ve yolda canlı görünür.'}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto sim-scroll">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded-md bg-white/5 border border-white/8 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{ backgroundColor: p.paintHex }}
                      />
                      <span className="font-medium text-slate-100">{p.name}</span>
                    </div>
                    <span className="font-mono text-amber-300 tabular-nums">
                      {Math.round(p.speedKmh)} km/s
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
