import { EffectComposer, Bloom, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useAppStore, Section } from '../../store/useAppStore';

export default function Effects() {
  const section = useAppStore((s) => s.section);

  return (
    <EffectComposer>
      <Noise
        predefined
        opacity={0.025}
        blendFunction={BlendFunction.OVERLAY}
      />
      <Vignette
        eskil={false}
        offset={0.15}
        darkness={section === Section.ENTRANCE ? 1.4 : 1.1}
      />
      <Bloom
        luminanceThreshold={0.3}
        luminanceSmoothing={0.9}
        intensity={section === Section.ENTRANCE ? 0.8 : 0.5}
        mipmapBlur
      />
    </EffectComposer>
  );
}
