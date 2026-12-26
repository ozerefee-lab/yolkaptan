import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TouchInputState } from '../game/types';

interface TouchControlsProps {
  onChange: (partial: Partial<TouchInputState>) => void;
  onFoot?: boolean;
}

export function TouchControls({
  onChange,
  onFoot = false,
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
    <div
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between select-none touch-none"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Bottom-Left Corner: Ergonomic Thumb Steering Pads */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label="Sola Dön"
          className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border border-white/22 text-slate-100 flex items-center justify-center active:bg-amber-500/85 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.82)' }}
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
          className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border border-white/22 text-slate-100 flex items-center justify-center active:bg-amber-500/85 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.82)' }}
          {...bindHold(
            () => onChange({ right: true }),
            () => onChange({ right: false })
          )}
        >
          <ChevronRight className="w-9 h-9" />
        </button>
      </div>

      {/* Bottom-Right Corner: Brake & Gas Pedals */}
      <div className="flex items-end gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label={onFoot ? 'Geri Yürü' : 'Fren'}
          className="w-[62px] h-16 sm:w-[66px] sm:h-[72px] rounded-xl border border-red-400/45 text-red-200 font-display font-bold text-xs tracking-wider flex flex-col items-center justify-center active:bg-red-500/85 active:text-white transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.84)' }}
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
          className="w-[66px] h-20 sm:w-[72px] sm:h-24 rounded-xl border border-emerald-400/55 text-emerald-200 font-display font-bold text-sm tracking-wider flex flex-col items-center justify-center active:bg-emerald-500/85 active:text-slate-950 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.84)' }}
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
