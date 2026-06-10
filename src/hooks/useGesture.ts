import { useRef, useCallback, useEffect } from 'react';

type GestureConfig = {
  threshold?: number;
  velocityThreshold?: number;
  onSwipe?: (direction: number, velocity: number) => void;
  onDrag?: (offset: number, velocity: number) => void;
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

export function useGesture(config: GestureConfig) {
  const {
    threshold = 50,
    velocityThreshold = 0.3,
    onSwipe,
    onDrag,
    onDragEnd,
  } = config;

  // Store latest callbacks in refs so handlers never go stale
  const onSwipeRef = useRef(onSwipe);
  const onDragRef = useRef(onDrag);
  const onDragEndRef = useRef(onDragEnd);
  useEffect(() => { onSwipeRef.current = onSwipe; }, [onSwipe]);
  useEffect(() => { onDragRef.current = onDrag; }, [onDrag]);
  useEffect(() => { onDragEndRef.current = onDragEnd; }, [onDragEnd]);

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

    velocityHistory.current.push(instantVelocity);
    if (velocityHistory.current.length > 5) velocityHistory.current.shift();

    s.lastY = touch.clientY;
    s.lastTime = now;

    onDragRef.current?.(deltaY, s.velocity);
  }, []);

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
      onSwipeRef.current?.(direction, absVelocity);
    }

    onDragEndRef.current?.(s.velocity);
    velocityHistory.current = [];
  }, [threshold, velocityThreshold]);

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
