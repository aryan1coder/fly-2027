import { ArrowRight, Sparkles, Ticket, X } from "lucide-react";
import { CREATOR_HANDLE } from "../data/seats";

interface ArrivalOverlayProps {
  hasBooking: boolean;
  onViewBoardingPass: () => void;
  onExploreCabin: () => void;
}

const SPARKS = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 4.3 + 2) % 98}%`,
  delay: `${(i * 0.27) % 3.2}s`,
  duration: `${3.6 + (i % 5) * 0.65}s`,
  size: i % 3 === 0 ? 7 : 5,
  color: i % 3 === 0 ? "#F59E0B" : i % 3 === 1 ? "#FDE68A" : "#38BDF8",
}));

export function ArrivalOverlay({
  hasBooking,
  onViewBoardingPass,
  onExploreCabin,
}: ArrivalOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to 2027"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 110,
        background:
          "radial-gradient(ellipse 90% 52% at 50% 8%, rgba(254, 243, 199, 0.94) 0%, rgba(224, 242, 254, 0.88) 54%, rgba(244, 248, 252, 0.95) 100%)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px max(24px, env(safe-area-inset-bottom))",
        overflow: "hidden",
      }}
    >
      {/* Lightweight GPU-only golden celebration sparks */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        {SPARKS.map((sp, idx) => (
          <span
            key={idx}
            className="arrival-spark"
            style={{
              position: "absolute",
              top: -12,
              left: sp.left,
              width: sp.size,
              height: sp.size,
              borderRadius: idx % 2 === 0 ? "9999px" : "2px",
              background: sp.color,
              animationDelay: sp.delay,
              animationDuration: sp.duration,
            }}
          />
        ))}
      </div>

      {/* Dismiss X */}
      <button
        type="button"
        onClick={onExploreCabin}
        aria-label="Dismiss welcome overlay"
        style={{
          position: "absolute",
          top: "max(16px, env(safe-area-inset-top))",
          right: 16,
          zIndex: 3,
          width: 36,
          height: 36,
          borderRadius: 9999,
          border: "1px solid rgba(15, 23, 42, 0.14)",
          background: "rgba(255, 255, 255, 0.88)",
          color: "#0F172A",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <X size={16} strokeWidth={2.5} />
      </button>

      {/* Center Frosted Card */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          maxWidth: 420,
          borderRadius: 28,
          background: "rgba(255, 255, 255, 0.9)",
          border: "1.5px solid rgba(217, 119, 6, 0.38)",
          boxShadow: "0 28px 70px -20px rgba(180, 83, 9, 0.28)",
          padding: "28px 22px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 14,
        }}
      >
        <div
          className="font-mono-tech"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 13px",
            borderRadius: 9999,
            background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
            border: "1px solid rgba(180, 83, 9, 0.36)",
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#78350F",
          }}
        >
          <Sparkles size={12} strokeWidth={2.4} />
          <span>TOUCHDOWN • JAN 1, 2027</span>
        </div>

        <h1
          className="font-display"
          style={{
            margin: 0,
            fontSize: "clamp(28px, 7.6vw, 38px)",
            fontWeight: 800,
            letterSpacing: "-0.035em",
            lineHeight: 1.05,
            color: "#0F172A",
          }}
        >
          Happy New Year. Welcome to 2027.
        </h1>

        <p
          style={{
            margin: 0,
            fontSize: 14,
            fontWeight: 600,
            lineHeight: 1.48,
            color: "#334155",
            maxWidth: 330,
          }}
        >
          Flight AX-2027 has landed. This year is yours — now actually make it happen.
        </p>

        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 9,
            marginTop: 4,
          }}
        >
          <button
            type="button"
            onClick={onViewBoardingPass}
            style={{
              width: "100%",
              padding: "13px 16px",
              borderRadius: 14,
              border: "none",
              background: "linear-gradient(135deg, #D97706 0%, #B45309 100%)",
              color: "#FFFFFF",
              fontFamily: "var(--font-display)",
              fontSize: 14,
              fontWeight: 800,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              cursor: "pointer",
              boxShadow: "0 12px 24px -8px rgba(180, 83, 9, 0.55)",
            }}
          >
            <Ticket size={15} strokeWidth={2.4} />
            <span>{hasBooking ? "View My Boarding Pass" : "Claim My 2027 Pass"}</span>
          </button>

          <button
            type="button"
            onClick={onExploreCabin}
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: 14,
              border: "1.5px solid rgba(15, 23, 42, 0.14)",
              background: "#FFFFFF",
              color: "#0F172A",
              fontFamily: "var(--font-display)",
              fontSize: 13.5,
              fontWeight: 800,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <span>Explore the Cabin</span>
            <ArrowRight size={15} strokeWidth={2.5} />
          </button>
        </div>

        <div
          style={{
            marginTop: 4,
            fontSize: 10.5,
            fontWeight: 700,
            color: "#64748B",
          }}
        >
          Built &amp; developed by Aryan • {CREATOR_HANDLE}
        </div>
      </div>
    </div>
  );
}
