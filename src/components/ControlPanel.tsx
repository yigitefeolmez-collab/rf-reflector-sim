import React from 'react';
import {
  BrickWall,
  HeartPulse,
  Layers,
  Radar,
  RadioTower,
  Sliders,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  DIELECTRICS,
  FREQUENCY_BANDS,
  MATERIALS,
  PRESETS,
  SAR_FREQUENCY_BANDS,
  SURFACE_LABELS,
  WALL_MATERIALS,
} from '../physics/materials';
import {
  DielectricId,
  MaterialId,
  PhaseQuantization,
  RebarDensity,
  RubbleMoisture,
  SarSubMode,
  SimulationConfig,
  SimulationResult,
  SurfaceType,
  WallMaterialId,
} from '../types/simulation';

interface ControlPanelProps {
  config: SimulationConfig;
  result: SimulationResult;
  activePresetId: string | null;
  optimizeNotice: string | null;
  onSelectPreset: (presetId: string) => void;
  onUpdate: (patch: Partial<SimulationConfig>) => void;
  onOptimize: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  result,
  activePresetId,
  optimizeNotice,
  onSelectPreset,
  onUpdate,
  onOptimize,
}) => {
  const isDesktop = config.mode === 'desktop';
  const isRubble = config.mode === 'rubble';
  const unitFactor = isDesktop ? 100 : 1;
  const unitLabel = isDesktop ? 'cm' : 'm';
  const bands = isRubble ? SAR_FREQUENCY_BANDS : FREQUENCY_BANDS;

  return (
    <aside className="flex flex-col gap-3 border-b border-slate-800/90 bg-[#0d131f] p-3.5 text-slate-200 xl:h-full xl:overflow-y-auto xl:border-r xl:border-b-0">
      {/* Presets */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            Hazır Senaryolar
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-cyan-500/50 bg-cyan-500/10 shadow-sm'
                    : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">{preset.name}</span>
                  <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                    {preset.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Auto-optimize button */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={onOptimize}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-3 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110 active:scale-[0.99]"
        >
          <Wand2 className="h-4 w-4" />
          Hedefe Göre Otomatik Optimize Et
        </button>
        {optimizeNotice && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
            {optimizeNotice}
          </div>
        )}
      </div>

      {/* Rubble SAR Panel (priority when in rubble mode) */}
      {isRubble && (
        <SectionCard
          icon={<Radar className="h-3.5 w-3.5 text-rose-400" />}
          title="Enkaz & Arama-Kurtarma (SAR)"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['phone_beacon', 'Telefon Sinyali Ara', Smartphone],
                ['bioradar', 'Telefonsuz Biyoradar', HeartPulse],
              ] as [SarSubMode, string, React.ComponentType<{ className?: string }>][]
            ).map(([sub, lbl, Icon]) => (
              <button
                key={sub}
                type="button"
                onClick={() => onUpdate({ sarSubMode: sub })}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium transition ${
                  config.sarSubMode === sub
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-100'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{lbl}</span>
              </button>
            ))}
          </div>

          <SliderField
            label="Enkaz Kalınlığı (Derinlik)"
            value={config.rubbleDepthM}
            min={0.4}
            max={4.5}
            step={0.1}
            unit="m"
            onChange={(v) => onUpdate({ rubbleDepthM: v })}
          />

          <div className="space-y-1">
            <span className="text-[11px] text-slate-400">Beton / Moloz Nem Durumu</span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['dry', 'Kuru'],
                  ['damp', 'Nemli'],
                  ['wet', 'Islak'],
                ] as [RubbleMoisture, string][]
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdate({ rubbleMoisture: m })}
                  className={`rounded-md border py-1 text-[11px] font-medium transition ${
                    config.rubbleMoisture === m
                      ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] text-slate-400">İnşaat Demiri (Donatı) Yoğunluğu</span>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  ['none', 'Yok'],
                  ['low', 'Seyrek'],
                  ['medium', 'Orta'],
                  ['dense', 'Sık'],
                ] as [RebarDensity, string][]
              ).map(([d, lbl]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdate({ rebarDensity: d })}
                  className={`rounded-md border py-1 text-[10px] font-medium transition ${
                    config.rebarDensity === d
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <SliderField
            label="Hava Boşluğu (Çatlak / Void)"
            value={config.voidFractionPct}
            min={0}
            max={50}
            step={2}
            unit="%"
            onChange={(v) => onUpdate({ voidFractionPct: v })}
          />

          {config.sarSubMode === 'bioradar' && (
            <SliderField
              label="Radar Verici Gücü (TX)"
              value={config.radarTxPowerDbm}
              min={10}
              max={30}
              step={1}
              unit="dBm"
              onChange={(v) => onUpdate({ radarTxPowerDbm: v })}
            />
          )}
        </SectionCard>
      )}

      {/* 1. Surface Type & Geometry */}
      <SectionCard
        icon={<Layers className="h-3.5 w-3.5 text-cyan-400" />}
        title="Yüzey Formu & Geometri"
      >
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(SURFACE_LABELS) as SurfaceType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onUpdate({ surfaceType: type })}
              className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                config.surfaceType === type
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              {SURFACE_LABELS[type].name}
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-snug text-slate-400">
          {SURFACE_LABELS[config.surfaceType].desc}
        </p>

        {/* Fabry-Pérot Mirror+Dielectric+Metal Subpanel */}
        {config.surfaceType === 'fabry_perot' && (
          <div className="mt-2 space-y-2.5 rounded-lg border border-sky-500/30 bg-sky-950/25 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-sky-200">
              <span>Ayna + Cam + Metal Rezonatör</span>
              {result.fabryPerot && (
                <span className="font-mono text-[10px] text-emerald-300">
                  +{result.fabryPerot.cavityGainDb.toFixed(1)} dB
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1">
              {(Object.keys(DIELECTRICS) as DielectricId[]).map((dId) => (
                <button
                  key={dId}
                  type="button"
                  onClick={() => onUpdate({ fpDielectric: dId })}
                  className={`rounded-md border px-2 py-1 text-left text-[10px] font-medium transition ${
                    config.fpDielectric === dId
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {DIELECTRICS[dId].name.split(' (')[0]} (ε={DIELECTRICS[dId].epsilonR})
                </button>
              ))}
            </div>

            <SliderField
              label={
                result.fabryPerot
                  ? `Boşluk / Cam Kalınlığı (İdeal: ${result.fabryPerot.idealCavityMm.toFixed(1)} mm)`
                  : 'Boşluk / Cam Kalınlığı'
              }
              value={config.fpCavityMm}
              min={5}
              max={140}
              step={0.5}
              unit="mm"
              onChange={(v) => onUpdate({ fpCavityMm: v })}
            />

            <SliderField
              label="Ön Metal Izgara Yansıtıcılığı"
              value={Math.round(config.fpFrontReflectivity * 100)}
              min={30}
              max={92}
              step={2}
              unit="%"
              onChange={(v) => onUpdate({ fpFrontReflectivity: v / 100 })}
            />
          </div>
        )}

        <SliderField
          label="Genişlik"
          value={config.width * unitFactor}
          min={isDesktop ? 8 : 0.3}
          max={isDesktop ? 55 : 2.6}
          step={isDesktop ? 1 : 0.05}
          unit={unitLabel}
          onChange={(v) => onUpdate({ width: v / unitFactor })}
        />
        <SliderField
          label="Yükseklik"
          value={config.height * unitFactor}
          min={isDesktop ? 8 : 0.3}
          max={isDesktop ? 55 : 2.6}
          step={isDesktop ? 1 : 0.05}
          unit={unitLabel}
          onChange={(v) => onUpdate({ height: v / unitFactor })}
        />

        {(config.surfaceType === 'parabolic' || config.surfaceType === 'cylindrical') && (
          <SliderField
            label="Odak Uzaklığı (f)"
            value={config.focalLength * unitFactor}
            min={isDesktop ? 6 : 0.3}
            max={isDesktop ? 60 : 4.0}
            step={isDesktop ? 1 : 0.05}
            unit={unitLabel}
            onChange={(v) => onUpdate({ focalLength: v / unitFactor })}
          />
        )}

        {config.surfaceType === 'corner' && (
          <SliderField
            label="Köşe Açısı"
            value={config.cornerAngleDeg}
            min={60}
            max={140}
            step={2}
            unit="°"
            onChange={(v) => onUpdate({ cornerAngleDeg: v })}
          />
        )}

        <SliderField
          label="Yatay Yönelim (Yaw)"
          value={config.yawDeg}
          min={-65}
          max={65}
          step={1}
          unit="°"
          onChange={(v) => onUpdate({ yawDeg: v })}
        />
        <SliderField
          label="Dikey Eğim (Pitch)"
          value={config.pitchDeg}
          min={-35}
          max={35}
          step={1}
          unit="°"
          onChange={(v) => onUpdate({ pitchDeg: v })}
        />

        {config.surfaceType === 'metasurface' && (
          <div className="mt-2 space-y-2.5 rounded-lg border border-indigo-500/25 bg-indigo-950/20 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-200">
              <span>Metasurface (RIS) Hücreleri</span>
              <span className="font-mono text-[10px] text-indigo-300">
                {config.risCols}×{config.risRows} = {config.risCols * config.risRows} eleman
              </span>
            </div>

            <SliderField
              label="Hücre Izgarası (N×N)"
              value={config.risCols}
              min={6}
              max={18}
              step={1}
              unit=""
              onChange={(v) => onUpdate({ risCols: v, risRows: v })}
            />

            <div className="space-y-1">
              <span className="text-[11px] text-slate-400">Faz Kuantalama Çözünürlüğü</span>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['continuous', 'Sürekli'],
                    ['3bit', '3-bit'],
                    ['2bit', '2-bit'],
                    ['1bit', '1-bit'],
                  ] as [PhaseQuantization, string][]
                ).map(([q, lbl]) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdate({ risQuantization: q })}
                    className={`rounded-md border py-1 text-[10px] font-medium transition ${
                      config.risQuantization === q
                        ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between text-[11px] text-slate-300">
              <span>Hedefe Otomatik Faz Kilitle</span>
              <input
                type="checkbox"
                checked={config.risAutoLock}
                onChange={(e) => onUpdate({ risAutoLock: e.target.checked })}
                className="h-3.5 w-3.5 accent-cyan-400"
              />
            </label>

            {!config.risAutoLock && (
              <>
                <SliderField
                  label="Hüzme Yönlendirme (Azimut)"
                  value={config.risSteerAzimuthDeg}
                  min={-70}
                  max={70}
                  step={1}
                  unit="°"
                  onChange={(v) => onUpdate({ risSteerAzimuthDeg: v })}
                />
                <SliderField
                  label="Hüzme Yönlendirme (Yükseklik)"
                  value={config.risSteerElevationDeg}
                  min={-30}
                  max={30}
                  step={1}
                  unit="°"
                  onChange={(v) => onUpdate({ risSteerElevationDeg: v })}
                />
              </>
            )}

            <label className="flex cursor-pointer items-center justify-between text-[11px] text-slate-300">
              <span>3B Faz Haritasını Göster</span>
              <input
                type="checkbox"
                checked={config.showPhaseOverlay}
                onChange={(e) => onUpdate({ showPhaseOverlay: e.target.checked })}
                className="h-3.5 w-3.5 accent-indigo-400"
              />
            </label>
          </div>
        )}
      </SectionCard>

      {/* 2. Metal Material */}
      <SectionCard
        icon={<Sliders className="h-3.5 w-3.5 text-amber-400" />}
        title="Metal Malzeme & Yüzey"
      >
        <div className="space-y-1">
          {(Object.keys(MATERIALS) as MaterialId[]).map((matId) => {
            const m = MATERIALS[matId];
            const selected = config.material === matId;
            return (
              <button
                key={matId}
                type="button"
                onClick={() => onUpdate({ material: matId })}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                  selected
                    ? 'border-amber-500/50 bg-amber-500/10 text-slate-100'
                    : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: m.color }}
                  />
                  {m.name}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {(m.conductivitySm / 1e6).toFixed(1)} MS/m
                </span>
              </button>
            );
          })}
        </div>

        <SliderField
          label="Yüzey Pürüzlülüğü (σ)"
          value={config.surfaceRoughnessMm}
          min={0.05}
          max={4.0}
          step={0.05}
          unit="mm"
          onChange={(v) => onUpdate({ surfaceRoughnessMm: v })}
        />

        <div className="flex items-center justify-between rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
          <span className="text-slate-400">Yansıtma Verimi (|R|²)</span>
          <span className="font-mono font-semibold text-emerald-300">
            %{result.reflectionEfficiencyPct.toFixed(1)}
          </span>
        </div>
      </SectionCard>

      {/* 3. Frequency & Wave */}
      <SectionCard
        icon={<RadioTower className="h-3.5 w-3.5 text-sky-400" />}
        title={isRubble ? 'SAR / Tarama Frekansı' : 'Frekans & Gelen Dalga'}
      >
        <div className="grid grid-cols-3 gap-1">
          {bands.map((band) => (
            <button
              key={band.mhz}
              type="button"
              onClick={() => onUpdate({ frequencyMHz: band.mhz })}
              className={`rounded-lg border px-1.5 py-1 text-center transition ${
                config.frequencyMHz === band.mhz
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="font-mono text-[11px] font-semibold">{band.mhz}</div>
              <div className="text-[9px] text-slate-400">{band.tech}</div>
            </button>
          ))}
        </div>

        <SliderField
          label="Taşıyıcı Frekans"
          value={config.frequencyMHz}
          min={isRubble ? 400 : 700}
          max={isRubble ? 3500 : 6000}
          step={25}
          unit="MHz"
          onChange={(v) => onUpdate({ frequencyMHz: v })}
        />

        {!isRubble && (
          <>
            <SliderField
              label="Geliş Açısı (Azimut)"
              value={config.sourceAzimuthDeg}
              min={-65}
              max={65}
              step={1}
              unit="°"
              onChange={(v) => onUpdate({ sourceAzimuthDeg: v })}
            />
            <SliderField
              label="Geliş Eğimi (Yükseklik)"
              value={config.sourceElevationDeg}
              min={-20}
              max={35}
              step={1}
              unit="°"
              onChange={(v) => onUpdate({ sourceElevationDeg: v })}
            />
            <SliderField
              label="Ortam Baz Sinyali"
              value={config.ambientRsrpDbm}
              min={-120}
              max={-80}
              step={1}
              unit="dBm"
              onChange={(v) => onUpdate({ ambientRsrpDbm: v })}
            />
          </>
        )}
      </SectionCard>

      {/* 4. Target Position */}
      <SectionCard
        icon={<Smartphone className="h-3.5 w-3.5 text-emerald-400" />}
        title={isRubble ? 'Enkaz Altı Kişi Konumu (X / Z)' : 'Telefon (Hedef Cihaz) Konumu'}
      >
        <SliderField
          label="X Konumu (Sağ / Sol)"
          value={config.targetX * unitFactor}
          min={isDesktop ? -30 : isRubble ? -1.4 : -1.9}
          max={isDesktop ? 30 : isRubble ? 1.4 : 1.9}
          step={isDesktop ? 1 : 0.05}
          unit={unitLabel}
          onChange={(v) => onUpdate({ targetX: v / unitFactor })}
        />
        {!isRubble && (
          <SliderField
            label="Y Yüksekliği"
            value={config.targetY * unitFactor}
            min={isDesktop ? 4 : 0.3}
            max={isDesktop ? 38 : 2.0}
            step={isDesktop ? 1 : 0.05}
            unit={unitLabel}
            onChange={(v) => onUpdate({ targetY: v / unitFactor })}
          />
        )}
        <SliderField
          label={isRubble ? 'Z Konumu (İleri / Geri)' : 'Z Uzaklığı (Ön Mesafe)'}
          value={config.targetZ * unitFactor}
          min={isDesktop ? 6 : isRubble ? -1.4 : 0.4}
          max={isDesktop ? 55 : isRubble ? 1.4 : 3.5}
          step={isDesktop ? 1 : 0.05}
          unit={unitLabel}
          onChange={(v) => onUpdate({ targetZ: v / unitFactor })}
        />
      </SectionCard>

      {/* 5. Obstacle Wall (Desktop/Room only) */}
      {!isRubble && (
        <SectionCard
          icon={<BrickWall className="h-3.5 w-3.5 text-rose-400" />}
          title="Engel Duvar (Ölü Bölge)"
        >
          <div className="grid grid-cols-2 gap-1">
            {(Object.keys(WALL_MATERIALS) as WallMaterialId[]).map((wId) => (
              <button
                key={wId}
                type="button"
                onClick={() => onUpdate({ wallMaterial: wId })}
                className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                  config.wallMaterial === wId
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                {WALL_MATERIALS[wId].name.split(' (')[0]}
              </button>
            ))}
          </div>

          {config.wallMaterial !== 'none' && (
            <>
              <SliderField
                label="Duvar X Konumu"
                value={config.wallX * unitFactor}
                min={isDesktop ? -30 : -1.8}
                max={isDesktop ? 30 : 1.8}
                step={isDesktop ? 1 : 0.05}
                unit={unitLabel}
                onChange={(v) => onUpdate({ wallX: v / unitFactor })}
              />
              <SliderField
                label="Duvar Z Konumu"
                value={config.wallZ * unitFactor}
                min={isDesktop ? 8 : 0.5}
                max={isDesktop ? 55 : 3.4}
                step={isDesktop ? 1 : 0.05}
                unit={unitLabel}
                onChange={(v) => onUpdate({ wallZ: v / unitFactor })}
              />
              <SliderField
                label="Duvar Genişliği"
                value={config.wallWidth * unitFactor}
                min={isDesktop ? 10 : 0.5}
                max={isDesktop ? 45 : 3.0}
                step={isDesktop ? 1 : 0.05}
                unit={unitLabel}
                onChange={(v) => onUpdate({ wallWidth: v / unitFactor })}
              />
            </>
          )}
        </SectionCard>
      )}
    </aside>
  );
};

interface SectionCardProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

const SectionCard: React.FC<SectionCardProps> = ({ icon, title, children }) => (
  <section className="space-y-2.5 rounded-xl border border-slate-800/90 bg-slate-950/45 p-3">
    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
      {icon}
      {title}
    </h3>
    <div className="space-y-2">{children}</div>
  </section>
);

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}) => {
  const formatted = Number.isInteger(step) ? Math.round(value) : value.toFixed(2);
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono font-medium text-slate-200">
          {formatted}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
      />
    </label>
  );
};
