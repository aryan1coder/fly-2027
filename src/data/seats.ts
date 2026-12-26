import type {
  AvatarGender,
  CabinSeat,
  DestinationPreset,
  FlightCode,
  FlightConfig,
  SeatBooking,
  SeatGender,
  VibeTag,
} from "../types/flight";

export const AIRLINE_NAME = "Aryan Air";
export const CREATOR_HANDLE = "@aryan.saxena05";
export const CREATOR_INSTAGRAM_URL = "https://instagram.com/aryan.saxena05";

export const CABIN_ROWS = 12;
export const CABIN_COLUMNS: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];
export const SEATS_PER_FLIGHT = CABIN_ROWS * CABIN_COLUMNS.length; // 48

export const FLIGHT_CONFIGS: FlightConfig[] = [
  {
    code: "AX-2027A",
    shortCode: "2027A",
    label: "MAIN CHARACTER AIR",
    subtitle: "For people who swear 2027 is finally their year.",
    accent: "#0284C7",
    accentSoft: "rgba(2, 132, 199, 0.12)",
    capacity: SEATS_PER_FLIGHT,
    gate: "A1",
    isOverflow: false,
    unlockThreshold: 0.85,
  },
  {
    code: "AX-2027B",
    shortCode: "2027B",
    label: "OVERBOOKED & UNBOTHERED",
    subtitle: "Middle seat energy, first-class ego.",
    accent: "#4F46E5",
    accentSoft: "rgba(79, 70, 229, 0.12)",
    capacity: SEATS_PER_FLIGHT,
    gate: "B2",
    isOverflow: false,
    unlockThreshold: 0.85,
  },
  {
    code: "AX-2027C",
    shortCode: "2027C",
    label: "BACKUP PLAN EXPRESS",
    subtitle: "Because Plan A clearly didn't work.",
    accent: "#0D9488",
    accentSoft: "rgba(13, 148, 136, 0.12)",
    capacity: SEATS_PER_FLIGHT,
    gate: "C3",
    isOverflow: true,
    unlockThreshold: 0.85,
  },
];

export function getFlightConfig(code: FlightCode): FlightConfig {
  return FLIGHT_CONFIGS.find((f) => f.code === code) ?? FLIGHT_CONFIGS[0];
}

export const DESTINATION_PRESETS: DestinationPreset[] = [
  { name: "Tokyo", emoji: "🇯🇵", code: "TYO", baseCount: 14 },
  { name: "Goa", emoji: "🏖️", code: "GOI", baseCount: 9 },
  { name: "Ladakh", emoji: "🏔️", code: "IXL", baseCount: 6 },
  { name: "Paris", emoji: "🗼", code: "CDG", baseCount: 11 },
  { name: "Peace", emoji: "☁️", code: "ZEN", baseCount: 19 },
  { name: "Dubai", emoji: "🌆", code: "DXB", baseCount: 8 },
  { name: "Success", emoji: "🏆", code: "WIN", baseCount: 12 },
];

export const GOAL_PRESETS: string[] = [
  "Ship SaaS",
  "Sub-12% BF",
  "Read 12 Books",
  "Travel Solo",
  "Zero Burnout",
  "Build Wealth",
  "Run 10K",
  "Learn Guitar",
];

export const VIBE_TAGS: { label: VibeTag; emoji: string; accent: string }[] = [
  { label: "Locked In", emoji: "🎯", accent: "#0284C7" },
  { label: "Main Character", emoji: "✨", accent: "#D97706" },
  { label: "Peaceful", emoji: "☁️", accent: "#0D9488" },
  { label: "Delulu", emoji: "🦋", accent: "#7C3AED" },
  { label: "Chaos", emoji: "⚡", accent: "#E11D48" },
];

export function getDestinationMeta(destination: string): { emoji: string; code: string } {
  const clean = destination.trim().toLowerCase();
  const match = DESTINATION_PRESETS.find((d) => d.name.toLowerCase() === clean);
  if (match) return { emoji: match.emoji, code: match.code };
  const alpha = destination.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return { emoji: "✈️", code: (alpha.slice(0, 3) || "N27").padEnd(3, "X") };
}

