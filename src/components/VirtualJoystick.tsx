import { useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";

interface VirtualJoystickProps {
  onMove: (dx: number, dy: number) => void;
}

/**
 * Large, thumb-friendly frosted-glass virtual joystick (118px outer ring, 48px knob)
 * for smooth camera-relative aisle movement on mobile and desktop.
 */
export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const MAX_RADIUS = 32;

  function updateFromPointer(clientX: number, clientY: number) {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const x = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const y = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnob({ x, y });
    onMove(x / MAX_RADIUS, y / MAX_RADIUS);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    setIsDragging(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  }

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Aisle walkthrough joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="glass-pill"
      style={{
        position: "relative",
        width: 118,
        height: 118,
        borderRadius: "9999px",
        touchAction: "none",
        userSelect: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: isDragging ? "grabbing" : "grab",
        flexShrink: 0,
        border: "1.5px solid rgba(255, 255, 255, 0.96)",
      }}
    >
      {/* Subtle inner guide ring */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 18,
          borderRadius: "9999px",
          border: "1px dashed rgba(15, 23, 42, 0.16)",
          pointerEvents: "none",
        }}
      />

      <ChevronUp size={14} color="#334155" strokeWidth={2.6} style={{ position: "absolute", top: 7, pointerEvents: "none" }} />
      <ChevronDown size={14} color="#334155" strokeWidth={2.6} style={{ position: "absolute", bottom: 7, pointerEvents: "none" }} />
      <ChevronLeft size={14} color="#334155" strokeWidth={2.6} style={{ position: "absolute", left: 7, pointerEvents: "none" }} />
      <ChevronRight size={14} color="#334155" strokeWidth={2.6} style={{ position: "absolute", right: 7, pointerEvents: "none" }} />

      {/* 48px Thumb Knob */}
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: "9999px",
          background: "linear-gradient(145deg, #0284C7 0%, #0369A1 100%)",
          border: "2.5px solid #FFFFFF",
          boxShadow: "0 8px 18px -4px rgba(2, 132, 199, 0.55), inset 0 2px 3px rgba(255,255,255,0.4)",
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          transition: isDragging
            ? "none"
            : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
