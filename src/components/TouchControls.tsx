import { Camera, ChevronLeft, ChevronRight, Footprints, Lightbulb, OctagonAlert, Volume2 } from 'lucide-react';
import type { TouchInputState } from '../game/types';

interface TouchControlsProps {
  onChange: (partial: Partial<TouchInputState>) => void;
  onHorn: (active: boolean) => void;
  onToggleLights: () => void;
  onToggleHandbrake: () => void;
  onCycleCamera: () => void;
  onToggleOnFoot?: () => void;
  headlights: boolean;
  handbrake: boolean;
  onFoot?: boolean;
  nearTruckToBoard?: boolean;
}

export function TouchControls({
  onChange,
  onHorn,
  onToggleLights,
  onToggleHandbrake,
  onCycleCamera,
  onToggleOnFoot,
  headlights,
  handbrake,
  onFoot = false,
  nearTruckToBoard = false,
}: TouchControlsProps) {
  const bindHold = (onDown: () => void, onUp: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onDown();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onUp();
    },
    onPointerCancel: () => onUp(),
    onLostPointerCapture: () => onUp(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="fixed inset-x-0 bottom-44 sm:bottom-48 z-20 pointer-events-none px-3 sm:px-5 flex items-end justify-between select-none touch-none">
      {/* Left: Ergonomic Thumb Steering Pads */}
      <div className="flex items-center gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Sola Dön"
          className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl border border-white/20 text-slate-100 flex items-center justify-center active:bg-amber-500/80 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
          {...bindHold(
            () => onChange({ left: true }),
            () => onChange({ left: false })
          )}
        >
          <ChevronLeft className="w-9 h-9" />
        </button>
        <button
          type="button"
          aria-label="Sağa Dön"
          className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl border border-white/20 text-slate-100 flex items-center justify-center active:bg-amber-500/80 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
          {...bindHold(
            () => onChange({ right: true }),
            () => onChange({ right: false })
          )}
        >
          <ChevronRight className="w-9 h-9" />
        </button>
      </div>

      {/* Center Quick Utility Strip */}
      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 pointer-events-auto mx-1">
        <button
          type="button"
          aria-label="Korna"
          className="h-11 px-3 rounded-lg border border-white/15 text-amber-300 flex items-center justify-center active:bg-amber-500 active:text-slate-950 cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
          {...bindHold(
            () => onHorn(true),
            () => onHorn(false)
          )}
        >
          <Volume2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Farlar"
          onClick={onToggleLights}
          className={`h-11 px-3 rounded-lg border flex items-center justify-center cursor-pointer ${
            headlights
              ? 'border-amber-400/70 text-amber-300'
              : 'border-white/15 text-slate-400'
          }`}
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
        >
          <Lightbulb className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="El Freni"
          onClick={onToggleHandbrake}
          className={`h-11 px-3 rounded-lg border flex items-center justify-center cursor-pointer ${
            handbrake
              ? 'border-red-400/80 text-red-400'
              : 'border-white/15 text-slate-300'
          }`}
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
        >
          <OctagonAlert className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Kamera"
          onClick={onCycleCamera}
          className="h-11 px-3 rounded-lg border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
        >
          <Camera className="w-4 h-4" />
        </button>
        {onToggleOnFoot && (
          <button
            type="button"
            aria-label={onFoot ? 'Tıra Bin' : 'Tırdan İn'}
            onClick={onToggleOnFoot}
            className={`h-11 px-3 rounded-lg border flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${
              onFoot
                ? nearTruckToBoard
                  ? 'border-emerald-400/80 text-emerald-300'
                  : 'border-white/15 text-slate-400'
                : 'border-amber-400/60 text-amber-300'
            }`}
            style={{ backgroundColor: 'rgba(12, 16, 23, 0.78)' }}
          >
            <Footprints className="w-4 h-4" />
            <span>{onFoot ? 'BİN' : 'İN'}</span>
          </button>
        )}
      </div>

      {/* Right: Brake & Gas Pedals */}
      <div className="flex items-end gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label={onFoot ? 'Geri Yürü' : 'Fren'}
          className="w-15 h-16 sm:w-16 sm:h-18 rounded-xl border border-red-400/40 text-red-200 font-display font-bold text-xs tracking-wider flex flex-col items-center justify-center active:bg-red-500/85 active:text-white transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.8)' }}
          {...bindHold(
            () => onChange({ brake: true }),
            () => onChange({ brake: false })
          )}
        >
          <span>{onFoot ? 'GERİ' : 'FREN'}</span>
        </button>
        <button
          type="button"
          aria-label={onFoot ? 'İleri Yürü' : 'Gaz'}
          className="w-16 h-20 sm:w-18 sm:h-24 rounded-xl border border-emerald-400/50 text-emerald-200 font-display font-bold text-sm tracking-wider flex flex-col items-center justify-center active:bg-emerald-500/85 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.8)' }}
          {...bindHold(
            () => onChange({ throttle: true }),
            () => onChange({ throttle: false })
          )}
        >
          <span>{onFoot ? 'YÜRÜ' : 'GAZ'}</span>
        </button>
      </div>
    </div>
  );
}
