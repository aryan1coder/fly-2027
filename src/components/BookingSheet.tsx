import { useState } from "react";
import { Plus, Ticket, X } from "lucide-react";
import {
  DESTINATION_PRESETS,
  GOAL_PRESETS,
  VIBE_TAGS,
  formatHandle,
  getFlightConfig,
  getZoneBadgeText,
  normalizeHandle,
} from "../data/seats";
import type {
  AvatarGender,
  CabinSeat,
  FlightCode,
  SeatBooking,
  VibeTag,
} from "../types/flight";
import { Avatar3D } from "./Avatar3D";

interface BookingSheetProps {
  activeFlight: FlightCode;
  selectedSeat: CabinSeat | null;
  myBooking: SeatBooking | null;
  isFlightFull: boolean;
  isOpen: boolean;
  isSubmitting: boolean;
  onOpen: () => void;
  onClose: () => void;
  onOpenBoardingPass: () => void;
  onConfirmBooking: (payload: {
    name: string;
    handle: string;
    avatar_gender: AvatarGender;
    destinations: string[];
    goals: string[];
    vibe: VibeTag;
  }) => Promise<void>;
}

const MAX_DESTINATIONS = 3;
const MAX_GOALS = 4;
const MAX_GOAL_LEN = 28;

export function BookingSheet({
  activeFlight,
  selectedSeat,
  myBooking,
  isFlightFull,
  isOpen,
  isSubmitting,
  onOpen,
  onClose,
  onOpenBoardingPass,
  onConfirmBooking,
}: BookingSheetProps) {
  const flight = getFlightConfig(activeFlight);
  const [nameInput, setNameInput] = useState("");
  const [selectedDests, setSelectedDests] = useState<string[]>([]);
  const [customDest, setCustomDest] = useState("");
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [customGoal, setCustomGoal] = useState("");
  const [goalFeedback, setGoalFeedback] = useState<string | null>(null);
  const [vibe, setVibe] = useState<VibeTag>("Locked In");
  const [avatarGender, setAvatarGender] = useState<AvatarGender>("male");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleDestination(name: string) {
    setErrorMsg(null);
    setSelectedDests((prev) => {
      if (prev.includes(name)) {
        return prev.filter((d) => d !== name);
      }
      if (prev.length >= MAX_DESTINATIONS) {
        return [...prev.slice(1), name];
      }
      return [...prev, name];
    });
  }

  function addCustomDestination() {
    const clean = customDest.trim().slice(0, 22);
    if (!clean) return;
    setErrorMsg(null);
    setSelectedDests((prev) => {
      if (prev.some((d) => d.toLowerCase() === clean.toLowerCase())) return prev;
      if (prev.length >= MAX_DESTINATIONS) return [...prev.slice(1), clean];
      return [...prev, clean];
    });
    setCustomDest("");
  }

  function toggleGoal(goal: string) {
    setGoalFeedback(null);
    setSelectedGoals((prev) => {
      if (prev.includes(goal)) {
        return prev.filter((g) => g !== goal);
      }
      if (prev.length >= MAX_GOALS) {
        setGoalFeedback(`Max ${MAX_GOALS} goals per boarding pass.`);
        return prev;
      }
      return [...prev, goal];
    });
  }

  function removeGoal(goal: string) {
    setGoalFeedback(null);
    setSelectedGoals((prev) => prev.filter((g) => g !== goal));
  }

  function addCustomGoal() {
    const clean = customGoal.trim().replace(/\s+/g, " ").slice(0, MAX_GOAL_LEN);
    if (!clean) return;

    if (selectedGoals.some((g) => g.toLowerCase() === clean.toLowerCase())) {
      setGoalFeedback("Goal already added.");
      return;
    }

    if (selectedGoals.length >= MAX_GOALS) {
      setGoalFeedback(`Max ${MAX_GOALS} goals per boarding pass.`);
      return;
    }

    setGoalFeedback(null);
    setSelectedGoals((prev) => [...prev, clean]);
    setCustomGoal("");
  }

  async function handleSubmit() {
    if (isFlightFull || !selectedSeat) return;
    const cleanHandle = normalizeHandle(nameInput);
    if (!cleanHandle) {
      setErrorMsg("Enter your @handle to print your boarding pass.");
      return;
    }
    if (selectedDests.length === 0) {
      setErrorMsg("Pick at least 1 destination for 2027.");
      return;
    }

    setErrorMsg(null);
    await onConfirmBooking({
      name: cleanHandle,
      handle: formatHandle(cleanHandle),
      avatar_gender: avatarGender,
      destinations: selectedDests,
      goals: selectedGoals,
      vibe,
    });
  }

  const customSelectedGoals = selectedGoals.filter((g) => !GOAL_PRESETS.includes(g));

  return (
    <>
      {/* Focused Seat Booking CTA Pill (right of Virtual Joystick, zero overlap) */}
      <div
        style={{
          position: "fixed",
          bottom: "max(54px, calc(env(safe-area-inset-bottom) + 48px))",
          right: 16,
          zIndex: 38,
          maxWidth: "calc(100vw - 128px)",
        }}
      >
        <button
          type="button"
          onClick={myBooking ? onOpenBoardingPass : onOpen}
          disabled={!myBooking && isFlightFull}
          style={{
            padding: "13px 20px",
            borderRadius: 9999,
            border: "1.5px solid rgba(255, 255, 255, 0.9)",
            background: myBooking
              ? "linear-gradient(135deg, #059669 0%, #047857 100%)"
              : isFlightFull
              ? "linear-gradient(135deg, #64748B 0%, #475569 100%)"
              : `linear-gradient(135deg, ${flight.accent} 0%, #0369A1 100%)`,
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: 800,
            letterSpacing: "0.02em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: !myBooking && isFlightFull ? "not-allowed" : "pointer",
            whiteSpace: "nowrap",
            boxShadow:
              "0 14px 30px -10px rgba(2, 132, 199, 0.5), 0 4px 10px rgba(15, 23, 42, 0.14)",
          }}
        >
          <Ticket size={16} strokeWidth={2.4} />
          <span>
            {myBooking
              ? `View Pass • ${myBooking.seat_code}`
              : isFlightFull
              ? "Flight Full"
              : selectedSeat
              ? `Book Seat ${selectedSeat.code}`
              : "Book Seat"}
          </span>
        </button>
      </div>

      {/* Slide-Up Booking Bottom Sheet (flex column + scrollable body + pinned CTA footer) */}
      {isOpen && !myBooking && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 85,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            alignItems: "center",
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
            style={{
              position: "relative",
              zIndex: 1,
              width: "min(98vw, 440px)",
              maxHeight: "88dvh",
              borderRadius: "24px 24px 0 0",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Fixed Top Header */}
            <div
              style={{
                flexShrink: 0,
                padding: "14px 16px 10px",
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
                    fontSize: 10,
                    fontWeight: 700,
                    color: selectedSeat?.isFirstClass ? "#92400E" : flight.accent,
                    letterSpacing: "0.06em",
                  }}
                >
                  {selectedSeat
                    ? `${activeFlight} • ${getZoneBadgeText(selectedSeat)}`
                    : activeFlight}
                </div>
                <div className="font-display" style={{ fontSize: 17, fontWeight: 700, color: "#0F172A" }}>
                  Board 2027
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking sheet"
                style={{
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
                <X size={15} strokeWidth={2.5} />
              </button>
            </div>

            {/* Scrollable Middle Form Body */}
            <div
              className="no-scrollbar"
              style={{
                flex: 1,
                overflowY: "auto",
                overscrollBehavior: "contain",
                padding: "12px 16px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
            {/* @handle + M/F Monogram Medallion Toggle */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  padding: "0 12px",
                  borderRadius: 12,
                  border: "1.5px solid rgba(15, 23, 42, 0.16)",
                  background: "#FFFFFF",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    color: "#64748B",
                    marginRight: 2,
                    userSelect: "none",
                  }}
                >
                  @
                </span>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(normalizeHandle(e.target.value));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="your.handle"
                  maxLength={30}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  style={{
                    width: "100%",
                    padding: "9px 0",
                    border: "none",
                    background: "transparent",
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#0F172A",
                    textTransform: "lowercase",
                    outline: "none",
                  }}
                />
              </div>
              <div
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 12,
                  background: "#E2E8F0",
                  gap: 3,
                  flexShrink: 0,
                }}
              >
                {(["male", "female"] as AvatarGender[]).map((g) => {
                  const active = avatarGender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setAvatarGender(g)}
                      aria-label={`Select ${g} badge`}
                      style={{
                        border: active ? `1.5px solid ${flight.accent}` : "1.5px solid transparent",
                        borderRadius: 9,
                        padding: "3px 7px",
                        background: active ? "#FFFFFF" : "transparent",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        cursor: "pointer",
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#0F172A",
                      }}
                    >
                      <Avatar3D gender={g} handle={nameInput || "AX"} size={22} />
                      <span>{g === "male" ? "M" : "F"}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multi-Stop Destinations (up to 3) */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: "#334155", letterSpacing: "0.06em" }}>
                  2027 DESTINATIONS (UP TO {MAX_DESTINATIONS})
                </span>
                <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: flight.accent }}>
                  {selectedDests.length}/{MAX_DESTINATIONS}
                </span>
              </div>

              <div className="no-scrollbar" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
                {DESTINATION_PRESETS.map((preset) => {
                  const active = selectedDests.includes(preset.name);
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => toggleDestination(preset.name)}
                      style={{
                        flexShrink: 0,
                        padding: "5px 10px",
                        borderRadius: 9999,
                        border: active
                          ? `1.5px solid ${flight.accent}`
                          : "1px solid rgba(15, 23, 42, 0.16)",
                        background: active ? flight.accentSoft : "#FFFFFF",
                        color: active ? flight.accent : "#0F172A",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <span>{preset.name}</span>
                      <span>{preset.emoji}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  value={customDest}
                  onChange={(e) => setCustomDest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomDestination();
                    }
                  }}
                  placeholder="Custom stop (e.g. Bali, Swiss)"
                  maxLength={22}
                  style={{
                    flex: 1,
                    padding: "7px 10px",
                    borderRadius: 10,
                    border: "1px solid rgba(15, 23, 42, 0.16)",
                    background: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#0F172A",
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={addCustomDestination}
                  style={{
                    padding: "0 11px",
                    borderRadius: 10,
                    border: "1px solid rgba(15, 23, 42, 0.16)",
                    background: "#F1F5F9",
                    color: "#0F172A",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <Plus size={13} strokeWidth={2.5} />
                  Add
                </button>
              </div>
            </div>

            {/* 2027 Goals Multi-Select Chips + Full Custom Goal Input */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: "#334155", letterSpacing: "0.06em" }}>
                  2027 GOALS (MAX {MAX_GOALS})
                </span>
                <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: "#92400E" }}>
                  {selectedGoals.length}/{MAX_GOALS}
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {GOAL_PRESETS.map((goal) => {
                  const active = selectedGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => toggleGoal(goal)}
                      style={{
                        padding: "5px 9px",
                        borderRadius: 9999,
                        border: active
                          ? "1.5px solid #D97706"
                          : "1px solid rgba(15, 23, 42, 0.15)",
                        background: active ? "#FEF3C7" : "#FFFFFF",
                        color: active ? "#78350F" : "#0F172A",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <span>{goal}</span>
                      {active && <X size={11} strokeWidth={2.8} />}
                    </button>
                  );
                })}

                {/* Selected custom goals rendered as removable pills */}
                {customSelectedGoals.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => removeGoal(goal)}
                    aria-label={`Remove custom goal ${goal}`}
                    style={{
                      padding: "5px 9px",
                      borderRadius: 9999,
                      border: "1.5px solid #D97706",
                      background: "#FDE68A",
                      color: "#451A03",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <span>{goal}</span>
                    <X size={11} strokeWidth={2.8} />
                  </button>
                ))}
              </div>

              {/* Custom 2027 Goal Input */}
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  value={customGoal}
                  onChange={(e) => {
                    setCustomGoal(e.target.value);
                    if (goalFeedback) setGoalFeedback(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomGoal();
                    }
                  }}
                  placeholder='Add custom goal (e.g. "Launch my SaaS", "Crack JEE")'
                  maxLength={MAX_GOAL_LEN}
                  style={{
                    flex: 1,
                    padding: "7px 10px",
                    borderRadius: 10,
                    border: "1px solid rgba(15, 23, 42, 0.16)",
                    background: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#0F172A",
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={addCustomGoal}
                  disabled={!customGoal.trim()}
                  style={{
                    padding: "0 12px",
                    borderRadius: 10,
                    border: "1px solid rgba(217, 119, 6, 0.36)",
                    background: customGoal.trim() ? "#FEF3C7" : "#F1F5F9",
                    color: customGoal.trim() ? "#78350F" : "#64748B",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: customGoal.trim() ? "pointer" : "default",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <Plus size={13} strokeWidth={2.6} />
                  Add
                </button>
              </div>
              {goalFeedback && (
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "#B45309" }}>
                  {goalFeedback}
                </div>
              )}
            </div>

            {/* 2027 Vibe Tag */}
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: "#334155", letterSpacing: "0.06em" }}>
                VIBE TAG
              </span>
              <div className="no-scrollbar" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
                {VIBE_TAGS.map((tag) => {
                  const active = vibe === tag.label;
                  return (
                    <button
                      key={tag.label}
                      type="button"
                      onClick={() => setVibe(tag.label)}
                      style={{
                        flexShrink: 0,
                        padding: "5px 10px",
                        borderRadius: 9999,
                        border: active
                          ? `1.5px solid ${tag.accent}`
                          : "1px solid rgba(15, 23, 42, 0.14)",
                        background: active ? "#FFFFFF" : "#F8FAFC",
                        color: active ? tag.accent : "#0F172A",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#DC2626" }}>
                {errorMsg}
              </div>
            )}
            </div>

            {/* Pinned Non-Overlapping Bottom CTA Footer */}
            <div
              style={{
                flexShrink: 0,
                position: "sticky",
                bottom: 0,
                background: "rgba(255, 255, 255, 0.98)",
                borderTop: "1px solid rgba(15, 23, 42, 0.08)",
                padding: "10px 16px calc(env(safe-area-inset-bottom) + 12px)",
              }}
            >
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || isFlightFull || selectedDests.length === 0}
                style={{
                  width: "100%",
                  padding: "13px 16px",
                  borderRadius: 14,
                  border: "none",
                  background: `linear-gradient(135deg, ${flight.accent} 0%, #0369A1 100%)`,
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  opacity: isSubmitting || isFlightFull || selectedDests.length === 0 ? 0.52 : 1,
                  cursor: isSubmitting
                    ? "wait"
                    : selectedDests.length === 0 || isFlightFull
                    ? "not-allowed"
                    : "pointer",
                  boxShadow: "0 10px 22px -8px rgba(2, 132, 199, 0.5)",
                }}
              >
                {isSubmitting
                  ? "CONFIRMING..."
                  : selectedDests.length === 0
                  ? "PICK 1–3 DESTINATIONS FIRST"
                  : "CONFIRM & PRINT BOARDING PASS"}
              </button>
              <div
                style={{
                  marginTop: 6,
                  textAlign: "center",
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: "#475569",
                }}
              >
                Pick 1–3 destinations • add custom 2027 goals
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
