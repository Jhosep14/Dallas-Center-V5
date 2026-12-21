"use client";

import styles from "./deep-sea-scene.module.css";
import { useEffect, useRef } from "react";

interface DeepSeaSceneProps {
  speedMultiplier: number;
  isDiving: boolean;
  depthRatio?: number; // 0 (surface) to 1 (500M+ abyss)
  feedback?: "correct" | "wrong" | null;
}

export function DeepSeaScene({
  speedMultiplier,
  isDiving,
  depthRatio = 0,
  feedback = null,
}: Readonly<DeepSeaSceneProps>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetSpeedRef = useRef<number>(speedMultiplier);
  const isDivingRef = useRef<boolean>(isDiving);
  const depthRatioRef = useRef<number>(depthRatio);
  const feedbackRef = useRef<"correct" | "wrong" | null>(feedback);

  useEffect(() => {
    targetSpeedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    isDivingRef.current = isDiving;
  }, [isDiving]);

  useEffect(() => {
    depthRatioRef.current = depthRatio;
  }, [depthRatio]);

  useEffect(() => {
    feedbackRef.current = feedback;
  }, [feedback]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    // Load the realistic submarine asset
    const subImage = new Image();
    subImage.src = "/assets/deep-vocabulary/submarine.webp";
    let imageLoaded = false;
    subImage.onload = () => {
      imageLoaded = true;
    };
    if (subImage.complete && subImage.naturalWidth > 0) {
      imageLoaded = true;
    }

    const updateDimensions = () => {
      if (!canvas) return { w: 1200, h: 800, dpr: 1 };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      return { w, h, dpr };
    };

    let { w: width, h: height, dpr } = updateDimensions();

    const handleResize = () => {
      const dim = updateDimensions();
      width = dim.w;
      height = dim.h;
      dpr = dim.dpr;
    };
    window.addEventListener("resize", handleResize);

    // ==========================================
    // PARTICLE & SIMULATION SYSTEMS
    // ==========================================

    // 1. Marine Snow & Suspended Plankton
    const marineSnow = Array.from({ length: 220 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2.2 + 0.6,
      speed: Math.random() * 1.5 + 0.4,
      driftAngle: Math.random() * Math.PI * 2,
      baseAlpha: Math.random() * 0.4 + 0.15,
      isBioluminescent: Math.random() < 0.22,
      pulseSpeed: Math.random() * 2 + 1,
    }));

    // 2. High-Velocity Thruster Cavitation Bubbles Pool
    const cavitationBubbles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      alpha: number;
      decay: number;
      spin: number;
      spinSpeed: number;
    }> = [];

    // 3. Wingtip / Stabilizer Vortex Vapor Ribbons
    const wingtipVortices: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      alpha: number;
      size: number;
      side: "left" | "right" | "tailLeft" | "tailRight";
    }> = [];

    // 4. Hydrodynamic Acoustic Pressure Rings
    const thrustRings: Array<{
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      alpha: number;
      lineWidth: number;
    }> = [];

    // 5. Dive Streaks (straight vertical high-velocity water flow lines)
    const diveStreaks = Array.from({ length: 110 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      length: Math.random() * 140 + 60,
      speed: Math.random() * 28 + 18,
      alpha: Math.random() * 0.35 + 0.1,
    }));

    // 6. Deep Sea Bioluminescent Siphonophores
    const deepCreatures = Array.from({ length: 3 }, (_, idx) => ({
      x: (width * (0.12 + idx * 0.32)) % width,
      y: Math.random() * height,
      size: Math.random() * 20 + 16,
      speed: Math.random() * 0.7 + 0.35,
      waveOffset: Math.random() * Math.PI * 2,
      tentacleCount: 5,
      hue: idx % 2 === 0 ? 190 : 215,
    }));

    // 7. Abyssal Fish Silhouettes
    const deepFish = Array.from({ length: 4 }, (_, idx) => ({
      x: (Math.random() * width + idx * 220) % width,
      y: height * 0.25 + Math.random() * height * 0.65,
      size: Math.random() * 14 + 11,
      speedX: (idx % 2 === 0 ? 1 : -1) * (Math.random() * 1.2 + 0.5),
      speedY: (Math.random() - 0.5) * 0.25,
      alpha: Math.random() * 0.18 + 0.08,
      tailOffset: idx * 1.3,
    }));

    // Sonar Sweep System
    let sonarRadius = 0;
    let sonarAlpha = 0;
    let sonarIntervalTimer = 0;

    // Submarine Physical Dynamics Variables (Straight Motion)
    let time = 0;
    let smoothedSpeed = 1.0;
    let prevSpeed = 1.0;
    let smoothedDepth = 0.0;

    // Straight forward surge displacement & spring velocity
    let surgeOffset = 0;
    let surgeVelocity = 0;

    let subBaseX = width * (width < 800 ? 0.5 : 0.72);
    let subBaseY = height * 0.42;

    let ringSpawnTimer = 0;

    const render = () => {
      time += 0.025;

      const diving = isDivingRef.current;
      // speedMultiplier already contains the answer-state acceleration. Keeping
      // it as the single speed source avoids a second 3x jump during a dive.
      const targetSpeed = Math.max(0.25, targetSpeedRef.current || 1.0);

      // Check for sudden acceleration spike (correct answer surge)
      if (diving && targetSpeed > 2.0 && prevSpeed <= 2.0) {
        // A restrained impulse starts the surge; the spring below carries the
        // submarine forward without snapping it outside the viewport.
        surgeVelocity += Math.min(5.5, height * 0.006);

        // Spawn immediate acoustic thrust compression ring
        thrustRings.push({
          x: subBaseX,
          y: subBaseY + 70,
          radius: 12,
          maxRadius: 180,
          alpha: 0.95,
          lineWidth: 3.5,
        });
      }
      prevSpeed = targetSpeed;

      // Smooth speed interpolation
      smoothedSpeed += (targetSpeed - smoothedSpeed) * 0.08;

      // Critically damped forward lunge and inertial recovery. State persists
      // across question changes, so the submarine glides back instead of being
      // destroyed and redrawn at its original coordinates.
      const maxSurge = Math.min(110, height * 0.12);
      const targetSurge = Math.min(
        maxSurge,
        Math.max(0, smoothedSpeed - 1.0) * (maxSurge / 3.8),
      );
      const surgeForce = (targetSurge - surgeOffset) * 0.025;
      surgeVelocity = (surgeVelocity + surgeForce) * 0.86;
      surgeOffset += surgeVelocity;
      if (surgeOffset < 0) {
        surgeOffset = 0;
        surgeVelocity *= -0.18;
      } else if (surgeOffset > maxSurge) {
        surgeOffset = maxSurge;
        surgeVelocity *= -0.18;
      }

      const targetDepth = depthRatioRef.current || 0;
      smoothedDepth += (targetDepth - smoothedDepth) * 0.05;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // ==========================================
      // 1. DYNAMIC DEPTH OCEAN ATMOSPHERE GRADIENT
      // ==========================================
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (smoothedDepth < 0.35) {
        // Epipelagic / Sunlight Zone (0M - 150M)
        oceanGrad.addColorStop(0, "#083344");
        oceanGrad.addColorStop(0.25, "#042333");
        oceanGrad.addColorStop(0.65, "#021622");
        oceanGrad.addColorStop(1, "#010c14");
      } else if (smoothedDepth < 0.75) {
        // Mesopelagic / Twilight Zone (150M - 350M)
        oceanGrad.addColorStop(0, "#041c29");
        oceanGrad.addColorStop(0.3, "#03121b");
        oceanGrad.addColorStop(0.7, "#020a10");
        oceanGrad.addColorStop(1, "#010508");
      } else {
        // Bathypelagic / Midnight Abyss (350M - 500M+)
        oceanGrad.addColorStop(0, "#020d14");
        oceanGrad.addColorStop(0.4, "#01070b");
        oceanGrad.addColorStop(0.8, "#000407");
        oceanGrad.addColorStop(1, "#000103");
      }
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // ==========================================
      // 2. VOLUMETRIC CAUSTIC LIGHT SHAFTS
      // ==========================================
      const causticIntensity = Math.max(0, 1 - smoothedDepth * 1.4);
      if (causticIntensity > 0.02) {
        ctx.save();
        for (let i = 0; i < 7; i++) {
          const originX = width * (0.05 + i * 0.15);
          const slantAngle = Math.sin(time * 0.4 + i * 0.9) * 40;
          const beamWidth = 70 + Math.sin(time * 0.6 + i) * 25;

          const rayGrad = ctx.createLinearGradient(
            originX,
            0,
            originX + slantAngle,
            height,
          );
          rayGrad.addColorStop(
            0,
            `rgba(125, 211, 252, ${0.1 * causticIntensity * Math.min(1.3, smoothedSpeed)})`,
          );
          rayGrad.addColorStop(
            0.4,
            `rgba(56, 189, 248, ${0.035 * causticIntensity})`,
          );
          rayGrad.addColorStop(0.85, "transparent");

          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(originX, 0);
          ctx.lineTo(originX + beamWidth, 0);
          ctx.lineTo(originX + slantAngle + beamWidth * 2.2, height);
          ctx.lineTo(originX + slantAngle, height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // ==========================================
      // 3. SUBMARINE POSITION (Straight vertical alignment)
      // ==========================================
      const targetSubX = width * (width < 800 ? 0.5 : 0.72);
      const targetSubY = height * 0.42;
      subBaseX += (targetSubX - subBaseX) * 0.08;
      subBaseY += (targetSubY - subBaseY) * 0.08;

      // Pure vertical buoyancy heave (no horizontal drifting during acceleration)
      const buoyancyHeaveY =
        Math.sin(time * 1.1) * 8 * (1.0 / Math.max(1.0, smoothedSpeed * 0.7));

      // Symmetrical engine vibration (subtle vertical micro-rumbles)
      const engineRumbleX =
        (Math.random() - 0.5) * (smoothedSpeed > 2.0 ? 1.8 : 0.3);
      const engineRumbleY =
        (Math.random() - 0.5) * (smoothedSpeed > 2.0 ? 4.5 : 0.5);

      // Submarine coordinates: moves STRAIGHT up/forward along the y-axis when surging
      const subX = subBaseX + engineRumbleX;
      const subY =
        subBaseY + buoyancyHeaveY + engineRumbleY - surgeOffset * 0.85;

      const baseSubScale = width < 768 ? 0.16 : 0.22;
      const viewportHeightScale = (height * (width < 768 ? 0.3 : 0.38)) / 1536;
      const subScale = Math.min(baseSubScale, viewportHeightScale);
      const subImgW = 1024 * subScale;
      const subImgH = 1536 * subScale;

      // ==========================================
      // 4. THRUST COMPRESSION RINGS (Straight behind stern)
      // ==========================================
      ringSpawnTimer += 0.025;
      if (smoothedSpeed > 2.2 && ringSpawnTimer > 0.16) {
        ringSpawnTimer = 0;
        thrustRings.push({
          x: subX,
          y: subY + subImgH * 0.45,
          radius: 14,
          maxRadius: 160 + smoothedSpeed * 20,
          alpha: 0.8,
          lineWidth: 2.5,
        });
      }

      ctx.save();
      for (let i = thrustRings.length - 1; i >= 0; i--) {
        const ring = thrustRings[i];
        ring.radius += 5.5 + smoothedSpeed * 2.5;
        ring.alpha -= 0.022;

        if (ring.alpha <= 0 || ring.radius >= ring.maxRadius) {
          thrustRings.splice(i, 1);
          continue;
        }

        ctx.strokeStyle = `rgba(56, 189, 248, ${ring.alpha})`;
        ctx.lineWidth = ring.lineWidth;
        ctx.beginPath();
        // Horizontal symmetrical compression ring
        ctx.ellipse(
          ring.x,
          ring.y,
          ring.radius,
          ring.radius * 0.3,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      ctx.restore();

      // ==========================================
      // 5. SEARCHLIGHT CONES & VOLUMETRIC ILLUMINATION (Straight Forward)
      // ==========================================
      ctx.save();
      ctx.translate(subX, subY);

      const bowY = -subImgH * 0.44;
      const beamLength = 500 + (smoothedSpeed > 2.0 ? 150 : 0);

      // Dual forward searchlights projecting straight forward into the dark abyss
      const drawHeadlight = (offsetX: number) => {
        ctx.save();
        const beamGrad = ctx.createLinearGradient(
          offsetX,
          bowY,
          offsetX,
          bowY - beamLength,
        );
        const beamAlphaCore = smoothedSpeed > 2.0 ? 0.95 : 0.85;
        beamGrad.addColorStop(0, `rgba(240, 253, 250, ${beamAlphaCore})`);
        beamGrad.addColorStop(
          0.12,
          `rgba(186, 230, 253, ${0.45 * (smoothedSpeed > 2.0 ? 1.3 : 1)})`,
        );
        beamGrad.addColorStop(
          0.55,
          `rgba(56, 189, 248, ${0.12 * (smoothedSpeed > 2.0 ? 1.4 : 1)})`,
        );
        beamGrad.addColorStop(1, "transparent");

        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(offsetX - 5, bowY);
        ctx.lineTo(offsetX - 75, bowY - beamLength);
        ctx.lineTo(offsetX + 75, bowY - beamLength);
        ctx.lineTo(offsetX + 5, bowY);
        ctx.closePath();
        ctx.fill();

        // Lens flare at emitter
        const flareSize = smoothedSpeed > 2.0 ? 28 : 20;
        const flareGrad = ctx.createRadialGradient(
          offsetX,
          bowY,
          1,
          offsetX,
          bowY,
          flareSize,
        );
        flareGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
        flareGrad.addColorStop(0.35, "rgba(125, 211, 252, 0.75)");
        flareGrad.addColorStop(1, "transparent");
        ctx.fillStyle = flareGrad;
        ctx.beginPath();
        ctx.arc(offsetX, bowY, flareSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawHeadlight(-18);
      drawHeadlight(18);

      // Conning Tower Auxiliary Spot
      ctx.save();
      const towerY = -subImgH * 0.05;
      const towerBeamGrad = ctx.createLinearGradient(
        0,
        towerY,
        0,
        towerY - 330,
      );
      towerBeamGrad.addColorStop(0, "rgba(254, 243, 199, 0.6)");
      towerBeamGrad.addColorStop(0.3, "rgba(217, 119, 6, 0.12)");
      towerBeamGrad.addColorStop(1, "transparent");
      ctx.fillStyle = towerBeamGrad;
      ctx.beginPath();
      ctx.moveTo(-6, towerY);
      ctx.lineTo(-50, towerY - 330);
      ctx.lineTo(50, towerY - 330);
      ctx.lineTo(6, towerY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // ==========================================
      // 6. RENDER REALISTIC SUBMARINE ASSET (Straight Vertical)
      // ==========================================
      // Soft Ambient Underwater Hull Shadow
      const shadowGrad = ctx.createRadialGradient(
        0,
        0,
        subImgW * 0.2,
        0,
        0,
        subImgW * 0.9,
      );
      shadowGrad.addColorStop(0, "rgba(0, 15, 30, 0.45)");
      shadowGrad.addColorStop(1, "transparent");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, subImgW * 0.65, subImgH * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hull Aura / Telemetry Glow
      const hullAura = ctx.createRadialGradient(
        0,
        -subImgH * 0.1,
        10,
        0,
        0,
        subImgH * 0.6,
      );
      if (feedbackRef.current === "wrong") {
        hullAura.addColorStop(0, "rgba(239, 68, 68, 0.55)");
        hullAura.addColorStop(1, "transparent");
      } else if (smoothedSpeed > 2.0) {
        hullAura.addColorStop(0, "rgba(56, 189, 248, 0.45)");
        hullAura.addColorStop(0.7, "rgba(245, 158, 11, 0.22)");
        hullAura.addColorStop(1, "transparent");
      } else {
        hullAura.addColorStop(0, "rgba(245, 158, 11, 0.2)");
        hullAura.addColorStop(1, "transparent");
      }
      ctx.fillStyle = hullAura;
      ctx.beginPath();
      ctx.arc(0, 0, subImgH * 0.55, 0, Math.PI * 2);
      ctx.fill();

      if (imageLoaded) {
        ctx.drawImage(subImage, -subImgW / 2, -subImgH / 2, subImgW, subImgH);
      } else {
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, subImgW * 0.35, subImgH * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Navigation Beacon Strobes
      const portStrobe = Math.sin(time * 5) > 0.3;
      if (portStrobe) {
        ctx.save();
        ctx.fillStyle = "#ef4444";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(-subImgW * 0.42, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const starStrobe = Math.sin(time * 5 + Math.PI) > 0.3;
      if (starStrobe) {
        ctx.save();
        ctx.fillStyle = "#10b981";
        ctx.shadowColor = "#10b981";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(subImgW * 0.42, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const amberStrobe = Math.sin(time * 3) > 0.1;
      if (amberStrobe) {
        ctx.save();
        ctx.fillStyle = "#fbbf24";
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, -subImgH * 0.12, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ducted Thruster Cavitation Core & Jet Plume at Stern (y = subImgH * 0.46)
      const sternY = subImgH * 0.46;
      const thrusterGlowRadius = smoothedSpeed > 2.0 ? 65 : 42;
      const thrusterGlowGrad = ctx.createRadialGradient(
        0,
        sternY,
        2,
        0,
        sternY + 25,
        thrusterGlowRadius,
      );
      thrusterGlowGrad.addColorStop(
        0,
        smoothedSpeed > 2.0
          ? "rgba(186, 230, 253, 0.98)"
          : "rgba(56, 189, 248, 0.6)",
      );
      thrusterGlowGrad.addColorStop(
        0.4,
        smoothedSpeed > 2.0
          ? "rgba(56, 189, 248, 0.65)"
          : "rgba(14, 165, 233, 0.3)",
      );
      thrusterGlowGrad.addColorStop(1, "transparent");
      ctx.fillStyle = thrusterGlowGrad;
      ctx.beginPath();
      ctx.arc(0, sternY + 12, thrusterGlowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Emit High-Velocity Cavitation Bubbles straight down from propeller nozzle
      const spawnBubbleCount = smoothedSpeed > 2.0 ? 8 : 2;
      for (let i = 0; i < spawnBubbleCount; i++) {
        if (cavitationBubbles.length < 240) {
          const bubbleSpeed = (Math.random() * 6 + 4) * smoothedSpeed;
          const emitGlobalX = subX + (Math.random() - 0.5) * 16;
          const emitGlobalY = subY + sternY + Math.random() * 6;

          cavitationBubbles.push({
            x: emitGlobalX,
            y: emitGlobalY,
            vx: (Math.random() - 0.5) * 2.2, // straight vertical emission with slight turbulent spread
            vy: bubbleSpeed + Math.random() * 3, // straight downward
            radius: Math.random() * 4.2 + (smoothedSpeed > 2.0 ? 2.5 : 1.4),
            alpha: Math.random() * 0.65 + 0.35,
            decay: Math.random() * 0.02 + (smoothedSpeed > 2.0 ? 0.012 : 0.022),
            spin: Math.random() * Math.PI * 2,
            spinSpeed: (Math.random() - 0.5) * 0.15,
          });
        }
      }

      // Emit Wingtip & Stabilizer Fin Cavitation Vortices straight down during high thrust
      if (smoothedSpeed > 1.8) {
        const emitVortex = (
          localX: number,
          localY: number,
          side: "left" | "right" | "tailLeft" | "tailRight",
        ) => {
          if (wingtipVortices.length < 160) {
            const gx = subX + localX;
            const gy = subY + localY;
            wingtipVortices.push({
              x: gx,
              y: gy,
              vx: (Math.random() - 0.5) * 1.0,
              vy: (Math.random() * 3 + 4) * smoothedSpeed * 0.6,
              alpha: Math.random() * 0.5 + 0.3,
              size: Math.random() * 3.0 + 1.5,
              side,
            });
          }
        };

        // Port and Starboard Main Dive Planes
        emitVortex(-subImgW * 0.44, 0, "left");
        emitVortex(subImgW * 0.44, 0, "right");
        // Tail Stabilizer Fins
        emitVortex(-subImgW * 0.28, subImgH * 0.38, "tailLeft");
        emitVortex(subImgW * 0.28, subImgH * 0.38, "tailRight");
      }

      ctx.restore();

      // ==========================================
      // 7. WINGTIP CAVITATION VORTEX VAPOR TRAILS (Straight Down)
      // ==========================================
      ctx.save();
      for (let i = wingtipVortices.length - 1; i >= 0; i--) {
        const v = wingtipVortices[i];
        v.x += v.vx;
        v.y += v.vy;
        v.size += 0.08;
        v.alpha -= 0.018;

        if (v.alpha <= 0 || v.y > height + 40) {
          wingtipVortices.splice(i, 1);
          continue;
        }

        ctx.fillStyle = `rgba(186, 230, 253, ${v.alpha * 0.7})`;
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.restore();

      // ==========================================
      // 8. PROPULSION CAVITATION WAKE (Straight Down)
      // ==========================================
      ctx.save();
      for (let i = cavitationBubbles.length - 1; i >= 0; i--) {
        const b = cavitationBubbles[i];
        b.x += b.vx;
        b.y += b.vy;
        b.radius += 0.09;
        b.alpha -= b.decay;
        b.spin += b.spinSpeed;

        if (b.alpha <= 0 || b.y > height + 60) {
          cavitationBubbles.splice(i, 1);
          continue;
        }

        ctx.fillStyle = `rgba(186, 230, 253, ${b.alpha})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(
          b.x - b.radius * 0.3,
          b.y - b.radius * 0.3,
          b.radius * 0.35,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();

      // ==========================================
      // 9. SONAR SWEEP WAVE & RANGE TELEMETRY
      // ==========================================
      sonarIntervalTimer += 0.02;
      if (sonarIntervalTimer > 3.2) {
        sonarIntervalTimer = 0;
        sonarRadius = 10;
        sonarAlpha = 0.65;
      }

      if (sonarAlpha > 0) {
        sonarRadius += 3.2 + smoothedSpeed * 1.5;
        sonarAlpha -= 0.005;

        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, sonarAlpha)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(subX, subY - subImgH * 0.4, sonarRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (sonarRadius > 80 && sonarAlpha > 0.2) {
          ctx.strokeStyle = `rgba(14, 165, 233, ${sonarAlpha * 0.5})`;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 12]);
          ctx.beginPath();
          ctx.arc(
            subX,
            subY - subImgH * 0.4,
            sonarRadius * 0.7,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // ==========================================
      // 10. ETHEREAL BIOLUMINESCENT SIPHONOPHORES & CREATURES
      // ==========================================
      deepCreatures.forEach((creature) => {
        creature.y += creature.speed * smoothedSpeed * 2.0;
        creature.x += Math.sin(time + creature.waveOffset) * 0.4;
        if (creature.y > height + 100) {
          creature.y = -100;
          creature.x = Math.random() * width;
        }

        const pulse = Math.sin(time * 2.5 + creature.waveOffset) * 0.15 + 1.0;

        ctx.save();
        ctx.translate(creature.x, creature.y);

        const bellGrad = ctx.createRadialGradient(
          0,
          0,
          2,
          0,
          0,
          creature.size * pulse,
        );
        bellGrad.addColorStop(0, `hsla(${creature.hue}, 90%, 75%, 0.6)`);
        bellGrad.addColorStop(0.6, `hsla(${creature.hue}, 80%, 55%, 0.25)`);
        bellGrad.addColorStop(1, "transparent");

        ctx.fillStyle = bellGrad;
        ctx.shadowColor = `hsl(${creature.hue}, 90%, 65%)`;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, creature.size * pulse, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = `hsla(${creature.hue}, 85%, 70%, 0.35)`;
        ctx.lineWidth = 1.2;
        for (let t = 0; t < creature.tentacleCount; t++) {
          const startX =
            (t - (creature.tentacleCount - 1) / 2) * creature.size * 0.35;
          ctx.beginPath();
          ctx.moveTo(startX, 0);
          const tLength = creature.size * (1.8 + t * 0.2);
          const wave1 = Math.sin(time * 3 + t + creature.waveOffset) * 8;
          const wave2 = Math.cos(time * 2 + t) * 12;
          ctx.bezierCurveTo(
            startX + wave1,
            tLength * 0.35,
            startX + wave2,
            tLength * 0.7,
            startX + wave1 * 0.5,
            tLength,
          );
          ctx.stroke();

          ctx.fillStyle = `hsla(${creature.hue}, 95%, 80%, 0.7)`;
          ctx.beginPath();
          ctx.arc(startX + wave1 * 0.5, tLength, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Abyssal Fish Silhouettes
      deepFish.forEach((f) => {
        f.x += f.speedX * (1 + smoothedSpeed * 0.3);
        f.y += f.speedY;

        if (f.x > width + 80) f.x = -80;
        if (f.x < -80) f.x = width + 80;

        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.speedX < 0) ctx.scale(-1, 1);

        ctx.fillStyle = `rgba(15, 23, 42, ${f.alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size, f.size * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        const tailWag = Math.sin(time * 8 + f.tailOffset) * 4;
        ctx.beginPath();
        ctx.moveTo(-f.size * 0.8, 0);
        ctx.lineTo(-f.size * 1.5, -4 + tailWag);
        ctx.lineTo(-f.size * 1.5, 4 + tailWag);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // ==========================================
      // 11. MARINE SNOW & BIOLUMINESCENT PARTICLES
      // ==========================================
      marineSnow.forEach((p) => {
        p.y += p.speed * smoothedSpeed * 2.0;
        p.x += Math.sin(time + p.driftAngle) * 0.5;

        if (p.y > height + 20) {
          p.y = -20;
          p.x = Math.random() * width;
        }

        const dx = p.x - subX;
        const dy = p.y - (subY - subImgH * 0.4);
        const inBeam =
          dy < 0 && dy > -beamLength && Math.abs(dx) < Math.abs(dy) * 0.38 + 35;

        ctx.save();
        if (inBeam) {
          ctx.fillStyle = "rgba(240, 253, 250, 0.95)";
          ctx.shadowColor = "#7dd3fc";
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.isBioluminescent) {
          const pulse = (Math.sin(time * p.pulseSpeed) + 1) * 0.5;
          ctx.fillStyle = `rgba(103, 232, 249, ${p.baseAlpha * 0.6 + pulse * 0.4})`;
          ctx.shadowColor = "#38bdf8";
          ctx.shadowBlur = 5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(186, 230, 253, ${p.baseAlpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // ==========================================
      // 12. HIGH-SPEED DIVE ACCELERATION STREAKS (Straight Vertical)
      // ==========================================
      if (smoothedSpeed > 1.4) {
        ctx.save();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = Math.min(3.5, 1.2 + smoothedSpeed * 0.4);
        diveStreaks.forEach((line) => {
          line.y += line.speed * smoothedSpeed;
          if (line.y > height + 200) {
            line.y = -200;
            line.x = Math.random() * width;
          }
          const currentLength = line.length * (smoothedSpeed / 1.1);
          ctx.globalAlpha = Math.min(0.85, line.alpha * (smoothedSpeed / 1.8));
          ctx.beginPath();
          ctx.moveTo(line.x, line.y);
          ctx.lineTo(line.x, line.y - currentLength);
          ctx.stroke();
        });
        ctx.restore();
      }

      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={styles.ocean}
      aria-label="Deep ocean bathyscaphe simulation"
    />
  );
}
