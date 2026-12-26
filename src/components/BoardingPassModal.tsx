import { useEffect, useRef, useState } from "react";
import { toBlob, toPng } from "html-to-image";
import {
  CheckCircle2,
  Download,
  Plane,
  RotateCw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AIRLINE_NAME,
  BAGGAGE_RULES,
  CREATOR_HANDLE,
  formatHandle,
  formatRouteSummary,
  getBookingDestinations,
  getFlightConfig,
} from "../data/seats";
import type { CountdownState, SeatBooking } from "../types/flight";
import { Portrait3D } from "./Portrait3D";

interface BoardingPassModalProps {
  booking: SeatBooking;
  countdown: CountdownState;
  onClose: () => void;
}

const EXPORT_FILENAME = "flight-2027-pass.png";
const EXPORT_WIDTH = 540; // × pixelRatio 2 = 1080px
const EXPORT_HEIGHT = 960; // × pixelRatio 2 = 1920px

function InstagramIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function BarcodeSvg({ height = 34 }: { height?: number }) {
  const bars = [
    2, 1, 3, 1, 2, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 2, 3, 1, 1, 2, 1, 3, 2,
    1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2, 1, 2, 1, 3,
  ];
  let x = 0;
  return (
    <svg
      viewBox="0 0 212 36"
      width="100%"
      height={height}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {bars.map((w, idx) => {
        const currentX = x;
        x += w + (idx % 3 === 0 ? 2 : 1.5);
        if (idx % 2 === 1) return null;
        return (
          <rect
            key={idx}
            x={currentX}
            y={0}
            width={w + 0.6}
            height={36}
            rx={0.5}
            fill="#0F172A"
          />
        );
      })}
    </svg>
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}

async function copyCaptionSafely(text: string): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
  } catch {
    // Ignore clipboard errors in restricted WebViews
  }
}

