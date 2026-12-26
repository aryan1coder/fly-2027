import * as THREE from "three";
import { CABIN_ROWS, CABIN_SEATS, isCaptainSeat } from "../data/seats";
import type { CabinSeat, FlightCode, SeatBooking } from "../types/flight";
import { buildAvatarBust, type AnimatedAvatar } from "./buildAvatarBust";
import {
  createAvionicsTexture,
  createSideWindowTexture,
  createWindshieldTexture,
} from "./cockpitDisplay";
import type { SharedResources } from "./materialsAndGeos";

export interface SeatAnchor {
  id: string;
  seat: CabinSeat | null;
  isPilot?: boolean;
  worldPos: THREE.Vector3;
  booking: SeatBooking | null;
}

export interface BuiltCabin {
  group: THREE.Group;
  hitboxes: THREE.Object3D[];
  anchors: SeatAnchor[];
  avatars: AnimatedAvatar[];
  podMap: Map<string, THREE.Group>;
  focusRing: THREE.Mesh;
  updateCockpit: (elapsedSec: number, isArrived: boolean, countdownText: string) => void;
  disposeExtras: () => void;
}

/** Z coordinate along the corridor axis (-Z = forward toward cockpit, +Z = tail) */
export function getRowWorldZ(row: number): number {
  if (row === 1) return -9.4;
  if (row === 2) return -7.1;
  return -4.8 + (row - 3) * 1.62;
}

/** X coordinate across the cabin (~1.2x wider clearance for spacious mobile view) */
export function getColWorldX(col: "A" | "B" | "C" | "D"): number {
  switch (col) {
    case "A":
      return -2.18;
    case "B":
      return -1.24;
    case "C":
      return 1.24;
    case "D":
      return 2.18;
  }
}

export function getZoneLabelForZ(z: number): string {
  if (z <= -7.6) return "CAPT / 00 • COCKPIT";
  if (z <= -5.2) return "FIRST CLASS • ROWS 1–2";
  if (z >= -1.2 && z <= 1.2) return "EXIT • ROW 6";
  if (z >= 7.8) return "TAIL • ROW 12";
  const row = Math.max(3, Math.min(12, Math.round((z + 4.8) / 1.62) + 3));
  return `ECONOMY • ROW ${row}`;
}

