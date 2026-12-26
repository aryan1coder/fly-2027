import * as THREE from "three";

export interface SharedResources {
  geos: Record<string, THREE.BufferGeometry>;
  mats: Record<string, THREE.Material>;
  dispose: () => void;
}

/**
 * Shared sculpted geometries & calibrated PBR materials registry.
 * Reuses meshes across all 48 seats, clouds, windows, and busts for 60fps
 * performance on Intel UHD and mid-range mobile GPUs.
 */
export function createSharedResources(): SharedResources {
  // Sculpted contoured seat pan with curved front thigh lip
  const panShape = new THREE.Shape();
  panShape.moveTo(-0.34, 0);
  panShape.lineTo(0.32, 0);
  panShape.quadraticCurveTo(0.37, 0.02, 0.37, 0.075);
  panShape.quadraticCurveTo(0.36, 0.145, 0.28, 0.15);
  panShape.lineTo(-0.28, 0.16);
  panShape.quadraticCurveTo(-0.36, 0.16, -0.36, 0.08);
  panShape.closePath();

  const seatPanGeo = new THREE.ExtrudeGeometry(panShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  seatPanGeo.translate(0, 0, -0.28);

  // Contoured angled backrest shell with lumbar curve
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.08, 0);
  backShape.lineTo(0.08, 0);
  backShape.quadraticCurveTo(0.14, 0.22, 0.12, 0.52);
  backShape.quadraticCurveTo(0.1, 0.68, 0.02, 0.72);
  backShape.lineTo(-0.08, 0.7);
  backShape.quadraticCurveTo(-0.02, 0.38, -0.08, 0);
  backShape.closePath();

  const seatBackGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  seatBackGeo.translate(0, 0, -0.27);

  // Winged ergonomic headrest cushion
  const headrestCenterGeo = new THREE.BoxGeometry(0.16, 0.22, 0.36);
  const headrestWingGeo = new THREE.BoxGeometry(0.18, 0.2, 0.07);

  // Armrest console + metallic top cap
  const armConsoleGeo = new THREE.BoxGeometry(0.56, 0.16, 0.075);
  const armCapGeo = new THREE.BoxGeometry(0.58, 0.03, 0.09);

  // Pedestal foot & rail base
  const pedestalGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.24, 10);
  const railFootGeo = new THREE.BoxGeometry(0.46, 0.045, 0.52);

  // Selection / hover rim ring
  const focusRingGeo = new THREE.RingGeometry(0.44, 0.53, 32);
  focusRingGeo.rotateX(-Math.PI / 2);

  const geos: Record<string, THREE.BufferGeometry> = {
    cloudSphere: new THREE.SphereGeometry(1, 14, 10),
    seatBase: seatPanGeo,
    seatBack: seatBackGeo,
    seatHeadrest: headrestCenterGeo,
    seatHeadrestWing: headrestWingGeo,
    seatArm: armConsoleGeo,
    seatArmCap: armCapGeo,
    seatLeg: pedestalGeo,
    seatFoot: railFootGeo,
    focusRing: focusRingGeo,
    firstShell: new THREE.BoxGeometry(1.04, 0.98, 0.08),
    firstOttoman: new THREE.BoxGeometry(0.38, 0.24, 0.56),
    // Avatar bust parts
    avatarHead: new THREE.SphereGeometry(0.175, 18, 14),
    avatarTorso: new THREE.CapsuleGeometry(0.16, 0.18, 8, 14),
    avatarNeck: new THREE.CylinderGeometry(0.055, 0.068, 0.1, 10),
    avatarHairMale: new THREE.SphereGeometry(0.182, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    avatarHairFemale: new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78),
    avatarCapBrim: new THREE.BoxGeometry(0.24, 0.025, 0.2),
    captainRing: new THREE.TorusGeometry(0.29, 0.022, 8, 24),
    // Details
    ledDot: new THREE.SphereGeometry(0.032, 8, 6),
    windowGlass: new THREE.CapsuleGeometry(0.22, 0.22, 6, 12),
    windowFrame: new THREE.CapsuleGeometry(0.26, 0.24, 6, 12),
    seatHitbox: new THREE.BoxGeometry(0.92, 1.24, 0.82),
  };

  const mats: Record<string, THREE.Material> = {
    pearlHull: new THREE.MeshStandardMaterial({
      color: 0xf8fbff,
      roughness: 0.26,
      metalness: 0.1,
    }),
    pearlInterior: new THREE.MeshStandardMaterial({
      color: 0xf1f6fc,
      roughness: 0.52,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
    silverTrim: new THREE.MeshStandardMaterial({
      color: 0xd1dbe7,
      roughness: 0.26,
      metalness: 0.72,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.74,
    }),
    cockpitGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.28,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    }),
    royalBlue: new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.34,
      metalness: 0.18,
    }),
    indigo: new THREE.MeshStandardMaterial({
      color: 0x4f46e5,
      roughness: 0.34,
      metalness: 0.18,
    }),
    teal: new THREE.MeshStandardMaterial({
      color: 0x0d9488,
      roughness: 0.34,
      metalness: 0.18,
    }),
    champagneGold: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.24,
      metalness: 0.72,
    }),
    champagneLeather: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.44,
      metalness: 0.04,
    }),
    creamShell: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.08,
    }),
    economyUpholstery: new THREE.MeshStandardMaterial({
      color: 0xcfe2f5,
      roughness: 0.62,
      metalness: 0.04,
    }),
    slateUpholstery: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.56,
      metalness: 0.08,
    }),
    selectedGold: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.52,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
    }),
    mineEmerald: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.32,
      metalness: 0.3,
      emissive: 0x059669,
      emissiveIntensity: 0.22,
    }),
    focusRingBlue: new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
    focusRingGold: new THREE.MeshBasicMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
    carpetAisle: new THREE.MeshStandardMaterial({
      color: 0xe2ebf5,
      roughness: 0.88,
      metalness: 0.02,
    }),
    carpetFirst: new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.82,
      metalness: 0.04,
    }),
    windowSky: new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
    }),
    ledWarm: new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    }),
    ledCool: new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
    }),
    cloudMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      emissive: 0xe6f0fb,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.82,
    }),
    skinToneA: new THREE.MeshStandardMaterial({
      color: 0xf1c29b,
      roughness: 0.6,
      metalness: 0.02,
    }),
    skinToneB: new THREE.MeshStandardMaterial({
      color: 0xe6ae82,
      roughness: 0.6,
      metalness: 0.02,
    }),
    hairDark: new THREE.MeshStandardMaterial({
      color: 0x261c15,
      roughness: 0.72,
      metalness: 0.05,
    }),
    captainSuit: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.44,
      metalness: 0.2,
    }),
    hitboxInvisible: new THREE.MeshBasicMaterial({
      visible: false,
    }),
  };

  function dispose() {
    Object.values(geos).forEach((g) => g.dispose());
    Object.values(mats).forEach((m) => m.dispose());
  }

  return { geos, mats, dispose };
}
