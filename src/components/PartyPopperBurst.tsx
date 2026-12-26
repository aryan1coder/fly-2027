import { useEffect, useMemo } from "react";

interface PartyPopperBurstProps {
  active: boolean;
  onComplete: () => void;
}

const COLORS = [
  "#0EA5E9",
  "#2563EB",
  "#F59E0B",
  "#FDE047",
  "#10B981",
  "#EC4899",
  "#6366F1",
  "#F97316",
];

/**
 * Lightweight GPU-only confetti / party popper celebration from the top edge.
 * ~2.1s lifetime, auto-cleans on completion, skipped under prefers-reduced-motion.
 */
export function PartyPopperBurst({ active, onComplete }: PartyPopperBurstProps) {
  const prefersReduced = useMemo(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const pieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => {
        const originBucket = i % 3;
        const startLeft =
          originBucket === 0
            ? 10 + ((i * 7) % 16)
            : originBucket === 1
            ? 42 + ((i * 11) % 16)
            : 74 + ((i * 5) % 16);
        const driftX = (i % 2 === 0 ? 1 : -1) * (24 + ((i * 17) % 110));
        const fallY = 340 + ((i * 37) % 360);
        const rot = (i % 2 === 0 ? 1 : -1) * (260 + ((i * 43) % 420));
        const isRibbon = i % 3 !== 0;

        return {
          id: i,
          left: `${startLeft}%`,
          color: COLORS[i % COLORS.length],
          width: isRibbon ? 7 : 8,
          height: isRibbon ? 13 : 8,
          radius: isRibbon ? "2px" : "9999px",
          delay: `${(i % 7) * 0.045}s`,
          duration: `${1.8 + (i % 5) * 0.14}s`,
          dx: `${driftX}px`,
          dy: `${fallY}px`,
          rot: `${rot}deg`,
        };
      }),
    []
  );

  useEffect(() => {
    if (!active) return;
    const ms = prefersReduced ? 120 : 2400;
    const timer = window.setTimeout(onComplete, ms);
    return () => window.clearTimeout(timer);
  }, [active, prefersReduced, onComplete]);

  if (!active || prefersReduced) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 135,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          className="party-popper-piece"
          style={
            {
              position: "absolute",
              top: -12,
              left: p.left,
              width: p.width,
              height: p.height,
              borderRadius: p.radius,
              background: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
              "--pp-dx": p.dx,
              "--pp-dy": p.dy,
              "--pp-rot": p.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