export function buildCabinInterior(
  res: SharedResources,
  activeFlight: FlightCode,
  bookings: SeatBooking[],
  selectedSeatCode: string | null,
  mySeatCode: string | null
): BuiltCabin {
  const group = new THREE.Group();
  const hitboxes: THREE.Object3D[] = [];
  const anchors: SeatAnchor[] = [];
  const avatars: AnimatedAvatar[] = [];
  const podMap = new Map<string, THREE.Group>();
  const extraGeos: THREE.BufferGeometry[] = [];
  const extraMats: THREE.Material[] = [];

  const accentMat =
    activeFlight === "AX-2027B"
      ? res.mats.indigo
      : activeFlight === "AX-2027C"
      ? res.mats.teal
      : res.mats.royalBlue;

  const flightBookings = bookings.filter(
    (b) => b.flight_code === activeFlight && !isCaptainSeat(b)
  );
  const bookingMap = new Map(flightBookings.map((b) => [b.seat_code.toUpperCase(), b]));

  const corridorLength = 26.8;

  // 1. Full Closed Curved Fuselage Interior Barrel along Z axis (wider ~3.22m radius)
  const barrelGeo = new THREE.CylinderGeometry(3.22, 3.22, corridorLength, 28, 1, true);
  barrelGeo.rotateX(Math.PI / 2);
  extraGeos.push(barrelGeo);
  const barrel = new THREE.Mesh(barrelGeo, res.mats.pearlInterior);
  barrel.position.set(0, 1.32, -0.6);
  group.add(barrel);

  // Flat Floor Deck inside lower barrel
  const floorGeo = new THREE.BoxGeometry(6.2, 0.24, corridorLength);
  extraGeos.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, res.mats.pearlHull);
  floor.position.set(0, -0.12, -0.6);
  group.add(floor);

  // Center Aisle Carpet Runner (x = 0)
  const aisleGeo = new THREE.BoxGeometry(1.32, 0.03, corridorLength - 3.2);
  extraGeos.push(aisleGeo);
  const aisle = new THREE.Mesh(aisleGeo, res.mats.carpetAisle);
  aisle.position.set(0, 0.015, 0.1);
  group.add(aisle);

  // First Class Champagne Carpet (Rows 1–2)
  const firstCarpetGeo = new THREE.BoxGeometry(5.6, 0.036, 4.9);
  extraGeos.push(firstCarpetGeo);
  const firstCarpet = new THREE.Mesh(firstCarpetGeo, res.mats.carpetFirst);
  firstCarpet.position.set(0, 0.02, -8.3);
  group.add(firstCarpet);

  // Subtle Twin LED Aisle Edge Light Strips
  const aisleLedGeo = new THREE.BoxGeometry(0.042, 0.024, corridorLength - 3.6);
  extraGeos.push(aisleLedGeo);
  for (const side of [-0.67, 0.67]) {
    const strip = new THREE.Mesh(aisleLedGeo, res.mats.ledCool);
    strip.position.set(side, 0.028, 0.1);
    group.add(strip);
  }

  // Twin Overhead Ceiling Cove LED Strips
  const coveLedGeo = new THREE.BoxGeometry(0.1, 0.045, corridorLength - 3.4);
  extraGeos.push(coveLedGeo);
  for (const side of [-1.42, 1.42]) {
    const cove = new THREE.Mesh(coveLedGeo, res.mats.ledWarm);
    cove.position.set(side, 2.74, -0.2);
    group.add(cove);
  }

  // Sculpted Overhead Luggage Bin Valences + Warm Recessed Ceiling Panels
  const binGeo = new THREE.BoxGeometry(1.18, 0.42, corridorLength - 4.0);
  extraGeos.push(binGeo);
  for (const side of [-2.3, 2.3]) {
    const bin = new THREE.Mesh(binGeo, res.mats.creamShell);
    bin.position.set(side, 2.42, -0.1);
    bin.rotation.z = side < 0 ? -0.3 : 0.3;
    group.add(bin);
  }

  // Soft center ceiling light wash strip (matches clean vaulted reference cabin)
  const centerCeilingGeo = new THREE.PlaneGeometry(1.5, corridorLength - 3.6);
  centerCeilingGeo.rotateX(Math.PI / 2);
  extraGeos.push(centerCeilingGeo);
  const centerCeilingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
  });
  extraMats.push(centerCeilingMat);
  const centerCeiling = new THREE.Mesh(centerCeilingGeo, centerCeilingMat);
  centerCeiling.position.set(0, 2.92, -0.2);
  group.add(centerCeiling);

  // Subtle bulkhead wall wings framing the arched open cockpit doorway ahead
  const bulkheadWingGeo = new THREE.BoxGeometry(2.05, 3.1, 0.18);
  extraGeos.push(bulkheadWingGeo);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(bulkheadWingGeo, res.mats.pearlInterior);
    wing.position.set(side * 2.15, 1.5, -11.24);
    group.add(wing);
  }
  const doorwayHeaderGeo = new THREE.BoxGeometry(2.4, 0.56, 0.18);
  extraGeos.push(doorwayHeaderGeo);
  const doorwayHeader = new THREE.Mesh(doorwayHeaderGeo, res.mats.pearlInterior);
  doorwayHeader.position.set(0, 2.86, -11.24);
  group.add(doorwayHeader);

  // Aft Pressure Bulkhead
  const aftWallGeo = new THREE.CircleGeometry(3.22, 24);
  extraGeos.push(aftWallGeo);
  const aftWall = new THREE.Mesh(aftWallGeo, res.mats.pearlHull);
  aftWall.position.set(0, 1.32, 12.6);
  aftWall.rotation.y = Math.PI;
  group.add(aftWall);

  // Layered Panoramic Cockpit Windshield + Metallic Mullions + Glass Avionics Strip
  const windshieldTex = createWindshieldTexture();
  const avionicsTex = createAvionicsTexture();

  const windshieldGeo = new THREE.CircleGeometry(2.68, 32, 0, Math.PI);
  extraGeos.push(windshieldGeo);
  const windshieldMat = new THREE.MeshBasicMaterial({
    map: windshieldTex.texture,
    toneMapped: false,
  });
  extraMats.push(windshieldMat);
  const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  windshield.position.set(0, 1.18, -13.68);
  group.add(windshield);

  // Outer curved metallic brow frame around windshield
  const windshieldBrowGeo = new THREE.TorusGeometry(2.68, 0.085, 8, 32, Math.PI);
  extraGeos.push(windshieldBrowGeo);
  const windshieldBrow = new THREE.Mesh(windshieldBrowGeo, res.mats.darkMetal);
  windshieldBrow.position.set(0, 1.18, -13.62);
  group.add(windshieldBrow);

  // Slim metallic windshield mullions (center + angled left/right pillars)
  const centerPillarGeo = new THREE.BoxGeometry(0.08, 2.66, 0.14);
  extraGeos.push(centerPillarGeo);
  const centerPillar = new THREE.Mesh(centerPillarGeo, res.mats.darkMetal);
  centerPillar.position.set(0, 2.5, -13.56);
  group.add(centerPillar);

  const sidePillarGeo = new THREE.BoxGeometry(0.068, 2.45, 0.12);
  extraGeos.push(sidePillarGeo);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(sidePillarGeo, res.mats.silverTrim);
    pillar.position.set(side * 1.18, 2.24, -13.55);
    pillar.rotation.z = side * 0.28;
    group.add(pillar);
  }

  // Subtle translucent glass reflection sheen just in front of sky dome
  const sheenGeo = new THREE.CircleGeometry(2.64, 24, 0, Math.PI);
  extraGeos.push(sheenGeo);
  const sheenMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });
  extraMats.push(sheenMat);
  const sheen = new THREE.Mesh(sheenGeo, sheenMat);
  sheen.position.set(0, 1.18, -13.62);
  group.add(sheen);

  // Cockpit Glare Shield Housing
  const glareShieldGeo = new THREE.BoxGeometry(5.35, 0.94, 1.44);
  extraGeos.push(glareShieldGeo);
  const glareShield = new THREE.Mesh(glareShieldGeo, res.mats.darkMetal);
  glareShield.position.set(0, 0.56, -13.55);
  group.add(glareShield);

  // Sleek curved glass cockpit avionics strip facing the cabin (FL380 • 0.85 MACH • 2027° • live countdown + radar arc)
  const avionicsGeo = new THREE.PlaneGeometry(3.25, 0.74, 16, 1);
  // Gently bend the avionics strip into a curved cockpit panel
  const posAttr = avionicsGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    posAttr.setZ(i, -(vx * vx) * 0.036);
  }
  avionicsGeo.computeVertexNormals();
  extraGeos.push(avionicsGeo);

  const avionicsMat = new THREE.MeshBasicMaterial({
    map: avionicsTex.texture,
    toneMapped: false,
  });
  extraMats.push(avionicsMat);
  const avionicsStrip = new THREE.Mesh(avionicsGeo, avionicsMat);
  avionicsStrip.position.set(0, 2.28, -13.22);
  avionicsStrip.rotation.x = 0.04;
  group.add(avionicsStrip);

  // Subtle metallic HUD mounting stalks connecting avionics display to glare shield
  const stalkGeo = new THREE.BoxGeometry(0.055, 1.38, 0.06);
  extraGeos.push(stalkGeo);
  for (const side of [-1.2, 1.2]) {
    const stalk = new THREE.Mesh(stalkGeo, res.mats.darkMetal);
    stalk.position.set(side, 1.44, -13.28);
    group.add(stalk);
  }

  // Soft circular bokeh texture so golden arrival sparks glow cleanly (zero square dots)
  const sparkCanvas = document.createElement("canvas");
  sparkCanvas.width = 64;
  sparkCanvas.height = 64;
  const sctx = sparkCanvas.getContext("2d")!;
  const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, "rgba(255, 251, 235, 1)");
  sg.addColorStop(0.35, "rgba(253, 224, 71, 0.9)");
  sg.addColorStop(1, "rgba(253, 224, 71, 0)");
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const sparkCircleTex = new THREE.CanvasTexture(sparkCanvas);
  sparkCircleTex.colorSpace = THREE.SRGBColorSpace;

  // Lightweight GPU-only golden celebration particle glow (visible only when 2027 arrives)
  const sparkCount = 68;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkBaseY = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkPositions[i * 3] = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 4.2 - 2.1;
    const by = 1.1 + ((((Math.sin(i * 78.233) * 19341.123) % 1) + 1) % 1) * 2.3;
    sparkBaseY[i] = by;
    sparkPositions[i * 3 + 1] = by;
    sparkPositions[i * 3 + 2] = -13.38 + ((i % 7) - 3) * 0.08;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
  extraGeos.push(sparkGeo);
  const sparkMat = new THREE.PointsMaterial({
    map: sparkCircleTex,
    color: 0xfef08a,
    size: 0.16,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  extraMats.push(sparkMat);
  const arrivalSparks = new THREE.Points(sparkGeo, sparkMat);
  arrivalSparks.visible = false;
  group.add(arrivalSparks);

  const archGeo = new THREE.TorusGeometry(3.0, 0.065, 8, 28, Math.PI);
  extraGeos.push(archGeo);
  const firstArch = new THREE.Mesh(archGeo, res.mats.champagneGold);
  firstArch.position.set(0, 0.12, -11.2);
  group.add(firstArch);

  // Reusable Glowing Floor Focus Ring
  const focusRing = new THREE.Mesh(res.geos.focusRing, res.mats.focusRingGold);
  focusRing.position.set(0, 0.045, 0);
  focusRing.visible = false;
  group.add(focusRing);

  // 2. CAPT / 00 Pilot Seat at Center Cockpit Nose (z = -12.15, facing +Z so Captain greets you!)
  const captGroup = new THREE.Group();
  captGroup.position.set(0, 0, -12.15);
  captGroup.rotation.y = Math.PI / 2; // Seat front faces +Z (toward corridor camera)

  const captFoot = new THREE.Mesh(res.geos.seatFoot, res.mats.darkMetal);
  captFoot.position.set(0, 0.025, 0);
  captGroup.add(captFoot);

  const captLeg = new THREE.Mesh(res.geos.seatLeg, res.mats.silverTrim);
  captLeg.position.set(0, 0.14, 0);
  captGroup.add(captLeg);

  const captPan = new THREE.Mesh(res.geos.seatBase, res.mats.champagneGold);
  captPan.position.set(0, 0.28, 0);
  captGroup.add(captPan);

  const captBack = new THREE.Mesh(res.geos.seatBack, res.mats.captainSuit);
  captBack.position.set(0.32, 0.34, 0);
  captBack.rotation.z = -0.14;
  captGroup.add(captBack);

  const captAvatar = buildAvatarBust(
    res,
    { gender: "male", isPilot: true, phase: 0 },
    extraMats
  );
  captAvatar.group.position.set(-0.02, 0.42, 0);
  captAvatar.baseY = 0.42;
  captGroup.add(captAvatar.group);
  avatars.push(captAvatar);

  const captHit = new THREE.Mesh(res.geos.seatHitbox, res.mats.hitboxInvisible);
  captHit.position.set(0, 0.65, 0);
  captHit.userData = { type: "pilot" };
  captGroup.add(captHit);
  hitboxes.push(captHit);

  group.add(captGroup);
  podMap.set("CAPT-00", captGroup);

  anchors.push({
    id: "CAPT-00",
    seat: null,
    isPilot: true,
    worldPos: new THREE.Vector3(0, 1.42, -12.15),
    booking: null,
  });

  // 3. Rounded Oval Side Windows with Soft Sunlit Cloud Texture (x = ±3.02)
  const sideWindowTex = createSideWindowTexture();
  const sideWindowGlassMat = new THREE.MeshBasicMaterial({
    map: sideWindowTex,
    toneMapped: false,
  });
  extraMats.push(sideWindowGlassMat);

  for (let row = 1; row <= CABIN_ROWS; row++) {
    const z = getRowWorldZ(row);
    for (const side of [-1, 1]) {
      const wFrame = new THREE.Mesh(res.geos.windowFrame, res.mats.creamShell);
      wFrame.position.set(side * 3.05, 1.44, z);
      wFrame.rotation.y = Math.PI / 2;
      wFrame.scale.set(1.02, 1.1, 0.28);
      group.add(wFrame);

      const wGlass = new THREE.Mesh(res.geos.windowGlass, sideWindowGlassMat);
      wGlass.position.set(side * 2.98, 1.44, z);
      wGlass.rotation.y = Math.PI / 2;
      wGlass.scale.set(0.9, 1.0, 0.24);
      group.add(wGlass);
    }
  }

  // 4. All 48 Realistic Sculpted 3D Airline Seats lining Left (A,B) & Right (C,D)
  CABIN_SEATS.forEach((seat, idx) => {
    const booking = bookingMap.get(seat.code) ?? null;
    const isSelected = selectedSeatCode === seat.code;
    const isMine = mySeatCode === seat.code;
    const isFirst = seat.isFirstClass;

    const x = getColWorldX(seat.column);
    const z = getRowWorldZ(seat.row);

    const pod = new THREE.Group();
    pod.position.set(x, 0, z);
    // Rotate -90 deg so seat front faces -Z (down the plane toward cockpit),
    // with subtle inward cant toward the aisle so seats feel inviting!
    pod.rotation.y = -Math.PI / 2 + (x < 0 ? 0.08 : -0.08);

    const seatMat = isSelected
      ? res.mats.selectedGold
      : isMine
      ? res.mats.mineEmerald
      : isFirst
      ? res.mats.champagneLeather
      : res.mats.economyUpholstery;

    const backMat = isSelected
      ? res.mats.selectedGold
      : isMine
      ? res.mats.mineEmerald
      : isFirst
      ? res.mats.champagneGold
      : res.mats.creamShell;

    const headMat = isFirst ? res.mats.champagneGold : accentMat;

    // Pedestal base & foot
    const foot = new THREE.Mesh(res.geos.seatFoot, res.mats.darkMetal);
    foot.position.set(0.02, 0.025, 0);
    pod.add(foot);

    const leg = new THREE.Mesh(res.geos.seatLeg, res.mats.silverTrim);
    leg.position.set(0.04, 0.14, 0);
    pod.add(leg);

    // Contoured seat pan cushion
    const pan = new THREE.Mesh(res.geos.seatBase, seatMat);
    pan.position.set(0, 0.25, 0);
    pan.scale.set(isFirst ? 1.06 : 1, 1, isFirst ? 1.04 : 1);
    pod.add(pan);

    // Angled lumbar backrest shell
    const back = new THREE.Mesh(res.geos.seatBack, backMat);
    back.position.set(0.32, 0.34, 0);
    back.rotation.z = isFirst ? -0.2 : -0.14;
    pod.add(back);

    // Winged ergonomic headrest pillow
    const hrGroup = new THREE.Group();
    hrGroup.position.set(isFirst ? 0.44 : 0.39, 1.02, 0);
    hrGroup.rotation.z = isFirst ? -0.2 : -0.14;
    const hrCenter = new THREE.Mesh(res.geos.seatHeadrest, headMat);
    hrGroup.add(hrCenter);
    for (const side of [-0.21, 0.21]) {
      const wing = new THREE.Mesh(res.geos.seatHeadrestWing, headMat);
      wing.position.set(-0.04, 0, side);
      wing.rotation.y = side < 0 ? 0.32 : -0.32;
      hrGroup.add(wing);
    }
    pod.add(hrGroup);

    // Armrest bolsters + metallic top caps
    for (const side of [-0.31, 0.31]) {
      const arm = new THREE.Mesh(res.geos.seatArm, res.mats.slateUpholstery);
      arm.position.set(0.02, 0.46, side);
      pod.add(arm);
      const cap = new THREE.Mesh(
        res.geos.seatArmCap,
        isFirst ? res.mats.champagneGold : res.mats.silverTrim
      );
      cap.position.set(0.02, 0.55, side);
      pod.add(cap);
    }

    if (isSelected) {
      focusRing.position.set(x, 0.045, z);
      focusRing.material = isFirst ? res.mats.focusRingGold : res.mats.focusRingBlue;
      focusRing.visible = true;
    }

    // Stylized 3D Passenger Bust sitting cleanly in pod
    if (booking) {
      const avatar = buildAvatarBust(
        res,
        {
          gender: booking.avatar_gender,
          vibe: booking.vibe,
          phase: idx * 0.7,
        },
        extraMats
      );
      avatar.group.position.set(-0.02, 0.38, 0);
      avatar.baseY = 0.38;
      pod.add(avatar.group);
      avatars.push(avatar);
    }

    const hit = new THREE.Mesh(res.geos.seatHitbox, res.mats.hitboxInvisible);
    hit.position.set(0, 0.64, 0);
    hit.userData = { type: "seat", seatCode: seat.code };
    pod.add(hit);
    hitboxes.push(hit);

    group.add(pod);
    podMap.set(seat.code, pod);

    anchors.push({
      id: seat.code,
      seat,
      worldPos: new THREE.Vector3(x, booking ? 1.44 : 1.24, z),
      booking,
    });
  });

  let lastSkyUpdate = -1;
  let lastAvionicsUpdate = -1;
  let lastCountdownStr = "";
  let lastArrivedState: boolean | null = null;

  function updateCockpit(elapsedSec: number, isArrived: boolean, countdownText: string) {
    const stateChanged = lastArrivedState !== isArrived;
    if (stateChanged) {
      lastArrivedState = isArrived;
      arrivalSparks.visible = isArrived;
    }

    // Throttle windshield sky redraw to ~10 Hz (smooth clouds, ultra-lightweight GPU/CPU)
    if (stateChanged || lastSkyUpdate < 0 || elapsedSec - lastSkyUpdate >= 0.1) {
      lastSkyUpdate = elapsedSec;
      windshieldTex.update(elapsedSec, isArrived, countdownText);
    }

    // Throttle avionics redraw to ~2 Hz (or instantly on countdown text / arrival change)
    if (
      stateChanged ||
      countdownText !== lastCountdownStr ||
      lastAvionicsUpdate < 0 ||
      elapsedSec - lastAvionicsUpdate >= 0.5
    ) {
      lastAvionicsUpdate = elapsedSec;
      lastCountdownStr = countdownText;
      avionicsTex.update(elapsedSec, isArrived, countdownText);
    }

    if (isArrived) {
      const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        const y = 0.8 + ((sparkBaseY[i] - 0.8 + elapsedSec * (0.28 + (i % 4) * 0.08)) % 2.45);
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }

  return {
    group,
    hitboxes,
    anchors,
    avatars,
    podMap,
    focusRing,
    updateCockpit,
    disposeExtras: () => {
      windshieldTex.dispose();
      avionicsTex.dispose();
      sparkCircleTex.dispose();
      sideWindowTex.dispose();
      extraGeos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
    },
  };
}
