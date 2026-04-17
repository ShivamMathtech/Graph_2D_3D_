import React, { useMemo, useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Custom orbit controls using pointer events */
export const SimpleOrbitControls: React.FC = () => {
  const { camera, gl } = useThree();
  const isDown = useRef(false);
  const prev = useRef({ x: 0, y: 0 });
  const spherical = useRef({ theta: Math.PI / 4, phi: Math.PI / 4, radius: 13 });

  useEffect(() => {
    const dom = gl.domElement;
    const onPointerDown = (e: PointerEvent) => { isDown.current = true; prev.current = { x: e.clientX, y: e.clientY }; };
    const onPointerUp = () => { isDown.current = false; };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDown.current) return;
      const dx = e.clientX - prev.current.x;
      const dy = e.clientY - prev.current.y;
      prev.current = { x: e.clientX, y: e.clientY };
      spherical.current.theta -= dx * 0.005;
      spherical.current.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.current.phi - dy * 0.005));
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      spherical.current.radius = Math.max(3, Math.min(30, spherical.current.radius + e.deltaY * 0.01));
    };
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame(() => {
    const { theta, phi, radius } = spherical.current;
    camera.position.set(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
    camera.lookAt(0, 0, 0);
  });

  return null;
};

/** Grid on the Y=0 plane */
export const SimpleGrid: React.FC = () => {
  const lines = useMemo(() => {
    const pts: number[] = [];
    for (let i = -10; i <= 10; i++) {
      pts.push(i, 0, -10, i, 0, 10);
      pts.push(-10, 0, i, 10, 0, i);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geom;
  }, []);

  return (
    <lineSegments geometry={lines}>
      <lineBasicMaterial color="#1e293b" />
    </lineSegments>
  );
};

/** Axis lines with labels */
export const AxisLabels: React.FC = () => {
  const tickGeometries = useMemo(() => {
    const xTicks: number[] = [];
    const yTicks: number[] = [];
    const zTicks: number[] = [];
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      // X-axis ticks
      xTicks.push(i, -0.15, 0, i, 0.15, 0);
      // Y-axis ticks
      yTicks.push(-0.15, i, 0, 0.15, i, 0);
      // Z-axis ticks
      zTicks.push(0, -0.15, i, 0, 0.15, i);
    }
    return {
      x: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xTicks, 3)),
      y: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(yTicks, 3)),
      z: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(zTicks, 3)),
    };
  }, []);

  return (
    <group>
      {/* Axis lines */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[12, 0.03, 0.03]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.03, 12, 0.03]} />
        <meshBasicMaterial color="#22c55e" />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.03, 0.03, 12]} />
        <meshBasicMaterial color="#3b82f6" />
      </mesh>

      {/* Axis arrow tips */}
      <mesh position={[6.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.3, 8]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>
      <mesh position={[0, 6.2, 0]}>
        <coneGeometry args={[0.1, 0.3, 8]} />
        <meshBasicMaterial color="#22c55e" />
      </mesh>
      <mesh position={[0, 0, 6.2]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.1, 0.3, 8]} />
        <meshBasicMaterial color="#3b82f6" />
      </mesh>

      {/* Tick marks */}
      <lineSegments geometry={tickGeometries.x}>
        <lineBasicMaterial color="#ef4444" opacity={0.5} transparent />
      </lineSegments>
      <lineSegments geometry={tickGeometries.y}>
        <lineBasicMaterial color="#22c55e" opacity={0.5} transparent />
      </lineSegments>
      <lineSegments geometry={tickGeometries.z}>
        <lineBasicMaterial color="#3b82f6" opacity={0.5} transparent />
      </lineSegments>
    </group>
  );
};

export type ProjectionPlane = 'xy' | 'xz' | 'yz';

/** Projects the surface onto one of the 3 coordinate planes */
export const ProjectionMesh: React.FC<{
  positions: Float32Array;
  indices: Uint32Array;
  plane: ProjectionPlane;
}> = ({ positions, indices, plane }) => {
  const geometry = useMemo(() => {
    if (positions.length === 0) return null;
    const projected = new Float32Array(positions.length);
    const wallOffset = -5.5;

    for (let i = 0; i < positions.length; i += 3) {
      const px = positions[i], py = positions[i + 1], pz = positions[i + 2];
      if (plane === 'xy') {
        projected[i] = px; projected[i + 1] = py; projected[i + 2] = wallOffset;
      } else if (plane === 'xz') {
        projected[i] = px; projected[i + 1] = wallOffset; projected[i + 2] = pz;
      } else {
        projected[i] = wallOffset; projected[i + 1] = py; projected[i + 2] = pz;
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(projected, 3));
    geom.setIndex(new THREE.BufferAttribute(indices, 1));
    geom.computeVertexNormals();
    return geom;
  }, [positions, indices, plane]);

  if (!geometry) return null;
  const colorMap: Record<ProjectionPlane, string> = { xy: '#3b82f6', xz: '#22c55e', yz: '#ef4444' };

  return (
    <mesh geometry={geometry}>
      <meshPhongMaterial color={colorMap[plane]} side={THREE.DoubleSide} transparent opacity={0.35} depthWrite={false} />
    </mesh>
  );
};

/** Semi-transparent wall at the projection plane */
export const ProjectionWall: React.FC<{ plane: ProjectionPlane }> = ({ plane }) => {
  const size = 11;
  const offset = -5.5;
  const configs: Record<ProjectionPlane, { pos: [number, number, number]; rot: [number, number, number]; color: string }> = {
    xy: { pos: [0, 0, offset], rot: [0, 0, 0], color: '#3b82f6' },
    xz: { pos: [0, offset, 0], rot: [Math.PI / 2, 0, 0], color: '#22c55e' },
    yz: { pos: [offset, 0, 0], rot: [0, Math.PI / 2, 0], color: '#ef4444' },
  };
  const { pos, rot, color } = configs[plane];

  return (
    <mesh position={pos} rotation={rot}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial color={color} transparent opacity={0.06} side={THREE.DoubleSide} />
    </mesh>
  );
};
