import React, { useRef, useState } from 'react';
import { Reply } from 'lucide-react';

interface SwipeToReplyRowProps {
  onReply: () => void;
  direction?: 'left' | 'right';
  disabled?: boolean;
  accentColor?: string;
  className?: string;
  children: React.ReactNode;
}

const SWIPE_TRIGGER_PX = 44;
const MAX_PULL_PX = 68;

export const SwipeToReplyRow: React.FC<SwipeToReplyRowProps> = ({
  onReply,
  direction = 'left',
  disabled = false,
  accentColor = '#38BDF8',
  className = '',
  children,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockRef = useRef<'horizontal' | 'vertical' | null>(null);
  const hapticFiredRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const offsetRef = useRef(0);
  const suppressClickUntilRef = useRef(0);

  const triggerHaptic = (style: 'light' | 'medium') => {
    try {
      (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style);
    } catch {
      // ignore if outside Telegram WebApp
    }
  };

  const beginSwipe = (clientX: number, clientY: number) => {
    if (disabled) return;
    startXRef.current = clientX;
    startYRef.current = clientY;
    lockRef.current = null;
    hapticFiredRef.current = false;
    offsetRef.current = 0;
  };

  const moveSwipe = (clientX: number, clientY: number): boolean => {
    if (disabled) return false;
    const dx = clientX - startXRef.current;
    const dy = clientY - startYRef.current;

    if (lockRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false;
      const wrongDirection = direction === 'left' ? dx > 6 : dx < -6;
      if (Math.abs(dy) >= Math.abs(dx) * 0.9 || wrongDirection) {
        lockRef.current = 'vertical';
        return false;
      }
      lockRef.current = 'horizontal';
      setDragging(true);
    }

    if (lockRef.current !== 'horizontal') return false;

    const clamped =
      direction === 'left'
        ? Math.max(-MAX_PULL_PX, Math.min(0, dx * 0.85))
        : Math.min(MAX_PULL_PX, Math.max(0, dx * 0.85));
    offsetRef.current = clamped;
    setOffsetX(clamped);

    if (Math.abs(clamped) >= SWIPE_TRIGGER_PX && !hapticFiredRef.current) {
      hapticFiredRef.current = true;
      triggerHaptic('light');
    }
    return true;
  };

  const finishSwipe = () => {
    const finalOffset = offsetRef.current;
    const wasHorizontal = lockRef.current === 'horizontal';
    lockRef.current = null;
    activePointerIdRef.current = null;
    setDragging(false);

    if (wasHorizontal && Math.abs(finalOffset) > 10) {
      suppressClickUntilRef.current = Date.now() + 260;
    }

    if (wasHorizontal && Math.abs(finalOffset) >= SWIPE_TRIGGER_PX) {
      triggerHaptic('medium');
      onReply();
    }

    offsetRef.current = 0;
    setOffsetX(0);
  };

  const progress = Math.min(1, Math.abs(offsetX) / SWIPE_TRIGGER_PX);
  const ready = Math.abs(offsetX) >= SWIPE_TRIGGER_PX;
  const showIndicator = direction === 'left' ? offsetX < -4 : offsetX > 4;

  return (
    <div
      className={`relative select-none ${className}`}
      style={{ touchAction: 'pan-y' }}
      onTouchStart={(e) => {
        if (e.touches.length !== 1) return;
        beginSwipe(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchMove={(e) => {
        if (e.touches.length !== 1) return;
        moveSwipe(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={finishSwipe}
      onTouchCancel={finishSwipe}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        activePointerIdRef.current = e.pointerId;
        beginSwipe(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse' || activePointerIdRef.current !== e.pointerId) return;
        moveSwipe(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse' || activePointerIdRef.current !== e.pointerId) return;
        finishSwipe();
      }}
      onPointerCancel={(e) => {
        if (e.pointerType !== 'mouse' || activePointerIdRef.current !== e.pointerId) return;
        finishSwipe();
      }}
      onClickCapture={(e) => {
        if (Date.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Reply Indicator Emerging Opposite the Swipe Direction */}
      {showIndicator && (
        <div
          aria-hidden="true"
          className={`absolute ${
            direction === 'left' ? 'right-1.5' : 'left-1.5'
          } top-1/2 -translate-y-1/2 pointer-events-none z-10 w-8 h-8 rounded-full flex items-center justify-center border shadow-md`}
          style={{
            opacity: progress,
            transform: `scale(${0.65 + progress * 0.35})`,
            background: ready ? accentColor : 'rgba(18, 18, 24, 0.9)',
            borderColor: ready ? accentColor : 'rgba(255, 255, 255, 0.2)',
            color: ready ? '#09090B' : '#FFFFFF',
            transition: dragging ? 'background-color 120ms ease, color 120ms ease' : 'opacity 180ms ease',
          }}
        >
          <Reply className="w-4 h-4" strokeWidth={2.3} />
        </div>
      )}

      <div
        style={{
          transform: offsetX !== 0 ? `translateX(${offsetX}px)` : undefined,
          transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
};
