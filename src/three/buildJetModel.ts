import * as THREE from "three";
import type { SharedResources } from "./materialsAndGeos";

/**
 * Builds a sleek procedural 3D luxury commercial twinjet for the Sky Hangar view.
 * Nose points toward +X by default. Uses shared materials + local geometries
 * tracked for clean disposal on unmount.
 */
export function buildJetModel(
  res: SharedResources,
  accentHex: number,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const jet = new THREE.Group();

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.25,
  });

  // Fuselage main cylinder along X axis
  const fuselageGeo = new THREE.CylinderGeometry(0.46, 0.44, 4.4, 24);
  fuselageGeo.rotateZ(Math.PI / 2);
  disposables.push(fuselageGeo);
  const fuselage = new THREE.Mesh(fuselageGeo, res.mats.pearlHull);
  jet.add(fuselage);

  // Aerodynamic nose cone (+X)
  const noseGeo = new THREE.SphereGeometry(0.46, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  noseGeo.rotateZ(-Math.PI / 2);
  noseGeo.scale(1.65, 1, 1);
  disposables.push(noseGeo);
  const nose = new THREE.Mesh(noseGeo, res.mats.pearlHull);
  nose.position.set(2.18, -0.02, 0);
  jet.add(nose);

  // Tapered tail cone (-X)
  const tailGeo = new THREE.CylinderGeometry(0.12, 0.44, 1.85, 22);
  tailGeo.rotateZ(Math.PI / 2);
  disposables.push(tailGeo);
  const tail = new THREE.Mesh(tailGeo, res.mats.pearlHull);
  tail.position.set(-3.12, 0.08, 0);
  jet.add(tail);

  // Tinted cockpit windshield
  const windshieldGeo = new THREE.BoxGeometry(0.5, 0.2, 0.58);
  disposables.push(windshieldGeo);
  const windshield = new THREE.Mesh(windshieldGeo, res.mats.cockpitGlass);
  windshield.position.set(2.26, 0.16, 0);
  windshield.rotation.z = -0.35;
  jet.add(windshield);

  // Livery cheatline stripes on both fuselage sides
  const stripeGeo = new THREE.BoxGeometry(4.9, 0.06, 0.94);
  disposables.push(stripeGeo);
  const stripe = new THREE.Mesh(stripeGeo, accentMat);
  stripe.position.set(-0.2, -0.06, 0);
  jet.add(stripe);

  const goldStripeGeo = new THREE.BoxGeometry(4.5, 0.025, 0.95);
  disposables.push(goldStripeGeo);
  const goldStripe = new THREE.Mesh(goldStripeGeo, res.mats.champagneGold);
  goldStripe.position.set(-0.1, -0.115, 0);
  jet.add(goldStripe);

  // Swept Main Wings (Z axis)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.85, 0);
  wingShape.lineTo(-1.1, 3.1);
  wingShape.lineTo(-1.62, 3.05);
  wingShape.lineTo(-0.45, 0);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  disposables.push(wingGeo);

  const rightWing = new THREE.Mesh(wingGeo, res.mats.silverTrim);
  rightWing.position.set(0.35, -0.18, 0.35);
  jet.add(rightWing);

  const leftWing = new THREE.Mesh(wingGeo, res.mats.silverTrim);
  leftWing.scale.z = -1;
  leftWing.position.set(0.35, -0.18, -0.35);
  jet.add(leftWing);

  // Wingtip winglets (accent color)
  const wingletGeo = new THREE.BoxGeometry(0.42, 0.56, 0.05);
  disposables.push(wingletGeo);
  const rWinglet = new THREE.Mesh(wingletGeo, accentMat);
  rWinglet.position.set(-1.05, 0.06, 3.42);
  rWinglet.rotation.x = 0.25;
  jet.add(rWinglet);
  const lWinglet = new THREE.Mesh(wingletGeo, accentMat);
  lWinglet.position.set(-1.05, 0.06, -3.42);
  lWinglet.rotation.x = -0.25;
  jet.add(lWinglet);

  // Twin Turbofan Engines under wings
  const engGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.92, 18);
  engGeo.rotateZ(Math.PI / 2);
  disposables.push(engGeo);
  const intakeGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16);
  intakeGeo.rotateZ(Math.PI / 2);
  disposables.push(intakeGeo);

  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(engGeo, res.mats.pearlHull);
    engine.position.set(0.35, -0.44, side * 1.48);
    jet.add(engine);

    const intake = new THREE.Mesh(intakeGeo, res.mats.darkMetal);
    intake.position.set(0.79, -0.44, side * 1.48);
    jet.add(intake);
  }

  // Swept Vertical Tailfin (-X)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.8, 0);
  finShape.lineTo(-0.35, 1.52);
  finShape.lineTo(-1.05, 1.52);
  finShape.lineTo(-0.4, 0);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  disposables.push(finGeo);

  const fin = new THREE.Mesh(finGeo, accentMat);
  fin.position.set(-2.75, 0.34, -0.035);
  jet.add(fin);

  // Gold leading strip on tailfin
  const finGoldGeo = new THREE.BoxGeometry(0.14, 1.48, 0.11);
  disposables.push(finGoldGeo);
  const finGold = new THREE.Mesh(finGoldGeo, res.mats.champagneGold);
  finGold.position.set(-2.62, 1.05, 0);
  finGold.rotation.z = 0.62;
  jet.add(finGold);

  // Horizontal Stabilizers
  const stabGeo = new THREE.BoxGeometry(0.65, 0.06, 2.35);
  disposables.push(stabGeo);
  const stab = new THREE.Mesh(stabGeo, res.mats.silverTrim);
  stab.position.set(-3.28, 0.18, 0);
  jet.add(stab);

  return jet;
}
