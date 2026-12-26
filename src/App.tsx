import { useEffect, useMemo, useRef, useState } from "react";
import { ArrivalOverlay } from "./components/ArrivalOverlay";
import { BoardingPassModal } from "./components/BoardingPassModal";
import { BookingSheet } from "./components/BookingSheet";
import { FooterMark } from "./components/FooterMark";
import {
  PassengerCardModal,
  PilotCardModal,
} from "./components/PassengerInspectorModal";
import { PartyPopperBurst } from "./components/PartyPopperBurst";
import { RotatePhoneOverlay } from "./components/RotatePhoneOverlay";
import { ThreeFlightScene } from "./components/ThreeFlightScene";
import { TopHeader } from "./components/TopHeader";
import {
  CABIN_SEATS,
  SEATS_PER_FLIGHT,
  countPassengerSeats,
  ensureCaptainSeats,
  formatHandle,
  isCaptainSeat,
  makeBookingKey,
  normalizeHandle,
  normalizeSeatRow,
  toSeatGender,
} from "./data/seats";
import { getCountdownTo2027 } from "./lib/countdown";
import {
  getBookingsSignature,
  getFlightsSignature,
  getOrCreateDeviceHash,
  loadDeviceBooking,
  loadLocalBookings,
  saveDeviceBooking,
  saveLocalBookings,
} from "./lib/storage";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import type {
  AvatarGender,
  CabinSeat,
  FlightCode,
  FlightRecord,
  SeatBooking,
  VibeTag,
} from "./types/flight";

function mergeBookings(incoming: Partial<SeatBooking>[], base: SeatBooking[] = []): SeatBooking[] {
  const map = new Map<string, SeatBooking>();
  for (const b of base) {
    const normalized = normalizeSeatRow(b);
    if (!normalized || isCaptainSeat(normalized)) continue;
    map.set(makeBookingKey(normalized.flight_code, normalized.seat_code), normalized);
  }
  for (const raw of incoming) {
    const normalized = normalizeSeatRow(raw);
    if (!normalized || isCaptainSeat(normalized)) continue;
    map.set(makeBookingKey(normalized.flight_code, normalized.seat_code), normalized);
  }
  return ensureCaptainSeats(Array.from(map.values()));
}

function findFirstEmptySeat(
  flightCode: FlightCode,
  allBookings: SeatBooking[]
): CabinSeat | null {
  const taken = new Set(
    allBookings
      .filter((b) => b.flight_code === flightCode && !isCaptainSeat(b))
      .map((b) => b.seat_code.toUpperCase())
  );
  return (
    CABIN_SEATS.find((s) => s.code === "2B" && !taken.has("2B")) ??
    CABIN_SEATS.find((s) => !taken.has(s.code)) ??
    null
  );
}