function canShareFilesSafely(file: File): boolean {
  try {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

const STORY_FALLBACK_TOAST =
  "Story PNG downloaded — open Instagram -> + -> Story & pick it";

export function BoardingPassModal({
  booking,
  countdown,
  onClose,
}: BoardingPassModalProps) {
  /** Dedicated isolated 9:16 node used exclusively by html-to-image */
  const exportCardRef = useRef<HTMLDivElement | null>(null);
  const cachedBlobRef = useRef<Blob | null>(null);
  const cachedFileRef = useRef<File | null>(null);
  const inFlightRenderRef = useRef<Promise<{ blob: Blob; file: File }> | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [flipped, setFlipped] = useState(false);
  const [busyAction, setBusyAction] = useState<"download" | "share" | null>(null);
  const [downloadedOnce, setDownloadedOnce] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isCompactLandscape, setIsCompactLandscape] = useState(() =>
    typeof window !== "undefined"
      ? window.innerWidth > window.innerHeight && window.innerHeight < 560
      : false
  );

  useEffect(() => {
    const checkOrient = () => {
      setIsCompactLandscape(
        window.innerWidth > window.innerHeight && window.innerHeight < 560
      );
    };
    window.addEventListener("resize", checkOrient);
    window.addEventListener("orientationchange", checkOrient);
    return () => {
      window.removeEventListener("resize", checkOrient);
      window.removeEventListener("orientationchange", checkOrient);
    };
  }, []);

  const flight = getFlightConfig(booking.flight_code);
  const safeHandle = formatHandle(booking.handle);
  const destList = getBookingDestinations(booking);
  const route = formatRouteSummary(destList);
  const goals = booking.goals ?? [];
  const goalsKey = goals.join("|");
  const seatRow = Number.parseInt(booking.seat_code, 10) || 1;
  const isFirstClass = seatRow <= 2;
  const shareCaption = `Boarded ${booking.flight_code} (${booking.seat_code}) to ${route.codes} • Built by ${CREATOR_HANDLE}`;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (flipped) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 8, y: px * 10 });
  }

  function getOrRenderExportAsset(): Promise<{ blob: Blob; file: File }> {
    if (cachedBlobRef.current && cachedFileRef.current) {
      return Promise.resolve({
        blob: cachedBlobRef.current,
        file: cachedFileRef.current,
      });
    }
    if (inFlightRenderRef.current) return inFlightRenderRef.current;

    const task = (async () => {
      const node = exportCardRef.current;
      if (!node) throw new Error("Export node not mounted");

      if (typeof document !== "undefined" && document.fonts?.ready) {
        await document.fonts.ready;
      }

      const opts = {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#F4F8FC",
        width: EXPORT_WIDTH,
        height: EXPORT_HEIGHT,
        style: {
          transform: "none",
          margin: "0",
        },
      };

      let blob: Blob | null = null;
      try {
        blob = await toBlob(node, opts);
      } catch {
        blob = null;
      }

      if (!blob) {
        const dataUrl = await toPng(node, opts);
        const res = await fetch(dataUrl);
        blob = await res.blob();
      }

      const file = new File([blob], EXPORT_FILENAME, { type: "image/png" });
      cachedBlobRef.current = blob;
      cachedFileRef.current = file;
      return { blob, file };
    })().finally(() => {
      inFlightRenderRef.current = null;
    });

    inFlightRenderRef.current = task;
    return task;
  }

  // Pre-render & cache the 1080×1920 PNG File when the modal opens so
  // Share to Story calls navigator.share synchronously inside the tap gesture.
  useEffect(() => {
    let cancelled = false;
    cachedBlobRef.current = null;
    cachedFileRef.current = null;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      getOrRenderExportAsset().catch(() => {
        // Silent warm-up failure; click handler retries cleanly
      });
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, booking.flight_code, booking.seat_code, safeHandle, route.codes, goalsKey]);

  async function handleDownloadPng() {
    if (busyAction) return;
    setBusyAction("download");
    try {
      const { blob } = await getOrRenderExportAsset();
      triggerBlobDownload(blob, EXPORT_FILENAME);
      setDownloadedOnce(true);
      showToast("9:16 PNG saved to your device");
    } catch (err) {
      console.error("Story export error:", err);
      showToast("Export failed — try screenshot on this browser");
    } finally {
      setBusyAction(null);
    }
  }

  function fallbackDownloadAndToast(blob: Blob) {
    triggerBlobDownload(blob, EXPORT_FILENAME);
    setDownloadedOnce(true);
    void copyCaptionSafely(shareCaption);
    showToast(STORY_FALLBACK_TOAST);
  }

  function handleShareToStory() {
    if (busyAction) return;

    // Fast path: cached PNG ready → invoke navigator.share synchronously (zero async gap!)
    const cachedBlob = cachedBlobRef.current;
    const cachedFile = cachedFileRef.current;
    if (cachedBlob && cachedFile) {
      if (canShareFilesSafely(cachedFile)) {
        setBusyAction("share");
        try {
          navigator
            .share({
              files: [cachedFile],
              title: "FLIGHT 2027 Boarding Pass",
              text: shareCaption,
            })
            .then(() => {
              showToast("Opened share sheet — pick Instagram Story");
            })
            .catch(() => {
              fallbackDownloadAndToast(cachedBlob);
            })
            .finally(() => {
              setBusyAction(null);
            });
          return;
        } catch {
          setBusyAction(null);
          fallbackDownloadAndToast(cachedBlob);
          return;
        }
      }

      fallbackDownloadAndToast(cachedBlob);
      return;
    }

    // Slow path: user tapped before warm-up finished → build PNG then download + try share
    setBusyAction("share");
    getOrRenderExportAsset()
      .then(async ({ blob, file }) => {
        if (canShareFilesSafely(file)) {
          try {
            await navigator.share({
              files: [file],
              title: "FLIGHT 2027 Boarding Pass",
              text: shareCaption,
            });
            showToast("Opened share sheet — pick Instagram Story");
            return;
          } catch {
            // Fall through to auto-download below
          }
        }
        fallbackDownloadAndToast(blob);
      })
      .catch((err) => {
        console.error("Share to Story error:", err);
        showToast("Could not export PNG — please try again");
      })
      .finally(() => {
        setBusyAction(null);
      });
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(15, 23, 42, 0.62)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "12px 12px max(14px, env(safe-area-inset-bottom))",
        gap: 10,
      }}
    >
      {/* DEDICATED OFFSCREEN 1080×1920 (540×960 @ pixelRatio 2) EXPORT NODE
          Zero backdrop-filter, zero preserve-3d, zero Three.js canvas/iframes/buttons. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-9999px",
          top: 0,
          width: EXPORT_WIDTH,
          height: EXPORT_HEIGHT,
          pointerEvents: "none",
          zIndex: -1,
          overflow: "hidden",
        }}
      >
        <div
          ref={exportCardRef}
          style={{
            position: "relative",
            width: EXPORT_WIDTH,
            height: EXPORT_HEIGHT,
            boxSizing: "border-box",
            background:
              "radial-gradient(ellipse 90% 48% at 22% 10%, #FFF8E6 0%, transparent 62%), radial-gradient(ellipse 85% 42% at 86% 88%, #BFDBFE 0%, transparent 66%), linear-gradient(170deg, #F4F8FC 0%, #E4F0FE 48%, #CEE3FA 100%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "56px 38px 50px",
            overflow: "hidden",
            fontFamily: "var(--font-sans)",
          }}
        >
          {/* Decorative soft sunlit cloud arcs (pure solid/gradient CSS, zero filter:blur) */}
          <div
            style={{
              position: "absolute",
              left: -90,
              bottom: 130,
              width: 440,
              height: 190,
              borderRadius: "50%",
              background: "rgba(255, 255, 255, 0.58)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: -110,
              bottom: 90,
              width: 480,
              height: 210,
              borderRadius: "50%",
              background: "rgba(255, 255, 255, 0.52)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 156,
              width: 680,
              height: 360,
              transform: "translateX(-50%) rotate(-4deg)",
              borderRadius: 68,
              background:
                "linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(224,242,254,0.34) 100%)",
              border: "2px solid rgba(255,255,255,0.85)",
              display: "flex",
              justifyContent: "space-around",
              alignItems: "flex-start",
              padding: "36px 56px 0",
            }}
          >
            {[0, 1, 2, 3, 4, 5].map((w) => (
              <div
                key={w}
                style={{
                  width: 46,
                  height: 68,
                  borderRadius: 9999,
                  background: "linear-gradient(180deg, #BFDBFE 0%, #EFF6FF 100%)",
                  border: "4px solid rgba(255,255,255,0.92)",
                  opacity: 0.72,
                }}
              />
            ))}
          </div>

          {/* Top Flight Stamp */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              className="font-mono-tech"
              style={{
                padding: "9px 22px",
                borderRadius: 9999,
                background: "rgba(255, 255, 255, 0.96)",
                border: "1.5px solid rgba(15, 23, 42, 0.12)",
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "0.09em",
                color: "#0F172A",
              }}
            >
              {booking.flight_code} • {AIRLINE_NAME.toUpperCase()} • 2027
            </div>
            <div
              className="font-display"
              style={{
                fontSize: 34,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#0F172A",
                lineHeight: 1.05,
              }}
            >
              FLIGHT 2027
            </div>
          </div>

          {/* Clean Solid Light-Glass Boarding Pass Card */}
          <div
            className="guilloche-pattern"
            style={{
              position: "relative",
              zIndex: 3,
              width: "100%",
              borderRadius: 30,
              background: "#FFFFFF",
              border: isFirstClass
                ? "2.5px solid rgba(217, 119, 6, 0.62)"
                : "2px solid rgba(2, 132, 199, 0.34)",
              boxShadow: "0 26px 56px -18px rgba(15, 23, 42, 0.24)",
              overflow: "hidden",
            }}
          >
            {/* Header Band */}
            <div
              style={{
                padding: "22px 26px 18px",
                background: isFirstClass
                  ? "linear-gradient(135deg, #FEF3C7 0%, #FFFBEB 100%)"
                  : "linear-gradient(135deg, #E0F2FE 0%, #F0F9FF 100%)",
                borderBottom: "1.5px solid rgba(15, 23, 42, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div
                  className="font-mono-tech"
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: "0.09em",
                    color: isFirstClass ? "#92400E" : flight.accent,
                  }}
                >
                  {isFirstClass ? "FIRST CLASS" : "BOARDING PASS"}
                </div>
                <div
                  className="font-display"
                  style={{ fontSize: 25, fontWeight: 800, color: "#0F172A", marginTop: 2 }}
                >
                  {AIRLINE_NAME} • {booking.flight_code}
                </div>
              </div>
              <Plane size={30} color={isFirstClass ? "#D97706" : flight.accent} strokeWidth={2.4} />
            </div>

            {/* Route Row */}
            <div
              style={{
                padding: "24px 26px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 14,
              }}
            >
              <div>
                <div
                  className="font-display"
                  style={{ fontSize: 40, fontWeight: 800, color: "#0F172A", lineHeight: 1 }}
                >
                  2026
                </div>
                <div
                  className="font-mono-tech"
                  style={{ fontSize: 13, fontWeight: 700, color: "#475569", marginTop: 5 }}
                >
                  DEPART
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ flex: 1, borderTop: "2.5px dashed #64748B" }} />
                  <Plane size={20} color={flight.accent} />
                  <span style={{ flex: 1, borderTop: "2.5px dashed #64748B" }} />
                </div>
                <span className="font-mono-tech" style={{ fontSize: 12.5, fontWeight: 700, color: "#475569" }}>
                  {countdown.shortLabel}
                </span>
              </div>

              <div style={{ textAlign: "right" }}>
                <div
                  className="font-display"
                  style={{
                    fontSize: destList.length > 1 ? 26 : 40,
                    fontWeight: 800,
                    color: isFirstClass ? "#B45309" : flight.accent,
                    lineHeight: 1.05,
                  }}
                >
                  {route.codes}
                </div>
                <div
                  className="font-mono-tech"
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#0F172A",
                    marginTop: 5,
                    maxWidth: 185,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {route.labels}
                </div>
              </div>
            </div>

            {/* Passenger Portrait + Handle + Seat Badge */}
            <div
              style={{
                padding: "10px 26px 20px",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <Portrait3D
                gender={booking.avatar_gender}
                size={84}
                isFirstClass={isFirstClass}
                accent={flight.accent}
                uidSuffix="export"
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  className="font-display"
                  style={{
                    fontSize: 25,
                    fontWeight: 800,
                    color: "#0F172A",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {safeHandle}
                </div>
                <div style={{ fontSize: 16.5, fontWeight: 700, color: "#475569", marginTop: 2 }}>
                  {booking.name || "Passenger"}
                </div>
                {booking.vibe && (
                  <div
                    className="font-mono-tech"
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: flight.accent,
                      marginTop: 4,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    VIBE: {booking.vibe}
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: "10px 18px",
                  borderRadius: 16,
                  background: isFirstClass ? "#FEF3C7" : "#E0F2FE",
                  border: `2px solid ${
                    isFirstClass ? "rgba(217,119,6,0.52)" : "rgba(2,132,199,0.4)"
                  }`,
                  textAlign: "center",
                  flexShrink: 0,
                }}
              >
                <div
                  className="font-mono-tech"
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: isFirstClass ? "#92400E" : flight.accent,
                  }}
                >
                  SEAT
                </div>
                <div
                  className="font-display"
                  style={{ fontSize: 29, fontWeight: 800, color: "#0F172A", lineHeight: 1.05 }}
                >
                  {booking.seat_code}
                </div>
              </div>
            </div>

            {/* 2027 Goals Pills */}
            {goals.length > 0 && (
              <div style={{ padding: "0 26px 18px", display: "flex", flexWrap: "wrap", gap: 8 }}>
                {goals.slice(0, 5).map((goal) => (
                  <span
                    key={goal}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 9999,
                      background: "#FEF3C7",
                      border: "1.5px solid rgba(217, 119, 6, 0.35)",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#78350F",
                    }}
                  >
                    {goal}
                  </span>
                ))}
              </div>
            )}

            {/* Metadata Grid */}
            <div
              className="font-mono-tech"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 0.65fr",
                gap: 10,
                padding: "16px 26px",
                background: "#F8FAFC",
                borderTop: "1.5px solid rgba(15, 23, 42, 0.08)",
              }}
            >
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#64748B" }}>FLIGHT</div>
                <div style={{ fontSize: 16.5, fontWeight: 700, color: "#0F172A", marginTop: 2 }}>
                  {booking.flight_code}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#64748B" }}>BOARDING</div>
                <div style={{ fontSize: 16.5, fontWeight: 700, color: "#0F172A", marginTop: 2 }}>
                  JAN 1, 2027
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#64748B" }}>GATE</div>
                <div style={{ fontSize: 16.5, fontWeight: 700, color: flight.accent, marginTop: 2 }}>
                  {flight.gate}
                </div>
              </div>
            </div>

            {/* Perforated Cutout Notches */}
            <div
              style={{
                position: "relative",
                height: 28,
                display: "flex",
                alignItems: "center",
                padding: "0 22px",
                background: "#FFFFFF",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  left: -14,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "#DFEDFC",
                }}
              />
              <div style={{ width: "100%", borderTop: "2.5px dashed rgba(15, 23, 42, 0.28)" }} />
              <span
                style={{
                  position: "absolute",
                  right: -14,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "#DFEDFC",
                }}
              />
            </div>

            {/* Crisp Barcode */}
            <div style={{ padding: "8px 26px 26px", background: "#FFFFFF" }}>
              <BarcodeSvg height={56} />
            </div>
          </div>

          {/* Single Crisp Footer Credit Embedded Inside Story Frame */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              padding: "10px 24px",
              borderRadius: 9999,
              background: "rgba(255, 255, 255, 0.96)",
              border: "1.5px solid rgba(15, 23, 42, 0.14)",
              fontSize: 13.5,
              fontWeight: 800,
              letterSpacing: "0.04em",
              color: "#0F172A",
              textAlign: "center",
            }}
          >
            BUILT &amp; DEVELOPED BY ARYAN • {CREATOR_HANDLE}
          </div>
        </div>
      </div>

      {/* Transient Export / Share Toast */}
      {toast && (
        <div
          data-export-ignore="true"
          role="status"
          style={{
            position: "fixed",
            top: 56,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 120,
            maxWidth: "calc(100vw - 24px)",
            padding: "8px 14px",
            borderRadius: 14,
            background: "rgba(15, 23, 42, 0.94)",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            color: "#FFFFFF",
            fontFamily: "var(--font-sans)",
            fontSize: 12,
            fontWeight: 700,
            textAlign: "center",
            lineHeight: 1.3,
            boxShadow: "0 12px 26px rgba(15, 23, 42, 0.35)",
          }}
        >
          {toast}
        </div>
      )}

      {/* Modal Header */}
      <div
        data-export-ignore="true"
        style={{
          width: "100%",
          maxWidth: 366,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: "#FFFFFF",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <ShieldCheck size={16} color="#FDE68A" />
          <span
            className="font-display"
            style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: "0.03em" }}
          >
            9:16 Story Boarding Pass
          </span>
        </div>

        <button
          data-export-ignore="true"
          type="button"
          onClick={onClose}
          aria-label="Close boarding pass preview"
          style={{
            width: 32,
            height: 32,
            borderRadius: 9999,
            border: "1px solid rgba(255,255,255,0.28)",
            background: "rgba(255,255,255,0.16)",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Top Status / Instruction Bar */}
      <div
        data-export-ignore="true"
        style={{
          width: "100%",
          maxWidth: 366,
          padding: "6px 12px",
          borderRadius: 12,
          background: "rgba(255, 255, 255, 0.14)",
          border: "1px solid rgba(254, 243, 199, 0.36)",
          color: "#FEF3C7",
          fontSize: 11,
          fontWeight: 700,
          textAlign: "center",
          lineHeight: 1.3,
        }}
      >
        Booked! Save your 9:16 pass &amp; attach the link sticker on IG Story.
      </div>

      {/* Non-blocking pill if user's phone stays physically locked in landscape */}
      {isCompactLandscape && (
        <div
          data-export-ignore="true"
          style={{
            width: "100%",
            maxWidth: 366,
            padding: "4px 10px",
            borderRadius: 9999,
            background: "rgba(15, 23, 42, 0.85)",
            border: "1px solid rgba(253, 224, 71, 0.45)",
            color: "#FEF08A",
            fontSize: 10.5,
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          Tip: flip phone to portrait for 9:16 Story export
        </div>
      )}

      {/* Interactive Live Preview Stage (NOT captured by html-to-image) */}
      <div
        style={{
          width: "100%",
          maxWidth: 348,
          display: "flex",
          justifyContent: "center",
          flex: 1,
          minHeight: 0,
          alignItems: "center",
        }}
      >
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setTilt({ x: 0, y: 0 })}
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "9 / 16",
            maxHeight: "70dvh",
            borderRadius: 24,
            overflow: "hidden",
            background: "linear-gradient(168deg, #F4F8FC 0%, #DFEDFD 48%, #CBE2FA 100%)",
            boxShadow: "0 28px 70px -18px rgba(15, 23, 42, 0.5)",
            border: "1px solid rgba(255,255,255,0.8)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "18px 16px",
          }}
        >
          {/* Decorative blurred cabin backdrop for live interactive preview */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: -24,
              background:
                "radial-gradient(ellipse 75% 45% at 25% 14%, rgba(255, 245, 224, 0.92), transparent 70%), linear-gradient(180deg, #F4F8FC 0%, #DCEBFF 100%)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 600,
                height: 290,
                transform: "translate(-50%, -46%) scale(1.18) rotate(-4deg)",
                borderRadius: 48,
                background:
                  "linear-gradient(180deg, #FFFFFF 0%, #EEF5FC 16%, #E4EFFA 78%, #C6D6E8 100%)",
                borderTop: "4px solid #FFFFFF",
                borderBottom: `6px solid ${flight.accent}`,
                filter: "blur(5px)",
                opacity: 0.78,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                padding: "24px 36px 22px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-around" }}>
                {[0, 1, 2, 3, 4, 5].map((w) => (
                  <div
                    key={w}
                    style={{
                      width: 34,
                      height: 48,
                      borderRadius: 9999,
                      background: "linear-gradient(180deg, #93C5FD 0%, #E0F2FE 100%)",
                      border: "4px solid #FFFFFF",
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-around",
                  alignItems: "flex-end",
                  gap: 14,
                }}
              >
                {[seatRow - 1, seatRow, seatRow + 1].map((r) => {
                  const target = r === seatRow;
                  return (
                    <div
                      key={r}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 16px",
                        borderRadius: 18,
                        background: target
                          ? isFirstClass
                            ? "rgba(254, 243, 199, 0.9)"
                            : "rgba(224, 242, 254, 0.9)"
                          : "rgba(255,255,255,0.45)",
                        border: target
                          ? `3px solid ${isFirstClass ? "#D97706" : flight.accent}`
                          : "1.5px solid rgba(148,163,184,0.28)",
                      }}
                    >
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: "9999px",
                          background: target
                            ? isFirstClass
                              ? "#F59E0B"
                              : flight.accent
                            : "#CBD5E1",
                        }}
                      />
                      <div
                        style={{
                          width: 64,
                          height: 22,
                          borderRadius: 8,
                          background: target
                            ? isFirstClass
                              ? "#FDE68A"
                              : "#BAE6FD"
                            : "#E2E8F0",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{ height: 6, borderRadius: 9999, background: flight.accent, opacity: 0.6 }}
              />
            </div>
          </div>

          {/* Top Flight Stamp */}
          <div
            className="font-mono-tech"
            style={{
              position: "relative",
              zIndex: 2,
              marginBottom: 10,
              padding: "4px 12px",
              borderRadius: 9999,
              background: "rgba(255, 255, 255, 0.9)",
              border: "1px solid rgba(255, 255, 255, 1)",
              fontSize: 9.5,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "#0F172A",
            }}
          >
            {booking.flight_code} • {AIRLINE_NAME.toUpperCase()} • 2027
          </div>

          {/* Tiltable 3D Flip Boarding Pass */}
          <div
            className="perspective-1200"
            style={{
              position: "relative",
              zIndex: 3,
              width: "100%",
              maxWidth: 300,
              transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
              transition:
                tilt.x === 0 && tilt.y === 0
                  ? "transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)"
                  : "transform 0.08s linear",
            }}
          >
            <div
              className="preserve-3d"
              style={{
                position: "relative",
                width: "100%",
                transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                transition: "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* FRONT FACE */}
              <div
                className="backface-hidden guilloche-pattern"
                style={{
                  borderRadius: 20,
                  background: "rgba(255, 255, 255, 0.96)",
                  border: isFirstClass
                    ? "1.5px solid rgba(217, 119, 6, 0.5)"
                    : "1.5px solid rgba(255, 255, 255, 1)",
                  boxShadow: "0 22px 44px -14px rgba(15, 23, 42, 0.28)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    padding: "12px 15px 10px",
                    background: isFirstClass
                      ? "linear-gradient(135deg, #FEF3C7 0%, #FFFBEB 100%)"
                      : "linear-gradient(135deg, #E0F2FE 0%, #F0F9FF 100%)",
                    borderBottom: "1px solid rgba(15, 23, 42, 0.08)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div
                      className="font-mono-tech"
                      style={{
                        fontSize: 9,
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        color: isFirstClass ? "#92400E" : flight.accent,
                      }}
                    >
                      {isFirstClass ? "FIRST CLASS" : "BOARDING PASS"}
                    </div>
                    <div
                      className="font-display"
                      style={{ fontSize: 15, fontWeight: 700, color: "#0F172A" }}
                    >
                      {AIRLINE_NAME} • {booking.flight_code}
                    </div>
                  </div>
                  <Plane
                    size={19}
                    color={isFirstClass ? "#D97706" : flight.accent}
                    strokeWidth={2.4}
                  />
                </div>

                <div
                  style={{
                    padding: "12px 15px 8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div>
                    <div
                      className="font-display"
                      style={{ fontSize: 22, fontWeight: 800, color: "#0F172A", lineHeight: 1.05 }}
                    >
                      2026
                    </div>
                    <div className="font-mono-tech" style={{ fontSize: 8.5, color: "#475569" }}>
                      DEPART
                    </div>
                  </div>

                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ flex: 1, borderTop: "1.5px dashed #64748B" }} />
                      <Plane size={13} color={flight.accent} />
                      <span style={{ flex: 1, borderTop: "1.5px dashed #64748B" }} />
                    </div>
                    <span className="font-mono-tech" style={{ fontSize: 8, color: "#475569" }}>
                      {countdown.shortLabel}
                    </span>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div
                      className="font-display"
                      style={{
                        fontSize: destList.length > 1 ? 16 : 22,
                        fontWeight: 800,
                        color: isFirstClass ? "#B45309" : flight.accent,
                        lineHeight: 1.08,
                      }}
                    >
                      {route.codes}
                    </div>
                    <div
                      className="font-mono-tech"
                      style={{
                        fontSize: 8.5,
                        color: "#0F172A",
                        maxWidth: 118,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {route.labels}
                    </div>
                  </div>
                </div>

                <div
                  style={{ padding: "6px 15px 10px", display: "flex", alignItems: "center", gap: 10 }}
                >
                  <Portrait3D
                    gender={booking.avatar_gender}
                    size={54}
                    isFirstClass={isFirstClass}
                    accent={flight.accent}
                    uidSuffix="preview"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      className="font-display"
                      style={{
                        fontSize: 15,
                        fontWeight: 800,
                        color: "#0F172A",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {safeHandle}
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>
                      {booking.name || "Passenger"}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "5px 10px",
                      borderRadius: 11,
                      background: isFirstClass ? "#FEF3C7" : flight.accentSoft,
                      border: `1.5px solid ${
                        isFirstClass ? "rgba(217,119,6,0.45)" : "rgba(2,132,199,0.35)"
                      }`,
                      textAlign: "center",
                    }}
                  >
                    <div
                      className="font-mono-tech"
                      style={{ fontSize: 7.5, color: isFirstClass ? "#92400E" : flight.accent }}
                    >
                      SEAT
                    </div>
                    <div
                      className="font-display"
                      style={{ fontSize: 17, fontWeight: 800, color: "#0F172A", lineHeight: 1.05 }}
                    >
                      {booking.seat_code}
                    </div>
                  </div>
                </div>

                {goals.length > 0 && (
                  <div style={{ padding: "0 15px 10px", display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {goals.slice(0, 5).map((goal) => (
                      <span
                        key={goal}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 9999,
                          background: "#FEF3C7",
                          border: "1px solid rgba(217, 119, 6, 0.32)",
                          fontSize: 9.5,
                          fontWeight: 700,
                          color: "#78350F",
                        }}
                      >
                        {goal}
                      </span>
                    ))}
                  </div>
                )}

                <div
                  className="font-mono-tech"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 0.7fr",
                    gap: 6,
                    padding: "8px 15px",
                    background: "#F8FAFC",
                    borderTop: "1px solid rgba(15, 23, 42, 0.08)",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 7.5, color: "#64748B" }}>FLIGHT</div>
                    <div style={{ fontSize: 10.5, color: "#0F172A" }}>{booking.flight_code}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 7.5, color: "#64748B" }}>BOARDING</div>
                    <div style={{ fontSize: 10.5, color: "#0F172A" }}>JAN 1, 2027</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 7.5, color: "#64748B" }}>GATE</div>
                    <div style={{ fontSize: 10.5, color: flight.accent }}>{flight.gate}</div>
                  </div>
                </div>

                <div
                  className="ticket-notch-row"
                  style={{ height: 18, display: "flex", alignItems: "center", padding: "0 14px" }}
                >
                  <div style={{ width: "100%", borderTop: "1.5px dashed rgba(15, 23, 42, 0.32)" }} />
                </div>

                <div style={{ padding: "4px 15px 14px" }}>
                  <BarcodeSvg />
                </div>
              </div>

              {/* BACK FACE: Funny 2027 Baggage Rules */}
              <div
                className="backface-hidden rotate-y-180 guilloche-pattern"
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 20,
                  background: "rgba(255, 255, 255, 0.97)",
                  border: "1.5px solid rgba(2, 132, 199, 0.35)",
                  boxShadow: "0 22px 44px -14px rgba(15, 23, 42, 0.28)",
                  padding: "16px 15px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div>
                  <div
                    className="font-mono-tech"
                    style={{ fontSize: 9, color: flight.accent, letterSpacing: "0.08em" }}
                  >
                    {booking.flight_code} • CABIN ADVISORY
                  </div>
                  <div
                    className="font-display"
                    style={{ fontSize: 17, fontWeight: 800, color: "#0F172A" }}
                  >
                    2027 Baggage Rules
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 7, overflowY: "auto" }}>
                  {BAGGAGE_RULES.map((item) => (
                    <div
                      key={item.title}
                      style={{
                        padding: "7px 9px",
                        borderRadius: 10,
                        background: "#F1F5F9",
                        border: "1px solid rgba(15, 23, 42, 0.08)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: 11, fontWeight: 700, color: "#0F172A" }}>
                          {item.title}
                        </span>
                        <span className="font-mono-tech" style={{ fontSize: 7.5, color: "#B45309" }}>
                          {item.tag}
                        </span>
                      </div>
                      <div
                        style={{ fontSize: 10, fontWeight: 600, color: "#334155", lineHeight: 1.3 }}
                      >
                        {item.rule}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              position: "relative",
              zIndex: 2,
              marginTop: 12,
              padding: "5px 14px",
              borderRadius: 9999,
              background: "rgba(255, 255, 255, 0.94)",
              border: "1px solid rgba(15, 23, 42, 0.14)",
              fontSize: 9.5,
              fontWeight: 700,
              letterSpacing: "0.04em",
              color: "#0F172A",
              textAlign: "center",
            }}
          >
            BUILT &amp; DEVELOPED BY ARYAN • {CREATOR_HANDLE}
          </div>
        </div>
      </div>

      {/* 3 Crisp Action Buttons (whitespace-nowrap, shrink-0, zero overlap) */}
      <div
        data-export-ignore="true"
        style={{
          width: "100%",
          maxWidth: 366,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
        }}
      >
        <button
          data-export-ignore="true"
          type="button"
          onClick={handleShareToStory}
          disabled={busyAction !== null}
          style={{
            flex: "1 1 auto",
            minWidth: 0,
            padding: "11px 10px",
            borderRadius: 13,
            border: "none",
            background:
              "linear-gradient(135deg, #E1306C 0%, #C13584 52%, #F77737 100%)",
            color: "#FFFFFF",
            fontSize: 11.5,
            fontWeight: 800,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            whiteSpace: "nowrap",
            flexShrink: 0,
            cursor: busyAction ? "wait" : "pointer",
            boxShadow: "0 10px 22px -8px rgba(225, 48, 108, 0.52)",
          }}
        >
          <InstagramIcon size={14} />
          <span>{busyAction === "share" ? "Sharing..." : "Share to Story"}</span>
        </button>

        <button
          data-export-ignore="true"
          type="button"
          onClick={handleDownloadPng}
          disabled={busyAction !== null}
          style={{
            flex: "1 1 auto",
            minWidth: 0,
            padding: "11px 10px",
            borderRadius: 13,
            border: "none",
            background: downloadedOnce
              ? "linear-gradient(135deg, #059669 0%, #047857 100%)"
              : `linear-gradient(135deg, ${flight.accent} 0%, #0369A1 100%)`,
            color: "#FFFFFF",
            fontSize: 11.5,
            fontWeight: 800,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            whiteSpace: "nowrap",
            flexShrink: 0,
            cursor: busyAction ? "wait" : "pointer",
            boxShadow: "0 10px 22px -8px rgba(2, 132, 199, 0.55)",
          }}
        >
          {downloadedOnce ? (
            <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
          ) : (
            <Download size={14} style={{ flexShrink: 0 }} />
          )}
          <span>{busyAction === "download" ? "Saving..." : "Download PNG"}</span>
        </button>

        <button
          data-export-ignore="true"
          type="button"
          onClick={() => setFlipped((prev) => !prev)}
          style={{
            flex: "0 0 auto",
            padding: "11px 11px",
            borderRadius: 13,
            border: "1px solid rgba(255, 255, 255, 0.36)",
            background: "rgba(255, 255, 255, 0.16)",
            color: "#FFFFFF",
            fontSize: 11.5,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            whiteSpace: "nowrap",
            flexShrink: 0,
            cursor: "pointer",
          }}
        >
          <RotateCw size={13} style={{ flexShrink: 0 }} />
          <span>{flipped ? "Show Pass" : "Flip Pass"}</span>
        </button>
      </div>

      {/* 1-Line IG Story Link Sticker Micro-Hint */}
      <div
        data-export-ignore="true"
        style={{
          fontSize: 10.5,
          fontWeight: 600,
          color: "rgba(255, 255, 255, 0.82)",
          textAlign: "center",
          lineHeight: 1.25,
        }}
      >
        Tip: paste your Vercel link sticker above the footer
      </div>
    </div>
  );
}
