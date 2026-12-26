import * as THREE from "three";

export interface DynamicCockpitTexture {
  texture: THREE.CanvasTexture;
  update: (elapsedSec: number, isArrived: boolean, countdownText: string) => void;
  dispose: () => void;
}

const CLOUD_PUFFS = [
  { x: 0.08, y: 0.62, r: 0.09, s: 0.014 },
  { x: 0.16, y: 0.65, r: 0.075, s: 0.014 },
  { x: 0.34, y: 0.52, r: 0.065, s: 0.009 },
  { x: 0.42, y: 0.54, r: 0.082, s: 0.009 },
  { x: 0.64, y: 0.6, r: 0.095, s: 0.017 },
  { x: 0.72, y: 0.58, r: 0.07, s: 0.017 },
  { x: 0.88, y: 0.48, r: 0.06, s: 0.011 },
  { x: 0.25, y: 0.74, r: 0.11, s: 0.022 },
  { x: 0.55, y: 0.78, r: 0.12, s: 0.026 },
  { x: 0.82, y: 0.76, r: 0.1, s: 0.02 },
];

const SPARK_SEEDS = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 0.371) % 1,
  y: (i * 0.619) % 0.85,
  r: 1.8 + (i % 4) * 1.1,
  phase: i * 1.3,
  gold: i % 2 === 0,
}));

