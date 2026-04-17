import React, { useState } from 'react';
import {
  BarChart3, Box, Calculator, Download, Play, Pause, RotateCcw,
  Layers, Grid3x3, Mountain, Crosshair, Palette, Scissors, ChevronDown,
  Footprints,
} from 'lucide-react';
import type { ProjectionPlane } from '@/components/graph/Graph3DComponents';
import type { Graph3DSettings } from '@/components/graph/Graph3D';
import type { ColorScheme } from '@/lib/mathEngine3D';

export type TraceMode = 'off' | 'tracer' | 'progressive';

interface ToolbarProps {
  mode: '2d' | '3d';
  onModeChange: (mode: '2d' | '3d') => void;
  showSolver: boolean;
  onToggleSolver: () => void;
  animating: boolean;
  onToggleAnimate: () => void;
  onExport: () => void;
  onReset: () => void;
  projections?: ProjectionPlane[];
  onToggleProjection?: (plane: ProjectionPlane) => void;
  settings3D?: Graph3DSettings;
  onSettings3DChange?: (settings: Partial<Graph3DSettings>) => void;
  traceMode?: TraceMode;
  onTraceModeChange?: (mode: TraceMode) => void;
  traceSpeed?: number;
  onTraceSpeedChange?: (speed: number) => void;
}

const COLOR_SCHEMES: { value: ColorScheme; label: string; preview: string }[] = [
  { value: 'rainbow', label: 'Rainbow', preview: '🌈' },
  { value: 'thermal', label: 'Thermal', preview: '🔥' },
  { value: 'ocean', label: 'Ocean', preview: '🌊' },
  { value: 'terrain', label: 'Terrain', preview: '🏔️' },
  { value: 'monochrome', label: 'Mono', preview: '🌿' },
];

