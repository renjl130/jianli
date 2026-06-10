import { useRef, useMemo, useState, useCallback, useEffect } from 'react';
import { useFrame, ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { Text, Float, Stars, useCursor, useTexture } from '@react-three/drei';
import { useAppStore, Section } from '../../store/useAppStore';
import gsap from 'gsap';

const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

/* ─── Project data (shared with App) ───────────────────── */
const PROJECTS = [
  { id: 'brand-narrative', title: '品牌叙事系统', subtitle: 'Brand Narrative System', year: '2025', description: '为一家新消费品牌构建从视觉到内容的完整叙事框架。不是设计一个logo，而是设计一个世界。\n\n通过研究目标用户的情感触点，创造了一套以"仪式感"为核心的品牌语言，覆盖包装、空间、数字触点三个维度。', tags: ['品牌策划', '视觉系统', '内容叙事'], color: '#c9a96e' },
  { id: 'interactive-resume', title: '交互式简历', subtitle: 'Interactive Resume', year: '2025', description: '把传统简历变成一个可探索的3D空间。用户不再是"阅读"简历，而是"走进"简历。\n\n每个经历变成一个独立的场景，用视觉隐喻替代文字堆砌，让招聘者在90秒内记住一个人。', tags: ['WebGL', '交互设计', '个人品牌'], color: '#8faabe' },
  { id: 'media-experiment', title: '新媒体实验', subtitle: 'Media Experiment', year: '2024', description: '一个关于"信息如何变成体验"的系列实验。把枯燥的数据报告变成互动叙事，把新闻事件变成可探索的时间线。\n\n目标不是让信息更好看，而是让信息更容易被记住。', tags: ['新媒体', '数据叙事', '交互'], color: '#b08d6e' },
  { id: 'visual-diary', title: '视觉日记', subtitle: 'Visual Diary', year: '2024', description: '持续365天的视觉创作实验。每天用一种不同的视觉语言表达一个当下的情绪或想法。\n\n不是为了产出作品集，而是为了训练"把感受变成视觉"的肌肉记忆。', tags: ['视觉设计', '日常创作', '表达'], color: '#7a9e8a' },
];

/* ─── Monolith ─────────────────────────────────────────── */
type MonolithProps = {
  position: [number, number, number];
  title: string;
  subtitle: string;
  color: string;
  rotationY?: number;
  projectId: string;
};

const Monolith = ({ position, title, subtitle, color, rotationY = 0, projectId }: MonolithProps) => {
  const [hovered, setHovered] = useState(false);
  const rootRef = useRef<THREE.Group>(null);
  const textRef = useRef<THREE.Group>(null);
  const clickTween = useRef<gsap.core.Timeline | null>(null);
  const setActiveProject = useAppStore((s) => s.setActiveProject);
  const setSection = useAppStore((s) => s.setSection);
  const exploringDune = useAppStore((s) => s.exploringDune);

  const frameMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    color: color,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }), [color]);

  useCursor(hovered && exploringDune);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    if (!exploringDune) return;
    e.stopPropagation();
    const project = PROJECTS.find(p => p.id === projectId);
    if (project) {
      setActiveProject(project);
      setSection(Section.PROJECT);
    }
    const root = rootRef.current;
    if (!root) return;
    clickTween.current?.kill();
    root.rotation.set(0, 0, 0);
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.to(root.scale, { x: 1.12, y: 1.12, z: 1.12, duration: 0.14 })
      .to(root.rotation, { y: 0.06, z: 0.05, duration: 0.18 }, 0)
      .to(root.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1, 0.55)' })
      .to(root.rotation, { y: 0, z: 0, duration: 0.45, ease: 'power2.inOut' }, '-=0.45');
    clickTween.current = tl;
  }, [projectId, setActiveProject, setSection, exploringDune]);

  useFrame(() => {
    if (!textRef.current) return;
    const targetZ = hovered ? 1.8 : 1;
    textRef.current.position.z = THREE.MathUtils.lerp(textRef.current.position.z, targetZ, 0.08);
    const targetScale = hovered ? 1.06 : 1;
    textRef.current.scale.setScalar(THREE.MathUtils.lerp(textRef.current.scale.x, targetScale, 0.08));
    const targetOpacity = hovered ? 1.0 : 0.6;
    frameMaterial.opacity = THREE.MathUtils.lerp(frameMaterial.opacity, targetOpacity, 0.08);
    const targetColor = new THREE.Color(color).multiplyScalar(hovered ? 2.5 : 1.2);
    frameMaterial.color.lerp(targetColor, 0.08);
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={rootRef}>
        <group
          position={[0, 5.5, 0]}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onClick={handleClick}
        >
          <mesh position={[-3.2, 0, 0]} material={frameMaterial}>
            <boxGeometry args={[0.04, 11, 0.15]} />
          </mesh>
          <mesh position={[3.2, 0, 0]} material={frameMaterial}>
            <boxGeometry args={[0.04, 11, 0.15]} />
          </mesh>
          <mesh position={[0, 5.5, 0]} material={frameMaterial}>
            <boxGeometry args={[6.44, 0.04, 0.15]} />
          </mesh>
          <mesh position={[0, -5.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={frameMaterial}>
            <ringGeometry args={[2.5, 3.3, 96]} />
          </mesh>
          {/* Invisible hitbox only — no black void plane */}
          <mesh position={[0, 0, 0]} visible={false}>
            <boxGeometry args={[6.6, 11.2, 0.5]} />
            <meshBasicMaterial />
          </mesh>
        </group>

        <group
          ref={textRef}
          position={[0, 0, 1]}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onClick={handleClick}
        >
          <Float speed={1.5} rotationIntensity={0.03} floatIntensity={0.15}>
            <Text
              position={[0, 6, 0]}
              fontSize={1.3}
              color={hovered ? [1.8, 1.6, 1.2] as any : [0.8, 0.75, 0.6] as any}
              fillOpacity={hovered ? 1 : 0.85}
              material-toneMapped={false}
              anchorX="center"
              anchorY="middle"
              font="https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfMZhrib2Bg-4.ttf"
            >
              {title}
            </Text>
            <Text
              position={[0, 4.2, 0]}
              fontSize={0.32}
              color={hovered ? [1.2, 1.1, 0.9] as any : [0.5, 0.48, 0.4] as any}
              fillOpacity={hovered ? 1 : 0.7}
              material-toneMapped={false}
              anchorX="center"
              anchorY="top"
              maxWidth={5}
              lineHeight={1.5}
              textAlign="center"
              font="https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfMZhrib2Bg-4.ttf"
            >
              {subtitle}
            </Text>
            {exploringDune && (
              <Text
                position={[0, -0.5, 0]}
                fontSize={0.2}
                color={[0.7, 0.65, 0.5] as any}
                fillOpacity={hovered ? 0.8 : 0.35}
                material-toneMapped={false}
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.14}
                font="https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfMZhrib2Bg-4.ttf"
              >
                CLICK TO EXPLORE
              </Text>
            )}
          </Float>
        </group>
      </group>
    </group>
  );
};

/* ─── Earth ────────────────────────────────────────────── */
function Earth() {
  const earthTexture = useTexture('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => { if (meshRef.current) meshRef.current.rotation.y += delta * 0.015; });
  return (
    <mesh ref={meshRef} position={[-180, 160, -400]} rotation={[0.2, 0, 0]}>
      <sphereGeometry args={[120, 64, 64]} />
      <meshStandardMaterial map={earthTexture} color="#ffffff" emissive="#0a1520" emissiveIntensity={0.25} roughness={0.6} metalness={0.1} />
    </mesh>
  );
}
useTexture.preload('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');

/* ─── Dune Geometry ────────────────────────────────────── */
function DunePlane() {
  const noise2D = useMemo(() => createNoise2D(), []);
  const geometry = useMemo(() => {
    const seg = isMobile ? 50 : 100;
    const geo = new THREE.PlaneGeometry(300, 600, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = noise2D(x * 0.018, z * 0.018) * 4.5
              + noise2D(x * 0.08, z * 0.08) * 0.6
              + noise2D(x * 0.15, z * 0.15) * 0.15;
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    return geo;
  }, [noise2D]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color="#080a10" emissive="#0a1520" emissiveIntensity={0.12} roughness={0.88} metalness={0.06} />
    </mesh>
  );
}

/* ─── Floating Dust ────────────────────────────────────── */
function FloatingDust() {
  const count = isMobile ? 300 : 800;
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 120;
      arr[i * 3 + 1] = Math.random() * 18;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 300;
    }
    return arr;
  }, []);
  const ref = useRef<THREE.Points>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const pos = ref.current.geometry.attributes.position.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += Math.sin(t * 0.4 + i * 0.7) * 0.004;
      pos[i * 3]     += Math.cos(t * 0.25 + i * 0.5) * 0.004;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.04} color="#c9a96e" transparent opacity={0.2} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/* ─── Dune Camera Controller ───────────────────────────── */
