import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  Compass,
  Gauge,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { MATERIALS, SURFACE_LABELS } from '../physics/materials';
import { runFrequencySweep } from '../physics/rfEngine';
import {
  FrequencySweepPoint,
  SavedTestRun,
  SimulationConfig,
  SimulationResult,
  VitalWaveSample,
} from '../types/simulation';

interface TelemetryPanelProps {
  config: SimulationConfig;
  result: SimulationResult;
  savedRuns: SavedTestRun[];
  onSaveRun: () => void;
  onLoadRun: (run: SavedTestRun) => void;
  onDeleteRun: (id: string) => void;
}

type AnalysisTab = 'polar' | 'sweep' | 'runs';

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  config,
  result,
  savedRuns,
  onSaveRun,
  onLoadRun,
  onDeleteRun,
}) => {
  const [tab, setTab] = useState<AnalysisTab>('polar');
  const [sweepData, setSweepData] = useState<FrequencySweepPoint[] | null>(null);

  const handleRunSweep = () => {
    setSweepData(runFrequencySweep(config));
  };

  const gainPositive = result.netGainDb >= 0.5;
  const receiverAngleDeg =
    config.mode === 'rubble'
      ? (Math.atan2(config.targetX, Math.max(0.2, result.surfaceCenterY - 0.25)) * 180) /
        Math.PI
      : (Math.atan2(config.targetX, Math.max(0.01, config.targetZ)) * 180) / Math.PI;

  const isRubble = config.mode === 'rubble' && !!result.sar;

  return (
    <aside className="flex flex-col gap-3 border-t border-slate-800/90 bg-[#0d131f] p-3.5 text-slate-200 xl:h-full xl:overflow-y-auto xl:border-t-0 xl:border-l">
      {/* Main KPI Card */}
      <div className="rounded-xl border border-slate-800 bg-gradient-to-b from-slate-900/90 to-slate-950/90 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {isRubble
                ? config.sarSubMode === 'bioradar'
                  ? 'Biyoradar Fokus Kazancı'
                  : 'SAR Sinyal Kazancı'
                : 'Hedef Cihaz Sinyal Kazancı'}
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold ${
                  gainPositive ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {result.netGainDb >= 0 ? '+' : ''}
                {result.netGainDb.toFixed(1)} dB
              </span>
              {!isRubble && (
                <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                  ~{result.speedMultiplier.toFixed(1)}× hız
                </span>
              )}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Gauge className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Before / After */}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 p-2.5">
          <div>
            <div className="text-[10px] text-slate-400">Yansıtıcı Yokken</div>
            <div className="mt-0.5 flex items-center gap-2">
              <SignalBars bars={result.baselineBars} activeColor="bg-slate-400" />
              <span className="font-mono text-xs font-medium text-slate-300">
                {result.baselineRsrpDbm.toFixed(1)} dBm
              </span>
            </div>
          </div>

          <ArrowRight className="h-4 w-4 text-slate-600" />

          <div>
            <div className="text-[10px] text-emerald-400">Yüzey ile</div>
            <div className="mt-0.5 flex items-center gap-2">
              <SignalBars bars={result.boostedBars} activeColor="bg-emerald-400" />
              <span className="font-mono text-xs font-semibold text-emerald-300">
                {result.boostedRsrpDbm.toFixed(1)} dBm
              </span>
            </div>
          </div>
        </div>

        {!isRubble && result.directBlocked && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              Doğrudan görüş duvarla engelli; sinyal yansıtıcı üzerinden ölü bölgeye taşınıyor.
            </span>
          </div>
        )}
      </div>

      {/* Fabry-Pérot Resonance Diagnostics */}
      {result.fabryPerot && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3 text-[11px]">
          <div className="flex items-center justify-between font-semibold text-sky-200">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Fabry-Pérot Kavite Rezonansı
            </span>
            <span className="font-mono text-emerald-300">
              +{result.fabryPerot.cavityGainDb.toFixed(1)} dB
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2 text-[10px] text-slate-300">
            <div>
              İdeal kalınlık:{' '}
              <span className="font-mono text-sky-300">
                {result.fabryPerot.idealCavityMm.toFixed(1)} mm
              </span>
            </div>
            <div>
              Hüzme daralması:{' '}
              <span className="font-mono text-sky-300">
                ~{result.fabryPerot.beamSharpeningDeg}°
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SAR Rubble Diagnostics */}
      {isRubble && result.sar && (
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div
            className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-semibold ${
              result.sar.detectedStatus === 'strong'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : result.sar.detectedStatus === 'weak'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {result.sar.detectedStatus === 'strong' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : result.sar.detectedStatus === 'weak' ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              {result.sar.detectedStatus === 'strong'
                ? 'YAŞAM / SİNYAL TESPİT EDİLDİ'
                : result.sar.detectedStatus === 'weak'
                  ? 'ZAYIF TESPİT (HİZALA / OPTİMİZE ET)'
                  : 'SİNYAL ENKAZDA KAYIP'}
            </span>
            <span className="font-mono text-[11px]">
              Maks {result.sar.maxDetectionDepthM.toFixed(1)} m
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
            <div className="rounded-lg bg-slate-900/80 p-1.5">
              <div className="text-slate-400">Beton Kaybı</div>
              <div className="font-mono font-semibold text-rose-300">
                -{result.sar.concreteLossDb.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 p-1.5">
              <div className="text-slate-400">Demir Kaybı</div>
              <div className="font-mono font-semibold text-amber-300">
                -{result.sar.rebarLossDb.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 p-1.5">
              <div className="text-slate-400">
                {config.sarSubMode === 'bioradar' ? 'Nefes SNR' : 'Link Payı'}
              </div>
              <div className="font-mono font-semibold text-emerald-300">
                {result.sar.breathingSnrDb.toFixed(1)} dB
              </div>
            </div>
          </div>

          {config.sarSubMode === 'bioradar' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 font-semibold text-slate-300">
                  <Activity className="h-3 w-3 text-rose-400" />
                  Mikro-Doppler Göğüs Hareketi (10 sn)
                </span>
                <span className="font-mono text-slate-400">
                  Kalp SNR: {result.sar.heartbeatSnrDb.toFixed(1)} dB
                </span>
              </div>
              <VitalWaveformChart samples={result.sar.vitalWaveform} />
            </div>
          )}
        </div>
      )}

      {/* Physical Aperture Diagnostics */}
      <div className="grid grid-cols-2 gap-2">
        <MetricTile
          label="Etkin Alan (Açıklık)"
          value={`${(result.apertureSqM * 1e4).toFixed(0)} cm²`}
          sub={`${result.electricalAperture.toFixed(1)} λ²`}
        />
        <MetricTile
          label="Yüzey Yansıtma"
          value={`%${result.reflectionEfficiencyPct.toFixed(1)}`}
          sub={MATERIALS[config.material].shortName}
        />
      </div>

      {/* Tab Navigation */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
        <TabButton
          active={tab === 'polar'}
          onClick={() => setTab('polar')}
          icon={<Compass className="h-3.5 w-3.5" />}
          label="Işıma"
        />
        <TabButton
          active={tab === 'sweep'}
          onClick={() => setTab('sweep')}
          icon={<BarChart3 className="h-3.5 w-3.5" />}
          label="Frekans"
        />
        <TabButton
          active={tab === 'runs'}
          onClick={() => setTab('runs')}
          icon={<BookmarkPlus className="h-3.5 w-3.5" />}
          label={`Kayıt (${savedRuns.length})`}
        />
      </div>

      {/* Tab Content */}
      <div className="flex-1 rounded-xl border border-slate-800/90 bg-slate-950/50 p-3">
        {tab === 'polar' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                {isRubble
                  ? 'Dikey Hüzme Deseni (-90° .. +90°)'
                  : 'Yatay Yansıma Deseni (-90° .. +90°)'}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                Hedef: {receiverAngleDeg.toFixed(0)}°
              </span>
            </div>
            <PolarPatternChart
              points={result.polarPattern}
              targetAngleDeg={receiverAngleDeg}
            />
            <p className="text-[11px] leading-snug text-slate-400">
              Yeşil kesikli çizgi hedefin açısını, mavi eğri metal yüzeyin farklı açılardaki odaklama gücünü gösterir.
            </p>
          </div>
        )}

        {tab === 'sweep' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-200">
                {isRubble
                  ? 'Enkaz Nüfuz Taraması (0.4 – 3.5 GHz)'
                  : 'Geniş Bant Tarama (0.7 – 4.0 GHz)'}
              </span>
              <button
                type="button"
                onClick={handleRunSweep}
                className="flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/25"
              >
                <Play className="h-3 w-3" />
                Taramayı Çalıştır
              </button>
            </div>

            {sweepData ? (
              <FrequencySweepChart
                data={sweepData}
                currentFreqMHz={config.frequencyMHz}
                minFreq={isRubble ? 400 : 700}
                maxFreq={isRubble ? 3500 : 4000}
                yLabel={isRubble ? 'SNR' : 'dB'}
              />
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 p-4 text-center text-[11px] text-slate-400">
                <BarChart3 className="mb-2 h-6 w-6 text-slate-600" />
                {isRubble
                  ? 'Hangi frekansın beton ve demirden en iyi geçip odaklandığını görmek için taramayı çalıştır.'
                  : 'Mevcut yüzey geometrisi ve malzemenin 4G/5G bantlarındaki performansını görmek için taramayı başlat.'}
              </div>
            )}
          </div>
        )}

        {tab === 'runs' && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onSaveRun}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Mevcut Testi Karşılaştırmaya Kaydet
            </button>

            {savedRuns.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-slate-400">
                Henüz kaydedilmiş test yok. Farklı metal veya yüzey formlarını kaydedip A/B karşılaştırabilirsin.
              </p>
            ) : (
              <div className="space-y-1.5">
                {savedRuns.map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadRun(run)}
                      className="min-w-0 flex-1 text-left"
                      title="Bu test ayarlarını geri yükle"
                    >
                      <div className="truncate font-semibold text-slate-200">{run.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                        <span>{SURFACE_LABELS[run.config.surfaceType].name}</span>
                        <span>·</span>
                        <span>{run.config.frequencyMHz} MHz</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                        {run.netGainDb >= 0 ? '+' : ''}
                        {run.netGainDb.toFixed(1)} dB
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteRun(run.id)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        title="Kaydı sil"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

const VitalWaveformChart: React.FC<{ samples: VitalWaveSample[] }> = ({ samples }) => {
  const w = 260;
  const h = 70;
  const maxAbs = Math.max(
    1.5,
    ...samples.map((s) => Math.abs(s.signal)),
  );
  const pathD = samples
    .map((s, idx) => {
      const x = (idx / Math.max(1, samples.length - 1)) * w;
      const y = h * 0.5 - (s.signal / maxAbs) * (h * 0.42);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full rounded-lg border border-slate-800 bg-slate-950/80">
      <line x1="0" y1={h * 0.5} x2={w} y2={h * 0.5} stroke="#1e293b" strokeDasharray="3 3" />
      <path d={pathD} fill="none" stroke="#fb7185" strokeWidth="1.7" />
    </svg>
  );
};

const SignalBars: React.FC<{ bars: number; activeColor: string }> = ({ bars, activeColor }) => (
  <div className="flex items-end gap-0.5">
    {[1, 2, 3, 4, 5].map((lvl) => (
      <span
        key={lvl}
        className={`w-1 rounded-xs ${lvl <= bars ? activeColor : 'bg-slate-800'}`}
        style={{ height: `${5 + lvl * 2.5}px` }}
      />
    ))}
  </div>
);

const MetricTile: React.FC<{ label: string; value: string; sub: string }> = ({
  label,
  value,
  sub,
}) => (
  <div className="rounded-xl border border-slate-800/90 bg-slate-950/50 p-2.5">
    <div className="text-[10px] text-slate-400">{label}</div>
    <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100">{value}</div>
    <div className="text-[10px] text-cyan-400">{sub}</div>
  </div>
);

const TabButton: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
      active
        ? 'bg-slate-800 text-cyan-200 ring-1 ring-slate-700'
        : 'text-slate-400 hover:text-slate-200'
    }`}
  >
    {icon}
    {label}
  </button>
);

const PolarPatternChart: React.FC<{
  points: { angleDeg: number; gainDb: number }[];
  targetAngleDeg: number;
}> = ({ points, targetAngleDeg }) => {
  const cx = 120;
  const cy = 122;
  const maxR = 94;

  const { pathD, maxGain } = useMemo(() => {
    const gains = points.map((p) => p.gainDb);
    const minG = Math.min(-10, ...gains);
    const maxG = Math.max(6, ...gains);
    const span = Math.max(12, maxG - minG);

    const coords = points.map((p) => {
      const rNorm = Math.max(0.08, (p.gainDb - minG) / span);
      const r = rNorm * maxR;
      const rad = (p.angleDeg * Math.PI) / 180;
      const x = cx + r * Math.sin(rad);
      const y = cy - r * Math.cos(rad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return { pathD: `M ${cx},${cy} L ${coords.join(' L ')} Z`, maxGain: maxG };
  }, [points]);

  const targetRad = (Math.max(-90, Math.min(90, targetAngleDeg)) * Math.PI) / 180;
  const tx = cx + maxR * Math.sin(targetRad);
  const ty = cy - maxR * Math.cos(targetRad);

  return (
    <svg viewBox="0 0 240 140" className="w-full overflow-visible">
      {[0.33, 0.66, 1].map((frac) => (
        <path
          key={frac}
          d={`M ${cx - maxR * frac},${cy} A ${maxR * frac},${maxR * frac} 0 0,1 ${
            cx + maxR * frac
          },${cy}`}
          fill="none"
          stroke="#1e293b"
          strokeDasharray="3 3"
        />
      ))}
      <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#1e293b" />
      <line x1={cx} y1={cy} x2={cx} y2={cy - maxR} stroke="#1e293b" />

      <line
        x1={cx}
        y1={cy}
        x2={tx}
        y2={ty}
        stroke="#10b981"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />

      <path d={pathD} fill="rgba(34, 211, 238, 0.18)" stroke="#22d3ee" strokeWidth="1.8" />

      <text x={cx - maxR} y={cy + 12} fontSize="9" fill="#64748b" textAnchor="middle">
        -90°
      </text>
      <text x={cx} y={cy - maxR - 5} fontSize="9" fill="#94a3b8" textAnchor="middle">
        0° (+{maxGain.toFixed(1)} dB)
      </text>
      <text x={cx + maxR} y={cy + 12} fontSize="9" fill="#64748b" textAnchor="middle">
        +90°
      </text>
    </svg>
  );
};

const FrequencySweepChart: React.FC<{
  data: FrequencySweepPoint[];
  currentFreqMHz: number;
  minFreq: number;
  maxFreq: number;
  yLabel: string;
}> = ({ data, currentFreqMHz, minFreq, maxFreq, yLabel }) => {
  const w = 260;
  const h = 150;
  const padL = 32;
  const padR = 10;
  const padT = 14;
  const padB = 24;

  const gains = data.map((d) => d.gainDb);
  const minG = Math.floor(Math.min(0, ...gains));
  const maxG = Math.ceil(Math.max(5, ...gains));
  const spanG = Math.max(4, maxG - minG);

  const mapX = (freq: number) =>
    padL + ((freq - minFreq) / (maxFreq - minFreq)) * (w - padL - padR);
  const mapY = (g: number) =>
    padT + (1 - (g - minG) / spanG) * (h - padT - padB);

  const linePath = data
    .map(
      (d, i) =>
        `${i === 0 ? 'M' : 'L'} ${mapX(d.frequencyMHz).toFixed(1)},${mapY(d.gainDb).toFixed(1)}`,
    )
    .join(' ');

  const peak = data.reduce((best, cur) => (cur.gainDb > best.gainDb ? cur : best), data[0]);

  return (
    <div className="space-y-1.5">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <line
          x1={padL}
          y1={mapY(0)}
          x2={w - padR}
          y2={mapY(0)}
          stroke="#334155"
          strokeDasharray="3 3"
        />
        {currentFreqMHz >= minFreq && currentFreqMHz <= maxFreq && (
          <line
            x1={mapX(currentFreqMHz)}
            y1={padT}
            x2={mapX(currentFreqMHz)}
            y2={h - padB}
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
        )}
        <path d={linePath} fill="none" stroke="#22d3ee" strokeWidth="2" />
        <circle cx={mapX(peak.frequencyMHz)} cy={mapY(peak.gainDb)} r="3.5" fill="#10b981" />
        <text x={4} y={padT + 4} fontSize="8" fill="#94a3b8">
          +{maxG}
          {yLabel}
        </text>
        <text x={4} y={h - padB} fontSize="8" fill="#94a3b8">
          {minG}
          {yLabel}
        </text>
        <text x={padL} y={h - 6} fontSize="8" fill="#64748b">
          {minFreq} MHz
        </text>
        <text x={mapX((minFreq + maxFreq) * 0.5)} y={h - 6} fontSize="8" fill="#64748b" textAnchor="middle">
          {Math.round((minFreq + maxFreq) * 0.5)} MHz
        </text>
        <text x={w - padR} y={h - 6} fontSize="8" fill="#64748b" textAnchor="end">
          {maxFreq} MHz
        </text>
      </svg>
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>En iyi frekans:</span>
        <span className="font-mono font-semibold text-emerald-300">
          {peak.frequencyMHz} MHz ({peak.gainDb >= 0 ? '+' : ''}
          {peak.gainDb.toFixed(1)} {yLabel})
        </span>
      </div>
    </div>
  );
};