export function createWindshieldTexture(): DynamicCockpitTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  function draw(elapsedSec: number, isArrived: boolean) {
    const w = canvas.width;
    const h = canvas.height;

    // 1. Sky gradient (sunlit pearl-sky vs golden New Year sunrise)
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (isArrived) {
      sky.addColorStop(0, "#1E3A8A");
      sky.addColorStop(0.28, "#3B82F6");
      sky.addColorStop(0.56, "#F59E0B");
      sky.addColorStop(0.78, "#FDE68A");
      sky.addColorStop(1, "#FFFBEB");
    } else {
      sky.addColorStop(0, "#1D4ED8");
      sky.addColorStop(0.32, "#38BDF8");
      sky.addColorStop(0.66, "#BAE6FD");
      sky.addColorStop(0.86, "#E0F2FE");
      sky.addColorStop(1, "#FEF3C7");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Distant sun disc + horizon glow
    const sunX = isArrived ? w * 0.5 : w * 0.68;
    const sunY = isArrived ? h * 0.64 : h * 0.42;
    const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, isArrived ? 320 : 220);
    if (isArrived) {
      glow.addColorStop(0, "rgba(255, 251, 235, 0.98)");
      glow.addColorStop(0.24, "rgba(253, 224, 71, 0.8)");
      glow.addColorStop(0.6, "rgba(251, 146, 60, 0.34)");
      glow.addColorStop(1, "rgba(251, 146, 60, 0)");
    } else {
      glow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      glow.addColorStop(0.3, "rgba(254, 243, 199, 0.58)");
      glow.addColorStop(1, "rgba(254, 243, 199, 0)");
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Subtle crisp horizon haze band
    const haze = ctx.createLinearGradient(0, h * 0.68, 0, h);
    haze.addColorStop(0, isArrived ? "rgba(254, 243, 199, 0)" : "rgba(240, 249, 255, 0)");
    haze.addColorStop(1, isArrived ? "rgba(255, 251, 235, 0.92)" : "rgba(254, 243, 199, 0.85)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    // 3. Gently drifting sunlit cloud banks
    for (const c of CLOUD_PUFFS) {
      const drift = (c.x + elapsedSec * c.s) % 1.32 - 0.16;
      const cx = drift * w;
      const cy = c.y * h;
      const rx = c.r * w * 1.4;
      const ry = c.r * h * 0.72;

      const cg = ctx.createRadialGradient(cx, cy - ry * 0.2, 6, cx, cy, rx);
      if (isArrived) {
        cg.addColorStop(0, "rgba(255, 251, 235, 0.92)");
        cg.addColorStop(0.55, "rgba(254, 215, 170, 0.6)");
        cg.addColorStop(1, "rgba(254, 215, 170, 0)");
      } else {
        cg.addColorStop(0, "rgba(255, 255, 255, 0.94)");
        cg.addColorStop(0.55, "rgba(224, 242, 254, 0.56)");
        cg.addColorStop(1, "rgba(224, 242, 254, 0)");
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.restore();
    }

    // 4. Celebration sparks across the sunrise windshield when 2027 arrives
    if (isArrived) {
      for (const s of SPARK_SEEDS) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(elapsedSec * 2.4 + s.phase));
        const sy = ((s.y - elapsedSec * 0.03) % 0.85 + 0.85) % 0.85;
        ctx.fillStyle = s.gold
          ? `rgba(254, 240, 138, ${twinkle.toFixed(2)})`
          : `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, sy * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Crisp diagonal glass reflection sheen streaks
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(w * 0.16, 0);
    ctx.lineTo(w * 0.25, 0);
    ctx.lineTo(w * 0.11, h);
    ctx.lineTo(w * 0.02, h);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.09;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, 0);
    ctx.lineTo(w * 0.68, 0);
    ctx.lineTo(w * 0.56, h);
    ctx.lineTo(w * 0.5, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    texture.needsUpdate = true;
  }

  draw(0, false);

  return {
    texture,
    update: (elapsedSec, isArrived) => draw(elapsedSec, isArrived),
    dispose: () => texture.dispose(),
  };
}

export function createAvionicsTexture(): DynamicCockpitTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 240;
  const ctx = canvas.getContext("2d")!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  function drawPanelBox(x: number, y: number, bw: number, bh: number, stroke: string) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 18);
    ctx.fill();
    ctx.stroke();
  }

  function draw(elapsedSec: number, isArrived: boolean, countdownText: string) {
    const w = canvas.width;
    const h = canvas.height;

    // Glass cockpit bezel background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#020617");
    bg.addColorStop(1, "#0B1220");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle scanline top accent
    ctx.fillStyle = isArrived ? "#F59E0B" : "#0284C7";
    ctx.fillRect(0, 0, w, 5);

    // LEFT PFD: ALT / SPD / HDG
    drawPanelBox(24, 24, 292, 192, isArrived ? "rgba(251,191,36,0.55)" : "rgba(56,189,248,0.45)");
    ctx.font = "700 18px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText("ALTITUDE", 48, 62);
    ctx.fillText("SPEED", 48, 122);
    ctx.fillText("HEADING", 48, 182);

    ctx.textAlign = "right";
    ctx.font = "700 28px 'JetBrains Mono', monospace";
    ctx.fillStyle = isArrived ? "#FCD34D" : "#38BDF8";
    ctx.fillText(isArrived ? "000 FT" : "FL380", 292, 65);
    ctx.fillStyle = isArrived ? "#34D399" : "#E0F2FE";
    ctx.fillText(isArrived ? "LANDED" : "0.85 MACH", 292, 125);
    ctx.fillStyle = "#FCD34D";
    ctx.fillText("2027°", 292, 185);
    ctx.textAlign = "left";

    // CENTER EICAS: LIVE COUNTDOWN → ARRIVED
    drawPanelBox(338, 24, 348, 192, isArrived ? "#F59E0B" : "rgba(251,191,36,0.65)");
    ctx.textAlign = "center";
    ctx.font = "700 17px 'JetBrains Mono', monospace";
    ctx.fillStyle = isArrived ? "#FCD34D" : "#38BDF8";
    ctx.fillText(
      isArrived ? "TOUCHDOWN • JAN 1, 2027" : "AX-2027 • ARYAN AIR",
      w / 2,
      68
    );

    ctx.font = "700 38px 'JetBrains Mono', monospace";
    ctx.fillStyle = isArrived ? "#FEF08A" : "#FFFFFF";
    ctx.fillText(isArrived ? "ARRIVED • 2027" : countdownText, w / 2, 134);

    ctx.font = "700 16px 'JetBrains Mono', monospace";
    ctx.fillStyle = isArrived ? "#34D399" : "#94A3B8";
    ctx.fillText(
      isArrived ? "WELCOME TO YOUR YEAR" : "EN ROUTE → JAN 1, 2027",
      w / 2,
      180
    );
    ctx.textAlign = "left";

    // RIGHT ND: TINY RADAR / FLIGHT-PATH ARC TO 2027
    drawPanelBox(708, 24, 292, 192, isArrived ? "rgba(52,211,153,0.6)" : "rgba(56,189,248,0.45)");
    const cx = 854;
    const cy = 196;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 2;
    for (const r of [64, 108, 146]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Active magenta/gold flight path arc
    ctx.strokeStyle = isArrived ? "#34D399" : "#38BDF8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.quadraticCurveTo(cx - 26, cy - 86, cx + 10, cy - 134);
    ctx.stroke();

    // Waypoint beacon at 2027
    const pulse = 0.65 + 0.35 * Math.sin(elapsedSec * 4.2);
    ctx.fillStyle = `rgba(253, 224, 71, ${(pulse * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 134, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FCD34D";
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 134, 6, 0, Math.PI * 2);
    ctx.fill();

    // Jet triangle marker
    const jetT = isArrived ? 1 : 0.42 + 0.08 * Math.sin(elapsedSec * 0.9);
    const jx = (1 - jetT) * (1 - jetT) * cx + 2 * (1 - jetT) * jetT * (cx - 26) + jetT * jetT * (cx + 10);
    const jy = (1 - jetT) * (1 - jetT) * (cy - 8) + 2 * (1 - jetT) * jetT * (cy - 86) + jetT * jetT * (cy - 134);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(jx, jy - 8);
    ctx.lineTo(jx + 7, jy + 7);
    ctx.lineTo(jx - 7, jy + 7);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = "center";
    ctx.font = "700 17px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FCD34D";
    ctx.fillText(isArrived ? "2027 ✓" : "→ 2027", cx + 62, 62);
    ctx.textAlign = "left";

    texture.needsUpdate = true;
  }

  draw(0, false, "05d:09h:00m");

  return {
    texture,
    update: (elapsedSec, isArrived, countdownText) =>
      draw(elapsedSec, isArrived, countdownText),
    dispose: () => texture.dispose(),
  };
}

/** Soft sunlit cloud sky texture for rounded oval cabin side windows. */
export function createSideWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#7CC4FA");
  sky.addColorStop(0.55, "#CBE9FE");
  sky.addColorStop(1, "#F8FBFF");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const puffs = [
    { x: 64, y: 205, rx: 95, ry: 46 },
    { x: 184, y: 185, rx: 105, ry: 52 },
    { x: 120, y: 255, rx: 130, ry: 58 },
    { x: 52, y: 122, rx: 64, ry: 26 },
  ];
  for (const p of puffs) {
    const cg = ctx.createRadialGradient(p.x, p.y - 8, 8, p.x, p.y, p.rx);
    cg.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    cg.addColorStop(0.58, "rgba(241, 248, 255, 0.7)");
    cg.addColorStop(1, "rgba(241, 248, 255, 0)");
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}
