import type { AvatarGender } from "../types/flight";

interface Portrait3DProps {
  gender: AvatarGender;
  size?: number;
  isFirstClass?: boolean;
  accent?: string;
  uidSuffix?: string;
}

/**
 * High-resolution 3D-shaded Male/Female portrait medallion for the
 * 9:16 Instagram Story Boarding Pass. Exports razor-sharp via html-to-image
 * (pixelRatio: 2) with zero WebGL taint or flat initials box look.
 */
export function Portrait3D({
  gender,
  size = 54,
  isFirstClass = false,
  accent = "#0284C7",
  uidSuffix = "live",
}: Portrait3DProps) {
  const ringGrad = isFirstClass
    ? "linear-gradient(135deg, #FDE68A 0%, #D97706 48%, #78350F 100%)"
    : `linear-gradient(135deg, #7DD3FC 0%, ${accent} 55%, #0F172A 100%)`;

  const uid = `p3d-${gender}-${isFirstClass ? "fc" : "ec"}-${uidSuffix}`;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "9999px",
        padding: 2.5,
        background: ringGrad,
        boxShadow: isFirstClass
          ? "0 8px 18px -6px rgba(180, 83, 9, 0.45)"
          : "0 8px 18px -6px rgba(2, 132, 199, 0.38)",
        flexShrink: 0,
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 120 120"
        fill="none"
        style={{ display: "block", borderRadius: "9999px" }}
      >
        <defs>
          <radialGradient id={`${uid}-bg`} cx="35%" cy="22%" r="78%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor={isFirstClass ? "#FEF3C7" : "#E0F2FE"} />
            <stop offset="100%" stopColor={isFirstClass ? "#FCD34D" : "#93C5FD"} />
          </radialGradient>
          <radialGradient id={`${uid}-skin`} cx="38%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FDE2C8" />
            <stop offset="58%" stopColor="#EBB489" />
            <stop offset="100%" stopColor="#C88255" />
          </radialGradient>
          <linearGradient id={`${uid}-coat`} x1="20" y1="78" x2="100" y2="122" gradientUnits="userSpaceOnUse">
            {isFirstClass ? (
              <>
                <stop stopColor="#1E293B" />
                <stop offset="1" stopColor="#020617" />
              </>
            ) : gender === "male" ? (
              <>
                <stop stopColor="#334155" />
                <stop offset="1" stopColor="#0F172A" />
              </>
            ) : (
              <>
                <stop stopColor="#0284C7" />
                <stop offset="1" stopColor="#0F172A" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`${uid}-hair`} x1="30" y1="16" x2="92" y2="74" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3D2B1F" />
            <stop offset="0.5" stopColor="#1F1610" />
            <stop offset="1" stopColor="#0F0B08" />
          </linearGradient>
          <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="0.4" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Studio backdrop */}
        <circle cx="60" cy="60" r="60" fill={`url(#${uid}-bg)`} />

        {/* Back hair volume for female portrait */}
        {gender === "female" && (
          <path
            d="M28 54C28 28 42 18 60 18C78 18 92 28 92 54V92C92 98 83 102 76 96V64H44V96C37 102 28 98 28 92V54Z"
            fill={`url(#${uid}-hair)`}
          />
        )}

        {/* Tailored jacket shoulders */}
        <path
          d="M16 122C16 94 34 80 60 80C86 80 104 94 104 122"
          fill={`url(#${uid}-coat)`}
        />
        {/* Crisp shirt collar V */}
        <path d="M44 82L60 106L76 82" fill="#F8FAFC" />
        <path d="M44 82L54 102L60 94L66 102L76 82" stroke={isFirstClass ? "#D97706" : "#CBD5E1"} strokeWidth="2.5" fill="none" />

        {/* Sculpted neck with jaw shadow */}
        <rect x="49" y="68" width="22" height="22" rx="11" fill="#D59469" />
        <ellipse cx="60" cy="73" rx="12" ry="6" fill="rgba(120, 53, 15, 0.22)" />

        {/* Ears */}
        <ellipse cx="34" cy="56" rx="5.5" ry="7.5" fill="#DF9E72" />
        <ellipse cx="86" cy="56" rx="5.5" ry="7.5" fill="#C88255" />

        {/* Volumetric 3D head */}
        <ellipse cx="60" cy="53" rx="24.5" ry="27" fill={`url(#${uid}-skin)`} />

        {/* Studio forehead & cheekbone specular highlights */}
        <ellipse cx="51" cy="39" rx="9" ry="4.5" fill="rgba(255,255,255,0.34)" />
        <ellipse cx="45" cy="58" rx="6" ry="3.5" fill="rgba(255,255,255,0.16)" />

        {/* Subtle sculpted nose bridge & shadow */}
        <path d="M59 49V61C59 62.8 61.5 63.2 63 62" stroke="rgba(130, 72, 42, 0.42)" strokeWidth="2.2" strokeLinecap="round" />

        {/* Subtle calm shadow-toned brows & eyes */}
        <path d="M44 48C47 45.5 52 45.5 55 47.5" stroke="#2A1C14" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M65 47.5C68 45.5 73 45.5 76 48" stroke="#2A1C14" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="49.5" cy="53" rx="2.6" ry="2.2" fill="#1E293B" />
        <ellipse cx="70.5" cy="53" rx="2.6" ry="2.2" fill="#1E293B" />
        <circle cx="50.4" cy="52.2" r="0.85" fill="#FFFFFF" />
        <circle cx="71.4" cy="52.2" r="0.85" fill="#FFFFFF" />

        {/* Subtle smile */}
        <path d="M53 67C56.5 69.8 63.5 69.8 67 67" stroke="#9A5B3E" strokeWidth="2.2" strokeLinecap="round" />

        {/* Sculpted front hair sweep */}
        {gender === "male" ? (
          <path
            d="M34 50C34 28 45 18 62 18C77 18 87 28 86 48C82 37 74 32 63 32C51 32 41 37 34 50Z"
            fill={`url(#${uid}-hair)`}
          />
        ) : (
          <path
            d="M34 50C35 28 46 19 60 19C75 19 85 28 86 50C79 37 70 33 58 37C47 33 39 38 34 50Z"
            fill={`url(#${uid}-hair)`}
          />
        )}

        {/* Specular glass rim */}
        <circle cx="60" cy="60" r="58.5" stroke={`url(#${uid}-rim)`} strokeWidth="2.5" />
      </svg>
    </div>
  );
}
