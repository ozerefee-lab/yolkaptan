import { RotateCcw, Vibrate, X } from 'lucide-react';
import { GRAPHICS_PRESETS, UPSCALE_PRESETS, WEATHER_OPTIONS } from '../game/casShader';
import { getDefaultWheelSettings } from '../game/economy';
import type { GraphicsPreset, LiveInputState, ShadowQuality, TimeOfDay, TransmissionMode, WeatherType, WheelSettings } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface WheelSettingsModalProps {
  settings: WheelSettings;
  liveInput: LiveInputState;
  onChange: (next: WheelSettings) => void;
  onTestFfb: () => void;
  onClose: () => void;
}

const TRANSMISSION_OPTIONS: Array<{ id: TransmissionMode; label: string; desc: string }> = [
  { id: 'automatic', label: 'Otomatik', desc: 'Basit gaz/fren' },
  { id: 'sequential', label: 'Sıralı (Shift/Ctrl)', desc: 'Kulakçık / Vites kolu' },
  { id: 'h-shifter', label: 'H-Vites', desc: 'Debriyaj + Manuel' },
];

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'morning', label: 'Sabah' },
  { id: 'sunset', label: 'Gün Batımı' },
  { id: 'night', label: 'Gece' },
];

const SHADOW_OPTIONS: Array<{ id: ShadowQuality; label: string }> = [
  { id: 'off', label: 'Kapalı' },
  { id: 'medium', label: 'Orta (1K)' },
  { id: 'high', label: 'Yüksek (2K)' },
  { id: 'ultra', label: 'Ultra (4K)' },
];