const Toolbar: React.FC<ToolbarProps> = ({
  mode,
  onModeChange,
  showSolver,
  onToggleSolver,
  animating,
  onToggleAnimate,
  onExport,
  onReset,
  projections = [],
  onToggleProjection,
  settings3D,
  onSettings3DChange,
  traceMode = 'off',
  onTraceModeChange,
  traceSpeed = 0.4,
  onTraceSpeedChange,
}) => {
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showCrossSection, setShowCrossSection] = useState(false);
  const [showTraceMenu, setShowTraceMenu] = useState(false);

  return (
    <div className="h-12 bg-card border-b border-border flex items-center px-3 gap-1 relative">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-4">
        <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center">
          <BarChart3 className="w-4 h-4 text-primary" />
        </div>
        <span className="text-sm font-semibold text-foreground tracking-tight hidden sm:inline">
          MathGraph
        </span>
      </div>

      <div className="h-5 w-px bg-border mx-1" />

      {/* Mode toggle */}
      <div className="flex items-center bg-secondary/50 rounded-md p-0.5">
        <button
          className={`toolbar-btn ${mode === '2d' ? 'toolbar-btn-active' : ''}`}
          onClick={() => onModeChange('2d')}
        >
          <BarChart3 className="w-3.5 h-3.5 inline mr-1" />
          2D
        </button>
        <button
          className={`toolbar-btn ${mode === '3d' ? 'toolbar-btn-active' : ''}`}
          onClick={() => onModeChange('3d')}
        >
          <Box className="w-3.5 h-3.5 inline mr-1" />
          3D
        </button>
      </div>

      <div className="h-5 w-px bg-border mx-1" />

      {/* Common tools */}
      <button
        className={`toolbar-btn ${showSolver ? 'toolbar-btn-active' : ''}`}
        onClick={onToggleSolver}
        title="Math Solver"
      >
        <Calculator className="w-3.5 h-3.5 inline mr-1" />
        <span className="hidden sm:inline">Solver</span>
      </button>

      <button
        className={`toolbar-btn ${animating ? 'toolbar-btn-active' : ''}`}
        onClick={onToggleAnimate}
        title="Animate"
      >
        {animating ? <Pause className="w-3.5 h-3.5 inline mr-1" /> : <Play className="w-3.5 h-3.5 inline mr-1" />}
        <span className="hidden sm:inline">Animate</span>
      </button>

      {/* Trace / Progressive draw — 2D only */}
      {mode === '2d' && onTraceModeChange && (
        <div className="relative">
          <button
            className={`toolbar-btn flex items-center gap-0.5 ${traceMode !== 'off' ? 'toolbar-btn-active' : ''}`}
            onClick={() => setShowTraceMenu(v => !v)}
            title="Trace / Animate Curve"
          >
            <Footprints className="w-3.5 h-3.5 inline mr-1" />
            <span className="hidden sm:inline">Trace</span>
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
          {showTraceMenu && (
            <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 p-3 min-w-[220px]">
              <p className="text-[10px] text-muted-foreground font-medium mb-2">Curve Animation</p>
              <div className="flex flex-col gap-1 mb-3">
                {([
                  { v: 'off', label: 'Off', desc: 'No animation' },
                  { v: 'tracer', label: 'Tracer dot', desc: 'Moving point along curve' },
                  { v: 'progressive', label: 'Draw progressively', desc: 'Reveal curve over time' },
                ] as { v: TraceMode; label: string; desc: string }[]).map(opt => (
                  <button
                    key={opt.v}
                    className={`text-left px-2 py-1.5 rounded text-xs hover:bg-secondary transition-colors ${
                      traceMode === opt.v ? 'bg-primary/10 text-primary' : 'text-foreground'
                    }`}
                    onClick={() => { onTraceModeChange(opt.v); }}
                  >
                    <div className="font-medium">{opt.label}</div>
                    <div className="text-[10px] text-muted-foreground">{opt.desc}</div>
                  </button>
                ))}
              </div>
              {traceMode !== 'off' && onTraceSpeedChange && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-muted-foreground">Speed</span>
                    <span className="text-[10px] font-mono text-foreground">{traceSpeed.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={2}
                    step={0.05}
                    value={traceSpeed}
                    onChange={e => onTraceSpeedChange(parseFloat(e.target.value))}
                    className="w-full h-1.5 rounded-full appearance-none bg-muted cursor-pointer
                      [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                      [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary
                      [&::-webkit-slider-thumb]:cursor-grab"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3D-specific tools */}
      {mode === '3d' && settings3D && onSettings3DChange && (
        <>
          <div className="h-5 w-px bg-border mx-1" />

          {/* Wireframe */}
          <button
            className={`toolbar-btn ${settings3D.wireframe ? 'toolbar-btn-active' : ''}`}
            onClick={() => onSettings3DChange({ wireframe: !settings3D.wireframe })}
            title="Wireframe"
          >
            <Grid3x3 className="w-3.5 h-3.5 inline mr-1" />
            <span className="hidden lg:inline">Wire</span>
          </button>

          {/* Contours */}
          <button
            className={`toolbar-btn ${settings3D.showContours ? 'toolbar-btn-active' : ''}`}
            onClick={() => onSettings3DChange({ showContours: !settings3D.showContours })}
            title="Contour Lines"
          >
            <Mountain className="w-3.5 h-3.5 inline mr-1" />
            <span className="hidden lg:inline">Contour</span>
          </button>

          {/* Critical Points */}
          <button
            className={`toolbar-btn ${settings3D.showCriticalPoints ? 'toolbar-btn-active' : ''}`}
            onClick={() => onSettings3DChange({ showCriticalPoints: !settings3D.showCriticalPoints })}
            title="Critical Points"
          >
            <Crosshair className="w-3.5 h-3.5 inline mr-1" />
            <span className="hidden lg:inline">Critical</span>
          </button>

          {/* Color Scheme */}
          <div className="relative">
            <button
              className={`toolbar-btn flex items-center gap-0.5 ${showColorMenu ? 'toolbar-btn-active' : ''}`}
              onClick={() => { setShowColorMenu(!showColorMenu); setShowCrossSection(false); }}
              title="Color Scheme"
            >
              <Palette className="w-3.5 h-3.5" />
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {showColorMenu && (
              <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 py-1 min-w-[120px]">
                {COLOR_SCHEMES.map(cs => (
                  <button
                    key={cs.value}
                    className={`w-full px-3 py-1.5 text-xs text-left flex items-center gap-2 hover:bg-secondary transition-colors ${
                      settings3D.colorScheme === cs.value ? 'text-primary bg-primary/10' : 'text-foreground'
                    }`}
                    onClick={() => { onSettings3DChange({ colorScheme: cs.value }); setShowColorMenu(false); }}
                  >
                    <span>{cs.preview}</span>
                    {cs.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cross Section */}
          <div className="relative">
            <button
              className={`toolbar-btn flex items-center gap-0.5 ${settings3D.crossSectionAxis ? 'toolbar-btn-active' : ''}`}
              onClick={() => { setShowCrossSection(!showCrossSection); setShowColorMenu(false); }}
              title="Cross Section"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Slice</span>
            </button>
            {showCrossSection && (
              <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 p-3 min-w-[180px]">
                <p className="text-[10px] text-muted-foreground font-medium mb-2">Cross-Section Plane</p>
                <div className="flex gap-1 mb-2">
                  <button
                    className={`toolbar-btn text-xs px-3 ${settings3D.crossSectionAxis === null ? 'toolbar-btn-active' : ''}`}
                    onClick={() => onSettings3DChange({ crossSectionAxis: null })}
                  >
                    Off
                  </button>
                  <button
                    className={`toolbar-btn text-xs px-3 ${settings3D.crossSectionAxis === 'x' ? 'toolbar-btn-active' : ''}`}
                    onClick={() => onSettings3DChange({ crossSectionAxis: 'x' })}
                  >
                    X = c
                  </button>
                  <button
                    className={`toolbar-btn text-xs px-3 ${settings3D.crossSectionAxis === 'y' ? 'toolbar-btn-active' : ''}`}
                    onClick={() => onSettings3DChange({ crossSectionAxis: 'y' })}
                  >
                    Y = c
                  </button>
                </div>
                {settings3D.crossSectionAxis && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono text-foreground">
                        {settings3D.crossSectionAxis} = {settings3D.crossSectionValue.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={5}
                      step={0.1}
                      value={settings3D.crossSectionValue}
                      onChange={e => onSettings3DChange({ crossSectionValue: parseFloat(e.target.value) })}
                      className="w-full h-1.5 rounded-full appearance-none bg-muted cursor-pointer
                        [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                        [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary
                        [&::-webkit-slider-thumb]:cursor-grab"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Projections */}
          {onToggleProjection && (
            <>
              <div className="h-5 w-px bg-border mx-1" />
              <div className="flex items-center gap-0.5">
                <Layers className="w-3.5 h-3.5 text-muted-foreground mr-1" />
                {(['xy', 'xz', 'yz'] as ProjectionPlane[]).map(plane => (
                  <button
                    key={plane}
                    className={`toolbar-btn text-xs px-2 ${projections.includes(plane) ? 'toolbar-btn-active' : ''}`}
                    onClick={() => onToggleProjection(plane)}
                    title={`Project onto ${plane.toUpperCase()} plane`}
                  >
                    {plane.toUpperCase()}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Resolution */}
          <div className="h-5 w-px bg-border mx-1 hidden xl:block" />
          <div className="hidden xl:flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">Res:</span>
            {[30, 60, 100].map(res => (
              <button
                key={res}
                className={`toolbar-btn text-[10px] px-1.5 py-0.5 ${settings3D.resolution === res ? 'toolbar-btn-active' : ''}`}
                onClick={() => onSettings3DChange({ resolution: res })}
              >
                {res}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="flex-1" />

      <button className="toolbar-btn" onClick={onReset} title="Reset View">
        <RotateCcw className="w-3.5 h-3.5" />
      </button>

      <button className="toolbar-btn" onClick={onExport} title="Export">
        <Download className="w-3.5 h-3.5 inline mr-1" />
        <span className="hidden sm:inline">Export</span>
      </button>
    </div>
  );
};

export default Toolbar;
