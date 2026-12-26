import { ArrowLeft, Plane } from "lucide-react";
import { CREATOR_HANDLE, CREATOR_INSTAGRAM_URL, getFlightConfig } from "../data/seats";
import type { CountdownState, FlightCode } from "../types/flight";

interface TopHeaderProps {
  mode: "hangar" | "cabin";
  activeFlight: FlightCode;
  countdown: CountdownState;
  isRealtime: boolean;
  onBackToFleet: () => void;
}

export function TopHeader({
  mode,
  activeFlight,
  countdown,
  isRealtime,
  onBackToFleet,
}: TopHeaderProps) {
  const flight = getFlightConfig(activeFlight);

  return (
    <header
      style={{
        position: "fixed",
        top: "max(12px, env(safe-area-inset-top))",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 50,
        width: "min(94vw, 460px)",
        pointerEvents: "none",
      }}
    >
      <div
        className="glass-pill"
        style={{
          pointerEvents: "auto",
          borderRadius: 9999,
          padding: "5px 6px 5px 6px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        {/* Left: Fleet Back Button (in cabin) OR AX-2027 Brand Emblem (in hangar) */}
        {mode === "cabin" ? (
          <button
            type="button"
            onClick={onBackToFleet}
            aria-label="Back to Fleet hangar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "6px 11px",
              borderRadius: 9999,
              border: "1px solid rgba(15, 23, 42, 0.12)",
              background: "#FFFFFF",
              color: "#0F172A",
              fontSize: 11.5,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 2px 6px rgba(15, 23, 42, 0.06)",
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={13} strokeWidth={2.5} />
            <span>Fleet</span>
            <span
              className="font-mono-tech"
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                color: flight.accent,
                paddingLeft: 3,
                borderLeft: "1px solid rgba(15,23,42,0.14)",
              }}
            >
              {activeFlight.replace("AX-", "")}
            </span>
          </button>
        ) : (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              paddingLeft: 4,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 9999,
                background: "linear-gradient(145deg, #FFFFFF 0%, #E2EEFA 100%)",
                border: "1px solid rgba(15, 23, 42, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <path
                  d="M2.5 9.5C6.5 9.5 9.5 11.2 12 14.5C14.5 11.2 17.5 9.5 21.5 9.5C19.5 12.6 16.8 14.8 13.8 16.2L12 19L10.2 16.2C7.2 14.8 4.5 12.6 2.5 9.5Z"
                  fill="#0284C7"
                />
              </svg>
            </div>
            <span
              className="font-mono-tech"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#0F172A",
                letterSpacing: "0.03em",
              }}
            >
              FLIGHT 2027
            </span>
          </div>
        )}

        {/* Center: Live Countdown Pill */}
        <div
          className="font-mono-tech"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "4px 9px",
            borderRadius: 9999,
            background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
            border: "1px solid rgba(217, 119, 6, 0.36)",
            color: "#78350F",
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {isRealtime && (
            <span
              title="Live Supabase Sync"
              style={{
                width: 5,
                height: 5,
                borderRadius: "9999px",
                background: "#10B981",
              }}
            />
          )}
          <span>
            {countdown.isLive
              ? "ARRIVED • 2027"
              : `${countdown.days}d:${countdown.hours}h:${countdown.minutes}m`}
          </span>
        </div>

        {/* Right: Clickable @aryan.saxena05 Link */}
        <a
          href={CREATOR_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "6px 10px",
            borderRadius: 9999,
            textDecoration: "none",
            background: "#FFFFFF",
            border: "1px solid rgba(2, 132, 199, 0.24)",
            color: "#0F172A",
            fontSize: 11,
            fontWeight: 700,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Plane size={11} color="#0284C7" strokeWidth={2.5} />
          <span>{CREATOR_HANDLE}</span>
        </a>
      </div>
    </header>
  );
}