export function getBookingDestinations(booking: SeatBooking): string[] {
  if (Array.isArray(booking.destinations) && booking.destinations.length > 0) {
    return booking.destinations.slice(0, 3);
  }
  return [booking.destination];
}

export function formatRouteSummary(destinations: string[]): {
  codes: string;
  labels: string;
} {
  const list = destinations.filter(Boolean).slice(0, 3);
  if (list.length === 0) return { codes: "2027", labels: "New Year" };
  return {
    codes: list.map((d) => getDestinationMeta(d).code).join(" + "),
    labels: list.map((d) => d.toUpperCase()).join(" • "),
  };
}

export const CABIN_SEATS: CabinSeat[] = Array.from({ length: CABIN_ROWS }, (_, rowIdx) => {
  const row = rowIdx + 1;
  return CABIN_COLUMNS.map((column) => {
    const isFirstClass = row <= 2;
    const isExitRow = row === 6;
    const isLastRow = row === CABIN_ROWS;
    const isWindow = column === "A" || column === "D";

    let zone: CabinSeat["zone"] = "window";
    let zoneLabel = "Window Seats";

    if (isFirstClass) {
      zone = "first";
      zoneLabel = "First Class";
    } else if (isExitRow) {
      zone = "exit";
      zoneLabel = "Emergency Exit";
    } else if (isLastRow) {
      zone = "last";
      zoneLabel = "Last Row";
    } else if (!isWindow) {
      zoneLabel = "Economy Aisle";
    }

    return {
      code: `${row}${column}`,
      row,
      column,
      zone,
      zoneLabel,
      isWindow,
      isFirstClass,
      isExitRow,
      isLastRow,
    };
  });
}).flat();

export const BAGGAGE_RULES = [
  {
    title: "Overthinking Limit",
    rule: "0.0 kg strictly allowed. Must be left at Gate 2026.",
    tag: "PROHIBITED",
  },
  {
    title: "Situationship Carry-On",
    rule: "Permanently checked out prior to boarding AX-2027.",
    tag: "NO REFUNDS",
  },
  {
    title: "Delulu Confidence",
    rule: "Unlimited cabin allowance. Overhead bin priority.",
    tag: "PRIORITY",
  },
  {
    title: "Unfinished Goals",
    rule: "Permitted only when packed with real consistency.",
    tag: "REVIEWED",
  },
  {
    title: "Late Night Scrolling",
    rule: "Airplane mode mandatory past 1:00 AM IST above clouds.",
    tag: "ADVISORY",
  },
];

/**
 * Canonical Instagram handle sanitizer:
 * strips leading @ and spaces, lowercases everything, and drops invalid chars.
 */
export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .replace(/\s+/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
}

export function formatHandle(raw: string): string {
  const clean = normalizeHandle(raw);
  return clean ? `@${clean}` : "@traveler27";
}

export function getZoneBadgeText(seat: CabinSeat): string {
  if (seat.isFirstClass) return `SEAT ${seat.code} • FIRST CLASS`;
  if (seat.isExitRow) return `SEAT ${seat.code} • EMERGENCY EXIT`;
  if (seat.isLastRow) return `SEAT ${seat.code} • LAST ROW`;
  if (seat.isWindow) return `SEAT ${seat.code} • WINDOW SEAT`;
  return `SEAT ${seat.code} • ECONOMY`;
}

export function makeBookingKey(flightCode: FlightCode, seatCode: string): string {
  return `${flightCode}::${seatCode.trim().toUpperCase()}`;
}

export function isCaptainSeat(
  booking: Pick<SeatBooking, "seat_code" | "is_captain" | "gender">
): boolean {
  return Boolean(
    booking.is_captain ||
      booking.gender === "CAPT" ||
      booking.seat_code.trim().toUpperCase() === "00"
  );
}

