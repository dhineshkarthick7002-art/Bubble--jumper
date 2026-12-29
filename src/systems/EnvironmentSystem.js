import { VIRTUAL_VIEWPORT, WORLD_LAYOUT } from '../config/constants.js';

/**
 * Renders the cohesive single-screen background environment for Bubble Jumper:
 * - Full-bleed atmospheric backdrop (prevents harsh letterbox bars on mobile/ultrawide)
 * - Sky-to-lagoon vertical gradient
 * - Soft diagonal sunbeams / caustic light rays
 * - Layered distant silhouette ridges and coral arches
 * - Subtle drifting decorative bubbles and light motes
 * - Optional coordinate grid / safe-zone guide for layout inspection
 */
export class EnvironmentSystem {
  constructor() {
    this.elapsed = 0;
    this.ambientBubbles = [];
    this.motes = [];
  }

  init() {
    this.elapsed = 0;
    this.ambientBubbles = this.createAmbientBubbles();
    this.motes = this.createMotes();
  }

  /**
   * Deterministic decorative bubble field so every load looks balanced.
   */
  createAmbientBubbles() {
    const seeds = [
      { x: 96, y: 580, r: 16, speed: 18, drift: 10, phase: 0.2 },
      { x: 184, y: 420, r: 9, speed: 24, drift: 8, phase: 1.4 },
      { x: 268, y: 510, r: 22, speed: 14, drift: 12, phase: 2.1 },
      { x: 392, y: 240, r: 12, speed: 20, drift: 9, phase: 0.8 },
      { x: 510, y: 560, r: 14, speed: 22, drift: 11, phase: 3.3 },
      { x: 642, y: 310, r: 26, speed: 12, drift: 14, phase: 1.9 },
      { x: 758, y: 470, r: 10, speed: 26, drift: 7, phase: 4.1 },
      { x: 865, y: 220, r: 18, speed: 16, drift: 13, phase: 2.8 },
      { x: 970, y: 530, r: 11, speed: 25, drift: 8, phase: 0.5 },
      { x: 1072, y: 350, r: 20, speed: 15, drift: 10, phase: 3.9 },
      { x: 1185, y: 490, r: 14, speed: 21, drift: 9, phase: 1.1 },
      { x: 1210, y: 170, r: 8, speed: 28, drift: 6, phase: 4.7 },
    ];
    return seeds.map((item) => ({ ...item }));
  }

