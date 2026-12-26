import { Calendar, ExternalLink, MapPin, ShieldCheck, Sparkles, X } from "lucide-react";
import {
  CREATOR_HANDLE,
  CREATOR_INSTAGRAM_URL,
  SEATS_PER_FLIGHT,
  countPassengerSeats,
  formatRouteSummary,
  getBookingDestinations,
  getFlightConfig,
} from "../data/seats";
import type { FlightCode, SeatBooking } from "../types/flight";
import { SideSeatAvatar } from "./SideSeatAvatar";

/** Sanitize Instagram handle so only safe URL characters remain */
export function buildInstagramUrl(rawHandle: string): {
  cleanHandle: string;
  url: string;
} {
  const clean = rawHandle.replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30);
  const safe = clean || "instagram";
  return {
    cleanHandle: `@${safe}`,
    url: `https://instagram.com/${encodeURIComponent(safe)}`,
  };
}

function formatBookedAt(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "Just now";
    return date.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Just now";
  }
}

interface PilotCardModalProps {
  activeFlight: FlightCode;
  bookings: SeatBooking[];
  isFlightCUnlocked: boolean;
  onClose: () => void;
}

export function PilotCardModal({
  activeFlight,
  bookings,
  isFlightCUnlocked,
  onClose,
}: PilotCardModalProps) {
  const totalPlanes = isFlightCUnlocked ? 3 : 2;
  const totalCapacity = totalPlanes * SEATS_PER_FLIGHT;
  const totalPassengers = countPassengerSeats(bookings);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(15, 23, 42, 0.36)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
        }}
      />

      <div
        className="glass-card"
        role="dialog"
        aria-modal="true"
        aria-label="Captain Aryan Saxena"
        style={{
          position: "relative",
          zIndex: 1,
          width: "min(92vw, 372px)",
          borderRadius: 24,
          padding: "20px 18px 18px",
          border: "1.5px solid rgba(217, 119, 6, 0.45)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close captain card"
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            width: 30,
            height: 30,
            borderRadius: 9999,
            border: "none",
            background: "rgba(15, 23, 42, 0.08)",
            color: "#0F172A",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <X size={15} strokeWidth={2.6} />
        </button>

        {/* Identity Row */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <SideSeatAvatar gender="male" isPilot size={60} />
          <div style={{ minWidth: 0 }}>
            <div
              className="font-mono-tech"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "2px 8px",
                borderRadius: 9999,
                background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
                border: "1px solid rgba(180, 83, 9, 0.45)",
                color: "#78350F",
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: "0.06em",
                marginBottom: 4,
              }}
            >
              <ShieldCheck size={11} strokeWidth={2.6} />
              <span>PILOT IN COMMAND • CAPT / 00</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", lineHeight: 1.15 }}>
              Aryan Saxena
            </div>
            <div className="font-mono-tech" style={{ fontSize: 11, fontWeight: 700, color: "#0284C7" }}>
              {CREATOR_HANDLE}
            </div>
          </div>
        </div>

        {/* Short Bio */}
        <p style={{ fontSize: 13, fontWeight: 600, color: "#334155", lineHeight: 1.48 }}>
          Creator &amp; Captain of <strong style={{ color: "#0F172A" }}>Aryan Air (AX-2027)</strong>.
          Building interactive digital experiences taking you straight from 2026 into 2027.
        </p>

        {/* Fleet Status Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 8,
            padding: 10,
            borderRadius: 14,
            background: "#F1F5F9",
            border: "1px solid rgba(15, 23, 42, 0.08)",
            textAlign: "center",
          }}
        >
          <div>
            <div className="font-mono-tech" style={{ fontSize: 8.5, color: "#475569" }}>
              ACTIVE
            </div>
            <div className="font-mono-tech" style={{ fontSize: 12, color: "#0F172A" }}>
              {activeFlight.replace("AX-", "")}
            </div>
          </div>
          <div>
            <div className="font-mono-tech" style={{ fontSize: 8.5, color: "#475569" }}>
              ON BOARD
            </div>
            <div className="font-mono-tech" style={{ fontSize: 12, color: "#0284C7" }}>
              {totalPassengers}/{totalCapacity}
            </div>
          </div>
          <div>
            <div className="font-mono-tech" style={{ fontSize: 8.5, color: "#475569" }}>
              FLEET
            </div>
            <div className="font-mono-tech" style={{ fontSize: 12, color: "#0F172A" }}>
              {totalPlanes} JETS
            </div>
          </div>
        </div>

        {/* Direct Instagram Button */}
        <a
          href={CREATOR_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 14,
            textDecoration: "none",
            background: "linear-gradient(135deg, #0F172A 0%, #1E293B 100%)",
            color: "#FDE68A",
            fontSize: 13,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow: "0 10px 22px -8px rgba(15, 23, 42, 0.45)",
          }}
        >
          <span>Follow {CREATOR_HANDLE} on Instagram</span>
          <ExternalLink size={14} strokeWidth={2.5} />
        </a>
      </div>
    </div>
  );
}

