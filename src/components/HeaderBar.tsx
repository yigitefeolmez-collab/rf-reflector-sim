import React from 'react';
import {
  Activity,
  Box,
  Download,
  FileJson,
  Flame,
  Home,
  Radar,
  Radio,
  Smartphone,
  Waves,
} from 'lucide-react';
import { ScenarioMode, SimulationConfig } from '../types/simulation';

interface HeaderBarProps {
  config: SimulationConfig;
  onModeChange: (mode: ScenarioMode) => void;
  onToggleVis: (
    key: 'showHeatmap' | 'showRays' | 'showWavefronts' | 'coherentInterference',
  ) => void;
  onExportSTL: () => void;
  onExportJSON: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  config,
  onModeChange,
  onToggleVis,
  onExportSTL,
  onExportJSON,
}) => {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#0d131f] px-4 py-2.5">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-inner">
          <Radio className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold tracking-tight text-slate-100">
              RF Surface Lab
            </h1>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
              3D EM Simülatör
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Pasif Metal Yansıtıcı, Fabry-Pérot &amp; Enkaz SAR Platformu
          </p>
        </div>
      </div>

      {/* Mode switcher */}
      <div className="flex items-center rounded-xl border border-slate-800 bg-slate-950/80 p-1">
        <button
          type="button"
          onClick={() => onModeChange('desktop')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            config.mode === 'desktop'
              ? 'bg-cyan-500/20 text-cyan-200 shadow-sm ring-1 ring-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          Masaüstü / Telefon
        </button>
        <button
          type="button"
          onClick={() => onModeChange('room')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            config.mode === 'room'
              ? 'bg-emerald-500/20 text-emerald-200 shadow-sm ring-1 ring-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          Oda / Panel &amp; RIS
        </button>
        <button
          type="button"
          onClick={() => onModeChange('rubble')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            config.mode === 'rubble'
              ? 'bg-rose-500/20 text-rose-200 shadow-sm ring-1 ring-rose-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radar className="h-3.5 w-3.5" />
          Enkaz / SAR
        </button>
      </div>

      {/* Visualization toggles & Export */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
          <VisToggle
            active={config.showHeatmap}
            onClick={() => onToggleVis('showHeatmap')}
            icon={<Flame className="h-3.5 w-3.5" />}
            label="Isı Haritası"
          />
          <VisToggle
            active={config.showRays}
            onClick={() => onToggleVis('showRays')}
            icon={<Activity className="h-3.5 w-3.5" />}
            label="Işınlar"
          />
          <VisToggle
            active={config.showWavefronts}
            onClick={() => onToggleVis('showWavefronts')}
            icon={<Waves className="h-3.5 w-3.5" />}
            label="Dalgalar"
          />
          {config.mode !== 'rubble' && (
            <VisToggle
              active={config.coherentInterference}
              onClick={() => onToggleVis('coherentInterference')}
              icon={<Box className="h-3.5 w-3.5" />}
              label="Girişim"
              title="Açıkken tek frekansta duran dalga (standing wave) saçaklarını gösterir"
            />
          )}
        </div>

        <button
          type="button"
          onClick={onExportSTL}
          className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
          title="Tasarlanan metal yüzeyi 3D yazıcı veya CNC kesim için .STL olarak indir"
        >
          <Download className="h-3.5 w-3.5" />
          .STL İndir
        </button>

        <button
          type="button"
          onClick={onExportJSON}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          title="Simülasyon parametrelerini ve sonuçları JSON raporu olarak indir"
        >
          <FileJson className="h-3.5 w-3.5" />
          Rapor
        </button>
      </div>
    </header>
  );
};

interface VisToggleProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  title?: string;
}

const VisToggle: React.FC<VisToggleProps> = ({ active, onClick, icon, label, title }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
      active
        ? 'bg-slate-800 text-cyan-200 ring-1 ring-slate-600'
        : 'text-slate-400 hover:text-slate-200'
    }`}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);
