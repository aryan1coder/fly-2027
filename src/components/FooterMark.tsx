import { CREATOR_HANDLE, CREATOR_INSTAGRAM_URL } from "../data/seats";

export function FooterMark() {
  return (
    <footer
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 55,
        background: "rgba(244, 248, 252, 0.94)",
        borderTop: "1px solid rgba(15, 23, 42, 0.12)",
        padding: "8px 16px max(8px, env(safe-area-inset-bottom))",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          fontSize: 10.5,
          fontWeight: 700,
          color: "#0F172A",
          letterSpacing: "-0.01em",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path
            d="M2.5 9.5C6.5 9.5 9.5 11.2 12 14.5C14.5 11.2 17.5 9.5 21.5 9.5C19.5 12.6 16.8 14.8 13.8 16.2L12 19L10.2 16.2C7.2 14.8 4.5 12.6 2.5 9.5Z"
            fill="#0284C7"
          />
        </svg>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          Built by Aryan <span style={{ color: "#475569", fontWeight: 600 }}>(coded instead of studying)</span>
        </span>
      </div>

      <a
        href={CREATOR_INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono-tech"
        style={{
          fontSize: 11.5,
          fontWeight: 700,
          color: "#0284C7",
          textDecoration: "none",
          whiteSpace: "nowrap",
          padding: "2px 8px",
          borderRadius: 9999,
          background: "rgba(2, 132, 199, 0.08)",
          border: "1px solid rgba(2, 132, 199, 0.22)",
        }}
      >
        {CREATOR_HANDLE}
      </a>
    </footer>
  );
}
