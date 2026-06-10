import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore, Section } from '../../store/useAppStore';

const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

/* ─── Dust Particles ───────────────────────────────────── */
function DustParticles({ count = isMobile ? 150 : 400, color = '#c9a96e', opacity = 0.35 }: {
  count?: number; color?: string; opacity?: number;
}) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 20;
      arr[i * 3 + 1] = Math.random() * 12;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    const pos = ref.current.geometry.attributes.position.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += Math.sin(t * 0.3 + i * 0.5) * 0.003;
      pos[i * 3]     += Math.cos(t * 0.2 + i * 0.3) * 0.002;
      if (pos[i * 3 + 1] > 12) pos[i * 3 + 1] = 0;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.015} color={color} transparent opacity={opacity}
        sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/* ─── Curtain Scene (lights + dust only, no mesh planes) ── */
export default function CurtainScene() {
  const section = useAppStore((s) => s.section);
  const spotlightRef = useRef<THREE.SpotLight>(null);

  useFrame((state) => {
    if (!spotlightRef.current) return;
    const t = state.clock.elapsedTime;
    spotlightRef.current.position.x = Math.sin(t * 0.15) * 0.5;
    spotlightRef.current.position.y = 6 + Math.sin(t * 0.2) * 0.3;
  });

  // Only render for early sections
  if (section > Section.GALLERY) return null;

  const intensity = section === Section.ENTRANCE ? 3 : section === Section.MANIFESTO ? 1.5 : 0.6;

  return (
    <group>
      <spotLight ref={spotlightRef} position={[0, 6, 4]} angle={0.4} penumbra={0.85}
        intensity={intensity} color="#c9a96e" distance={22} />
      <pointLight position={[0, 0.2, 3]} intensity={0.3} color="#c9a96e" distance={8} />
      <DustParticles />
    </group>
  );
}
