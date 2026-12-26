import type { AvatarGender } from "../types/flight";

interface SideSeatAvatarProps {
  gender: AvatarGender;
  name?: string;
  handle?: string;
  size?: number;
  ringColor?: string;
  isPilot?: boolean;
  accessory?: string;
}

function getInitials(handle?: string, name?: string): string {
  const source = (name || handle || "").replace(/^@/, "").trim();
  if (!source) return "AX";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Sleek 3D-shaded architectural glass-medallion / sculptural bust emblem
 * for the side-profile aircraft cabin. Zero comic outlines.
 */
export function SideSeatAvatar({
  gender,
  name,
  handle,
  size = 40,
  ringColor,
  isPilot = false,
}: SideSeatAvatarProps) {
  const initials = isPilot ? "AS" : getInitials(handle, name);

  const surface = isPilot
    ? "linear-gradient(145deg, #1E293B 0%, #0F172A 65%, #334155 100%)"
    : gender === "male"
    ? "linear-gradient(145deg, #0F172A 0%, #1E3A5F 55%, #0284C7 100%)"
    : "linear-gradient(145deg, #3730A3 0%, #4F46E5 50%, #0F172A 100%)";

  const ring = ringColor ?? (isPilot ? "#D97706" : gender === "male" ? "#0284C7" : "#4F46E5");

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: "9999px",
        padding: 2,
        background: isPilot
          ? "linear-gradient(135deg, #FDE68A 0%, #D97706 48%, #78350F 100%)"
          : `linear-gradient(135deg, ${ring} 0%, #FFFFFF 55%, ${ring} 100%)`,
        boxShadow: isPilot
          ? "0 8px 18px -4px rgba(180, 83, 9, 0.5), 0 2px 5px rgba(15, 23, 42, 0.25)"
          : "0 6px 14px -4px rgba(15, 23, 42, 0.3)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: "9999px",
          background: surface,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Subtle sculptural bust silhouette behind monogram */}
        <svg
          viewBox="0 0 40 40"
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, opacity: 0.2 }}
        >
          <circle cx="20" cy="14" r="6.5" fill="#FFFFFF" />
          <path d="M8 38C8 29 13 24 20 24C27 24 32 29 32 38" fill="#FFFFFF" />
        </svg>

        {/* Top specular glass glint */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "-18%",
            left: "-12%",
            right: "-12%",
            height: "58%",
            borderRadius: "9999px",
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0) 100%)",
          }}
        />

        {/* Crisp initials */}
        <span
          style={{
            position: "relative",
            zIndex: 1,
            fontSize: Math.max(9.5, Math.round(size * 0.34)),
            fontWeight: 800,
            letterSpacing: "0.03em",
            color: isPilot ? "#FDE68A" : "#FFFFFF",
            lineHeight: 1,
          }}
        >
          {initials}
        </span>
      </div>
    </div>
  );
}
