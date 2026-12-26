import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  CREATOR_HANDLE,
  FLIGHT_CONFIGS,
  countPassengerSeats,
  getFlightConfig,
} from "../data/seats";
import type { CabinSeat, FlightCode, SeatBooking } from "../types/flight";
import {
  buildCabinInterior,
  getRowWorldZ,
  type BuiltCabin,
} from "../three/buildCabinInterior";
import { buildJetModel } from "../three/buildJetModel";
import { createSharedResources } from "../three/materialsAndGeos";
import { VirtualJoystick } from "./VirtualJoystick";

interface ThreeFlightSceneProps {
  mode: "hangar" | "cabin";
  activeFlight: FlightCode;
  bookings: SeatBooking[];
  isFlightCUnlocked: boolean;
  selectedSeatCode: string | null;
  mySeatCode: string | null;
  isNewYear2027: boolean;
  countdownShort: string;
  paused: boolean;
  onSelectPlane: (code: FlightCode) => void;
  onSelectSeat: (seat: CabinSeat, booking: SeatBooking | null) => void;
  onOpenPilotCard: () => void;
}

const FLIGHT_HEX: Record<FlightCode, number> = {
  "AX-2027A": 0x0284c7,
  "AX-2027B": 0x4f46e5,
  "AX-2027C": 0x0d9488,
};

const MIN_PITCH = THREE.MathUtils.degToRad(-35);
const MAX_PITCH = THREE.MathUtils.degToRad(45);
const MIN_X = -0.44;
const MAX_X = 0.44;
const MIN_Z = -9.8;
const MAX_Z = 11.4;

const WITTY_TICKER =
  "Baggage limit: 0 exes   •   Emotional luggage: carry-on only   •   Wi-Fi: faster than your replies   •   Window seats: for staring at life choices   •   ";

function getAdaptiveFov(aspect: number): number {
  if (aspect < 0.85) return 84; // Ultra-wide portrait mobile view
  if (aspect < 1.25) return 74; // Tablet / square
  return 68; // Desktop landscape
}

