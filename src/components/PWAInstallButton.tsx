import { useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { canPrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 text-xs font-medium">
        <Check className="w-4 h-4 shrink-0" />
        <span>Telefona / Cihaza Kurulu</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (canPrompt) {
      await promptInstall();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center justify-center gap-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
          compact
            ? 'px-3 py-2 bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200 text-xs font-semibold'
            : 'w-full min-h-[42px] px-3 py-2 bg-white/6 hover:bg-white/12 border-white/14 text-slate-100 text-xs font-semibold'
        }`}
      >
        <Download className="w-4 h-4 text-amber-400 shrink-0" />
        <span>Telefona Kur (Uygulama)</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label="Telefona Kurulum Rehberi"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#10151d] border border-white/15 p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-display font-bold text-base text-amber-400">
                <Smartphone className="w-4 h-4" />
                <span>Telefona Kurulum</span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                <li>Bu sayfayı <strong className="text-white">Safari</strong> ile açın.</li>
                <li>
                  Alt kısımdaki <Share className="inline w-3.5 h-3.5 text-sky-400 -mt-0.5" />{' '}
                  <strong className="text-white">Paylaş</strong> simgesine dokunun.
                </li>
                <li>
                  Listeden <strong className="text-white">Ana Ekrana Ekle</strong> seçeneğine basın.
                </li>
                <li>Sağ üstteki <strong className="text-white">Ekle</strong> tuşu ile oyunu tam ekran uygulama olarak kurun.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                <li>Oyunu telefonda <strong className="text-white">Chrome / Edge</strong> tarayıcısında açın.</li>
                <li>Sağ üstteki <strong className="text-white">⋮ Menü</strong> simgesine dokunun.</li>
                <li>
                  <strong className="text-white">Uygulamayı yükle</strong> veya{' '}
                  <strong className="text-white">Ana ekrana ekle</strong> seçeneğini seçin.
                </li>
                <li>Masaüstünde ve telefonda gerçek tam ekran oyun olarak açılır.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0d1014] text-xs font-bold cursor-pointer"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
}
