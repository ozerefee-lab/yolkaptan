import { useState } from 'react';
import {
  Check,
  Footprints,
  Glasses,
  RotateCw,
  Shuffle,
  User,
  X,
} from 'lucide-react';
import {
  ACCENT_COLORS,
  DRIVER_PRESETS,
  FACIAL_HAIR_OPTIONS,
  HAIR_COLORS,
  HEAD_COLORS,
  HEAD_STYLE_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PANTS_COLORS,
  SHIRT_COLORS,
  SHOE_COLORS,
  SKIN_TONES,
  randomDriverAppearance,
  type ColorSwatch,
} from '../game/character';
import type { DriverAppearance } from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';

interface CharacterModalProps {
  appearance: DriverAppearance;
  driverName: string;
  onChangeAppearance: (next: DriverAppearance) => void;
  onChangeName: (name: string) => void;
  onClose: () => void;
}

function SwatchRow({
  label,
  swatches,
  value,
  onSelect,
}: {
  label: string;
  swatches: ColorSwatch[];
  value: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
        <span>{label}</span>
        <span className="text-[10px] text-slate-500">
          {swatches.find((s) => s.hex.toLowerCase() === value.toLowerCase())?.label ?? ''}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {swatches.map((s) => {
          const active = s.hex.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={s.hex}
              type="button"
              onClick={() => onSelect(s.hex)}
              title={s.label}
              aria-label={`${label}: ${s.label}`}
              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                active
                  ? 'border-amber-400 scale-110 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                  : 'border-white/20 hover:border-white/50'
              }`}
              style={{ backgroundColor: s.hex }}
            >
              {active && (
                <Check
                  className={`w-3.5 h-3.5 ${
                    s.hex.toLowerCase() === '#f1f5f9' ||
                    s.hex.toLowerCase() === '#f8fafc' ||
                    s.hex.toLowerCase() === '#e5e7eb'
                      ? 'text-slate-900'
                      : 'text-white'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CharacterModal({
  appearance,
  driverName,
  onChangeAppearance,
  onChangeName,
  onClose,
}: CharacterModalProps) {
  const [walkPreview, setWalkPreview] = useState(false);

  const update = (partial: Partial<DriverAppearance>) => {
    onChangeAppearance({ ...appearance, ...partial });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Şoför Özelleştirme"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-sm text-slate-100"
    >
      <div className="relative w-full max-w-[920px] h-[min(92vh,670px)] rounded-2xl border border-white/15 bg-[#0d121b] shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/10 bg-[#111824] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base tracking-wide leading-tight truncate">
                Şoför Özelleştirme
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Değişiklikler anında kaydedilir ve yürürken görünür
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChangeAppearance(randomDriverAppearance())}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-xs font-medium text-slate-200 cursor-pointer"
              title="Rastgele Kombin"
            >
              <Shuffle className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Rastgele</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0d1014] text-xs font-bold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Kaydet</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/16 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: 3D Preview + Scrollable Controls */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left: Interactive 3D Character Stage */}
          <div
            className="relative md:w-[44%] h-[230px] md:h-full shrink-0 border-b md:border-b-0 md:border-r border-white/10 overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 55%, #070b12 100%)',
            }}
          >
            <CharacterPreview3D appearance={appearance} walking={walkPreview} />

            {/* Top-left driver name badge */}
            <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/50 border border-white/15 text-xs font-semibold text-amber-300">
              {driverName || 'Kaptan'}
            </div>

            {/* Bottom preview toolbar */}
            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
              <span className="flex items-center gap-1 text-[10px] text-slate-300 bg-black/45 px-2 py-1 rounded-md border border-white/10">
                <RotateCw className="w-3 h-3" /> Sürükle döndür
              </span>
              <button
                type="button"
                onClick={() => setWalkPreview((v) => !v)}
                className={`pointer-events-auto flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                  walkPreview
                    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                    : 'bg-black/50 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>{walkPreview ? 'Dur' : 'Yürüt'}</span>
              </button>
            </div>
          </div>

          {/* Right: Customization Controls */}
          <div className="flex-1 min-h-0 overflow-y-auto sim-scroll p-4 space-y-4">
            {/* Driver Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="driver-name-input"
                className="block text-[11px] font-semibold text-slate-300"
              >
                Kaptan Adı / Lakap
              </label>
              <input
                id="driver-name-input"
                type="text"
                value={driverName}
                maxLength={18}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="Örn: Kaptan Efe 34"
                className="w-full px-3 py-2 rounded-lg bg-white/6 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* 1-Click Presets */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">Hazır Kombinler</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {DRIVER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeAppearance({ ...preset.appearance })}
                    className="px-2 py-2 rounded-lg border border-white/12 bg-white/5 hover:bg-amber-500/15 hover:border-amber-400/50 text-[11px] font-semibold text-slate-200 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Headwear & Hair */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">Başlık / Saç Stili</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HEAD_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update({ headStyle: opt.id })}
                      className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        appearance.headStyle === opt.id
                          ? 'bg-amber-500 border-amber-300 text-[#0d1014]'
                          : 'bg-white/5 border-white/12 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {appearance.headStyle !== 'hair' && (
                <SwatchRow
                  label={appearance.headStyle === 'cap' ? 'Şapka Rengi' : 'Bere Rengi'}
                  swatches={HEAD_COLORS}
                  value={appearance.headColor}
                  onSelect={(headColor) => update({ headColor })}
                />
              )}

              <SwatchRow
                label="Saç / Sakal Rengi"
                swatches={HAIR_COLORS}
                value={appearance.hairColor}
                onSelect={(hairColor) => update({ hairColor })}
              />
            </div>

            <div className="h-px bg-white/10" />

            {/* Face: Skin, Facial Hair, Sunglasses */}
            <div className="space-y-3">
              <SwatchRow
                label="Ten Rengi"
                swatches={SKIN_TONES}
                value={appearance.skinColor}
                onSelect={(skinColor) => update({ skinColor })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">Sakal / Bıyık</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FACIAL_HAIR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update({ facialHair: opt.id })}
                        className={`py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          appearance.facialHair === opt.id
                            ? 'bg-amber-500 border-amber-300 text-[#0d1014]'
                            : 'bg-white/5 border-white/12 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">Aksesuar</div>
                  <button
                    type="button"
                    onClick={() => update({ sunglasses: !appearance.sunglasses })}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      appearance.sunglasses
                        ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                        : 'bg-white/5 border-white/12 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Glasses className="w-4 h-4" />
                    <span>Güneş Gözlüğü {appearance.sunglasses ? 'Açık' : 'Kapalı'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Outfit */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">Üst Kıyafet</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {OUTFIT_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update({ outfitStyle: opt.id })}
                      className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        appearance.outfitStyle === opt.id
                          ? 'bg-amber-500 border-amber-300 text-[#0d1014]'
                          : 'bg-white/5 border-white/12 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {appearance.outfitStyle !== 'vest' && (
                <SwatchRow
                  label="Üst Rengi"
                  swatches={SHIRT_COLORS}
                  value={appearance.shirtColor}
                  onSelect={(shirtColor) => update({ shirtColor })}
                />
              )}

              <SwatchRow
                label="Detay / Yaka Rengi"
                swatches={ACCENT_COLORS}
                value={appearance.accentColor}
                onSelect={(accentColor) => update({ accentColor })}
              />

              <SwatchRow
                label="Pantolon Rengi"
                swatches={PANTS_COLORS}
                value={appearance.pantsColor}
                onSelect={(pantsColor) => update({ pantsColor })}
              />

              <SwatchRow
                label="Ayakkabı / Bot Rengi"
                swatches={SHOE_COLORS}
                value={appearance.shoeColor}
                onSelect={(shoeColor) => update({ shoeColor })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
