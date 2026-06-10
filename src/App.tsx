import { Suspense, useEffect, useRef, useState, useCallback, type PointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react';
import { useAppStore, Section, type ProjectDetail } from './store/useAppStore';
import Scene from './components/Scene';
import { useGesture } from './hooks/useGesture';

/* ─── Helpers ──────────────────────────────────────────── */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return isMobile;
}

/* ─── Section Metadata ─────────────────────────────────── */
const SECTIONS = [
  { key: 'entrance',  label: '序幕', number: '01' },
  { key: 'manifesto', label: '宣言', number: '02' },
  { key: 'identity',  label: '身份', number: '03' },
  { key: 'gallery',   label: '展厅', number: '04' },
  { key: 'about',     label: '关于', number: '05' },
  { key: 'contact',   label: '联络', number: '06' },
];

/* ─── Main App ─────────────────────────────────────────── */
export default function App() {
  const {
    section, setSection,
    curtainOpen, setCurtainOpen,
    entered, setEntered,
    activeProject, setActiveProject,
    transitioning, setTransitioning,
    exploringDune, setExploringDune,
    duneProgress, setDuneProgress,
  } = useAppStore();

  const isMobile = useIsMobile();
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 });
  const wheelLock = useRef(false);
  const dragOffset = useMotionValue(0);
  const sectionOpacity = useTransform(dragOffset, [-120, -40, 0, 40, 120], [0.3, 0.9, 1, 0.9, 0.3]);
  const duneMomentum = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: PointerEvent) => {
    if (isMobile) return;
    setCursor({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
  };

  /* ── Navigation ────────────────────────────────────── */
  const goToSection = useCallback((target: Section) => {
    if (transitioning || target === section) return;
    if (target < 0 || target > Section.CONTACT) return;
    if (section === Section.GALLERY) {
      setExploringDune(false);
      setDuneProgress(0);
    }
    setTransitioning(true);
    setSection(target);
    setTimeout(() => setTransitioning(false), 700);
  }, [section, transitioning, setSection, setTransitioning, setExploringDune, setDuneProgress]);

  /* ── Wheel Handler (desktop) ───────────────────────── */
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (isMobile) return;
    if (wheelLock.current || activeProject) return;
    if (Math.abs(e.deltaY) < 12) return;

    if (exploringDune && section === Section.GALLERY) {
      const delta = e.deltaY > 0 ? 0.025 : -0.025;
      const next = Math.max(0, Math.min(1, duneProgress + delta));
      setDuneProgress(next);
      if (next >= 0.98) {
        wheelLock.current = true;
        setTimeout(() => { wheelLock.current = false; }, 800);
        setExploringDune(false);
        setDuneProgress(0);
        goToSection(Section.ABOUT);
      }
      return;
    }

    wheelLock.current = true;
    setTimeout(() => { wheelLock.current = false; }, 800);
    const direction = e.deltaY > 0 ? 1 : -1;
    const next = section + direction;
    if (next >= 0 && next <= Section.CONTACT) {
      goToSection(next as Section);
    }
  }, [isMobile, section, exploringDune, duneProgress, activeProject, goToSection, setDuneProgress, setExploringDune]);

  /* ── iOS-style Touch Gesture (mobile) ──────────────── */
  const cancelDuneMomentum = useCallback(() => {
    if (duneMomentum.current !== null) {
      cancelAnimationFrame(duneMomentum.current);
      duneMomentum.current = null;
    }
  }, []);

  const gesture = useGesture({
    threshold: 30,
    velocityThreshold: 0.15,
    onSwipe: useCallback((direction: number, velocity: number) => {
      // Dune exploration: swipe drives camera continuously
      if (exploringDune && section === Section.GALLERY) {
        // Apply momentum to dune progress
        cancelDuneMomentum();
        const speed = Math.min(velocity * 0.12, 0.08) * direction;
        let currentSpeed = speed;
        const decay = 0.96;
        const step = () => {
          const store = useAppStore.getState();
          const next = Math.max(0, Math.min(1, store.duneProgress + currentSpeed));
          setDuneProgress(next);
          currentSpeed *= decay;
          if (next >= 0.98) {
            cancelDuneMomentum();
            setExploringDune(false);
            setDuneProgress(0);
            goToSection(Section.ABOUT);
            return;
          }
          if (Math.abs(currentSpeed) > 0.0005) {
            duneMomentum.current = requestAnimationFrame(step);
          } else {
            duneMomentum.current = null;
          }
        };
        duneMomentum.current = requestAnimationFrame(step);
        return;
      }

      // Normal section navigation with velocity-based transition
      if (wheelLock.current || activeProject) return;
      wheelLock.current = true;
      setTimeout(() => { wheelLock.current = false; }, 600);
      const next = section + direction;
      if (next >= 0 && next <= Section.CONTACT) {
        goToSection(next as Section);
      }
    }, [section, exploringDune, activeProject, goToSection, setDuneProgress, setExploringDune, cancelDuneMomentum]),

    onDrag: useCallback((offset: number) => {
      // In dune mode, map drag to continuous camera movement
      if (exploringDune && section === Section.GALLERY) {
        cancelDuneMomentum();
        const sensitivity = 0.0008;
        const store = useAppStore.getState();
        const next = Math.max(0, Math.min(1, store.duneProgress + offset * sensitivity));
        setDuneProgress(next);
        if (next >= 0.98) {
          setExploringDune(false);
          setDuneProgress(0);
          goToSection(Section.ABOUT);
        }
        return;
      }
      // For section nav: visual drag feedback
      dragOffset.set(offset * 0.4);
    }, [exploringDune, section, goToSection, setDuneProgress, setExploringDune, cancelDuneMomentum, dragOffset]),

    onDragEnd: useCallback(() => {
      // Snap drag offset back to 0
      animate(dragOffset, 0, { type: 'spring', stiffness: 400, damping: 30 });
    }, [dragOffset]),
  });

  const handleTouchStart = useCallback((e: TouchEvent) => {
    cancelDuneMomentum();
    gesture.handleTouchStart(e);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancelDuneMomentum]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    e.preventDefault();
    gesture.handleTouchMove(e);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    e.preventDefault();
    gesture.handleTouchEnd();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Native touch listeners (capture phase, passive: false) ── */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !isMobile) return;
    const opts: AddEventListenerOptions = { passive: false, capture: true };
    el.addEventListener('touchstart', handleTouchStart, opts);
    el.addEventListener('touchmove', handleTouchMove, opts);
    el.addEventListener('touchend', handleTouchEnd, opts);
    return () => {
      el.removeEventListener('touchstart', handleTouchStart, true);
      el.removeEventListener('touchmove', handleTouchMove, true);
      el.removeEventListener('touchend', handleTouchEnd, true);
    };
  }, [isMobile, handleTouchStart, handleTouchMove, handleTouchEnd]);

  const handleEnter = useCallback(() => {
    setCurtainOpen(true);
    setTimeout(() => {
      setEntered(true);
      goToSection(Section.MANIFESTO);
    }, 1000);
  }, [setCurtainOpen, setEntered, goToSection]);

  const enterDune = useCallback(() => {
    setExploringDune(true);
    setDuneProgress(0);
  }, [setExploringDune, setDuneProgress]);

  const exitDune = useCallback(() => {
    setExploringDune(false);
    setDuneProgress(0);
  }, [setExploringDune, setDuneProgress]);

  const openProject = useCallback((project: ProjectDetail) => {
    setActiveProject(project);
    setSection(Section.PROJECT);
  }, [setActiveProject, setSection]);

  const closeProject = useCallback(() => {
    setActiveProject(null);
    setSection(Section.GALLERY);
  }, [setActiveProject, setSection]);

  /* ── Keyboard ──────────────────────────────────────── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeProject) { closeProject(); return; }
        if (exploringDune) { exitDune(); return; }
      }
      if (activeProject || !entered || exploringDune) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goToSection(Math.min(section + 1, Section.CONTACT) as Section);
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSection(Math.max(section - 1, Section.ENTRANCE) as Section);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [section, entered, activeProject, exploringDune, goToSection, closeProject, exitDune]);

  const canGoUp = entered && section > Section.ENTRANCE && !activeProject && !exploringDune;
  const canGoDown = entered && section < Section.CONTACT && !activeProject && !exploringDune;
  const currentMeta = SECTIONS[section] || SECTIONS[0];

  return (
    <div
      ref={rootRef}
      className="w-full h-screen bg-[#030303] text-[#f5f0e8] overflow-hidden relative font-sans film-grain"
      style={{ touchAction: 'none' }}
      onPointerMove={handlePointerMove}
      onWheel={handleWheel}
    >
      {/* ── 3D Canvas ─────────────────────────────────── */}
      <motion.div
        className="absolute inset-0 z-[1]"
        style={isMobile ? { y: dragOffset } : undefined}
      >
        <Canvas
          gl={{ antialias: !isMobile, alpha: false }}
          dpr={isMobile ? [1, 1] : [1, 1.5]}
        >
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </Canvas>
      </motion.div>

      {/* ── Spotlight (desktop only) ──────────────────── */}
      {!isMobile && (
        <>
          <div
            className="absolute inset-0 z-[2] pointer-events-none spotlight opacity-80"
            style={{ '--spot-x': `${cursor.x * 100}%`, '--spot-y': `${cursor.y * 100}%` } as React.CSSProperties}
          />
          <div
            className="absolute z-[3] pointer-events-none w-[300px] h-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.07]"
            style={{
              left: `${cursor.x * 100}%`,
              top: `${cursor.y * 100}%`,
              background: 'radial-gradient(circle, #c9a96e 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {/* ═══════════════════════════════════════════════ */}
      {/* SCROLL INDICATORS (desktop: arrows, mobile: text) */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {entered && !activeProject && !exploringDune && (
          <>
            {/* Desktop arrows */}
            {!isMobile && canGoUp && (
              <motion.div key="scroll-up" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
                className="absolute top-6 left-1/2 -translate-x-1/2 z-[30] flex flex-col items-center gap-2 pointer-events-none">
                <motion.svg width="16" height="20" viewBox="0 0 16 20" fill="none"
                  animate={{ y: [0, -5, 0] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}>
                  <path d="M8 2L2 10M8 2L14 10" stroke="#c9a96e" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
                </motion.svg>
                <span className="text-credits text-[9px] text-white/20 tracking-[0.3em]">{SECTIONS[section - 1]?.label}</span>
              </motion.div>
            )}
            {!isMobile && canGoDown && (
              <motion.div key="scroll-down" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
                className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[30] flex flex-col items-center gap-2 pointer-events-none">
                <span className="text-credits text-[9px] text-white/20 tracking-[0.3em]">{SECTIONS[section + 1]?.label}</span>
                <motion.svg width="16" height="20" viewBox="0 0 16 20" fill="none"
                  animate={{ y: [0, 5, 0] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}>
                  <path d="M8 18L2 10M8 18L14 10" stroke="#c9a96e" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
                </motion.svg>
              </motion.div>
            )}

            {/* Mobile swipe hint (only first time) */}
            {isMobile && canGoDown && section === Section.MANIFESTO && (
              <motion.div key="swipe-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.5, delay: 1.5 }}
                className="absolute bottom-10 left-1/2 -translate-x-1/2 z-[30] flex flex-col items-center gap-2 pointer-events-none">
                <motion.div animate={{ y: [0, 8, 0] }} transition={{ duration: 1.5, repeat: Infinity }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c9a96e" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M12 5v14M5 12l7 7 7-7" />
                  </svg>
                </motion.div>
                <span className="text-credits text-[8px] text-white/20 tracking-[0.2em]">上滑切换</span>
              </motion.div>
            )}

            {/* Section counter */}
            <motion.div key="counter" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, delay: 0.2 }}
              className="absolute top-6 left-6 md:top-8 md:left-8 z-[30] pointer-events-none">
              <span className="font-mono text-[11px] text-[#c9a96e]/50">{currentMeta.number}</span>
              <span className="font-mono text-[11px] text-white/15"> / 06</span>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Dune HUD ──────────────────────────────────── */}
      <AnimatePresence>
        {exploringDune && (
          <motion.div key="dune-hud" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
            className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[30] flex flex-col items-center gap-3 pointer-events-none">
            {/* Progress bar */}
            <div className="w-48 md:w-56 h-[2px] bg-white/10 rounded-full overflow-hidden">
              <motion.div className="h-full rounded-full" style={{ width: `${duneProgress * 100}%`, background: 'linear-gradient(90deg, #c9a96e40, #c9a96e)' }} />
            </div>
            {/* Percentage */}
            <span className="font-mono text-[10px] text-[#c9a96e]/50">{Math.round(duneProgress * 100)}%</span>
            <span className="text-credits text-[8px] md:text-[9px] text-white/20 tracking-[0.3em]">
              {isMobile ? '持续滑动穿越沙丘' : '滚动穿越沙丘'}
            </span>
            {/* Mobile: animated finger hint */}
            {isMobile && duneProgress < 0.08 && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ delay: 1, duration: 0.5 }}
                className="mt-2"
              >
                <motion.svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#c9a96e" strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round"
                  animate={{ y: [0, -10, 0] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}>
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </motion.svg>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* NAVIGATION                                      */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {entered && !activeProject && !exploringDune && (
          <>
            {/* Desktop: right rail with labels */}
            {!isMobile && (
              <motion.nav
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="fixed right-8 top-1/2 -translate-y-1/2 z-[50] flex flex-col items-end gap-3 pointer-events-auto"
              >
                {SECTIONS.filter(s => s.key !== 'project').map((s, i) => {
                  const sectionIndex = i >= 3 ? i + 1 : i;
                  const isActive = section === sectionIndex;
                  return (
                    <button key={s.key} type="button" onClick={() => goToSection(sectionIndex as Section)}
                      className="group flex items-center gap-3 cursor-pointer">
                      <span className={`text-[10px] tracking-[0.3em] uppercase transition-all duration-400 ${isActive ? 'text-[#c9a96e] opacity-100' : 'text-white/20 opacity-0 group-hover:opacity-100'}`}>
                        {s.label}
                      </span>
                      <span className={`block rounded-full transition-all duration-400 ${isActive ? 'w-8 h-[2px] bg-[#c9a96e]' : 'w-2 h-2 border border-white/20 group-hover:border-white/50'}`} />
                    </button>
                  );
                })}
              </motion.nav>
            )}

            {/* Mobile: bottom dot navigation */}
            {isMobile && (
              <motion.nav
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[50] flex items-center gap-2.5 pointer-events-auto"
              >
                {SECTIONS.filter(s => s.key !== 'project').map((s, i) => {
                  const sectionIndex = i >= 3 ? i + 1 : i;
                  const isActive = section === sectionIndex;
                  return (
                    <button key={s.key} type="button" onClick={() => goToSection(sectionIndex as Section)}
                      className="p-1.5 cursor-pointer">
                      <span className={`block rounded-full transition-all duration-400 ${isActive ? 'w-6 h-1.5 bg-[#c9a96e]' : 'w-1.5 h-1.5 bg-white/20'}`} />
                    </button>
                  );
                })}
              </motion.nav>
            )}
          </>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 0: ENTRANCE                             */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.ENTRANCE && !entered && (
          <motion.div key="entrance" exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
            className="absolute inset-0 z-[100] flex flex-col items-center justify-center pointer-events-auto">
            <motion.div className="curtain-left absolute top-0 left-0 h-full z-10" style={{ width: '52%' }}
              animate={curtainOpen ? { x: '-100%' } : { x: '0%' }} transition={{ duration: 2.4, ease: [0.76, 0, 0.24, 1] }} />
            <motion.div className="curtain-right absolute top-0 right-0 h-full z-10" style={{ width: '52%' }}
              animate={curtainOpen ? { x: '100%' } : { x: '0%' }} transition={{ duration: 2.4, ease: [0.76, 0, 0.24, 1] }} />
            <motion.div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-full bg-gradient-to-b from-transparent via-[#c9a96e]/20 to-transparent z-20"
              animate={curtainOpen ? { opacity: 0 } : { opacity: 1 }} transition={{ duration: 0.8 }} />

            <motion.div className="relative z-30 text-center px-4"
              initial={{ opacity: 0 }} animate={{ opacity: curtainOpen ? 1 : 0.15 }}
              transition={{ duration: 1.2, delay: curtainOpen ? 0.6 : 0 }}>
              <motion.p className="text-credits text-[10px] text-[#c9a96e]/60 mb-4 md:mb-8"
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.3 }}>
                A Film About
              </motion.p>
              <motion.h1 className="text-cinematic text-5xl sm:text-7xl md:text-[10rem] lg:text-[12rem] text-[#f5f0e8]"
                initial={{ opacity: 0, letterSpacing: '0.3em', filter: 'blur(20px)' }}
                animate={{ opacity: 1, letterSpacing: '0.05em', filter: 'blur(0px)' }}
                transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}>
                任佳乐
              </motion.h1>
              <motion.div className="mt-6 md:mt-12 flex items-center justify-center gap-3 md:gap-6 flex-wrap"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1.3 }}>
                <span className="w-8 md:w-12 h-px bg-[#c9a96e]/40 hidden sm:block" />
                <span className="text-credits text-[9px] sm:text-[10px] text-white/30 tracking-[0.3em] sm:tracking-[0.5em]">CREATIVE · DESIGN · NARRATIVE</span>
                <span className="w-8 md:w-12 h-px bg-[#c9a96e]/40 hidden sm:block" />
              </motion.div>
            </motion.div>

            <motion.button type="button" onClick={handleEnter}
              className="absolute bottom-16 md:bottom-24 z-30 group cursor-pointer"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: curtainOpen ? 0 : 1, y: curtainOpen ? 20 : 0 }}
              transition={{ duration: 0.6, delay: 1.8 }}>
              <div className="flex flex-col items-center gap-2 md:gap-3">
                <motion.div className="w-12 h-12 md:w-14 md:h-14 rounded-full border border-[#c9a96e]/30 flex items-center justify-center"
                  animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c9a96e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                </motion.div>
                <span className="text-credits text-[8px] md:text-[9px] text-white/25 tracking-[0.3em] md:tracking-[0.4em]">开始放映</span>
              </div>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 1: MANIFESTO                            */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.MANIFESTO && entered && (
          <motion.section key="manifesto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -30 }}
            transition={{ duration: isMobile ? 0.5 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            style={isMobile ? { y: dragOffset, opacity: sectionOpacity } : undefined}
            className="absolute inset-0 z-[10] flex items-center justify-center pointer-events-none px-5 md:px-6">
            <div className="max-w-4xl mx-auto text-center">
              <motion.p className="text-credits text-[10px] text-[#c9a96e]/50 mb-4 md:mb-8"
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.8 }}>
                ACT I — MANIFESTO
              </motion.p>
              <motion.h2 className="text-cinematic text-3xl sm:text-5xl md:text-7xl lg:text-8xl text-[#f5f0e8]/90 leading-[1.1]"
                initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.4, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
                我不写代码。<br /><span className="text-[#c9a96e]/80">我编排体验。</span>
              </motion.h2>
              <motion.p className="mt-6 md:mt-10 text-sm md:text-lg text-white/35 font-extralight leading-relaxed max-w-xl mx-auto"
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 1 }}>
                把信息变成感受，把想法变成空间，把一个人的名字变成一部值得观看的短片。
              </motion.p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 2: IDENTITY                             */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.IDENTITY && entered && (
          <motion.section key="identity" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: isMobile ? 0.5 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            style={isMobile ? { y: dragOffset, opacity: sectionOpacity } : undefined}
            className="absolute inset-0 z-[10] flex items-center justify-center pointer-events-none px-5 md:px-6 overflow-y-auto">
            <div className="max-w-5xl mx-auto w-full py-24 md:py-0">
              {/* Mobile: vertical stack */}
              <div className="flex flex-col lg:grid lg:grid-cols-[1fr_auto_1fr] gap-8 lg:gap-16 items-center">
                <motion.div className="text-center lg:text-left w-full"
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 1 }}>
                  <p className="text-credits text-[10px] text-[#c9a96e]/50 mb-4 md:mb-6">ACT II — IDENTITY</p>
                  <h2 className="text-cinematic text-4xl sm:text-5xl md:text-7xl text-[#f5f0e8]/90 mb-4 md:mb-6">任佳乐</h2>
                  <p className="text-base md:text-lg text-white/50 font-extralight mb-2">Ren Jiale</p>
                  <div className="w-12 h-px bg-[#c9a96e]/30 my-4 md:my-6 mx-auto lg:mx-0" />
                  <p className="text-white/35 font-extralight leading-[1.9] text-xs md:text-sm">
                    西安外国语大学 · 网络与新媒体 · 本科<br />2023 — 2027
                  </p>
                </motion.div>

                {/* Divider (desktop only) */}
                <motion.div className="hidden lg:flex flex-col items-center gap-4"
                  initial={{ opacity: 0, scaleY: 0 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ delay: 0.4, duration: 0.8 }}>
                  <div className="w-px h-24 bg-gradient-to-b from-transparent via-[#c9a96e]/30 to-transparent" />
                  <div className="w-2 h-2 rounded-full border border-[#c9a96e]/40" />
                  <div className="w-px h-24 bg-gradient-to-b from-transparent via-[#c9a96e]/30 to-transparent" />
                </motion.div>

                {/* Mobile: horizontal divider */}
                <motion.div className="lg:hidden w-full flex items-center gap-4"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4, duration: 0.8 }}>
                  <div className="flex-1 h-px bg-[#c9a96e]/15" />
                  <div className="w-1.5 h-1.5 rounded-full border border-[#c9a96e]/30" />
                  <div className="flex-1 h-px bg-[#c9a96e]/15" />
                </motion.div>

                <motion.div className="space-y-4 md:space-y-6 w-full"
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1 }}>
                  {[
                    { label: '专业方向', value: '网络与新媒体' },
                    { label: '创作领域', value: '视觉叙事 · 交互体验' },
                    { label: '核心能力', value: '品牌策划 · 内容创作' },
                  ].map((item, i) => (
                    <motion.div key={item.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 + i * 0.1, duration: 0.6 }}
                      className="border-l border-[#c9a96e]/20 pl-4 md:pl-5">
                      <p className="text-credits text-[9px] text-white/25 mb-1">{item.label}</p>
                      <p className="text-[#f5f0e8]/70 text-xs md:text-sm font-light">{item.value}</p>
                    </motion.div>
                  ))}
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 1, duration: 0.6 }} className="pt-4 border-t border-white/[0.06] pointer-events-auto">
                    <p className="text-credits text-[9px] text-white/25 mb-3">联系方式</p>
                    <div className="space-y-2">
                      <a href="mailto:2685257219@qq.com" className="block text-xs md:text-sm text-white/40 hover:text-[#c9a96e] transition-colors font-extralight">2685257219@qq.com</a>
                      <a href="tel:17691130265" className="block text-xs md:text-sm text-white/40 hover:text-[#c9a96e] transition-colors font-extralight">176 9113 0265</a>
                    </div>
                  </motion.div>
                </motion.div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 3: GALLERY                              */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.GALLERY && entered && (
          <motion.section key="gallery" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 z-[10] flex flex-col items-center justify-center pointer-events-none px-5 md:px-6">
            {!exploringDune ? (
              <motion.div className="text-center" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.8 }}>
                <p className="text-credits text-[10px] text-[#c9a96e]/50 mb-3 md:mb-4">ACT III — EXHIBITION</p>
                <h2 className="text-cinematic text-3xl sm:text-4xl md:text-6xl text-[#f5f0e8]/80 mb-3 md:mb-4">沙丘展厅</h2>
                <p className="text-xs md:text-sm text-white/25 font-extralight mb-8 md:mb-10 max-w-xs mx-auto">
                  {isMobile ? '四座石碑矗立在黑沙之上，滑动手指穿越其间' : '四座石碑矗立在黑沙之上，每座都承载着一个作品'}
                </p>
                <motion.button type="button" onClick={enterDune}
                  className="pointer-events-auto group inline-flex items-center gap-3 md:gap-4 border border-[#c9a96e]/25 bg-[#c9a96e]/[0.06] px-7 md:px-8 py-3.5 md:py-4 text-[10px] md:text-[11px] tracking-[0.2em] md:tracking-[0.3em] uppercase text-[#c9a96e]/80 hover:bg-[#c9a96e]/[0.15] hover:border-[#c9a96e]/50 active:bg-[#c9a96e]/[0.2] transition-all duration-500 cursor-pointer"
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  进入沙丘
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                  </svg>
                </motion.button>
              </motion.div>
            ) : (
              <>
                {/* Top bar with exit + section indicator */}
                <motion.div className="absolute top-5 md:top-8 left-0 right-0 z-[30] flex items-center justify-between px-5 pointer-events-auto"
                  initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }}>
                  <button type="button" onClick={exitDune}
                    className="flex items-center gap-2 text-credits text-[10px] text-white/30 hover:text-[#c9a96e]/60 active:text-[#c9a96e]/80 transition-colors cursor-pointer tracking-[0.15em]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M19 12H5M12 19l-7-7 7-7" />
                    </svg>
                    退出
                  </button>
                  <span className="font-mono text-[10px] text-[#c9a96e]/40">{Math.round(duneProgress * 100)}%</span>
                </motion.div>

                {/* Monolith proximity hints (mobile only) */}
                {isMobile && (
                  <motion.div className="absolute top-1/2 -translate-y-1/2 right-4 z-[30] pointer-events-none"
                    initial={{ opacity: 0 }} animate={{ opacity: duneProgress > 0.05 && duneProgress < 0.9 ? 1 : 0 }}
                    transition={{ duration: 0.4 }}>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[8px] text-white/15 tracking-[0.15em] rotate-90 origin-center translate-y-8">TAP STONE</span>
                    </div>
                  </motion.div>
                )}
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* PROJECT DETAIL                                  */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {activeProject && (
          <motion.div key={`project-${activeProject.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="absolute inset-0 z-[40] flex items-end md:items-center justify-center pointer-events-auto">
            <div className="absolute inset-0 bg-[#030303]/90 backdrop-blur-sm" onClick={closeProject} />
            <motion.article initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full md:max-w-2xl md:max-h-[85vh] max-h-[90vh] overflow-y-auto border-t md:border border-white/[0.08] bg-[#080808]/98 md:bg-[#080808]/95">
              <div className="h-[3px] w-full" style={{ background: activeProject.color }} />
              <div className="p-6 md:p-10 lg:p-12">
                <div className="w-10 h-0.5 bg-white/10 rounded-full mx-auto mb-5 md:hidden" />
                <p className="text-credits text-[10px] text-[#c9a96e]/50 mb-2">{activeProject.year}</p>
                <h2 className="text-cinematic text-3xl md:text-5xl text-[#f5f0e8] mb-2">{activeProject.title}</h2>
                <p className="text-xs md:text-sm text-white/30 mb-6 md:mb-8">{activeProject.subtitle}</p>
                <div className="w-12 md:w-16 h-px bg-[#c9a96e]/30 mb-6 md:mb-8" />
                <p className="text-sm md:text-lg text-white/55 font-extralight leading-[1.8] md:leading-[1.9] whitespace-pre-line">{activeProject.description}</p>
                <div className="mt-8 md:mt-10 flex flex-wrap gap-2">
                  {activeProject.tags.map((tag) => (
                    <span key={tag} className="text-[9px] md:text-[10px] tracking-[0.2em] uppercase text-[#c9a96e]/50 border border-[#c9a96e]/15 px-2.5 md:px-3 py-1 md:py-1.5">{tag}</span>
                  ))}
                </div>
                <button type="button" onClick={closeProject}
                  className="mt-10 md:mt-12 text-credits text-[10px] text-white/25 hover:text-white/60 active:text-white/80 transition-colors cursor-pointer pb-4 md:pb-0">
                  返回展厅
                </button>
              </div>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 5: ABOUT                                */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.ABOUT && entered && (
          <motion.section key="about" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }}
            transition={{ duration: isMobile ? 0.5 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            style={isMobile ? { y: dragOffset, opacity: sectionOpacity } : undefined}
            className="absolute inset-0 z-[10] flex items-center pointer-events-none px-5 md:px-16 lg:px-24 overflow-y-auto">
            <div className="max-w-5xl mx-auto w-full py-24 md:py-0">
              <motion.p className="text-credits text-[10px] text-[#c9a96e]/50 mb-4 md:mb-6"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>ACT IV — THE CREATOR</motion.p>
              <motion.h2 className="text-cinematic text-3xl sm:text-4xl md:text-6xl text-[#f5f0e8]/90 mb-8 md:mb-10"
                initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1 }}>
                关于<span className="text-[#c9a96e]/70">创造者</span>
              </motion.h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
                <motion.div className="space-y-4 md:space-y-5 text-white/40 font-extralight leading-[1.8] md:leading-[1.9] text-sm md:text-base"
                  initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }}>
                  <p>关注视觉叙事、交互体验与新媒体表达。</p>
                  <p>相信好的设计不是装饰，而是一种思维方式。</p>
                  <p>正在学习把技术与创意连接起来，让每一个数字触点都成为一次有意义的体验。</p>
                </motion.div>
                <motion.div className="space-y-5 md:space-y-6" initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4, duration: 1 }}>
                  {[
                    { label: '内容策划', desc: '把经历变成可感知的路径', num: '01' },
                    { label: '视觉动效', desc: '用节奏和冲击力建立记忆点', num: '02' },
                    { label: '新媒体表达', desc: '让信息更像一次传播事件', num: '03' },
                    { label: '空间交互', desc: '把个人介绍放进可探索场景', num: '04' },
                  ].map((item, i) => (
                    <motion.div key={item.label} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.7 + i * 0.1, duration: 0.6 }} className="group flex items-start gap-3 md:gap-4">
                      <span className="font-mono text-[10px] text-[#c9a96e]/40 mt-1 shrink-0">{item.num}</span>
                      <div>
                        <h3 className="text-[#f5f0e8]/75 text-xs md:text-sm mb-1">{item.label}</h3>
                        <p className="text-[10px] md:text-xs text-white/25">{item.desc}</p>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════ */}
      {/* SECTION 6: CONTACT                              */}
      {/* ═══════════════════════════════════════════════ */}
      <AnimatePresence>
        {section === Section.CONTACT && entered && (
          <motion.section key="contact" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: isMobile ? 0.5 : 1, ease: [0.22, 1, 0.36, 1] }}
            style={isMobile ? { y: dragOffset, opacity: sectionOpacity } : undefined}
            className="absolute inset-0 z-[10] flex flex-col items-center justify-center pointer-events-none px-5 md:px-6">
            <motion.p className="text-credits text-[10px] text-[#c9a96e]/50 mb-8 md:mb-12"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>ACT V — CREDITS</motion.p>
            <motion.h2 className="text-cinematic text-4xl sm:text-5xl md:text-7xl lg:text-8xl text-[#f5f0e8]/85 mb-10 md:mb-16"
              initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1.2 }}>谢谢观看</motion.h2>
            <motion.div className="text-center space-y-6 md:space-y-8 pointer-events-auto"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 0.8 }}>
              <div>
                <p className="text-credits text-[10px] text-white/20 mb-2 md:mb-3">邮箱</p>
                <a href="mailto:2685257219@qq.com" className="text-base md:text-xl text-white/50 hover:text-[#c9a96e] transition-colors font-extralight">2685257219@qq.com</a>
              </div>
              <div>
                <p className="text-credits text-[10px] text-white/20 mb-2 md:mb-3">手机</p>
                <a href="tel:17691130265" className="text-base md:text-xl text-white/50 hover:text-[#c9a96e] transition-colors font-extralight">176 9113 0265</a>
              </div>
            </motion.div>
            <motion.div className="absolute bottom-10 md:bottom-12 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5, duration: 0.8 }}>
              <div className="w-px h-8 md:h-12 bg-gradient-to-b from-transparent to-[#c9a96e]/30 mx-auto mb-3 md:mb-4" />
              <p className="text-credits text-[8px] md:text-[9px] text-white/15 tracking-[0.3em] md:tracking-[0.4em]">© 2025 REN JIALE</p>
              <button type="button" onClick={() => goToSection(Section.ENTRANCE)}
                className="mt-4 md:mt-6 text-credits text-[10px] text-white/15 hover:text-[#c9a96e]/50 transition-colors cursor-pointer block mx-auto">回到序幕</button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
