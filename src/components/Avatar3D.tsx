import type { AvatarGender } from "../types/flight";

interface Avatar3DProps {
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
 * Architectural glass-medallion passenger badge.
 * Replaces sticker-like cartoon avatars with brushed metallic / pearl tones,
 * specular rim lighting, and crisp Plus Jakarta Sans monogram typography.
 */
export function Avatar3D({
  gender,
  name,
  handle,
  size = 42,
  ringColor,
  isPilot = false,
}: Avatar3DProps) {
  const initials = isPilot ? "AS" : getInitials(handle, name);

  const surface = isPilot
    ? "linear-gradient(145deg, #1E293B 0%, #0F172A 68%, #334155 100%)"
    : gender === "male"
    ? "linear-gradient(145deg, #0F172A 0%, #1E3A5F 58%, #0284C7 100%)"
    : "linear-gradient(145deg, #4338CA 0%, #3730A3 55%, #0F172A 100%)";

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
          ? "linear-gradient(135deg, #FCD34D 0%, #D97706 50%, #78350F 100%)"
          : `linear-gradient(135deg, ${ring} 0%, rgba(255,255,255,0.95) 58%, ${ring} 100%)`,
        boxShadow: isPilot
          ? "0 6px 16px -4px rgba(180, 83, 9, 0.45), 0 2px 6px rgba(15, 23, 42, 0.2)"
          : "0 5px 12px -4px rgba(15, 23, 42, 0.28)",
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
        {/* Top specular glass reflection arc */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "-18%",
            left: "-10%",
            right: "-10%",
            height: "60%",
            borderRadius: "9999px",
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 100%)",
            pointerEvents: "none",
          }}
        />
        {/* Crisp monogram / pilot chevron */}
        <span
          style={{
            position: "relative",
            zIndex: 1,
            fontSize: Math.max(9, Math.round(size * 0.36)),
            fontWeight: 800,
            letterSpacing: "0.02em",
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
