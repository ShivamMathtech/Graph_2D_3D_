import React, { useMemo, useCallback, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Equation } from '@/lib/mathEngine';
import {
  evaluate3DSurfaceEnhanced,
  generateContourLines,
  findCriticalPoints3D,
  generateCrossSection,
  type ColorScheme,
  type Surface3DData,
  type CriticalPoint3D,
} from '@/lib/mathEngine3D';
import {
  SimpleOrbitControls,
  SimpleGrid,
  AxisLabels,
  ProjectionMesh,
  ProjectionWall,
  type ProjectionPlane,
} from './Graph3DComponents';

export type { ProjectionPlane } from './Graph3DComponents';

export interface Graph3DSettings {
  wireframe: boolean;
  showContours: boolean;
  colorScheme: ColorScheme;
  showCriticalPoints: boolean;
  crossSectionAxis: 'x' | 'y' | null;
  crossSectionValue: number;
  resolution: number;
}

export const DEFAULT_3D_SETTINGS: Graph3DSettings = {
  wireframe: false,
  showContours: false,
  colorScheme: 'rainbow',
  showCriticalPoints: false,
  crossSectionAxis: null,
  crossSectionValue: 0,
  resolution: 60,
};

interface Graph3DProps {
  equations: Equation[];
  sliderValues: Record<string, number>;
  projections?: ProjectionPlane[];
  settings?: Graph3DSettings;
}

/** Surface mesh with color + optional wireframe */
const SurfaceMesh: React.FC<{
  data: Surface3DData;
  wireframe: boolean;
}> = ({ data, wireframe }) => {
  const geometry = useMemo(() => {
    if (data.positions.length === 0) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geom.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geom.computeVertexNormals();
    return geom;
  }, [data]);

  if (!geometry) return null;

  return (
    <>
      <mesh geometry={geometry}>
        <meshPhongMaterial
          vertexColors
          side={THREE.DoubleSide}
          shininess={30}
          transparent
          opacity={wireframe ? 0.3 : 0.85}
        />
      </mesh>
      {wireframe && (
        <mesh geometry={geometry}>
          <meshBasicMaterial wireframe color="#ffffff" opacity={0.4} transparent />
        </mesh>
      )}
    </>
  );
};

/** Contour lines on the surface */
const ContourLines: React.FC<{ data: Surface3DData }> = ({ data }) => {
  const geometry = useMemo(() => {
    const pts = generateContourLines(data, 12);
    if (pts.length === 0) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return geom;
  }, [data]);

  if (!geometry) return null;
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#ffffff" opacity={0.6} transparent linewidth={1} />
    </lineSegments>
  );
};