export function App() {
  const [countdown, setCountdown] = useState(() => getCountdownTo2027());
  const [flightsMeta, setFlightsMeta] = useState<Map<FlightCode, FlightRecord>>(
    () => new Map()
  );
  const [bookings, setBookings] = useState<SeatBooking[]>(() => loadLocalBookings());
  const [myBooking, setMyBooking] = useState<SeatBooking | null>(() => loadDeviceBooking());
  const [mode, setMode] = useState<"hangar" | "cabin">("hangar");
  const [activeFlight, setActiveFlight] = useState<FlightCode>(
    () => loadDeviceBooking()?.flight_code ?? "AX-2027A"
  );
  const [selectedSeat, setSelectedSeat] = useState<CabinSeat | null>(() =>
    findFirstEmptySeat(
      loadDeviceBooking()?.flight_code ?? "AX-2027A",
      loadLocalBookings()
    )
  );
  const [inspectedBooking, setInspectedBooking] = useState<SeatBooking | null>(null);
  const [showPilotCard, setShowPilotCard] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showBoardingPass, setShowBoardingPass] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [arrivalDismissed, setArrivalDismissed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRealtime, setIsRealtime] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const activeFlightRef = useRef<FlightCode>(activeFlight);
  const inFlightSyncRef = useRef(false);
  activeFlightRef.current = activeFlight;

  function showNotice(message: string) {
    setBookingNotice(message);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setBookingNotice(null), 4200);
  }

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const isFlightCUnlocked = useMemo(() => {
    const capA = flightsMeta.get("AX-2027A")?.capacity ?? SEATS_PER_FLIGHT;
    const capB = flightsMeta.get("AX-2027B")?.capacity ?? SEATS_PER_FLIGHT;
    const threshold = Number(flightsMeta.get("AX-2027C")?.unlock_threshold ?? 0.85);
    const abBooked =
      countPassengerSeats(bookings, "AX-2027A") +
      countPassengerSeats(bookings, "AX-2027B");
    return abBooked / (capA + capB) >= threshold;
  }, [bookings, flightsMeta]);

  const activeCapacity = flightsMeta.get(activeFlight)?.capacity ?? SEATS_PER_FLIGHT;
  const isActiveFlightFull = useMemo(
    () => countPassengerSeats(bookings, activeFlight) >= activeCapacity,
    [bookings, activeFlight, activeCapacity]
  );

  const isNewYear2027 = countdown.isLive;
  const showArrivalOverlay = isNewYear2027 && !arrivalDismissed;

  const isModalOpen =
    sheetOpen ||
    showBoardingPass ||
    showPilotCard ||
    Boolean(inspectedBooking) ||
    showArrivalOverlay;

  // Live countdown ticker
  useEffect(() => {
    const interval = window.setInterval(() => {
      setCountdown(getCountdownTo2027());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Hydrate flights & seats from Supabase first, subscribe to postgres_changes,
  // AND run a silent 5-second polling sync that pauses when the tab is hidden.
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;
    let active = true;

    async function syncFromSupabase(fullFleet = false) {
      if (inFlightSyncRef.current) return;
      if (!fullFleet && typeof document !== "undefined" && document.hidden) return;
      inFlightSyncRef.current = true;

      try {
        const targetFlight = activeFlightRef.current;
        const seatsQuery = fullFleet
          ? supabase!.from("seats").select("*").order("created_at", { ascending: true })
          : supabase!
              .from("seats")
              .select("*")
              .eq("flight_code", targetFlight)
              .order("created_at", { ascending: true });

        const [flightsRes, seatsRes] = await Promise.all([
          supabase!.from("flights").select("*"),
          seatsQuery,
        ]);

        if (!active) return;

        if (!flightsRes.error && Array.isArray(flightsRes.data)) {
          const nextMeta = new Map<FlightCode, FlightRecord>();
          for (const row of flightsRes.data as FlightRecord[]) {
            nextMeta.set(row.flight_code, row);
          }
          const nextSig = getFlightsSignature(nextMeta);
          setFlightsMeta((prev) =>
            getFlightsSignature(prev) === nextSig ? prev : nextMeta
          );
        }

        if (!seatsRes.error && Array.isArray(seatsRes.data)) {
          const remoteRows = seatsRes.data as Partial<SeatBooking>[];
          let didSyncDevice = false;

          setBookings((prev) => {
            const preservedOtherFlights = fullFleet
              ? []
              : prev.filter(
                  (b) => !isCaptainSeat(b) && b.flight_code !== targetFlight
                );
            const merged = mergeBookings(remoteRows, preservedOtherFlights);
            if (getBookingsSignature(prev) === getBookingsSignature(merged)) {
              return prev;
            }
            saveLocalBookings(merged);
            didSyncDevice = true;
            return merged;
          });

          setLastSyncedAt(Date.now());

          // Reconcile device booking on initial hydrate or whenever remote seats changed
          if (fullFleet || didSyncDevice) {
            const deviceHash = await getOrCreateDeviceHash();
            if (!active) return;
            const normalizedRemote = remoteRows
              .map((r) => normalizeSeatRow(r))
              .filter((b): b is SeatBooking => b !== null && !isCaptainSeat(b));
            const remoteMine = normalizedRemote.find(
              (b) => b.device_hash && b.device_hash === deviceHash
            );
            if (remoteMine) {
              setMyBooking(remoteMine);
              saveDeviceBooking(remoteMine);
            }
          }
        }
      } finally {
        inFlightSyncRef.current = false;
      }
    }

    void syncFromSupabase(true);

    // Silent 5s polling fallback (pauses when tab is hidden, skips overlapping requests)
    const pollInterval = window.setInterval(() => {
      if (document.hidden) return;
      void syncFromSupabase(false);
    }, 5000);

    function handleVisibilityChange() {
      if (!document.hidden) {
        void syncFromSupabase(true);
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const channel = supabase
      .channel("ax2027-threejs-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "seats" },
        (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
            const incoming = normalizeSeatRow(payload.new as Partial<SeatBooking>);
            if (!incoming || isCaptainSeat(incoming)) return;
            setBookings((prev) => {
              const updated = mergeBookings([incoming], prev);
              if (getBookingsSignature(prev) === getBookingsSignature(updated)) {
                return prev;
              }
              saveLocalBookings(updated);
              return updated;
            });
            setLastSyncedAt(Date.now());
          } else if (payload.eventType === "DELETE" && payload.old) {
            const oldRow = payload.old as Partial<SeatBooking>;
            const seatCode = (oldRow.seat_code ?? "").trim().toUpperCase();
            if (!seatCode || seatCode === "00") return;
            const removedKey = makeBookingKey(
              (oldRow.flight_code as FlightCode) ?? "AX-2027A",
              seatCode
            );
            setBookings((prev) => {
              const filtered = prev.filter(
                (b) =>
                  isCaptainSeat(b) ||
                  makeBookingKey(b.flight_code, b.seat_code) !== removedKey
              );
              const updated = ensureCaptainSeats(filtered);
              if (getBookingsSignature(prev) === getBookingsSignature(updated)) {
                return prev;
              }
              saveLocalBookings(updated);
              return updated;
            });
            setLastSyncedAt(Date.now());
          }
        }
      )
      .subscribe((status) => {
        if (active) setIsRealtime(status === "SUBSCRIBED");
      });

    return () => {
      active = false;
      window.clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      supabase!.removeChannel(channel);
    };
  }, []);

  function handleEnterPlane(code: FlightCode) {
    // Auto-fullscreen (safely guarded for iOS Safari / unsupported browsers)
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && typeof el.requestFullscreen === "function") {
        void el.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen denial
    }

    setActiveFlight(code);
    setInspectedBooking(null);
    setShowPilotCard(false);
    setSelectedSeat(findFirstEmptySeat(code, bookings));
    setSheetOpen(false);
    setMode("cabin");
  }

  function handleBackToFleet() {
    // Exit fullscreen smoothly when returning to Hangar
    try {
      if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen exit errors
    }

    setSheetOpen(false);
    setInspectedBooking(null);
    setShowPilotCard(false);
    setMode("hangar");
  }

  function handleSelectSeat(seat: CabinSeat, booking: SeatBooking | null) {
    if (seat.code.trim().toUpperCase() === "00") {
      setInspectedBooking(null);
      setShowPilotCard(true);
      return;
    }
    if (booking) {
      if (isCaptainSeat(booking)) {
        setInspectedBooking(null);
        setShowPilotCard(true);
        return;
      }
      setShowPilotCard(false);
      setInspectedBooking(booking);
      return;
    }
    setInspectedBooking(null);
    setSelectedSeat(seat);
    if (!myBooking) {
      setSheetOpen(true);
    }
  }

  async function handleConfirmBooking(payload: {
    name: string;
    handle: string;
    avatar_gender: AvatarGender;
    destinations: string[];
    goals: string[];
    vibe: VibeTag;
  }) {
    if (!selectedSeat || myBooking || isActiveFlightFull) return;
    if (selectedSeat.code.trim().toUpperCase() === "00") {
      setSheetOpen(false);
      setShowPilotCard(true);
      return;
    }

    setIsSubmitting(true);
    const deviceHash = await getOrCreateDeviceHash();
    const primaryDest = payload.destinations[0] ?? "Tokyo";
    const genderCode = toSeatGender(payload.avatar_gender);
    const normalizedHandle = normalizeHandle(payload.handle);
    const safeHandle = formatHandle(normalizedHandle);
    const newBooking: SeatBooking = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `local-${Date.now()}`,
      flight_code: activeFlight,
      seat_code: selectedSeat.code.trim().toUpperCase(),
      name: normalizeHandle(payload.name) || normalizedHandle || "traveler27",
      handle: safeHandle,
      gender: genderCode,
      avatar_gender: payload.avatar_gender,
      destination: primaryDest,
      destinations: payload.destinations.slice(0, 3),
      goals: payload.goals.slice(0, 5),
      vibe: payload.vibe,
      is_captain: false,
      device_hash: deviceHash,
      created_at: new Date().toISOString(),
    };

    try {
      if (supabase && isSupabaseConfigured) {
        const insertRes = await supabase
          .from("seats")
          .insert({
            flight_code: newBooking.flight_code,
            seat_code: newBooking.seat_code,
            name: newBooking.name,
            handle: newBooking.handle,
            gender: newBooking.gender,
            avatar_gender: newBooking.avatar_gender,
            destination: newBooking.destination,
            destinations: newBooking.destinations,
            goals: newBooking.goals,
            vibe: newBooking.vibe,
            is_captain: false,
            device_hash: deviceHash,
          })
          .select()
          .single();

        if (insertRes.error) {
          // Unique violation: either (flight_code, seat_code) or device_hash already exists
          if (insertRes.error.code === "23505") {
            const msg = insertRes.error.message.toLowerCase();
            if (msg.includes("device")) {
              showNotice("You already claimed a seat on this device. 1 seat per device!");
            } else {
              showNotice("Someone just grabbed that seat! Pick another empty seat.");
            }
            const refresh = await supabase
              .from("seats")
              .select("*")
              .order("created_at", { ascending: true });
            if (!refresh.error && Array.isArray(refresh.data)) {
              const refreshed = mergeBookings(refresh.data as Partial<SeatBooking>[], []);
              setBookings(refreshed);
              saveLocalBookings(refreshed);
              setSelectedSeat(findFirstEmptySeat(activeFlight, refreshed));
            }
            setSheetOpen(false);
            return;
          }

          // Fallback notice if schema/network is temporarily unavailable
          showNotice("Saved locally (cloud sync unavailable right now).");
        } else if (insertRes.data) {
          const saved =
            normalizeSeatRow({
              ...(insertRes.data as Partial<SeatBooking>),
              destinations: newBooking.destinations,
              goals: newBooking.goals,
            }) ?? newBooking;

          setBookings((prev) => {
            const updated = mergeBookings([saved], prev);
            saveLocalBookings(updated);
            return updated;
          });
          await exitLandscapeForPass();
          setMyBooking(saved);
          saveDeviceBooking(saved);
          setSheetOpen(false);
          setShowBoardingPass(true);
          setShowConfetti(true);
          showNotice("Seat locked! Welcome aboard 2027.");
          return;
        }
      }

      // Local-only mode (no env keys configured) or non-conflict fallback
      setBookings((prev) => {
        const updated = mergeBookings([newBooking], prev);
        saveLocalBookings(updated);
        return updated;
      });
      await exitLandscapeForPass();
      setMyBooking(newBooking);
      saveDeviceBooking(newBooking);
      setSheetOpen(false);
      setShowBoardingPass(true);
      setShowConfetti(true);
      showNotice("Seat locked! Welcome aboard 2027.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function exitLandscapeForPass() {
    try {
      const orient = screen.orientation as unknown as { unlock?: () => void };
      orient?.unlock?.();
    } catch {
      // Ignore unsupported orientation unlock (e.g. iOS Safari)
    }
    try {
      if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
        await document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  }

  return (
    <main
      style={{
        position: "relative",
        width: "100%",
        height: "100dvh",
        overflow: "hidden",
      }}
    >
      {/* 100% Interactive Three.js WebGL Hangar & Cutaway Cabin */}
      <ThreeFlightScene
        mode={mode}
        activeFlight={activeFlight}
        bookings={bookings}
        isFlightCUnlocked={isFlightCUnlocked}
        selectedSeatCode={myBooking ? null : selectedSeat?.code ?? null}
        mySeatCode={
          myBooking && myBooking.flight_code === activeFlight
            ? myBooking.seat_code
            : null
        }
        isNewYear2027={isNewYear2027}
        countdownShort={countdown.shortLabel}
        paused={isModalOpen}
        onSelectPlane={handleEnterPlane}
        onSelectSeat={handleSelectSeat}
        onOpenPilotCard={() => {
          setInspectedBooking(null);
          setShowPilotCard(true);
        }}
      />

      {/* Slim Global Top Pill */}
      <TopHeader
        mode={mode}
        activeFlight={activeFlight}
        countdown={countdown}
        isRealtime={isRealtime}
        isLiveSyncEnabled={isSupabaseConfigured}
        lastSyncedAt={lastSyncedAt}
        onBackToFleet={handleBackToFleet}
      />

      {/* Transient Booking / Conflict Toast */}
      {bookingNotice && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 64,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 140,
            maxWidth: "calc(100vw - 24px)",
            padding: "8px 14px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.92)",
            color: "#F8FAFC",
            fontFamily: "var(--font-sans)",
            fontSize: 12,
            fontWeight: 700,
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.25)",
            whiteSpace: "nowrap",
          }}
        >
          {bookingNotice}
        </div>
      )}

      {/* Cabin Bottom Pick Seat CTA + Slide-Up Multi-Dest/Goals Sheet */}
      {mode === "cabin" && (
        <BookingSheet
          activeFlight={activeFlight}
          selectedSeat={selectedSeat}
          myBooking={myBooking}
          isFlightFull={isActiveFlightFull}
          isOpen={sheetOpen}
          isSubmitting={isSubmitting}
          onOpen={() => setSheetOpen(true)}
          onClose={() => setSheetOpen(false)}
          onOpenBoardingPass={() => setShowBoardingPass(true)}
          onConfirmBooking={handleConfirmBooking}
        />
      )}

      {/* Mobile Portrait Rotate Hint inside Cabin */}
      <RotatePhoneOverlay active={mode === "cabin" && !isModalOpen} />

      {/* Permanent Sticky Bottom Footer */}
      <FooterMark />

      {/* Captain Card (CAPT / 00) */}
      {showPilotCard && (
        <PilotCardModal
          activeFlight={activeFlight}
          bookings={bookings}
          isFlightCUnlocked={isFlightCUnlocked}
          onClose={() => setShowPilotCard(false)}
        />
      )}

      {/* Clickable Passenger Inspector + Direct Instagram Link */}
      {inspectedBooking && (
        <PassengerCardModal
          booking={inspectedBooking}
          onClose={() => setInspectedBooking(null)}
        />
      )}

      {/* Party Popper Burst on Seat Lock */}
      <PartyPopperBurst
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      {/* 9:16 Story Boarding Pass + PNG Export */}
      {showBoardingPass && myBooking && (
        <BoardingPassModal
          booking={myBooking}
          countdown={countdown}
          onClose={() => setShowBoardingPass(false)}
        />
      )}

      {/* Automatic Jan 1, 2027 (or ?preview2027=1) Arrival Takeover */}
      {showArrivalOverlay && (
        <ArrivalOverlay
          hasBooking={Boolean(myBooking)}
          onViewBoardingPass={() => {
            setArrivalDismissed(true);
            if (myBooking) {
              setShowBoardingPass(true);
            } else {
              handleEnterPlane(activeFlight);
            }
          }}
          onExploreCabin={() => {
            setArrivalDismissed(true);
            handleEnterPlane(activeFlight);
          }}
        />
      )}
    </main>
  );
}

export default App;