  createMotes() {
    const motes = [];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: ((i * 197 + 73) % (VIRTUAL_VIEWPORT.width - 60)) + 30,
        y: ((i * 131 + 41) % (WORLD_LAYOUT.groundY - 40)) + 20,
        r: 1.5 + (i % 3) * 0.9,
        alpha: 0.16 + (i % 4) * 0.06,
        phase: i * 0.7,
      });
    }
    return motes;
  }

  /**
   * Advance subtle ambient animations independent of active gameplay physics.
   *
   * @param {number} dt
   */
  update(dt) {
    this.elapsed += dt;

    for (const bubble of this.ambientBubbles) {
      bubble.y -= bubble.speed * dt;
      if (bubble.y + bubble.r < -24) {
        bubble.y = WORLD_LAYOUT.groundY + bubble.r + 16;
      }
    }
  }

  /**
   * Paint the full-bleed canvas outer backdrop before applying the virtual transform.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} cssWidth
   * @param {number} cssHeight
   */
  renderOuterBackdrop(ctx, cssWidth, cssHeight) {
    const grad = ctx.createLinearGradient(0, 0, 0, cssHeight);
    grad.addColorStop(0, '#092b4a');
    grad.addColorStop(0.55, '#071b33');
    grad.addColorStop(1, '#04101f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssWidth, cssHeight);
  }

  /**
   * Render the single-screen world background inside the 1280x720 coordinate system.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  renderWorldBackground(ctx) {
    const { width, height } = VIRTUAL_VIEWPORT;

    // 1. Primary sky-to-lagoon vertical gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#13507d');
    sky.addColorStop(0.28, '#176791');
    sky.addColorStop(0.62, '#10496e');
    sky.addColorStop(1, '#082742');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // 2. Soft surface water glow near top center
    const surfaceGlow = ctx.createRadialGradient(
      width * 0.42,
      -40,
      40,
      width * 0.42,
      120,
      560
    );
    surfaceGlow.addColorStop(0, 'rgba(155, 240, 255, 0.34)');
    surfaceGlow.addColorStop(0.5, 'rgba(92, 225, 230, 0.12)');
    surfaceGlow.addColorStop(1, 'rgba(92, 225, 230, 0)');
    ctx.fillStyle = surfaceGlow;
    ctx.fillRect(0, 0, width, height);

    // 3. Diagonal caustic sunbeams
    this.renderLightRays(ctx);

    // 4. Distant parallax-style silhouettes for depth
    this.renderDistantHills(ctx);

    // 5. Drifting ambient motes & decorative bubbles
    this.renderMotes(ctx);
    this.renderAmbientBubbles(ctx);

    // 6. Subtle top surface ripple band
    this.renderSurfaceShimmer(ctx);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  renderLightRays(ctx) {
    ctx.save();
    const sway = Math.sin(this.elapsed * 0.35) * 14;
    const rays = [
      { topX: 180, topW: 110, botX: 310 + sway, botW: 240, alpha: 0.065 },
      { topX: 430, topW: 150, botX: 590 - sway * 0.6, botW: 310, alpha: 0.085 },
      { topX: 760, topW: 95, botX: 900 + sway * 0.8, botW: 220, alpha: 0.055 },
      { topX: 990, topW: 70, botX: 1120 - sway * 0.5, botW: 165, alpha: 0.045 },
    ];

    for (const ray of rays) {
      const grad = ctx.createLinearGradient(ray.topX, 0, ray.botX, WORLD_LAYOUT.groundY);
      grad.addColorStop(0, `rgba(186, 250, 255, ${ray.alpha * 1.6})`);
      grad.addColorStop(0.65, `rgba(92, 225, 230, ${ray.alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(92, 225, 230, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.topX, 0);
      ctx.lineTo(ray.topX + ray.topW, 0);
      ctx.lineTo(ray.botX + ray.botW, WORLD_LAYOUT.groundY);
      ctx.lineTo(ray.botX, WORLD_LAYOUT.groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  renderDistantHills(ctx) {
    const { width } = VIRTUAL_VIEWPORT;
    const gY = WORLD_LAYOUT.groundY;

    ctx.save();

    // Far ridge
    ctx.fillStyle = 'rgba(8, 43, 69, 0.58)';
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.bezierCurveTo(180, gY - 190, 340, gY - 170, 500, gY - 95);
    ctx.bezierCurveTo(680, gY - 15, 840, gY - 220, 1040, gY - 140);
    ctx.bezierCurveTo(1160, gY - 95, 1230, gY - 125, width, gY - 110);
    ctx.lineTo(width, gY);
    ctx.closePath();
    ctx.fill();

    // Mid ridge
    ctx.fillStyle = 'rgba(7, 36, 59, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.bezierCurveTo(140, gY - 85, 280, gY - 110, 420, gY - 52);
    ctx.bezierCurveTo(590, gY + 18, 730, gY - 125, 920, gY - 76);
    ctx.bezierCurveTo(1065, gY - 38, 1175, gY - 92, width, gY - 64);
    ctx.lineTo(width, gY);
    ctx.closePath();
    ctx.fill();

    // Decorative coral/kelp silhouettes tucked along the ground horizon
    ctx.fillStyle = 'rgba(6, 56, 78, 0.65)';
    this.drawKelpCluster(ctx, 74, gY, 72, 3);
    this.drawKelpCluster(ctx, 326, gY, 54, 2);
    this.drawKelpCluster(ctx, 948, gY, 68, 3);
    this.drawKelpCluster(ctx, 1212, gY, 62, 2);

    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} baseX
   * @param {number} baseY
   * @param {number} height
   * @param {number} strands
   */
  drawKelpCluster(ctx, baseX, baseY, height, strands) {
    for (let i = 0; i < strands; i += 1) {
      const offsetX = (i - (strands - 1) / 2) * 16;
      const h = height * (0.76 + ((i * 19) % 3) * 0.14);
      const sway = Math.sin(this.elapsed * 1.1 + baseX * 0.02 + i) * 7;

      ctx.beginPath();
      ctx.moveTo(baseX + offsetX - 5, baseY);
      ctx.quadraticCurveTo(
        baseX + offsetX - 10 + sway * 0.5,
        baseY - h * 0.55,
        baseX + offsetX + sway,
        baseY - h
      );
      ctx.quadraticCurveTo(
        baseX + offsetX + 10 + sway * 0.5,
        baseY - h * 0.55,
        baseX + offsetX + 5,
        baseY
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  renderMotes(ctx) {
    ctx.save();
    for (const mote of this.motes) {
      const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 1.6 + mote.phase);
      ctx.fillStyle = `rgba(210, 250, 255, ${mote.alpha * pulse})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  renderAmbientBubbles(ctx) {
    ctx.save();
    for (const bubble of this.ambientBubbles) {
      const swayX = Math.sin(this.elapsed * 0.9 + bubble.phase) * bubble.drift;
      const x = bubble.x + swayX;
      const y = bubble.y;

      ctx.beginPath();
      ctx.arc(x, y, bubble.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(130, 238, 255, 0.08)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(195, 248, 255, 0.28)';
      ctx.stroke();

      // Tiny specular dot
      ctx.beginPath();
      ctx.arc(
        x - bubble.r * 0.34,
        y - bubble.r * 0.34,
        Math.max(1.5, bubble.r * 0.2),
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Soft wavy caustic band near the top boundary.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  renderSurfaceShimmer(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(180, 248, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= VIRTUAL_VIEWPORT.width; x += 32) {
      const y = 14 + Math.sin(x * 0.015 + this.elapsed * 1.4) * 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Crisp outer frame separating the canonical single-screen arena.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  renderArenaFrame(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 225, 230, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, VIRTUAL_VIEWPORT.width - 2, VIRTUAL_VIEWPORT.height - 2);
    ctx.restore();
  }

  /**
   * Optional debug overlay showing the 1280x720 coordinate grid and safe zones.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  renderLayoutGrid(ctx) {
    const { width, height } = VIRTUAL_VIEWPORT;
    ctx.save();

    // 80px world grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 80; x < width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 80; y < height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // HUD safe top band
    ctx.fillStyle = 'rgba(255, 209, 102, 0.08)';
    ctx.fillRect(0, 0, width, WORLD_LAYOUT.hudSafeTop);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, WORLD_LAYOUT.hudSafeTop);
    ctx.lineTo(width, WORLD_LAYOUT.hudSafeTop);
    ctx.stroke();

    // Ground plane reference line
    ctx.strokeStyle = 'rgba(92, 225, 230, 0.75)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_LAYOUT.groundY);
    ctx.lineTo(width, WORLD_LAYOUT.groundY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255, 235, 160, 0.9)';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`HUD Safe Zone (0..${WORLD_LAYOUT.hudSafeTop}px)`, 16, 22);
    ctx.fillText(`Ground Y: ${WORLD_LAYOUT.groundY}px`, 16, WORLD_LAYOUT.groundY - 10);
    ctx.textAlign = 'right';
    ctx.fillText(`World: ${width}×${height}`, width - 16, 22);

    ctx.restore();
  }
}