export function WheelSettingsModal({
  settings,
  liveInput,
  onChange,
  onTestFfb,
  onClose,
}: WheelSettingsModalProps) {
  const update = <K extends keyof WheelSettings>(key: K, value: WheelSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const visualWheelDeg = liveInput.steer * (settings.steeringRotationDeg / 2);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Direksiyon Seti ve Kontrol Ayarları"
        className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-xl border border-white/14 bg-[#10151d] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-3 border-b border-white/10">
          <div>
            <h2 className="font-display font-bold text-xl tracking-wide">
              Direksiyon Seti &amp; Kontrol Ayarları
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Logitech, Thrustmaster, Moza ve tüm USB direksiyon / gamepad cihazları ile uyumlu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...getDefaultWheelSettings(), timeOfDay: settings.timeOfDay })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-slate-300 border border-white/15 hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sıfırla
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-9 h-9 rounded-md flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto sim-scroll px-6 py-4 space-y-4">
          {/* Live Hardware Detection & Input Preview */}
          <div className="px-4 py-3 rounded-lg bg-[#161d28] border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-1 flex items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-[#0e131b] border border-white/10 flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 80 80"
                  className="w-16 h-16 transition-transform duration-75"
                  style={{ transform: `rotate(${visualWheelDeg}deg)` }}
                  aria-label="Canlı direksiyon açısı"
                >
                  <circle cx="40" cy="40" r="30" fill="none" stroke="#94a3b8" strokeWidth="6" />
                  <rect x="37" y="6" width="6" height="9" rx="1" fill="#f59e0b" />
                  <line x1="12" y1="40" x2="68" y2="40" stroke="#cbd5e1" strokeWidth="5" />
                  <line x1="40" y1="40" x2="40" y2="68" stroke="#cbd5e1" strokeWidth="5" />
                  <circle cx="40" cy="40" r="8" fill="#1e293b" stroke="#f59e0b" strokeWidth="2.5" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-slate-400">Cihaz Durumu</div>
                <div className={`text-sm font-semibold truncate ${liveInput.rawGamepadConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {liveInput.rawGamepadConnected ? 'Direksiyon / Gamepad Bağlı' : 'Klavye Modu Aktif'}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {liveInput.rawGamepadConnected
                    ? liveInput.rawGamepadName
                    : 'USB direksiyon bağlayıp bir tuşa basın'}
                </div>
              </div>
            </div>

            {/* Live Pedal Bars */}
            <div className="md:col-span-2 grid grid-cols-3 gap-3 text-xs">
              {[
                { label: 'Gaz', val: liveInput.throttle, color: 'bg-emerald-400' },
                { label: 'Fren', val: liveInput.brake, color: 'bg-rose-400' },
                { label: 'Debriyaj', val: liveInput.clutch, color: 'bg-sky-400' },
              ].map((p) => (
                <div key={p.label}>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-300">{p.label}</span>
                    <span className="font-mono-num text-slate-100">{Math.round(p.val * 100)}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div className={`h-full ${p.color}`} style={{ width: `${Math.round(p.val * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Calibration Sliders */}
            <div className="space-y-3">
              <h3 className="font-display font-semibold text-base text-amber-400">Kalibrasyon &amp; Hassasiyet</h3>

              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Direksiyon Dönüş Açısı</span>
                  <span className="font-mono-num text-amber-400 font-semibold">{settings.steeringRotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min={180}
                  max={900}
                  step={90}
                  value={settings.steeringRotationDeg}
                  onChange={(e) => update('steeringRotationDeg', Number(e.target.value))}
                  className="sim-slider w-full"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                  <span>180° (Spor)</span>
                  <span>540°</span>
                  <span>900° (Gerçek Tır)</span>
                </div>
              </label>

              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Direksiyon Ölü Bölge (Deadzone)</span>
                  <span className="font-mono-num text-slate-100">{Math.round(settings.steeringDeadzone * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={settings.steeringDeadzone}
                  onChange={(e) => update('steeringDeadzone', Number(e.target.value))}
                  className="sim-slider w-full"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Direksiyon Hassasiyeti</span>
                  <span className="font-mono-num text-slate-100">{settings.steeringSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.steeringSensitivity}
                  onChange={(e) => update('steeringSensitivity', Number(e.target.value))}
                  className="sim-slider w-full"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Doğrusallık Eğrisi (Non-Linearity)</span>
                  <span className="font-mono-num text-slate-100">{settings.steeringNonLinearity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={settings.steeringNonLinearity}
                  onChange={(e) => update('steeringNonLinearity', Number(e.target.value))}
                  className="sim-slider w-full"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Force Feedback / Titreşim Gücü</span>
                  <span className="font-mono-num text-slate-100">{Math.round(settings.ffbStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.ffbStrength}
                  onChange={(e) => update('ffbStrength', Number(e.target.value))}
                  className="sim-slider w-full"
                />
              </label>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.ffbEnabled}
                    onChange={(e) => update('ffbEnabled', e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  Force Feedback Etkin
                </label>
                <button
                  type="button"
                  onClick={onTestFfb}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-xs text-slate-200 cursor-pointer"
                >
                  <Vibrate className="w-3.5 h-3.5 text-amber-400" />
                  Titreşim Testi
                </button>
              </div>
            </div>

            {/* Right Column: Axis Binding, Transmission & Environment */}
            <div className="space-y-3">
              <h3 className="font-display font-semibold text-base text-amber-400">Eksen Atama &amp; Vites</h3>

              {(
                [
                  { key: 'steeringAxis', label: 'Direksiyon Ekseni' },
                  { key: 'throttleAxis', label: 'Gaz Pedalı Ekseni' },
                  { key: 'brakeAxis', label: 'Fren Pedalı Ekseni' },
                  { key: 'clutchAxis', label: 'Debriyaj Ekseni' },
                ] as const
              ).map((item) => {
                const binding = settings[item.key];
                return (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200">{item.label}</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={binding.axisIndex}
                        onChange={(e) =>
                          update(item.key, { ...binding, axisIndex: Number(e.target.value) })
                        }
                        className="bg-[#0e131b] border border-white/15 rounded px-2 py-1 text-slate-100"
                      >
                        {[0, 1, 2, 3, 4, 5].map((ax) => (
                          <option key={ax} value={ax}>
                            Eksen {ax}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1 text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={binding.invert}
                          onChange={(e) =>
                            update(item.key, { ...binding, invert: e.target.checked })
                          }
                          className="accent-amber-500"
                        />
                        Ters
                      </label>
                    </div>
                  </div>
                );
              })}

              {/* Transmission Mode */}
              <div className="pt-2">
                <div className="text-xs text-slate-300 mb-2">Şanzıman Tipi</div>
                <div className="grid grid-cols-3 gap-2">
                  {TRANSMISSION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('transmission', opt.id)}
                      className={`p-2 rounded-md border text-left cursor-pointer transition-colors ${
                        settings.transmission === opt.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#161d28] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 p-2.5 rounded-lg bg-[#0d131c] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-300 font-semibold">Direksiyon &amp; H-Vites Atama</span>
                    <span className="text-slate-400">Klavye: Shift/] + · Ctrl/[ - · 1-6 · 0 Boş · Z Geri · X Alt/Üst</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { key: 'R', label: 'Geri (R)' },
                        { key: 'N', label: 'Boş (N)' },
                        { key: '1', label: '1.Vites' },
                        { key: '2', label: '2.Vites' },
                        { key: '3', label: '3.Vites' },
                        { key: '4', label: '4.Vites' },
                        { key: '5', label: '5.Vites' },
                        { key: '6', label: '6.Vites' },
                        { key: 'range', label: '7-12' },
                      ] as const
                    ).map((slot) => {
                      const currentBtn = settings.hShifterButtons?.[slot.key];
                      const activeBtnIdx = liveInput.rawButtons.findIndex(Boolean);
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => {
                            if (activeBtnIdx >= 0) {
                              update('hShifterButtons', {
                                ...(settings.hShifterButtons ?? {}),
                                [slot.key]: activeBtnIdx,
                              });
                            } else {
                              const next = { ...(settings.hShifterButtons ?? {}) };
                              delete next[slot.key];
                              update('hShifterButtons', next);
                            }
                          }}
                          title="Direksiyon vitesini bu konuma takıp tıklayın (boşta tıklarsanız temizlenir)"
                          className={`px-1 py-1 rounded text-[10px] border text-center cursor-pointer transition-colors ${
                            typeof currentBtn === 'number'
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                              : 'bg-[#161d28] border-white/10 text-slate-300 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="font-semibold">{slot.label}</div>
                          <div className="font-mono-num text-[9px] text-slate-400">
                            {typeof currentBtn === 'number' ? `Tuş ${currentBtn}` : 'Ata'}
                          </div>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        const activeBtnIdx = liveInput.rawButtons.findIndex(Boolean);
                        if (activeBtnIdx >= 0) update('gearButtonNext', activeBtnIdx);
                      }}
                      title="Kulakçık (+) tuşuna basıp tıklayın"
                      className="px-1 py-1 rounded text-[10px] border bg-[#161d28] border-white/10 text-amber-200 hover:border-amber-400 cursor-pointer"
                    >
                      <div className="font-semibold">Vites +</div>
                      <div className="font-mono-num text-[9px] text-slate-400">Tuş {settings.gearButtonNext}</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Time of Day */}
              <div className="pt-1">
                <div className="text-xs text-slate-300 mb-2">Günün Saati</div>
                <div className="grid grid-cols-3 gap-2">
                  {TIME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => update('timeOfDay', t.id)}
                      className={`py-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                        settings.timeOfDay === t.id
                          ? 'bg-amber-500 text-[#0d1014] border-amber-500 font-semibold'
                          : 'bg-[#161d28] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio Volume */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <label className="block">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-300">Ana Ses</span>
                    <span className="font-mono-num text-slate-100">{Math.round(settings.masterVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.masterVolume}
                    onChange={(e) => update('masterVolume', Number(e.target.value))}
                    className="sim-slider w-full"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-300">Motor</span>
                    <span className="font-mono-num text-slate-100">{Math.round(settings.engineVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.engineVolume}
                    onChange={(e) => update('engineVolume', Number(e.target.value))}
                    className="sim-slider w-full"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-300">Ortam</span>
                    <span className="font-mono-num text-slate-100">{Math.round((settings.ambientVolume ?? 0.75) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.ambientVolume ?? 0.75}
                    onChange={(e) => update('ambientVolume', Number(e.target.value))}
                    className="sim-slider w-full"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Full-width Graphics Preset, Shadows, Weather & Atmosphere Panel */}
          <div className="px-4 py-3.5 rounded-lg bg-[#161d28] border border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-semibold text-base text-amber-400">
                  Grafik Kalitesi &amp; Hava Durumu
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  En iyi görüntü için Ultra ön ayarını seçin; yağmur, fırtına, sis ve dinamik gölgeleri anında değiştirin.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Graphics Preset */}
              <div>
                <div className="text-xs text-slate-300 mb-1.5">Genel Grafik Ön Ayarı</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {GRAPHICS_PRESETS.map((gp) => {
                    const active = (settings.graphicsPreset ?? 'ultra') === gp.id;
                    return (
                      <button
                        key={gp.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            graphicsPreset: gp.id as GraphicsPreset,
                            upscaleMode: gp.upscaleMode,
                            casSharpness: gp.casSharpness,
                            shadowQuality: gp.shadowQuality,
                            cinematicGrade: gp.cinematicGrade,
                            volumetricBeams: gp.volumetricBeams,
                            particlesEnabled: gp.particlesEnabled,
                          })
                        }
                        className={`px-2 py-2 rounded-md border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500 text-[#0b0f14] border-amber-400 font-semibold'
                            : 'bg-[#0e131b] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{gp.label}</div>
                        <div className={`text-[10px] leading-tight mt-0.5 ${active ? 'text-[#1c2330]' : 'text-slate-400'}`}>
                          {gp.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shadow Quality */}
              <div>
                <div className="text-xs text-slate-300 mb-1.5">Gölge Kalitesi</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SHADOW_OPTIONS.map((sh) => {
                    const active = (settings.shadowQuality ?? 'ultra') === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => update('shadowQuality', sh.id)}
                        className={`px-2 py-2 rounded-md border text-center text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                            : 'bg-[#0e131b] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {sh.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Weather Selector */}
            <div>
              <div className="text-xs text-slate-300 mb-1.5">Hava Durumu</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {WEATHER_OPTIONS.map((wt) => {
                  const active = (settings.weather ?? 'clear') === wt.id;
                  return (
                    <button
                      key={wt.id}
                      type="button"
                      onClick={() => update('weather', wt.id as WeatherType)}
                      className={`px-2.5 py-2 rounded-md border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                          : 'bg-[#0e131b] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight">{wt.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">{wt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atmosphere & World Feature Toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-xs">
              {(
                [
                  { key: 'trafficEnabled', label: 'Trafik Sistemi' },
                  { key: 'cinematicGrade', label: 'Sinematik Renk' },
                  { key: 'volumetricBeams', label: 'Hacimsel Far Hüzmesi' },
                  { key: 'particlesEnabled', label: 'Yağmur & Duman' },
                  { key: 'autoDayNight', label: 'Otomatik Saat Akışı' },
                ] as const
              ).map((tog) => (
                <label
                  key={tog.key}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-md bg-[#0e131b] border border-white/10 text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={tog.key === 'autoDayNight' ? Boolean(settings[tog.key]) : settings[tog.key] !== false}
                    onChange={(e) => update(tog.key, e.target.checked)}
                    className="accent-amber-500 w-3.5 h-3.5 shrink-0"
                  />
                  <span className="truncate">{tog.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Full-width Resolution Scaling & Contrast-Adaptive Sharpening (WebGL alternative to DLSS) */}
          <div className="px-4 py-3 rounded-lg bg-[#161d28] border border-white/10 grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-4 items-center">
            <div>
              <div className="text-sm font-display font-semibold text-amber-400">
                Çözünürlük Ölçekleme &amp; Keskinleştirme (CAS)
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                Tarayıcılar donanım tabanlı NVIDIA DLSS 4/5 çalıştıramadığı için gerçek WebGL çözünürlük ölçekleme ve kontrast uyarlamalı keskinleştirme uygulanır.
              </p>
            </div>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {UPSCALE_PRESETS.map((p) => {
                  const active = (settings.upscaleMode ?? 'quality') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          upscaleMode: p.id,
                          casSharpness: p.defaultSharpness,
                        })
                      }
                      className={`px-2 py-1.5 rounded-md border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#0e131b] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[11px] font-semibold leading-tight">{p.label}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{p.scaleLabel}</div>
                    </button>
                  );
                })}
              </div>
              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">CAS Keskinlik</span>
                  <span className="font-mono-num text-slate-100">
                    {Math.round((settings.casSharpness ?? 0.38) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings.casSharpness ?? 0.38}
                  onChange={(e) => update('casSharpness', Number(e.target.value))}
                  className="sim-slider w-full"
                />
              </label>
            </div>
          </div>
          {/* Mobile / PWA Installation Banner */}
          <div className="px-4 py-3 rounded-lg bg-[#161d28] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-display font-semibold text-amber-400">
                Telefona Uygulama Olarak Kur
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Android veya iPhone ana ekranına ekleyerek tam ekran ve çevrimdışı harita önbelleğiyle oynayın.
              </p>
            </div>
            <div className="shrink-0">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