/** Critical point markers */
const CriticalPointMarkers: React.FC<{ points: CriticalPoint3D[] }> = ({ points }) => {
  const colorMap = {
    maximum: '#ef4444',
    minimum: '#22c55e',
    saddle: '#f59e0b',
  };

  return (
    <group>
      {points.map((pt, i) => (
        <group key={i} position={[pt.x, pt.z, pt.y]}>
          <mesh>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshBasicMaterial color={colorMap[pt.type]} />
          </mesh>
          {/* Ring around the point */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.025, 8, 32]} />
            <meshBasicMaterial color={colorMap[pt.type]} transparent opacity={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Cross-section line */
const CrossSection: React.FC<{
  equation: Equation;
  sliderValues: Record<string, number>;
  axis: 'x' | 'y';
  value: number;
}> = ({ equation, sliderValues, axis, value }) => {
  const geometry = useMemo(() => {
    const pts = generateCrossSection(equation.expression, axis, value, [-5, 5], sliderValues);
    if (pts.length < 6) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return geom;
  }, [equation.expression, sliderValues, axis, value]);

  // Build Three.js line objects
  const lineObj = useMemo(() => {
    if (!geometry) return null;
    const mat = new THREE.LineBasicMaterial({ color: '#f59e0b', linewidth: 2 });
    return new THREE.Line(geometry, mat);
  }, [geometry]);

  const planeObj = useMemo(() => {
    const pts: number[] = [];
    if (axis === 'x') {
      pts.push(value, -5, -5, value, -5, 5, value, 5, 5, value, 5, -5, value, -5, -5);
    } else {
      pts.push(-5, -5, value, 5, -5, value, 5, 5, value, -5, 5, value, -5, -5, value);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: '#f59e0b', opacity: 0.3, transparent: true });
    return new THREE.Line(geom, mat);
  }, [axis, value]);

  return (
    <group>
      {lineObj && <primitive object={lineObj} />}
      <primitive object={planeObj} />
    </group>
  );
};

/** Click-to-inspect: raycaster for 3D surface */
const ClickInspector: React.FC<{
  surfaceData: Surface3DData[];
  onInspect: (point: { x: number; y: number; z: number } | null) => void;
}> = ({ surfaceData, onInspect }) => {
  const { camera, gl } = useThree();
  const raycaster = useRef(new THREE.Raycaster());

  React.useEffect(() => {
    const dom = gl.domElement;
    let downPos = { x: 0, y: 0 };

    const onDown = (e: PointerEvent) => { downPos = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      // Only trigger on click (not drag)
      if (Math.abs(e.clientX - downPos.x) > 3 || Math.abs(e.clientY - downPos.y) > 3) return;

      const rect = dom.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      raycaster.current.setFromCamera(mouse, camera);

      // Build temporary meshes for raycasting
      for (const data of surfaceData) {
        if (data.positions.length === 0) continue;
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(data.positions.slice(), 3));
        geom.setIndex(new THREE.BufferAttribute(data.indices.slice(), 1));
        const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial());
        const intersects = raycaster.current.intersectObject(mesh);
        if (intersects.length > 0) {
          const pt = intersects[0].point;
          onInspect({ x: parseFloat(pt.x.toFixed(3)), y: parseFloat(pt.z.toFixed(3)), z: parseFloat(pt.y.toFixed(3)) });
          geom.dispose();
          return;
        }
        geom.dispose();
      }
      onInspect(null);
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointerup', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointerup', onUp);
    };
  }, [camera, gl, surfaceData, onInspect]);

  return null;
};

const Graph3D: React.FC<Graph3DProps> = ({
  equations,
  sliderValues,
  projections = [],
  settings = DEFAULT_3D_SETTINGS,
}) => {
  const visibleEqs = equations.filter(eq => eq.visible && eq.expression.trim());
  const [inspectedPoint, setInspectedPoint] = useState<{ x: number; y: number; z: number } | null>(null);

  const handleInspect = useCallback((pt: { x: number; y: number; z: number } | null) => {
    setInspectedPoint(pt);
  }, []);

  // Compute surface data for all visible equations
  const surfaceDataList = useMemo(() =>
    visibleEqs.map(eq =>
      evaluate3DSurfaceEnhanced(
        eq.expression, [-5, 5], [-5, 5], sliderValues,
        settings.resolution, settings.colorScheme
      )
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleEqs.map(e => e.expression).join('|'), sliderValues, settings.resolution, settings.colorScheme]
  );

  // Critical points
  const criticalPoints = useMemo(() => {
    if (!settings.showCriticalPoints) return [];
    return visibleEqs.flatMap(eq => findCriticalPoints3D(eq.expression, [-5, 5], [-5, 5], sliderValues));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.showCriticalPoints, visibleEqs.map(e => e.expression).join('|'), sliderValues]);

  return (
    <div className="w-full h-full relative" style={{ background: 'hsl(220, 22%, 8%)' }}>
      <Canvas
        camera={{ position: [8, 6, 8], fov: 50 }}
        gl={{ antialias: true, alpha: false }}
        onCreated={({ gl }) => { gl.setClearColor(new THREE.Color('hsl(220, 22%, 8%)')); }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={0.8} />
        <directionalLight position={[-5, 5, -5]} intensity={0.3} />

        <SimpleOrbitControls />
        <SimpleGrid />
        <AxisLabels />

        {surfaceDataList.map((data, i) => (
          <React.Fragment key={visibleEqs[i]?.id || i}>
            <SurfaceMesh data={data} wireframe={settings.wireframe} />
            {settings.showContours && <ContourLines data={data} />}
            {projections.map(plane => (
              <ProjectionMesh
                key={`proj-${plane}`}
                positions={data.positions}
                indices={data.indices}
                plane={plane}
              />
            ))}
            {settings.crossSectionAxis && visibleEqs[i] && (
              <CrossSection
                equation={visibleEqs[i]}
                sliderValues={sliderValues}
                axis={settings.crossSectionAxis}
                value={settings.crossSectionValue}
              />
            )}
          </React.Fragment>
        ))}

        {settings.showCriticalPoints && criticalPoints.length > 0 && (
          <CriticalPointMarkers points={criticalPoints} />
        )}

        {projections.map(plane => (
          <ProjectionWall key={`wall-${plane}`} plane={plane} />
        ))}

        {/* Inspected point marker */}
        {inspectedPoint && (
          <mesh position={[inspectedPoint.x, inspectedPoint.z, inspectedPoint.y]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshBasicMaterial color="#f59e0b" />
          </mesh>
        )}

        <ClickInspector surfaceData={surfaceDataList} onInspect={handleInspect} />
      </Canvas>

      {/* Inspected point tooltip */}
      {inspectedPoint && (
        <div className="absolute top-3 right-3 bg-card/95 backdrop-blur border border-border rounded-lg px-3 py-2 shadow-lg">
          <p className="text-[10px] text-muted-foreground font-medium mb-1">Point on Surface</p>
          <p className="text-xs font-mono text-foreground">
            x = <span className="text-red-400">{inspectedPoint.x}</span>
          </p>
          <p className="text-xs font-mono text-foreground">
            y = <span className="text-blue-400">{inspectedPoint.y}</span>
          </p>
          <p className="text-xs font-mono text-foreground">
            z = <span className="text-green-400">{inspectedPoint.z}</span>
          </p>
        </div>
      )}

      {/* Critical points legend */}
      {settings.showCriticalPoints && criticalPoints.length > 0 && (
        <div className="absolute bottom-3 right-3 bg-card/95 backdrop-blur border border-border rounded-lg px-3 py-2 shadow-lg">
          <p className="text-[10px] text-muted-foreground font-medium mb-1.5">Critical Points</p>
          {criticalPoints.map((pt, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px] font-mono text-foreground">
              <span className={`w-2 h-2 rounded-full ${
                pt.type === 'maximum' ? 'bg-red-500' : pt.type === 'minimum' ? 'bg-green-500' : 'bg-yellow-500'
              }`} />
              <span className="text-muted-foreground capitalize">{pt.type}:</span>
              ({pt.x}, {pt.y}, {pt.z})
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Graph3D;
