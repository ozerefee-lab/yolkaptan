import { CheckCircle2, Home, Music2, Package, Play, RotateCcw, Sliders, User, Users, Warehouse } from 'lucide-react';
import { formatMoneyTRY } from '../game/economy';
import type { DeliverySummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onOpenJobs: () => void;
  onOpenGarage: () => void;
  onOpenCharacter?: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onOpenMusic: () => void;
  onResetRoad: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  onResume,
  onOpenJobs,
  onOpenGarage,
  onOpenCharacter,
  onOpenMultiplayer,
  onOpenSettings,
  onOpenMusic,
  onResetRoad,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 h-[100dvh] z-30 flex items-center justify-center p-3 sm:p-4 bg-black/70">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Oyun Duraklatıldı"
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-xl border border-white/14 bg-[#10151d] p-4 sm:p-6 text-slate-100 shadow-2xl sim-scroll"
      >
        <h2 className="font-display font-bold text-xl sm:text-2xl tracking-wide mb-0.5">Duraklatıldı</h2>
        <p className="text-xs text-slate-400 mb-3.5 sm:mb-4">Yolculuğa devam edin veya menüleri açın.</p>

        <button
          type="button"
          onClick={onResume}
          className="w-full py-2.5 mb-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0d1014] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          Devam Et
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenJobs}
            className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Package className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Sefer Pazarı</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Warehouse className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Garaj &amp; Galeri</span>
          </button>

          {onOpenCharacter && (
            <button
              type="button"
              onClick={onOpenCharacter}
              className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <User className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">Karakter</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Users className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Konvoy</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Ayarlar</span>
          </button>

          <button
            type="button"
            onClick={onOpenMusic}
            className="w-full py-2.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Music2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Müzik (N)</span>
          </button>

          <button
            type="button"
            onClick={onResetRoad}
            className="col-span-2 w-full py-2.5 px-3 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-slate-300 shrink-0" />
            Tırı Yola Toparla (R)
          </button>
        </div>

        <button
          type="button"
          onClick={onReturnTitle}
          className="w-full py-2 rounded-md text-slate-400 hover:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer mt-2"
        >
          <Home className="w-3.5 h-3.5" />
          Ana Menüye Dön
        </button>
      </div>
    </div>
  );
}

interface DeliveryModalProps {
  summary: DeliverySummary;
  onNextJob: () => void;
  onFreeDrive: () => void;
}

export function DeliveryModal({ summary, onNextJob, onFreeDrive }: DeliveryModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Teslimat Tamamlandı"
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-xl border border-emerald-500/40 bg-[#10151d] p-5 sm:p-6 text-slate-100 shadow-2xl sim-scroll"
      >
        <div className="flex items-center gap-3 mb-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-2xl tracking-wide text-emerald-300">
              Teslimat Tamamlandı
            </h2>
            <p className="text-xs text-slate-400">{summary.job.cargoName}</p>
          </div>
        </div>

        <div className="space-y-2 text-sm border-y border-white/10 py-4 my-4">
          <div className="flex justify-between">
            <span className="text-slate-400">Navlun Ücreti</span>
            <span className="font-mono-num text-slate-100">{formatMoneyTRY(summary.baseReward)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Zamanlama Bonusu</span>
            <span className="font-mono-num text-emerald-400">+{formatMoneyTRY(summary.timeBonus)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Hasar Kesintisi ({summary.damagePercent}%)</span>
            <span className="font-mono-num text-rose-400">-{formatMoneyTRY(summary.damagePenalty)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-white/10 font-semibold text-base">
            <span>Net Kazanç</span>
            <span className="font-mono-num text-amber-400">{formatMoneyTRY(summary.totalEarned)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs mb-5 text-center">
          <div className="bg-[#161d28] rounded-md p-2.5">
            <div className="text-slate-400">Süre</div>
            <div className="font-mono-num text-slate-100 font-semibold mt-0.5">{summary.elapsedSec} sn</div>
          </div>
          <div className="bg-[#161d28] rounded-md p-2.5">
            <div className="text-slate-400">Yeni Bakiye</div>
            <div className="font-mono-num text-emerald-400 font-semibold mt-0.5">{formatMoneyTRY(summary.newBalance)}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onNextJob}
            className="w-full py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0d1014] font-display font-bold text-sm cursor-pointer"
          >
            Yeni Sefer Seç
          </button>
          <button
            type="button"
            onClick={onFreeDrive}
            className="w-full py-2 rounded-md bg-white/8 hover:bg-white/14 text-slate-200 text-xs font-medium cursor-pointer"
          >
            Serbest Sürüşe Dön
          </button>
        </div>
      </div>
    </div>
  );
}
