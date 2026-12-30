import { memo } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { TouchInputState } from '../game/types';

interface TouchControlsProps {
  onChange: (partial: Partial<TouchInputState>) => void;
  onFoot?: boolean;
}

export const TouchControls = memo(function TouchControls({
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
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Bottom-Left Corner: Large Ergonomic Steering Pads (responsive for phone & tablet) */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Sola Dön"
          className="w-[clamp(76px,11vw,112px)] h-[clamp(76px,11vw,112px)] [@media(max-height:430px)]:w-[74px] [@media(max-height:430px)]:h-[74px] rounded-2xl border-2 border-white/25 text-slate-100 flex items-center justify-center active:bg-amber-500/90 active:border-amber-300 active:text-slate-950 active:scale-[0.96] transition-transform cursor-pointer shadow-lg"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.84)', touchAction: 'manipulation' }}
          {...bindHold(
            () => onChange({ left: true }),
            () => onChange({ left: false })
          )}
        >
          <ChevronLeft className="w-[clamp(40px,5.5vw,58px)] h-[clamp(40px,5.5vw,58px)] [@media(max-height:430px)]:w-10 [@media(max-height:430px)]:h-10" />
        </button>
        <button
          type="button"
          aria-label="Sağa Dön"
          className="w-[clamp(76px,11vw,112px)] h-[clamp(76px,11vw,112px)] [@media(max-height:430px)]:w-[74px] [@media(max-height:430px)]:h-[74px] rounded-2xl border-2 border-white/25 text-slate-100 flex items-center justify-center active:bg-amber-500/90 active:border-amber-300 active:text-slate-950 active:scale-[0.96] transition-transform cursor-pointer shadow-lg"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.84)', touchAction: 'manipulation' }}
          {...bindHold(
            () => onChange({ right: true }),
            () => onChange({ right: false })
          )}
        >
          <ChevronRight className="w-[clamp(40px,5.5vw,58px)] h-[clamp(40px,5.5vw,58px)] [@media(max-height:430px)]:w-10 [@media(max-height:430px)]:h-10" />
        </button>
      </div>

      {/* Bottom-Right Corner: Large Brake/Reverse & Gas/Forward Pedals */}
      <div className="flex items-end gap-2.5 sm:gap-3.5 pointer-events-auto">
        <button
          type="button"
          aria-label={onFoot ? 'Geri Yürü' : 'Fren'}
          className="w-[clamp(74px,10.5vw,108px)] h-[clamp(78px,11.2vw,114px)] [@media(max-height:430px)]:w-[74px] [@media(max-height:430px)]:h-[74px] rounded-2xl border-2 border-red-400/55 text-red-200 font-display font-bold text-sm sm:text-base md:text-lg tracking-wider flex flex-col items-center justify-center gap-0.5 active:bg-red-500/90 active:border-red-300 active:text-white active:scale-[0.96] transition-transform cursor-pointer shadow-lg"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.85)', touchAction: 'manipulation' }}
          {...bindHold(
            () => onChange({ brake: true }),
            () => onChange({ brake: false })
          )}
        >
          <ChevronDown className="w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:430px)]:w-5 [@media(max-height:430px)]:h-5 -mb-0.5" />
          <span>{onFoot ? 'GERİ' : 'FREN'}</span>
        </button>
        <button
          type="button"
          aria-label={onFoot ? 'İleri Yürü' : 'Gaz'}
          className="w-[clamp(84px,11.8vw,122px)] h-[clamp(102px,14.8vw,146px)] [@media(max-height:430px)]:w-[84px] [@media(max-height:430px)]:h-[96px] rounded-2xl border-2 border-emerald-400/65 text-emerald-200 font-display font-bold text-base sm:text-lg md:text-xl tracking-wider flex flex-col items-center justify-center gap-0.5 active:bg-emerald-500/90 active:border-emerald-300 active:text-slate-950 active:scale-[0.96] transition-transform cursor-pointer shadow-lg"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.85)', touchAction: 'manipulation' }}
          {...bindHold(
            () => onChange({ throttle: true }),
            () => onChange({ throttle: false })
          )}
        >
          <ChevronUp className="w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:430px)]:w-6 [@media(max-height:430px)]:h-6 -mb-0.5" />
          <span>{onFoot ? 'YÜRÜ' : 'GAZ'}</span>
        </button>
      </div>
    </div>
  );
});

