import { RotateCw, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

interface RotatePhoneOverlayProps {
  active: boolean;
}

function isMobilePortrait(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 900 && window.innerHeight > window.innerWidth;
}

export function RotatePhoneOverlay({ active }: RotatePhoneOverlayProps) {
  const [portrait, setPortrait] = useState(() => isMobilePortrait());
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const next = isMobilePortrait();
      setPortrait(next);
      // Auto-reset dismissal if user rotates back to portrait later? Keep dismissed if user chose portrait.
      if (!next) {
        setDismissed(false);
      }
    };
    check();
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
    };
  }, []);

  if (!active || !portrait || dismissed) return null;

  async function handleTryLockLandscape() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen restrictions (e.g. iOS Safari)
    }

    try {
      const orient = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient?.lock) {
        await orient.lock("landscape");
        return;
      }
    } catch {
      // Browser declined orientation lock — let user rotate manually or continue
    }

    setDismissed(true);
  }

  return (
    <div
      role="dialog"
      aria-label="Rotate phone for best 3D view"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 92,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(15, 23, 42, 0.34)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
      }}
    >
      <div
        className="glass-card"
        style={{
          width: "min(92vw, 330px)",
          borderRadius: 24,
          padding: "22px 20px 18px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 10,
          background: "rgba(255, 255, 255, 0.94)",
          border: "1.5px solid rgba(255, 255, 255, 1)",
          boxShadow: "0 24px 54px -18px rgba(15, 23, 42, 0.36)",
        }}
      >
        <div
          className="phone-rotate-hint"
          aria-hidden="true"
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 100%)",
            border: "1px solid rgba(2, 132, 199, 0.28)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#0284C7",
            position: "relative",
          }}
        >
          <Smartphone size={26} strokeWidth={2.2} />
          <RotateCw
            size={13}
            strokeWidth={2.6}
            style={{
              position: "absolute",
              right: 6,
              top: 6,
              color: "#D97706",
            }}
          />
        </div>

        <h2
          className="font-display"
          style={{
            margin: 0,
            fontSize: 17,
            fontWeight: 800,
            color: "#0F172A",
            lineHeight: 1.18,
            letterSpacing: "-0.02em",
          }}
        >
          Rotate your phone for the full 3D cabin
        </h2>

        <p
          style={{
            margin: 0,
            fontSize: 12.5,
            fontWeight: 600,
            color: "#475569",
            lineHeight: 1.38,
          }}
        >
          Landscape gives you the exact wide-aisle view.
        </p>

        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 7,
            marginTop: 4,
          }}
        >
          <button
            type="button"
            onClick={handleTryLockLandscape}
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #0284C7 0%, #0369A1 100%)",
              color: "#FFFFFF",
              fontSize: 12.5,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Got it
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            style={{
              width: "100%",
              padding: "9px 14px",
              borderRadius: 12,
              border: "1px solid rgba(15, 23, 42, 0.14)",
              background: "rgba(248, 250, 252, 0.9)",
              color: "#334155",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Continue in Portrait
          </button>
        </div>
      </div>
    </div>
  );
}
