import { useRef, useCallback } from 'react';

type GestureConfig = {
  /** Minimum distance (px) to trigger a section change */
  threshold?: number;
  /** Minimum velocity (px/ms) to trigger a section change even with short distance */
  velocityThreshold?: number;
  /** Resistance factor when dragging past boundaries (0-1, lower = more resistance) */
  edgeResistance?: number;
  /** Callback when a swipe is detected: direction is 1 (next) or -1 (prev) */
  onSwipe?: (direction: number, velocity: number) => void;
  /** Callback on every drag move with the current offset in px */
  onDrag?: (offset: number, velocity: number) => void;
  /** Callback when drag ends */
  onDragEnd?: (velocity: number) => void;
};

type GestureState = {
  startY: number;
  startX: number;
  lastY: number;
  lastTime: number;
  velocity: number;
  isDragging: boolean;
  directionLocked: boolean;
  isVertical: boolean | null;
};

const VELOCITY_SMOOTHING = 0.3;

export function useGesture(config: GestureConfig) {
  const {
    threshold = 50,
    velocityThreshold = 0.3,
    edgeResistance = 0.3,
    onSwipe,
    onDrag,
    onDragEnd,
  } = config;

  const state = useRef<GestureState>({
    startY: 0,
    startX: 0,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    isDragging: false,
    directionLocked: false,
    isVertical: null,
  });

  const velocityHistory = useRef<number[]>([]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    const s = state.current;
    s.startY = touch.clientY;
    s.startX = touch.clientX;
    s.lastY = touch.clientY;
    s.lastTime = Date.now();
    s.velocity = 0;
    s.isDragging = true;
    s.directionLocked = false;
    s.isVertical = null;
    velocityHistory.current = [];
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const s = state.current;
    if (!s.isDragging) return;

    const touch = e.touches[0];
    const now = Date.now();
    const deltaY = s.lastY - touch.clientY;
    const deltaX = Math.abs(touch.clientX - s.startX);
    const deltaTotalY = Math.abs(s.startY - touch.clientY);

    // Lock direction after 10px of movement
    if (!s.directionLocked && (deltaTotalY > 10 || deltaX > 10)) {
      s.directionLocked = true;
      s.isVertical = deltaTotalY > deltaX;
    }

    // If horizontal gesture, ignore
    if (s.isVertical === false) return;

    // Calculate instantaneous velocity (px/ms)
    const dt = Math.max(1, now - s.lastTime);
    const instantVelocity = deltaY / dt;

    // Smooth velocity using exponential moving average
    velocityHistory.current.push(instantVelocity);
    if (velocityHistory.current.length > 5) velocityHistory.current.shift();

    s.lastY = touch.clientY;
    s.lastTime = now;

    onDrag?.(deltaY, s.velocity);
  }, [onDrag]);

  const handleTouchEnd = useCallback(() => {
    const s = state.current;
    if (!s.isDragging) return;
    s.isDragging = false;

    // Calculate average velocity from recent samples
    const history = velocityHistory.current;
    if (history.length > 0) {
      const recent = history.slice(-3);
      s.velocity = recent.reduce((a, b) => a + b, 0) / recent.length;
    }

    const absVelocity = Math.abs(s.velocity);
    const totalDelta = s.startY - s.lastY;

    // Trigger swipe if velocity exceeds threshold or distance exceeds threshold
    if (absVelocity > velocityThreshold || Math.abs(totalDelta) > threshold) {
      const direction = s.velocity > 0 || totalDelta > 0 ? 1 : -1;
      onSwipe?.(direction, absVelocity);
    }

    onDragEnd?.(s.velocity);
    velocityHistory.current = [];
  }, [threshold, velocityThreshold, onSwipe, onDragEnd]);

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
