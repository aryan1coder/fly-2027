import {
  ensureCaptainSeats,
  isCaptainSeat,
  normalizeSeatRow,
} from "../data/seats";
import type { FlightCode, FlightRecord, SeatBooking } from "../types/flight";

const LOCAL_BOOKINGS_KEY = "ax2027_bookings_v4";
const DEVICE_SEAT_KEY = "ax2027_my_booking_v4";
const DEVICE_HASH_KEY = "ax2027_device_hash_v1";
const LEGACY_KEYS = [
  "ax2027_bookings_v1",
  "ax2027_bookings_v2",
  "ax2027_bookings_v3",
  "ax2027_my_booking_v1",
  "ax2027_my_booking_v2",
  "ax2027_my_booking_v3",
];

// Clean up any pre-production mock cache keys once
function purgeLegacyCache(): void {
  try {
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

export async function getOrCreateDeviceHash(): Promise<string> {
  try {
    const existing = window.localStorage.getItem(DEVICE_HASH_KEY);
    if (existing && existing.length >= 8) return existing;
  } catch {
    // Ignore storage read errors
  }

  const rawSeed =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `${crypto.randomUUID()}:${Date.now()}`
      : `${Math.random().toString(36).slice(2)}:${Date.now()}:${navigator.userAgent}`;

  let hash: string;
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const data = new TextEncoder().encode(rawSeed);
      const digest = await crypto.subtle.digest("SHA-256", data);
      hash = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      hash = fallbackHash(rawSeed);
    }
  } else {
    hash = fallbackHash(rawSeed);
  }

  try {
    window.localStorage.setItem(DEVICE_HASH_KEY, hash);
  } catch {
    // Ignore quota errors
  }
  return hash;
}

export function loadLocalBookings(): SeatBooking[] {
  purgeLegacyCache();
  try {
    const raw = window.localStorage.getItem(LOCAL_BOOKINGS_KEY);
    if (!raw) return ensureCaptainSeats([]);
    const parsed = JSON.parse(raw) as Partial<SeatBooking>[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return ensureCaptainSeats([]);
    }
    const normalized = parsed
      .map((row) => normalizeSeatRow(row))
      .filter((b): b is SeatBooking => b !== null);
    return ensureCaptainSeats(normalized);
  } catch {
    return ensureCaptainSeats([]);
  }
}

export function saveLocalBookings(bookings: SeatBooking[]): void {
  try {
    const safeList = ensureCaptainSeats(bookings);
    window.localStorage.setItem(LOCAL_BOOKINGS_KEY, JSON.stringify(safeList));
  } catch {
    // Ignore quota errors
  }
}

export function loadDeviceBooking(): SeatBooking | null {
  purgeLegacyCache();
  try {
    const raw = window.localStorage.getItem(DEVICE_SEAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SeatBooking>;
    const normalized = normalizeSeatRow(parsed);
    if (!normalized || isCaptainSeat(normalized)) return null;
    return normalized;
  } catch {
    return null;
  }
}

export function saveDeviceBooking(booking: SeatBooking): void {
  if (isCaptainSeat(booking)) return;
  try {
    window.localStorage.setItem(DEVICE_SEAT_KEY, JSON.stringify(booking));
  } catch {
    // Ignore quota errors
  }
}

/** Canonical snapshot fingerprint to skip redundant React/Three.js rebuilds during 5s polling. */
export function getBookingsSignature(bookings: SeatBooking[]): string {
  return bookings
    .map((b) => {
      const dests = Array.isArray(b.destinations) ? b.destinations.join(",") : b.destination;
      const goals = Array.isArray(b.goals) ? b.goals.join(",") : "";
      return `${b.flight_code}:${b.seat_code}:${b.id}:${b.handle}:${b.gender ?? b.avatar_gender}:${b.vibe}:${dests}:${goals}:${b.is_captain ? 1 : 0}`;
    })
    .sort()
    .join("|");
}

export function getFlightsSignature(flights: Map<FlightCode, FlightRecord>): string {
  return Array.from(flights.values())
    .sort((a, b) => a.flight_code.localeCompare(b.flight_code))
    .map((f) => `${f.flight_code}:${f.capacity}:${f.unlock_threshold}:${f.label}:${f.gate}`)
    .join("|");
}
