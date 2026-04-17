import React, { useState, useCallback, useEffect, useRef } from 'react';
import { createDefaultEquation, Equation, resetColorIndex } from '@/lib/mathEngine';
import Canvas2D from '@/components/graph/Canvas2D';
import Graph3D, { type ProjectionPlane, type Graph3DSettings, DEFAULT_3D_SETTINGS } from '@/components/graph/Graph3D';
import EquationPanel from '@/components/graph/EquationPanel';
import Toolbar from '@/components/graph/Toolbar';
import SolverPanel from '@/components/graph/SolverPanel';

const Index: React.FC = () => {
  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [showSolver, setShowSolver] = useState(false);
  const [animating, setAnimating] = useState(false);
  const animRef = useRef<number>(0);

  // Curve animation: tracer dot or progressive draw
  const [traceMode, setTraceMode] = useState<'off' | 'tracer' | 'progressive'>('off');
  const [traceSpeed, setTraceSpeed] = useState(0.4); // cycles per second
  const [traceProgress, setTraceProgress] = useState(0); // 0..1
  const traceRafRef = useRef<number>(0);

  const [equations, setEquations] = useState<Equation[]>(() => {
    resetColorIndex();
    return [
      createDefaultEquation('sin(x)'),
      createDefaultEquation('x^2 / 4'),
    ];
  });

  const [projections, setProjections] = useState<ProjectionPlane[]>([]);
  const [settings3D, setSettings3D] = useState<Graph3DSettings>(DEFAULT_3D_SETTINGS);
  const [sliderValues, setSliderValues] = useState<Record<string, number>>({});

  const handleSliderChange = useCallback((name: string, value: number) => {
    setSliderValues(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleModeChange = useCallback((newMode: '2d' | '3d') => {
    setMode(newMode);
    setProjections([]);
    setSettings3D(DEFAULT_3D_SETTINGS);
    if (newMode === '3d') {
      resetColorIndex();
      setEquations([createDefaultEquation('sin(sqrt(x^2 + y^2))')]);
    } else {
      resetColorIndex();
      setEquations([
        createDefaultEquation('sin(x)'),
        createDefaultEquation('x^2 / 4'),
      ]);
    }
  }, []);

  const handleToggleProjection = useCallback((plane: ProjectionPlane) => {
    setProjections(prev =>
      prev.includes(plane) ? prev.filter(p => p !== plane) : [...prev, plane]
    );
  }, []);

  const handleSettings3DChange = useCallback((updates: Partial<Graph3DSettings>) => {
    setSettings3D(prev => ({ ...prev, ...updates }));
  }, []);

  const handleExport = useCallback(() => {
    if (mode === '2d') {
      const canvas = document.querySelector('.graph-canvas') as HTMLCanvasElement;
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = 'graph.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  }, [mode]);

  const handleReset = useCallback(() => {
    resetColorIndex();
    if (mode === '2d') {
      setEquations([createDefaultEquation('sin(x)')]);
    } else {
      setEquations([createDefaultEquation('sin(sqrt(x^2 + y^2))')]);
    }
    setSliderValues({});
    setAnimating(false);
    setSettings3D(DEFAULT_3D_SETTINGS);
  }, [mode]);

  // Slider animation loop
  useEffect(() => {
    if (!animating) {
      cancelAnimationFrame(animRef.current);
      return;
    }
    let t = 0;
    const tick = () => {
      t += 0.02;
      setSliderValues(prev => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          next[key] = Math.sin(t) * 5;
        }
        return next;
      });
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [animating]);

  // Curve trace / progressive draw loop
  useEffect(() => {
    if (traceMode === 'off') {
      cancelAnimationFrame(traceRafRef.current);
      setTraceProgress(0);
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTraceProgress(p => {
        const next = p + dt * traceSpeed;
        return next >= 1 ? next - 1 : next;
      });
      traceRafRef.current = requestAnimationFrame(tick);
    };
    traceRafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(traceRafRef.current);
  }, [traceMode, traceSpeed]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-background">
      <Toolbar
        mode={mode}
        onModeChange={handleModeChange}
        showSolver={showSolver}
        onToggleSolver={() => setShowSolver(s => !s)}
        animating={animating}
        onToggleAnimate={() => setAnimating(a => !a)}
        onExport={handleExport}
        onReset={handleReset}
        projections={projections}
        onToggleProjection={handleToggleProjection}
        settings3D={settings3D}
        onSettings3DChange={handleSettings3DChange}
        traceMode={traceMode}
        onTraceModeChange={setTraceMode}
        traceSpeed={traceSpeed}
        onTraceSpeedChange={setTraceSpeed}
      />

      <div className="flex-1 flex min-h-0">
        <div className="w-[340px] shrink-0 hidden md:block">
          <EquationPanel
            equations={equations}
            sliderValues={sliderValues}
            onEquationsChange={setEquations}
            onSliderChange={handleSliderChange}
            mode={mode}
          />
        </div>

        <div className="flex-1 min-w-0 relative">
          {mode === '2d' ? (
            <Canvas2D
              equations={equations}
              sliderValues={sliderValues}
              traceMode={traceMode}
              traceProgress={traceProgress}
            />
          ) : (
            <Graph3D
              equations={equations}
              sliderValues={sliderValues}
              projections={projections}
              settings={settings3D}
            />
          )}

          <div className="md:hidden absolute bottom-0 left-0 right-0 bg-card/95 backdrop-blur border-t border-border p-3">
            <input
              type="text"
              className="equation-input w-full font-mono text-sm"
              value={equations[0]?.expression || ''}
              onChange={e => {
                const updated = [...equations];
                if (updated[0]) {
                  updated[0] = { ...updated[0], expression: e.target.value };
                  setEquations(updated);
                }
              }}
              placeholder={mode === '2d' ? 'y = sin(x)' : 'z = x^2 + y^2'}
              spellCheck={false}
            />
          </div>
        </div>

        {showSolver && (
          <SolverPanel onClose={() => setShowSolver(false)} />
        )}
      </div>
    </div>
  );
};

export default Index;