interface PassengerCardModalProps {
  booking: SeatBooking;
  onClose: () => void;
}

export function PassengerCardModal({ booking, onClose }: PassengerCardModalProps) {
  const flight = getFlightConfig(booking.flight_code);
  const destList = getBookingDestinations(booking);
  const route = formatRouteSummary(destList);
  const goals = booking.goals ?? [];
  const ig = buildInstagramUrl(booking.handle);
  const isFirstClass = Number.parseInt(booking.seat_code, 10) <= 2;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(15, 23, 42, 0.34)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
        }}
      />

      <div
        className="glass-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Passenger ${ig.cleanHandle}`}
        style={{
          position: "relative",
          zIndex: 1,
          width: "min(92vw, 360px)",
          borderRadius: 24,
          padding: "20px 18px 18px",
          border: `1.5px solid ${isFirstClass ? "rgba(217, 119, 6, 0.45)" : "rgba(15, 23, 42, 0.14)"}`,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close passenger card"
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            width: 30,
            height: 30,
            borderRadius: 9999,
            border: "none",
            background: "rgba(15, 23, 42, 0.08)",
            color: "#0F172A",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <X size={15} strokeWidth={2.6} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <SideSeatAvatar
            gender={booking.avatar_gender}
            name={booking.name}
            handle={booking.handle}
            size={56}
            ringColor={isFirstClass ? "#D97706" : flight.accent}
          />
          <div style={{ minWidth: 0 }}>
            <div
              className="font-mono-tech"
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                color: isFirstClass ? "#92400E" : flight.accent,
                letterSpacing: "0.06em",
              }}
            >
              {booking.flight_code} • SEAT {booking.seat_code}
              {isFirstClass ? " • FIRST CLASS" : ""}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", lineHeight: 1.2 }}>
              {booking.name || ig.cleanHandle}
            </div>
            <div className="font-mono-tech" style={{ fontSize: 11.5, fontWeight: 700, color: "#334155" }}>
              {ig.cleanHandle}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "9px 12px",
              borderRadius: 12,
              background: "#F1F5F9",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#334155" }}>
              <MapPin size={14} color={flight.accent} strokeWidth={2.4} />
              2027 Destination
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", textAlign: "right" }}>
              {route.labels}
            </span>
          </div>

          {goals.length > 0 && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 12,
                background: "#F1F5F9",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <span className="font-mono-tech" style={{ fontSize: 9, fontWeight: 700, color: "#475569", letterSpacing: "0.06em" }}>
                2027 GOALS
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {goals.map((goal) => (
                  <span
                    key={goal}
                    style={{
                      padding: "3px 8px",
                      borderRadius: 9999,
                      background: "#FEF3C7",
                      border: "1px solid rgba(217, 119, 6, 0.3)",
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "#78350F",
                    }}
                  >
                    {goal}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "9px 12px",
              borderRadius: 12,
              background: "#F1F5F9",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#334155" }}>
              <Sparkles size={14} color="#D97706" strokeWidth={2.4} />
              Vibe
            </span>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: "#0F172A" }}>
              {booking.vibe || "Locked In"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "9px 12px",
              borderRadius: 12,
              background: "#F1F5F9",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#334155" }}>
              <Calendar size={14} color="#475569" strokeWidth={2.4} />
              Booked at
            </span>
            <span className="font-mono-tech" style={{ fontSize: 11.5, fontWeight: 700, color: "#0F172A" }}>
              {formatBookedAt(booking.created_at)}
            </span>
          </div>
        </div>

        {/* Sanitized Direct Instagram Link */}
        <a
          href={ig.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 14,
            textDecoration: "none",
            background: `linear-gradient(135deg, ${flight.accent} 0%, #0369A1 100%)`,
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow: "0 10px 22px -8px rgba(2, 132, 199, 0.45)",
          }}
        >
          <span>Open {ig.cleanHandle} on Instagram</span>
          <ExternalLink size={14} strokeWidth={2.5} />
        </a>
      </div>
    </div>
  );
}
