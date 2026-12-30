import { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { formatMoneyTRY } from '../game/economy';
import type { CargoCategory, FreightJob, TrailerType } from '../game/types';
import { getCityById } from '../game/world';

interface JobsModalProps {
  jobs: FreightJob[];
  activeJobId?: string;
  isBus?: boolean;
  onAcceptJob: (job: FreightJob) => void;
  onCancelJob: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: CargoCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'passenger', label: 'VIP Otobüs Seferleri' },
  { id: 'standard', label: 'Standart' },
  { id: 'cold', label: 'Soğuk Zincir' },
  { id: 'hazmat', label: 'Tanker / Tehlikeli' },
  { id: 'timber', label: 'Tomruk' },
  { id: 'heavy', label: 'Ağır Yük' },
];

const TRAILER_LABELS: Record<TrailerType, string> = {
  box: 'Kapalı Kasa Dorse',
  reefer: 'Frigorifik Dorse',
  tanker: 'Çelik Tanker',
  timber: 'Tomruk Dorsesi',
  container: 'Konteyner Taşıyıcı',
  lowbed: 'Lowbed Ağır Dorse',
  passenger: 'VIP Yolcu Otobüsü Seferi',
};

export function JobsModal({
  jobs,
  activeJobId,
  isBus = false,
  onAcceptJob,
  onCancelJob,
  onClose,
}: JobsModalProps) {
  const [filter, setFilter] = useState<CargoCategory>(isBus ? 'passenger' : 'all');
  const filtered = filter === 'all' ? jobs : jobs.filter((j) => j.category === filter);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sefer Pazarı"
        className="w-full max-w-5xl max-h-[88dvh] flex flex-col rounded-xl border border-white/14 bg-[#10151d] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display font-bold text-xl tracking-wide">Sefer Pazarı (Görevler)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Dorseyi bağlayın, navigasyonu takip edin ve yükü zamanında teslim edin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeJobId && (
              <button
                type="button"
                onClick={onCancelJob}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-rose-300 border border-rose-500/40 hover:bg-rose-500/20 cursor-pointer"
              >
                Aktif İşi İptal Et
              </button>
            )}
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

        {/* Filter bar */}
        <div className="px-6 py-3 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                filter === c.id
                  ? 'bg-amber-500 text-[#0d1014] font-semibold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Job list */}
        <div className="flex-1 overflow-y-auto sim-scroll p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filtered.map((job) => {
              const origin = getCityById(job.originCityId);
              const dest = getCityById(job.destinationCityId);
              const isCurrent = activeJobId === job.id;

              return (
                <div
                  key={job.id}
                  className={`rounded-lg border p-4 flex flex-col justify-between transition-colors ${
                    isCurrent
                      ? 'bg-[#1a2230] border-emerald-400/60'
                      : 'bg-[#151b24] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-base text-slate-50">
                          {job.cargoName}
                        </h3>
                        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span className={job.category === 'passenger' ? 'text-sky-300 font-semibold' : ''}>
                            {TRAILER_LABELS[job.trailerType]}
                          </span>
                          <span>·</span>
                          <span>{job.category === 'passenger' ? 'Bagaj + Yolcu' : `${job.weightTons} ton`}</span>
                          {job.fragile && (
                            <>
                              <span>·</span>
                              <span className="text-amber-400">
                                {job.category === 'passenger' ? 'Konforlu Sürüş' : 'Hassas'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-lg font-bold text-emerald-400">
                          {formatMoneyTRY(job.baseReward)}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">{job.distanceKm} km</div>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2 text-sm text-slate-200">
                      <span className="font-medium">{origin.name}</span>
                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="font-medium">{dest.name}</span>
                      <span className="ml-auto text-xs text-slate-400">
                        Hız bonusu: {job.timeBonusSec} sn
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAcceptJob(job)}
                    className={`mt-3 w-full py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0d1014]'
                    }`}
                  >
                    {isCurrent ? 'Aktif Sefer (Yeniden Başlat)' : 'Seferi Kabul Et'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
