import { Suspense, useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { useAppStore, Section } from '../store/useAppStore';
import CurtainScene from './scenes/CurtainScene';
import GalleryScene from './scenes/GalleryScene';
import Effects from './scenes/Effects';

const CAMERA_POSITIONS: Record<Section, { pos: [number, number, number]; look: [number, number, number] }> = {
  [Section.ENTRANCE]:  { pos: [0, 1.6, 6],      look: [0, 1.6, 0] },
  [Section.MANIFESTO]: { pos: [0, 2.2, 12],      look: [0, 2, 0] },
  [Section.IDENTITY]:  { pos: [0, 2.5, 14],      look: [0, 2.2, 0] },
  [Section.GALLERY]:   { pos: [0, 6, 20],         look: [0, 3, -30] },
  [Section.PROJECT]:   { pos: [0, 5.5, 16],       look: [0, 4, -20] },
  [Section.ABOUT]:     { pos: [0, 8, 30],         look: [0, 2, -40] },
  [Section.CONTACT]:   { pos: [0, 10, 40],        look: [0, 2, -50] },
};

export default function Scene() {
  const section = useAppStore((s) => s.section);
  const { camera } = useThree();
  const currentSection = useRef(Section.ENTRANCE);

  useEffect(() => {
    camera.position.set(0, 1.6, 6);
    camera.lookAt(0, 1.6, 0);
  }, [camera]);

  useEffect(() => {
    if (currentSection.current === section) return;
    currentSection.current = section;
    const target = CAMERA_POSITIONS[section];
    gsap.killTweensOf(camera.position);
    gsap.to(camera.position, {
      x: target.pos[0],
      y: target.pos[1],
      z: target.pos[2],
      duration: 2.8,
      ease: 'power3.inOut',
    });
    const lookTarget = new THREE.Vector3(...target.look);
    const currentLook = new THREE.Vector3();
    const animateLook = () => {
      camera.getWorldDirection(currentLook);
      const targetDir = lookTarget.clone().sub(camera.position).normalize();
      currentLook.lerp(targetDir, 0.035);
      camera.lookAt(camera.position.clone().add(currentLook));
    };
    gsap.ticker.add(animateLook);
    const timeout = setTimeout(() => gsap.ticker.remove(animateLook), 3000);
    return () => {
      gsap.ticker.remove(animateLook);
      clearTimeout(timeout);
    };
  }, [section, camera]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    camera.position.y += Math.sin(t * 0.35) * 0.003;
    camera.rotation.z = Math.sin(t * 0.2) * 0.004;
  });

  return (
    <>
      <color attach="background" args={['#030303']} />
      <ambientLight intensity={0.06} color="#c9a96e" />
      <CurtainScene />
      <GalleryScene />
      <Suspense fallback={null}>
        <Effects />
      </Suspense>
    </>
  );
}
