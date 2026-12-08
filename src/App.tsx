import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minimize2 } from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { HeaderBar } from './components/HeaderBar';
import { TelemetryPanel } from './components/TelemetryPanel';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { MATERIALS, PRESETS, SURFACE_LABELS } from './physics/materials';
import { optimizeReflector, runSimulation } from './physics/rfEngine';
import { SavedTestRun, ScenarioMode, SimulationConfig } from './types/simulation';

const STORAGE_KEY = 'rf_surface_lab_runs_v1';
type ViewportSize = 'compact' | 'large' | 'hidden';

export function App() {
  const [config, setConfig] = useState<SimulationConfig>(() => ({ ...PRESETS[0].config }));
  const [activePresetId, setActivePresetId] = useState<string | null>(PRESETS[0].id);
  const [optimizeNotice, setOptimizeNotice] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState<ViewportSize>('compact');
  const [savedRuns, setSavedRuns] = useState<SavedTestRun[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedTestRun[]) : [];
    } catch {
      return [];
    }
  });

  const viewportRef = useRef<Viewport3DHandle | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRuns));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedRuns]);

  const result = useMemo(() => runSimulation(config), [config]);

  const handleUpdate = (patch: Partial<SimulationConfig>) => {
    setActivePresetId(null);
    setOptimizeNotice(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setOptimizeNotice(null);
    setConfig({ ...found.config });
  };

  const handleModeChange = (mode: ScenarioMode) => {
    if (mode === config.mode) return;
    const presetId =
      mode === 'desktop'
        ? 'desktop-parabolic'
        : mode === 'rubble'
          ? 'sar-bioradar-fp'
          : 'room-panel-bounce';
    const defaultPreset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
    setActivePresetId(defaultPreset.id);
    setOptimizeNotice(null);
    setConfig({ ...defaultPreset.config });
  };

  const handleToggleVis = (
    key: 'showHeatmap' | 'showRays' | 'showWavefronts' | 'coherentInterference',
  ) => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleOptimize = () => {
    const beforeDbm = result.boostedRsrpDbm;
    const nextConfig = optimizeReflector(config);
    const afterResult = runSimulation(nextConfig);
    const delta = afterResult.boostedRsrpDbm - beforeDbm;

    setActivePresetId(null);
    setConfig(nextConfig);
    setOptimizeNotice(
      delta >= 0.05
        ? `Optimizasyon tamamlandı: +${delta.toFixed(1)} dB ek iyileştirme sağlandı (Yaw ${nextConfig.yawDeg}°, Pitch ${nextConfig.pitchDeg}°${nextConfig.surfaceType === 'fabry_perot' ? `, Kavite ${nextConfig.fpCavityMm} mm` : ''}).`
        : 'Mevcut yönelim, odak ve rezonans bu hedef konum için zaten optimum seviyede.',
    );
  };

  const handleExportSTL = () => {
    viewportRef.current?.exportSTL();
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      config,
      summary: {
        wavelengthCm: Number((result.wavelengthM * 100).toFixed(2)),
        reflectionEfficiencyPct: Number(result.reflectionEfficiencyPct.toFixed(2)),
        baselineRsrpDbm: Number(result.baselineRsrpDbm.toFixed(2)),
        boostedRsrpDbm: Number(result.boostedRsrpDbm.toFixed(2)),
        netGainDb: Number(result.netGainDb.toFixed(2)),
        speedMultiplier: Number(result.speedMultiplier.toFixed(2)),
        fabryPerot: result.fabryPerot ?? null,
        sar: result.sar
          ? {
              detectedStatus: result.sar.detectedStatus,
              maxDetectionDepthM: result.sar.maxDetectionDepthM,
              concreteLossDb: Number(result.sar.concreteLossDb.toFixed(2)),
              rebarLossDb: Number(result.sar.rebarLossDb.toFixed(2)),
              breathingSnrDb: Number(result.sar.breathingSnrDb.toFixed(2)),
              heartbeatSnrDb: Number(result.sar.heartbeatSnrDb.toFixed(2)),
            }
          : null,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rf-report-${config.mode}-${config.surfaceType}-${config.frequencyMHz}MHz.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveRun = () => {
    const label = `${SURFACE_LABELS[config.surfaceType].name} (${config.frequencyMHz} MHz)`;
    const run: SavedTestRun = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: label,
      timestamp: new Date().toISOString(),
      config: { ...config },
      baselineRsrpDbm: result.baselineRsrpDbm,
      boostedRsrpDbm: result.boostedRsrpDbm,
      netGainDb: result.netGainDb,
    };
    setSavedRuns((prev) => [run, ...prev].slice(0, 15));
  };

  const handleLoadRun = (run: SavedTestRun) => {
    setActivePresetId(null);
    setOptimizeNotice(null);
    setConfig({ ...run.config });
  };

  const handleDeleteRun = (id: string) => {
    setSavedRuns((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#0b0f17] text-slate-100 xl:h-screen xl:overflow-hidden">
      <HeaderBar
        config={config}
        onModeChange={handleModeChange}
        onToggleVis={handleToggleVis}
        onExportSTL={handleExportSTL}
        onExportJSON={handleExportJSON}
      />

      <main className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[320px_1fr_320px]">
        <ControlPanel
          config={config}
          result={result}
          activePresetId={activePresetId}
          optimizeNotice={optimizeNotice}
          onSelectPreset={handleSelectPreset}
          onUpdate={handleUpdate}
          onOptimize={handleOptimize}
        />

        {/* Center 3D Stage Column */}
        <section className="flex min-h-0 flex-col gap-3 bg-[#090d15] p-3">
          {/* Viewport Size Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0d131f] px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-200">3B Simülasyon Görünümü</span>
              <span className="hidden text-[11px] text-slate-400 sm:inline">
                (Varsayılan fare kilidi açık — sayfa kaydırma engellenmez)
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-0.5">
              <button
                type="button"
                onClick={() => setViewportSize('compact')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  viewportSize === 'compact'
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Minimize2 className="h-3 w-3" />
                Kompakt
              </button>
              <button
                type="button"
                onClick={() => setViewportSize('large')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  viewportSize === 'large'
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Maximize2 className="h-3 w-3" />
                Geniş
              </button>
              <button
                type="button"
                onClick={() => setViewportSize(viewportSize === 'hidden' ? 'compact' : 'hidden')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  viewportSize === 'hidden'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {viewportSize === 'hidden' ? (
                  <>
                    <Eye className="h-3 w-3" />
                    Göster
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3 w-3" />
                    Gizle
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 3D Canvas Container */}
          {viewportSize !== 'hidden' && (
            <div
              className={`relative overflow-hidden rounded-xl border border-slate-800/90 ${
                viewportSize === 'compact'
                  ? 'h-[280px] xl:h-[340px]'
                  : 'h-[460px] xl:flex-1'
              }`}
            >
              <Viewport3D ref={viewportRef} config={config} result={result} />
            </div>
          )}

          {/* Active Configuration Summary Strip */}
          {viewportSize !== 'large' && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800/80 bg-[#0d131f] p-3 text-xs sm:grid-cols-4">
              <SummaryCell
                label="Aktif Yüzey"
                value={SURFACE_LABELS[config.surfaceType].name}
              />
              <SummaryCell
                label="Metal & Verim"
                value={`${MATERIALS[config.material].shortName} (%${result.reflectionEfficiencyPct.toFixed(0)})`}
              />
              <SummaryCell
                label="Frekans / λ"
                value={`${config.frequencyMHz} MHz · ${(result.wavelengthM * 100).toFixed(1)} cm`}
              />
              <SummaryCell
                label="Net Kazanç"
                value={`${result.netGainDb >= 0 ? '+' : ''}${result.netGainDb.toFixed(1)} dB`}
                highlight={result.netGainDb >= 1}
              />
            </div>
          )}
        </section>

        <TelemetryPanel
          config={config}
          result={result}
          savedRuns={savedRuns}
          onSaveRun={handleSaveRun}
          onLoadRun={handleLoadRun}
          onDeleteRun={handleDeleteRun}
        />
      </main>
    </div>
  );
}

const SummaryCell: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <div className="rounded-lg border border-slate-800/70 bg-slate-950/60 px-2.5 py-2">
    <div className="text-[10px] text-slate-400">{label}</div>
    <div
      className={`mt-0.5 truncate font-mono text-[11px] font-semibold ${
        highlight ? 'text-emerald-300' : 'text-slate-200'
      }`}
    >
      {value}
    </div>
  </div>
);

export default App;