export function toSeatGender(avatarGender: AvatarGender): "M" | "F" {
  return avatarGender === "female" ? "F" : "M";
}

export function toAvatarGender(
  gender?: SeatGender | string,
  fallback?: AvatarGender
): AvatarGender {
  if (gender === "F" || gender === "female") return "female";
  if (gender === "M" || gender === "male" || gender === "CAPT") return "male";
  return fallback ?? "male";
}

export const CAPTAIN_BOOKINGS: SeatBooking[] = (
  ["AX-2027A", "AX-2027B", "AX-2027C"] as FlightCode[]
).map((flight_code) => ({
  id: `captain-${flight_code.toLowerCase()}`,
  flight_code,
  seat_code: "00",
  name: "Aryan Saxena",
  handle: CREATOR_HANDLE,
  gender: "CAPT",
  avatar_gender: "male",
  destination: "2027",
  destinations: ["2027"],
  goals: ["Ship Flight 2027", "Build Wild Things"],
  vibe: "Main Character",
  is_captain: true,
  device_hash: null,
  created_at: "2026-12-25T00:00:00Z",
  accessory: "sunglasses",
}));

export function normalizeSeatRow(raw: Partial<SeatBooking>): SeatBooking | null {
  if (!raw.seat_code || !raw.handle) return null;
  const seat_code = raw.seat_code.trim().toUpperCase();
  const flight_code: FlightCode =
    raw.flight_code === "AX-2027B" || raw.flight_code === "AX-2027C"
      ? raw.flight_code
      : "AX-2027A";
  const captain = isCaptainSeat({
    seat_code,
    is_captain: raw.is_captain,
    gender: raw.gender,
  });

  if (captain) {
    return (
      CAPTAIN_BOOKINGS.find((c) => c.flight_code === flight_code) ??
      CAPTAIN_BOOKINGS[0]
    );
  }

  const avatar_gender = toAvatarGender(raw.gender, raw.avatar_gender);
  const gender: SeatGender = toSeatGender(avatar_gender);
  const destList = Array.isArray(raw.destinations)
    ? raw.destinations.filter((d): d is string => typeof d === "string" && d.trim().length > 0).slice(0, 3)
    : [];
  const primaryDest = (destList[0] ?? raw.destination ?? "Tokyo").trim();
  const goalList = Array.isArray(raw.goals)
    ? raw.goals.filter((g): g is string => typeof g === "string" && g.trim().length > 0).slice(0, 5)
    : [];

  return {
    id: raw.id ?? `${flight_code}-${seat_code}`,
    flight_code,
    seat_code,
    name: (raw.name ?? "").trim() || raw.handle.replace(/^@/, ""),
    handle: formatHandle(raw.handle),
    gender,
    avatar_gender,
    destination: primaryDest,
    destinations: destList.length > 0 ? destList : [primaryDest],
    goals: goalList,
    vibe: raw.vibe ?? "Locked In",
    is_captain: false,
    device_hash: raw.device_hash ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
    accessory: raw.accessory,
  };
}

/** Ensures CAPT / 00 is always present and un-overwritable on every plane. */
export function ensureCaptainSeats(list: SeatBooking[]): SeatBooking[] {
  const map = new Map<string, SeatBooking>();
  for (const row of list) {
    const normalized = normalizeSeatRow(row);
    if (!normalized || isCaptainSeat(normalized)) continue;
    map.set(makeBookingKey(normalized.flight_code, normalized.seat_code), normalized);
  }
  for (const cap of CAPTAIN_BOOKINGS) {
    map.set(makeBookingKey(cap.flight_code, cap.seat_code), cap);
  }
  return Array.from(map.values());
}

/** Counts passenger seats excluding permanently locked CAPT / 00 rows. */
export function countPassengerSeats(
  bookings: SeatBooking[],
  flightCode?: FlightCode
): number {
  return bookings.filter(
    (b) => !isCaptainSeat(b) && (!flightCode || b.flight_code === flightCode)
  ).length;
}