function DuneCamera() {
  const { camera } = useThree();
  const exploringDune = useAppStore((s) => s.exploringDune);
  const duneProgress = useAppStore((s) => s.duneProgress);
  const timeRef = useRef(0);

  const START_Z = 22;
  const END_Z = -130;
  const START_Y = 6;
  const END_Y = 3.5;

  useFrame((state, delta) => {
    if (!exploringDune) return;
    timeRef.current += delta;
    const t = duneProgress;
    const smoothT = t * t * (3 - 2 * t); // smoothstep for eased camera feel

    const targetZ = START_Z + (END_Z - START_Z) * smoothT;
    const targetY = START_Y + (END_Y - START_Y) * smoothT;
    // Faster lerp on mobile for more responsive feel
    const lerpFactor = isMobile ? 0.1 : 0.06;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, lerpFactor);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, lerpFactor);
    // Gentle sinusoidal sway for cinematic feel
    const sway = Math.sin(t * Math.PI * 3) * 1.5 + Math.sin(timeRef.current * 0.4) * 0.15;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, sway, 0.04);
    const lookY = 3 + t * 1;
    const lookZ = camera.position.z - 20;
    camera.lookAt(0, lookY, lookZ);
  });

  return null;
}

/* ─── Main Gallery Scene ───────────────────────────────── */
export default function GalleryScene() {
  const section = useAppStore((s) => s.section);
  const visible = section >= Section.GALLERY;

  if (!visible) return null;

  return (
    <group>
      <fogExp2 attach="fog" args={['#030305', 0.01]} />
      <hemisphereLight intensity={0.4} color="#b8a080" groundColor="#050507" />
      <directionalLight position={[-12, 22, -15]} intensity={1.4} color="#c9a96e" />

      <Earth />
      <pointLight position={[-180, 160, -300]} intensity={35} color="#ddecff" distance={900} />
      <Stars radius={160} depth={55} count={isMobile ? 1500 : 5000} factor={4} saturation={0} fade speed={1} />

      <DunePlane />

      {/* Monoliths along the fly-through path */}
      <Monolith position={[-14, 0, -20]}  rotationY={Math.PI / 10}  title="品牌叙事" subtitle="Brand Narrative System"   color="#c9a96e" projectId="brand-narrative" />
      <Monolith position={[16, 0, -50]}   rotationY={-Math.PI / 12} title="交互简历" subtitle="Interactive Resume"        color="#8faabe" projectId="interactive-resume" />
      <Monolith position={[-11, 0, -82]}  rotationY={Math.PI / 11}  title="媒体实验" subtitle="Media Experiment"           color="#b08d6e" projectId="media-experiment" />
      <Monolith position={[4, 0, -115]}   rotationY={0}             title="视觉日记" subtitle="Visual Diary"               color="#7a9e8a" projectId="visual-diary" />

      <FloatingDust />
      <DuneCamera />
    </group>
  );
}