export function ThreeFlightScene({
  mode,
  activeFlight,
  bookings,
  isFlightCUnlocked,
  selectedSeatCode,
  mySeatCode,
  isNewYear2027,
  countdownShort,
  paused,
  onSelectPlane,
  onSelectSeat,
  onOpenPilotCard,
}: ThreeFlightSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const hangarLabelElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  // First-person corridor rail state + smooth velocity inertia momentum
  const corridorRef = useRef({
    x: 0,
    targetX: 0,
    z: -4.2,
    targetZ: -4.2,
    yaw: 0,
    targetYaw: 0,
    pitch: -0.08,
    targetPitch: -0.08,
    velYaw: 0,
    velPitch: 0,
  });

  // Active seat spring press/bounce animation state
  const bounceRef = useRef<{ id: string | null; startMs: number }>({
    id: null,
    startMs: 0,
  });
  const pendingOpenTimerRef = useRef<number | null>(null);

  const joyVecRef = useRef({ x: 0, y: 0 });
  const keyVecRef = useRef({ left: false, right: false, up: false, down: false });

  const hoveredIdRef = useRef<string | null>(null);
  const modeRef = useRef(mode);
  const pausedRef = useRef(paused);
  const activeFlightRef = useRef(activeFlight);
  const isNewYearRef = useRef(isNewYear2027);
  const countdownShortRef = useRef(countdownShort);
  const onSelectPlaneRef = useRef(onSelectPlane);
  const onSelectSeatRef = useRef(onSelectSeat);
  const onOpenPilotRef = useRef(onOpenPilotCard);

  modeRef.current = mode;
  pausedRef.current = paused;
  activeFlightRef.current = activeFlight;
  isNewYearRef.current = isNewYear2027;
  countdownShortRef.current = countdownShort;
  onSelectPlaneRef.current = onSelectPlane;
  onSelectSeatRef.current = onSelectSeat;
  onOpenPilotRef.current = onOpenPilotCard;

  const [webglLost, setWebglLost] = useState(false);
  const [cabinVersion, setCabinVersion] = useState(0);
  const [fullToast, setFullToast] = useState<string | null>(null);
  const fullToastTimerRef = useRef<number | null>(null);

  function handleJetClick(code: FlightCode) {
    const count = countPassengerSeats(bookings, code);
    const cfg = getFlightConfig(code);
    if (count >= cfg.capacity) {
      setFullToast("Full bro. Try the other plane like you did with your backup options.");
      if (fullToastTimerRef.current) window.clearTimeout(fullToastTimerRef.current);
      fullToastTimerRef.current = window.setTimeout(() => setFullToast(null), 3400);
      return;
    }
    onSelectPlane(code);
  }
  const builtCabinRef = useRef<BuiltCabin | null>(null);
  const rebuildCabinFnRef = useRef<(() => void) | null>(null);

  const visibleFlights = FLIGHT_CONFIGS.filter(
    (f) => f.code !== "AX-2027C" || isFlightCUnlocked
  );

  function jumpToZone(row: number | "pilot") {
    const targetZ =
      row === "pilot"
        ? -7.9
        : Math.min(MAX_Z, Math.max(MIN_Z, getRowWorldZ(row) + 3.4));
    corridorRef.current.targetX = 0;
    corridorRef.current.targetZ = targetZ;
    // Wrap yaw cleanly to nearest 0 so camera never spins unnecessarily
    const wrappedYaw = ((corridorRef.current.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    corridorRef.current.yaw = wrappedYaw;
    corridorRef.current.targetYaw = 0;
    corridorRef.current.targetPitch = row === "pilot" ? -0.04 : -0.1;
  }

  // Reset corridor camera right inside center aisle when entering cabin
  useEffect(() => {
    if (mode === "cabin") {
      corridorRef.current.x = 0;
      corridorRef.current.targetX = 0;
      corridorRef.current.z = -3.8;
      corridorRef.current.targetZ = -4.2;
      corridorRef.current.yaw = 0;
      corridorRef.current.targetYaw = 0;
      corridorRef.current.pitch = -0.05;
      corridorRef.current.targetPitch = -0.05;
    }
  }, [mode, activeFlight]);

  useEffect(() => {
    if (rebuildCabinFnRef.current) {
      rebuildCabinFnRef.current();
    }
  }, [activeFlight, bookings, selectedSeatCode, mySeatCode, isFlightCUnlocked]);

  // Keyboard W/S/↑/↓ (corridor dolly) + A/D/←/→ (head look yaw)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (modeRef.current !== "cabin" || pausedRef.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") keyVecRef.current.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keyVecRef.current.right = true;
      if (e.code === "ArrowUp" || e.code === "KeyW") keyVecRef.current.up = true;
      if (e.code === "ArrowDown" || e.code === "KeyS") keyVecRef.current.down = true;
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keyVecRef.current.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keyVecRef.current.right = false;
      if (e.code === "ArrowUp" || e.code === "KeyW") keyVecRef.current.up = false;
      if (e.code === "ArrowDown" || e.code === "KeyS") keyVecRef.current.down = false;
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const dataRef = useRef({ activeFlight, bookings, selectedSeatCode, mySeatCode, isFlightCUnlocked });
  dataRef.current = { activeFlight, bookings, selectedSeatCode, mySeatCode, isFlightCUnlocked };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = mq.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    mq.addEventListener("change", onMotionChange);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglLost(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => setWebglLost(false);
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xf4f2ee, 0.017);

    // Baked studio RoomEnvironment reflections (zero external HDR network cost!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const initAspect = container.clientWidth / Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(
      getAdaptiveFov(initAspect),
      initAspect,
      0.1,
      120
    );
    camera.rotation.order = "YXZ";
    renderer.domElement.style.touchAction = "none";

    // Soft daylight sky lighting + warm sun key + cool rim (matches sunlit luxury cabin)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xeee5d5, 1.48);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 1.38);
    sun.position.set(2, 14, 10);
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0xdbeafe, 0.85);
    rim.position.set(-8, 6, -12);
    scene.add(rim);

    const res = createSharedResources();
    const extraJetGeos: THREE.BufferGeometry[] = [];

    // Soft volumetric cloud bed pushed lower so both 3D jets pop in the center sky band
    const cloudGroup = new THREE.Group();
    const cloudSpecs = [
      { x: -12, y: -5.8, z: -6, sx: 6.5, sy: 1.3, sz: 4.5 },
      { x: -4, y: -6.1, z: -4, sx: 7.2, sy: 1.5, sz: 5 },
      { x: 5, y: -5.9, z: -5, sx: 7.5, sy: 1.4, sz: 4.8 },
      { x: 14, y: -6.2, z: -6, sx: 6.8, sy: 1.3, sz: 4.5 },
      { x: -8, y: -5.5, z: -12, sx: 9, sy: 2.0, sz: 5.5 },
      { x: 7, y: -5.6, z: -13, sx: 9.5, sy: 2.1, sz: 5.5 },
    ];
    for (const c of cloudSpecs) {
      const m = new THREE.Mesh(res.geos.cloudSphere, res.mats.cloudMat);
      m.position.set(c.x, c.y, c.z);
      m.scale.set(c.sx, c.sy, c.sz);
      cloudGroup.add(m);
    }
    scene.add(cloudGroup);

    // Hangar Jets
    const hangarGroup = new THREE.Group();
    const jetEntries: Array<{
      code: FlightCode;
      group: THREE.Group;
      basePos: THREE.Vector3;
      phase: number;
    }> = [];

    const layoutJets = () => {
      const portrait = container.clientWidth < 680;
      const showC = dataRef.current.isFlightCUnlocked;
      for (const entry of jetEntries) {
        if (entry.code === "AX-2027A") {
          entry.basePos.set(portrait ? 0 : -4.0, portrait ? 1.55 : 1.05, 0);
          entry.group.rotation.set(0.14, portrait ? -0.32 : -0.44, 0.05);
          entry.group.scale.setScalar(portrait ? 0.68 : 0.96);
        } else if (entry.code === "AX-2027B") {
          entry.basePos.set(portrait ? 0 : 4.0, portrait ? -1.4 : 0.2, portrait ? 0 : -0.2);
          entry.group.rotation.set(0.14, portrait ? Math.PI + 0.32 : Math.PI + 0.44, -0.05);
          entry.group.scale.setScalar(portrait ? 0.68 : 0.96);
        } else {
          entry.group.visible = showC;
          entry.basePos.set(0, portrait ? -3.4 : -2.1, -0.8);
          entry.group.rotation.set(0.08, -0.32, 0.02);
          entry.group.scale.setScalar(portrait ? 0.6 : 0.8);
        }
      }
    };

    for (const [idx, code] of (["AX-2027A", "AX-2027B", "AX-2027C"] as FlightCode[]).entries()) {
      const jet = buildJetModel(res, FLIGHT_HEX[code], extraJetGeos);
      jet.traverse((child) => {
        child.userData = { type: "jet", flightCode: code };
      });
      jet.visible = code !== "AX-2027C" || dataRef.current.isFlightCUnlocked;
      hangarGroup.add(jet);
      jetEntries.push({
        code,
        group: jet,
        basePos: new THREE.Vector3(),
        phase: idx * 1.9,
      });
    }
    layoutJets();
    scene.add(hangarGroup);

    // Cabin Container
    const cabinContainer = new THREE.Group();
    scene.add(cabinContainer);

    function rebuildCabin() {
      if (builtCabinRef.current) {
        cabinContainer.remove(builtCabinRef.current.group);
        builtCabinRef.current.disposeExtras();
        builtCabinRef.current = null;
      }
      const d = dataRef.current;
      const built = buildCabinInterior(
        res,
        d.activeFlight,
        d.bookings,
        d.selectedSeatCode,
        d.mySeatCode
      );
      cabinContainer.add(built.group);
      builtCabinRef.current = built;
      layoutJets();
      setCabinVersion((v) => v + 1);
    }

    rebuildCabinFnRef.current = rebuildCabin;
    rebuildCabin();

    // Pointer Interaction: drag = subtle head-look yaw/pitch (±28°), < 6px tap = raycast select!
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragState = { active: false, startX: 0, startY: 0, lastX: 0, lastY: 0 };
    const mouseParallax = { x: 0, y: 0 };

    function updateNdc(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function focusAndTriggerSeat(
      id: string,
      worldPos: THREE.Vector3,
      callback: () => void
    ) {
      // Subtle haptic pulse on supported phones
      try {
        navigator.vibrate?.(12);
      } catch {
        // Ignore unsupported
      }

      // Highlight glowing selection ring immediately
      if (builtCabinRef.current) {
        builtCabinRef.current.focusRing.position.set(worldPos.x, 0.045, worldPos.z);
        builtCabinRef.current.focusRing.material =
          id === "CAPT-00" || Number.parseInt(id, 10) <= 2
            ? res.mats.focusRingGold
            : res.mats.focusRingBlue;
        builtCabinRef.current.focusRing.visible = true;
      }

      // Trigger spring press/bounce animation on 3D seat pod
      bounceRef.current = { id, startMs: performance.now() };

      // Smoothly dolly & orient camera gently toward the tapped seat (~420ms ease)
      const destZ = THREE.MathUtils.clamp(worldPos.z + 2.85, MIN_Z, MAX_Z);
      corridorRef.current.targetZ = destZ;
      const desiredYaw = Math.atan2(-(worldPos.x - corridorRef.current.x), -(worldPos.z - destZ));
      // Shortest-angle delta so camera never spins unexpectedly
      const deltaYaw = ((desiredYaw - corridorRef.current.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      corridorRef.current.targetYaw = corridorRef.current.yaw + deltaYaw * 0.55;
      corridorRef.current.targetPitch = -0.14;
      corridorRef.current.velYaw = 0;
      corridorRef.current.velPitch = 0;

      if (pendingOpenTimerRef.current) {
        window.clearTimeout(pendingOpenTimerRef.current);
      }
      pendingOpenTimerRef.current = window.setTimeout(
        callback,
        reducedMotion ? 0 : 380
      );
    }

    function onPointerDown(e: PointerEvent) {
      dragState.active = true;
      dragState.startX = e.clientX;
      dragState.startY = e.clientY;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      // Stop any lingering coast velocity on fresh touch
      corridorRef.current.velYaw = 0;
      corridorRef.current.velPitch = 0;
    }

    function onPointerMove(e: PointerEvent) {
      mouseParallax.x = e.clientX / window.innerWidth - 0.5;
      mouseParallax.y = e.clientY / window.innerHeight - 0.5;
      updateNdc(e);

      if (modeRef.current === "cabin" && dragState.active) {
        const dx = e.clientX - dragState.lastX;
        const dy = e.clientY - dragState.lastY;
        dragState.lastX = e.clientX;
        dragState.lastY = e.clientY;

        // Higher sensitivity for touch/coarse pointers (~2.8x mouse) so one swipe turns ~180°–220°
        const isTouch = e.pointerType === "touch";
        const yawSens = isTouch ? 0.013 : 0.0046;
        const pitchSens = isTouch ? 0.0085 : 0.0034;

        const dYaw = -dx * yawSens;
        const dPitch = -dy * pitchSens;

        corridorRef.current.targetYaw += dYaw;
        corridorRef.current.targetPitch = THREE.MathUtils.clamp(
          corridorRef.current.targetPitch + dPitch,
          MIN_PITCH,
          MAX_PITCH
        );

        // Smooth velocity tracking for momentum coast after pointerup
        corridorRef.current.velYaw = corridorRef.current.velYaw * 0.45 + dYaw * 0.55;
        corridorRef.current.velPitch = corridorRef.current.velPitch * 0.45 + dPitch * 0.55;

        renderer.domElement.style.cursor = "grabbing";
        return;
      }

      if (modeRef.current === "cabin" && builtCabinRef.current) {
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(builtCabinRef.current.hitboxes, false);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          hoveredIdRef.current = ud.type === "pilot" ? "CAPT-00" : ud.seatCode ?? null;
          renderer.domElement.style.cursor = "pointer";

          const anchor = builtCabinRef.current.anchors.find((a) => a.id === hoveredIdRef.current);
          if (anchor) {
            builtCabinRef.current.focusRing.position.set(anchor.worldPos.x, 0.045, anchor.worldPos.z);
            builtCabinRef.current.focusRing.material =
              anchor.isPilot || anchor.seat?.isFirstClass
                ? res.mats.focusRingGold
                : res.mats.focusRingBlue;
            builtCabinRef.current.focusRing.visible = true;
          }
        } else {
          hoveredIdRef.current = null;
          renderer.domElement.style.cursor = "grab";
        }
      } else if (modeRef.current === "hangar") {
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hangarGroup.children, true);
        renderer.domElement.style.cursor = hits.length > 0 ? "pointer" : "default";
      }
    }

    function onPointerUp(e: PointerEvent) {
      const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
      dragState.active = false;
      renderer.domElement.style.cursor = "grab";
      if (dist >= 6) return;

      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);

      if (modeRef.current === "hangar") {
        const hits = raycaster.intersectObjects(hangarGroup.children, true);
        if (hits.length > 0) {
          const code = hits[0].object.userData.flightCode as FlightCode | undefined;
          if (code) onSelectPlaneRef.current(code);
        }
      } else if (builtCabinRef.current) {
        const hits = raycaster.intersectObjects(builtCabinRef.current.hitboxes, false);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.type === "pilot") {
            const pilotAnchor = builtCabinRef.current.anchors.find((a) => a.isPilot);
            if (pilotAnchor) {
              focusAndTriggerSeat("CAPT-00", pilotAnchor.worldPos, () =>
                onOpenPilotRef.current()
              );
            } else {
              onOpenPilotRef.current();
            }
          } else if (ud.type === "seat" && ud.seatCode) {
            const anchor = builtCabinRef.current.anchors.find((a) => a.id === ud.seatCode);
            if (anchor && anchor.seat) {
              focusAndTriggerSeat(anchor.id, anchor.worldPos, () =>
                onSelectSeatRef.current(anchor.seat!, anchor.booking)
              );
            }
          }
        }
      }
    }

    function onWheel(e: WheelEvent) {
      if (modeRef.current !== "cabin" || pausedRef.current) return;
      e.preventDefault();
      corridorRef.current.targetZ = THREE.MathUtils.clamp(
        corridorRef.current.targetZ + e.deltaY * 0.0085,
        MIN_Z,
        MAX_Z
      );
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    function onResize() {
      if (!container) return;
      const aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.aspect = aspect;
      camera.fov = getAdaptiveFov(aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      layoutJets();
    }
    window.addEventListener("resize", onResize, { passive: true });

    const projVec = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const toAnchor = new THREE.Vector3();
    let rafId = 0;
    const clock = new THREE.Clock();

    function setLabelHidden(el: HTMLDivElement | null) {
      if (!el) return;
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
    }

    function animate() {
      rafId = window.requestAnimationFrame(animate);
      if (pausedRef.current) return;

      const t = clock.getElapsedTime();
      const inHangar = modeRef.current === "hangar";

      hangarGroup.visible = inHangar;
      cloudGroup.visible = inHangar;
      cabinContainer.visible = !inHangar;

      if (inHangar) {
        scene.fog = new THREE.FogExp2(0xd2e6fb, 0.012);
        const portrait = container!.clientWidth < 680;
        camera.position.set(
          reducedMotion ? 0 : mouseParallax.x * 0.75,
          (portrait ? 1.3 : 1.9) + (reducedMotion ? 0 : mouseParallax.y * -0.35),
          portrait ? 10.4 : 11.4
        );
        camera.lookAt(0, portrait ? -0.2 : 0.0, 0);

        for (const entry of jetEntries) {
          const bob = reducedMotion ? 0 : Math.sin(t * 1.35 + entry.phase) * 0.14;
          entry.group.position.set(entry.basePos.x, entry.basePos.y + bob, entry.basePos.z);
        }
        if (builtCabinRef.current) {
          for (const a of builtCabinRef.current.anchors) setLabelHidden(labelElsRef.current[a.id]);
        }
      } else if (builtCabinRef.current) {
        scene.fog = new THREE.FogExp2(0xeaf2fb, 0.028);

        // Camera-relative 2D omni joystick + WASD / Arrow key movement
        const kv = keyVecRef.current;
        const fwdInput = -joyVecRef.current.y + (kv.up ? 1 : 0) - (kv.down ? 1 : 0);
        const strafeInput = joyVecRef.current.x + (kv.right ? 1 : 0) - (kv.left ? 1 : 0);

        if (Math.abs(fwdInput) > 0.04 || Math.abs(strafeInput) > 0.04) {
          const sinY = Math.sin(corridorRef.current.yaw);
          const cosY = Math.cos(corridorRef.current.yaw);
          const speed = 0.145;
          const stepX = (-sinY * fwdInput + cosY * strafeInput) * speed;
          const stepZ = (-cosY * fwdInput - sinY * strafeInput) * speed;
          corridorRef.current.targetX = THREE.MathUtils.clamp(
            corridorRef.current.targetX + stepX * 0.45,
            MIN_X,
            MAX_X
          );
          corridorRef.current.targetZ = THREE.MathUtils.clamp(
            corridorRef.current.targetZ + stepZ,
            MIN_Z,
            MAX_Z
          );
        }

        // Apply inertia / momentum coasting after pointer release
        if (!dragState.active && !reducedMotion) {
          if (Math.abs(corridorRef.current.velYaw) > 0.00025) {
            corridorRef.current.targetYaw += corridorRef.current.velYaw;
            corridorRef.current.velYaw *= 0.9;
          } else {
            corridorRef.current.velYaw = 0;
          }
          if (Math.abs(corridorRef.current.velPitch) > 0.00025) {
            corridorRef.current.targetPitch = THREE.MathUtils.clamp(
              corridorRef.current.targetPitch + corridorRef.current.velPitch,
              MIN_PITCH,
              MAX_PITCH
            );
            corridorRef.current.velPitch *= 0.88;
          } else {
            corridorRef.current.velPitch = 0;
          }
        }

        const alpha = reducedMotion ? 1 : 0.12;
        corridorRef.current.x += (corridorRef.current.targetX - corridorRef.current.x) * alpha;
        corridorRef.current.z += (corridorRef.current.targetZ - corridorRef.current.z) * alpha;
        corridorRef.current.yaw += (corridorRef.current.targetYaw - corridorRef.current.yaw) * alpha;
        corridorRef.current.pitch += (corridorRef.current.targetPitch - corridorRef.current.pitch) * alpha;

        // Symmetrical eye height looking straight down the sunlit aisle
        camera.position.set(corridorRef.current.x, 1.48, corridorRef.current.z);
        camera.rotation.set(corridorRef.current.pitch, corridorRef.current.yaw, 0, "YXZ");
        camera.getWorldDirection(camForward);

        // Animate crisp spring press/bounce on tapped 3D seat pod
        if (bounceRef.current.id) {
          const pod = builtCabinRef.current.podMap.get(bounceRef.current.id);
          if (pod) {
            const elapsed = (performance.now() - bounceRef.current.startMs) / 1000;
            if (reducedMotion || elapsed >= 0.42) {
              pod.scale.set(1, 1, 1);
              bounceRef.current.id = null;
            } else {
              // Crisp spring squash -> overshoot -> settle
              const s = 1 - Math.exp(-9 * elapsed) * Math.cos(18 * elapsed) * 0.14;
              pod.scale.set(1 + (1 - s) * 0.35, s, 1 + (1 - s) * 0.35);
            }
          }
        }

        // Update panoramic cockpit windshield, curved glass avionics & arrival sparks
        builtCabinRef.current.updateCockpit(
          reducedMotion ? 0 : t,
          isNewYearRef.current,
          countdownShortRef.current
        );

        // Gentle breathing bob + subtle head turn on 3D busts
        for (const av of builtCabinRef.current.avatars) {
          const bob = reducedMotion ? 0 : Math.sin(t * 2.1 + av.phase) * 0.018;
          av.group.position.y = av.baseY + bob;
          const targetRot = reducedMotion ? 0 : Math.sin(t * 0.85 + av.phase) * 0.14;
          av.head.rotation.y += (targetRot - av.head.rotation.y) * 0.08;
        }

        // Project visible anchors ahead of camera + collision stagger so labels NEVER overlap!
        const visibleLabels: Array<{
          el: HTMLDivElement;
          x: number;
          y: number;
          priority: number;
        }> = [];

        for (const anchor of builtCabinRef.current.anchors) {
          const el = labelElsRef.current[anchor.id];
          if (!el) continue;

          // 360°-aware forward dot product culling (works looking forward, sideways, OR 180° backward!)
          toAnchor.copy(anchor.worldPos).sub(camera.position);
          const dist = toAnchor.length();
          const dot = toAnchor.dot(camForward);
          const inFront = dot > 0.35 && dist < (anchor.isPilot ? 22 : 9.2);
          const isImportant =
            anchor.isPilot ||
            Boolean(anchor.booking) ||
            anchor.id === dataRef.current.selectedSeatCode ||
            anchor.id === hoveredIdRef.current;

          if (!inFront || (!isImportant && dist > 5.8)) {
            setLabelHidden(el);
            continue;
          }

          projVec.copy(anchor.worldPos).project(camera);
          if (projVec.z > 1 || projVec.z < -1) {
            setLabelHidden(el);
            continue;
          }

          const sx = (projVec.x * 0.5 + 0.5) * container!.clientWidth;
          const sy = (-projVec.y * 0.5 + 0.5) * container!.clientHeight;
          if (sx < 16 || sx > container!.clientWidth - 16 || sy < 68 || sy > container!.clientHeight - 132) {
            setLabelHidden(el);
            continue;
          }

          visibleLabels.push({
            el,
            x: sx,
            y: sy,
            priority: anchor.isPilot ? 0 : anchor.booking ? 1 : 2,
          });
        }

        // Lightweight collision staggering pass (prevents adjacent seat label overlap)
        visibleLabels.sort((a, b) => a.priority - b.priority || a.y - b.y);
        const placed: Array<{ x: number; y: number }> = [];
        for (const item of visibleLabels) {
          let py = item.y;
          for (const p of placed) {
            if (Math.abs(item.x - p.x) < 76 && Math.abs(py - p.y) < 26) {
              py = p.y - 28;
            }
          }
          placed.push({ x: item.x, y: py });
          item.el.style.transform = `translate3d(${Math.round(item.x)}px, ${Math.round(py)}px, 0) translate(-50%, -100%)`;
          item.el.style.opacity = "1";
          item.el.style.pointerEvents = "auto";
        }

        for (const entry of jetEntries) setLabelHidden(hangarLabelElsRef.current[entry.code]);
      }

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      if (pendingOpenTimerRef.current) {
        window.clearTimeout(pendingOpenTimerRef.current);
      }
      window.removeEventListener("resize", onResize);
      mq.removeEventListener("change", onMotionChange);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      if (builtCabinRef.current) builtCabinRef.current.disposeExtras();
      extraJetGeos.forEach((g) => g.dispose());
      envTarget.dispose();
      res.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rebuildCabinFnRef.current = null;
    };
  }, []);

  const anchors = builtCabinRef.current?.anchors ?? [];
  void cabinVersion;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 5,
        background:
          "linear-gradient(180deg, #EAF3FC 0%, #D4E6FA 48%, #BBD7F6 100%)",
        overflow: "hidden",
      }}
    >
      <div ref={mountRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />

      {webglLost && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
            color: "#0F172A",
            fontWeight: 700,
          }}
        >
          WebGL context lost — please refresh to restore the 3D cabin.
        </div>
      )}

      {/* CRISP HTML OVERLAY: 3D Cabin Seat & CAPT / 00 Pills */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        {anchors.map((anchor) => {
          const isSelected = anchor.id === selectedSeatCode;
          const isMine = anchor.id === mySeatCode;
          const flight = getFlightConfig(activeFlight);

          return (
            <div
              key={anchor.id}
              ref={(el) => {
                labelElsRef.current[anchor.id] = el;
              }}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (anchor.isPilot) {
                    jumpToZone("pilot");
                    onOpenPilotCard();
                  } else if (anchor.seat) {
                    corridorRef.current.targetZ = THREE.MathUtils.clamp(anchor.worldPos.z + 3.2, MIN_Z, MAX_Z);
                    onSelectSeat(anchor.seat, anchor.booking);
                  }
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  cursor: "pointer",
                }}
              >
                {anchor.isPilot ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, whiteSpace: "nowrap" }}>
                    <div
                      className="font-mono-tech"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        padding: "2px 7px",
                        borderRadius: 9999,
                        background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
                        border: "1px solid rgba(180,83,9,0.55)",
                        fontSize: 8.5,
                        color: "#78350F",
                      }}
                    >
                      <ShieldCheck size={10} strokeWidth={2.5} />
                      <span>CAPT / 00</span>
                    </div>
                    <div style={{ padding: "2px 8px", borderRadius: 9999, background: "#0F172A", color: "#FDE68A", fontSize: 9, fontWeight: 800 }}>
                      {CREATOR_HANDLE}
                    </div>
                  </div>
                ) : anchor.booking ? (
                  <div
                    style={{
                      padding: "2px 7px",
                      borderRadius: 9999,
                      background: isMine ? "#ECFDF5" : "rgba(255,255,255,0.96)",
                      border: `1.5px solid ${isMine ? "#059669" : flight.accent}`,
                      color: "#0F172A",
                      fontSize: 9.5,
                      fontWeight: 800,
                      boxShadow: "0 3px 10px rgba(15,23,42,0.16)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {anchor.booking.handle}
                  </div>
                ) : (
                  <div
                    className="font-mono-tech"
                    style={{
                      padding: "2px 6px",
                      borderRadius: 9999,
                      background: isSelected ? "#D97706" : "rgba(255,255,255,0.92)",
                      border: `1px solid ${isSelected ? "#78350F" : "rgba(15,23,42,0.22)"}`,
                      color: isSelected ? "#FFFFFF" : "#0F172A",
                      fontSize: 9,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {anchor.id}
                  </div>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Mode UI */}
      {mode === "hangar" ? (
        <>
          {/* Tightened Hero Stack (leaves center sky band wide open for both 3D jets!) */}
          <div
            style={{
              position: "fixed",
              top: "max(62px, calc(env(safe-area-inset-top) + 56px))",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 20,
              width: "min(94vw, 640px)",
              textAlign: "center",
              pointerEvents: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 5,
            }}
          >
            <span
              className="glass-pill font-mono-tech"
              style={{
                padding: "3px 10px",
                borderRadius: 9999,
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "#0284C7",
                textTransform: "uppercase",
              }}
            >
              DEPARTING 2026 • DELAYED BY DELUSIONS
            </span>
            <h1
              className="font-display"
              style={{
                fontSize: "clamp(1.6rem, 5vw, 2.75rem)",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                lineHeight: 1.03,
                color: "#0F172A",
              }}
            >
              Escape 2026 Before It Gets Worse.
            </h1>
            <p
              style={{
                fontSize: "clamp(0.78rem, 2.1vw, 0.92rem)",
                fontWeight: 600,
                color: "#1E293B",
                maxWidth: 460,
                lineHeight: 1.3,
              }}
            >
              Pack your &ldquo;gym from Monday&rdquo; lies &amp; pick a seat. No refunds on heartbreak.
            </p>
          </div>

          {/* Full Plane Sarcastic Toast */}
          {fullToast && (
            <div
              className="glass-card"
              style={{
                position: "fixed",
                bottom: "max(220px, calc(env(safe-area-inset-bottom) + 214px))",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 60,
                width: "min(90vw, 360px)",
                padding: "10px 14px",
                borderRadius: 14,
                border: "1.5px solid rgba(225, 29, 72, 0.4)",
                textAlign: "center",
                fontSize: 12,
                fontWeight: 700,
                color: "#881337",
              }}
            >
              {fullToast}
            </div>
          )}

          {/* Clean Bottom Dock: Slim 1-Line Ticker Strip + Side-by-Side 2-Col Fleet Cards */}
          <div
            style={{
              position: "fixed",
              left: 0,
              right: 0,
              bottom: "max(48px, calc(env(safe-area-inset-bottom) + 42px))",
              zIndex: 28,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
              padding: "0 14px",
            }}
          >
            {/* Slim 1-line Fade-Masked Witty Ticker Strip */}
            <div
              className="hangar-ticker-mask"
              style={{
                width: "100%",
                maxWidth: 720,
                overflow: "hidden",
                padding: "4px 0",
                borderRadius: 9999,
                background: "rgba(255, 255, 255, 0.72)",
                border: "1px solid rgba(255, 255, 255, 0.92)",
              }}
            >
              <div
                className="hangar-ticker-track font-mono-tech"
                style={{ fontSize: 9.5, fontWeight: 700, color: "#0F172A", letterSpacing: "0.03em" }}
              >
                <span>{WITTY_TICKER}</span>
                <span>{WITTY_TICKER}</span>
              </div>
            </div>

            {/* Compact 3-Step Flow Guide right above fleet cards */}
            <div
              className="font-mono-tech"
              style={{
                width: "100%",
                maxWidth: 720,
                textAlign: "center",
                padding: "5px 10px",
                borderRadius: 9999,
                background: "rgba(15, 23, 42, 0.86)",
                color: "#F8FAFC",
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: "0.02em",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.16)",
              }}
            >
              1. Pick Jet → 2. Walk Aisle &amp; Tap Seat → 3. Drop Story Pass
            </div>

            {/* Side-by-Side 2-Column (or 3-Column when C unlocks) Non-Overlapping Grid */}
            <div
              style={{
                width: "100%",
                maxWidth: 720,
                display: "grid",
                gridTemplateColumns: `repeat(${visibleFlights.length >= 3 ? 3 : 2}, minmax(0, 1fr))`,
                gap: 10,
              }}
            >
              {visibleFlights.map((flight) => {
                const count = countPassengerSeats(bookings, flight.code);
                const isFull = count >= flight.capacity;
                const ctaBg = isFull
                  ? "linear-gradient(90deg, #E11D48 0%, #BE123C 100%)"
                  : flight.code === "AX-2027B"
                  ? "linear-gradient(90deg, #6366F1 0%, #7C3AED 100%)"
                  : flight.code === "AX-2027C"
                  ? "linear-gradient(90deg, #14B8A6 0%, #0D9488 100%)"
                  : "linear-gradient(90deg, #0EA5E9 0%, #2563EB 100%)";
                const ctaShadow = isFull
                  ? "0 10px 22px -6px rgba(225, 29, 72, 0.45)"
                  : flight.code === "AX-2027B"
                  ? "0 10px 22px -6px rgba(99, 102, 241, 0.48)"
                  : flight.code === "AX-2027C"
                  ? "0 10px 22px -6px rgba(20, 184, 166, 0.46)"
                  : "0 10px 22px -6px rgba(14, 165, 233, 0.48)";
                const ctaRing = isFull
                  ? "0 0 0 1px rgba(225, 29, 72, 0.25)"
                  : flight.code === "AX-2027B"
                  ? "0 0 0 1px rgba(99, 102, 241, 0.28)"
                  : flight.code === "AX-2027C"
                  ? "0 0 0 1px rgba(20, 184, 166, 0.28)"
                  : "0 0 0 1px rgba(14, 165, 233, 0.28)";

                return (
                  <button
                    key={flight.code}
                    type="button"
                    onClick={() => handleJetClick(flight.code)}
                    className="glass-card fleet-card-tap"
                    style={{
                      borderRadius: 20,
                      padding: "11px 11px 10px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 5,
                      border: `1.5px solid ${flight.accent}55`,
                      textAlign: "left",
                      cursor: "pointer",
                      minWidth: 0,
                      width: "100%",
                    }}
                  >
                    <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                      <span className="font-mono-tech" style={{ fontSize: 9.5, fontWeight: 700, color: flight.accent }}>
                        {flight.code}
                      </span>
                      <span
                        className="font-mono-tech"
                        style={{
                          fontSize: 8.5,
                          fontWeight: 700,
                          padding: "2px 6px",
                          borderRadius: 9999,
                          background: isFull ? "#E11D48" : flight.accentSoft,
                          color: isFull ? "#FFFFFF" : flight.accent,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {isFull ? "FULL" : `${count}/${flight.capacity}`}
                      </span>
                    </div>

                    <div
                      className="font-display"
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: "#0F172A",
                        lineHeight: 1.15,
                      }}
                    >
                      {flight.label}
                    </div>

                    <div
                      style={{
                        fontSize: 9.5,
                        fontWeight: 600,
                        color: "#334155",
                        lineHeight: 1.25,
                      }}
                    >
                      {flight.subtitle}
                    </div>

                    <div
                      style={{
                        width: "100%",
                        marginTop: 4,
                        display: "flex",
                        flexDirection: "column",
                        gap: 3,
                      }}
                    >
                      <span
                        className="font-mono-tech"
                        style={{
                          fontSize: 8,
                          fontWeight: 700,
                          letterSpacing: "0.06em",
                          color: isFull ? "#BE123C" : flight.accent,
                        }}
                      >
                        {isFull ? "TRY BACKUP JET" : `BOARD ${flight.code}`}
                      </span>
                      <div
                        className="fleet-cta-pill font-display"
                        style={{
                          width: "100%",
                          padding: "11px 10px",
                          borderRadius: 12,
                          background: ctaBg,
                          color: "#FFFFFF",
                          fontSize: 12.5,
                          fontWeight: 800,
                          letterSpacing: "-0.01em",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 5,
                          whiteSpace: "nowrap",
                          boxShadow: `${ctaShadow}, ${ctaRing}`,
                        }}
                      >
                        <span>{isFull ? "Full — Backup" : "Enter Cabin"}</span>
                        <ArrowRight size={13} strokeWidth={2.8} style={{ flexShrink: 0 }} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div
          style={{
            position: "fixed",
            bottom: "max(48px, calc(env(safe-area-inset-bottom) + 42px))",
            left: 16,
            zIndex: 38,
          }}
        >
          <VirtualJoystick
            onMove={(dx, dy) => {
              joyVecRef.current = { x: dx, y: dy };
            }}
          />
        </div>
      )}
    </div>
  );
}
