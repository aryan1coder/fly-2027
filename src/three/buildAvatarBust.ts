import * as THREE from "three";
import type { AvatarGender, VibeTag } from "../types/flight";
import type { SharedResources } from "./materialsAndGeos";

export interface AnimatedAvatar {
  group: THREE.Group;
  head: THREE.Group;
  baseY: number;
  phase: number;
}

const VIBE_SHIRT_COLORS: Record<string, number> = {
  "Locked In": 0x0284c7,
  "Main Character": 0xd97706,
  Peaceful: 0x0d9488,
  Delulu: 0x7c3aed,
  Chaos: 0xe11d48,
};

/**
 * Stylized 3D passenger character bust sitting inside a cabin seat pod.
 * Uses smooth shared sphere/capsule geometry with vibe-matched clothing tint
 * and subtle Male / Female hair & captain aviator silhouettes.
 */
export function buildAvatarBust(
  res: SharedResources,
  options: {
    gender: AvatarGender;
    vibe?: VibeTag | string;
    isPilot?: boolean;
    phase: number;
  },
  extraMats: THREE.Material[]
): AnimatedAvatar {
  const group = new THREE.Group();
  const isPilot = Boolean(options.isPilot);

  const shirtHex = isPilot
    ? 0x0f172a
    : VIBE_SHIRT_COLORS[options.vibe ?? "Locked In"] ?? 0x0284c7;

  const shirtMat = isPilot
    ? res.mats.captainSuit
    : new THREE.MeshStandardMaterial({
        color: shirtHex,
        roughness: 0.48,
        metalness: 0.1,
      });
  if (!isPilot) extraMats.push(shirtMat);

  // Rounded capsule shoulders / torso
  const torso = new THREE.Mesh(res.geos.avatarTorso, shirtMat);
  torso.position.set(0, 0.2, 0);
  torso.scale.set(1.05, 0.92, 1.25);
  group.add(torso);

  // Neck
  const skinMat = options.gender === "male" ? res.mats.skinToneA : res.mats.skinToneB;
  const neck = new THREE.Mesh(res.geos.avatarNeck, skinMat);
  neck.position.set(0, 0.41, 0);
  group.add(neck);

  // Head group (rotates gently toward camera/hover!)
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);

  const headMesh = new THREE.Mesh(res.geos.avatarHead, skinMat);
  head.add(headMesh);

  if (isPilot) {
    // Captain peaked cap with champagne-gold band
    const cap = new THREE.Mesh(res.geos.avatarHairMale, res.mats.captainSuit);
    cap.position.set(0, 0.04, 0);
    cap.scale.set(1.08, 0.85, 1.08);
    head.add(cap);

    const brim = new THREE.Mesh(res.geos.avatarCapBrim, res.mats.captainSuit);
    brim.position.set(-0.14, 0.055, 0);
    brim.rotation.z = 0.18;
    head.add(brim);

    const band = new THREE.Mesh(res.geos.captainRing, res.mats.champagneGold);
    band.position.set(0, -0.06, 0);
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.68, 0.68, 0.68);
    head.add(band);

    // Floating gold aviator ring halo behind captain
    const halo = new THREE.Mesh(res.geos.captainRing, res.mats.champagneGold);
    halo.position.set(0.06, 0.02, 0);
    halo.rotation.y = Math.PI / 2;
    head.add(halo);
  } else if (options.gender === "male") {
    const hair = new THREE.Mesh(res.geos.avatarHairMale, res.mats.hairDark);
    hair.position.set(0.015, 0.025, 0);
    head.add(hair);
  } else {
    const hair = new THREE.Mesh(res.geos.avatarHairFemale, res.mats.hairDark);
    hair.position.set(0.03, 0.01, 0);
    hair.scale.set(1.04, 1.12, 1.06);
    head.add(hair);
  }

  group.add(head);

  return {
    group,
    head,
    baseY: 0,
    phase: options.phase,
  };
}
