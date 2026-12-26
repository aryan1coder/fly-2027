import { ArrowLeft, Plane } from "lucide-react";
import { CREATOR_HANDLE, CREATOR_INSTAGRAM_URL, getFlightConfig } from "../data/seats";
import type { CountdownState, FlightCode } from "../types/flight";

interface TopHeaderProps {
  mode: "hangar" | "cabin";
  activeFlight: FlightCode;
  countdown: CountdownState;
  isRealtime: boolean;
  isLiveSyncEnabled: boolean;
  lastSyncedAt: number | null;
  onBackToFleet: () => void;
}

export function TopHeader({
  mode,
  activeFlight,
  countdown,
  isRealtime,
  isLiveSyncEnabled,
  lastSyncedAt,
  onBackToFleet,
}: TopHeaderProps) {
  const flight = getFlightConfig(activeFlight);
  const lastSyncedTitle = lastSyncedAt
    ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}${isRealtime ? " • Realtime + 5s poll" : " • 5s auto-sync"}`
    : "Auto-syncing every 5s";

  if (mode === "cabin") {
    return (
      <header
        style={{
          position: "fixed",
          top: "max(12px, env(safe-area-inset-top))",
          left: 14,
          right: 14,
          zIndex: 50,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <button
          type="button"
          onClick={onBackToFleet}
          aria-label="Back to Fleet hangar"
          className="glass-pill"
          style={{
            pointerEvents: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px",
            borderRadius: 9999,
            border: "1px solid rgba(255, 255, 255, 0.92)",
            background: "rgba(255, 255, 255, 0.88)",
            color: "#0F172A",
            fontSize: 12.5,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 6px 18px rgba(15, 23, 42, 0.08)",
            whiteSpace: "nowrap",
          }}
        >
          <ArrowLeft size={14} strokeWidth={2.5} />
          <span>Fleet</span>
          <span
            className="font-mono-tech"
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: flight.accent,
            }}
          >
            {activeFlight.replace("AX-", "")}
          </span>
        </button>

        <a
          href={CREATOR_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="glass-pill"
          style={{
            pointerEvents: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "8px 13px",
            borderRadius: 9999,
            textDecoration: "none",
            background: "rgba(255, 255, 255, 0.88)",
            border: "1px solid rgba(255, 255, 255, 0.92)",
            color: "#0F172A",
            fontSize: 11.5,
            fontWeight: 700,
            boxShadow: "0 6px 18px rgba(15, 23, 42, 0.08)",
            whiteSpace: "nowrap",
          }}
        >
          <Plane size={12} color="#0284C7" strokeWidth={2.5} />
          <span>{CREATOR_HANDLE}</span>
        </a>
      </header>
    );
  }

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
        {/* Left: AX-2027 Brand Emblem (hangar mode) */}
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

        {/* Center: Live Countdown Pill */}
        <div
          className="font-mono-tech"
          title={isLiveSyncEnabled ? lastSyncedTitle : undefined}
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
          {(isRealtime || isLiveSyncEnabled) && (
            <span
              className="live-pulse-dot"
              aria-hidden="true"
              style={{
                width: 6,
                height: 6,
                borderRadius: "9999px",
                background: "#10B981",
                flexShrink: 0,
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
      {/* Compact LIVE • 5s Pulse Pill (zero collision with 390px header or cabin zone bar) */}
      {isLiveSyncEnabled && (
        <div
          title={lastSyncedTitle}
          className="font-mono-tech"
          style={{
            position: "absolute",
            right: 4,
            top: "calc(100% + 5px)",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 7px",
            borderRadius: 9999,
            background: "rgba(255, 255, 255, 0.88)",
            border: "1px solid rgba(16, 185, 129, 0.38)",
            color: "#065F46",
            fontSize: 8.5,
            fontWeight: 700,
            letterSpacing: "0.05em",
            pointerEvents: "auto",
            boxShadow: "0 2px 8px rgba(15, 23, 42, 0.08)",
            whiteSpace: "nowrap",
          }}
        >
          <span
            className="live-pulse-dot"
            aria-hidden="true"
            style={{
              width: 5,
              height: 5,
              borderRadius: "9999px",
              background: "#10B981",
              flexShrink: 0,
            }}
          />
          <span>LIVE • 5s</span>
        </div>
      )}
    </header>
  );
}
