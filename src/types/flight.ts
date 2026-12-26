export type FlightCode = "AX-2027A" | "AX-2027B" | "AX-2027C";

export type AvatarGender = "male" | "female";

export type SeatGender = "M" | "F" | "CAPT";

export type ZoneType = "first" | "window" | "exit" | "last";

export type FilterMode = "all" | "empty" | "booked";

export type VibeTag =
  | "Locked In"
  | "Main Character"
  | "Peaceful"
  | "Delulu"
  | "Chaos";

export interface FlightConfig {
  code: FlightCode;
  shortCode: string;
  label: string;
  subtitle: string;
  accent: string;
  accentSoft: string;
  capacity: number;
  gate: string;
  isOverflow?: boolean;
  unlockThreshold?: number;
}

export interface FlightRecord {
  flight_code: FlightCode;
  label: string;
  gate: string;
  accent_hex: string;
  capacity: number;
  is_overflow: boolean;
  unlock_threshold: number;
}

export interface SeatBooking {
  id: string;
  flight_code: FlightCode;
  seat_code: string;
  name: string;
  handle: string;
  gender?: SeatGender;
  avatar_gender: AvatarGender;
  /** Primary destination (kept for backward compatibility) */
  destination: string;
  /** Multi-stop destinations (1 to 3 stops) */
  destinations?: string[];
  /** Selected 2027 goals */
  goals?: string[];
  vibe: VibeTag | string;
  is_captain?: boolean;
  device_hash?: string | null;
  created_at: string;
  accessory?: "headphones" | "cap" | "sunglasses" | "beanie" | "none";
}

export interface CabinSeat {
  code: string;
  row: number;
  column: "A" | "B" | "C" | "D";
  zone: ZoneType;
  zoneLabel: string;
  isWindow: boolean;
  isFirstClass: boolean;
  isExitRow: boolean;
  isLastRow: boolean;
}

export interface DestinationPreset {
  name: string;
  emoji: string;
  code: string;
  baseCount: number;
}

export interface CountdownState {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isLive: boolean;
  shortLabel: string;
  fullLabel: string;
}
