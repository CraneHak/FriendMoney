import type { CharacterOpts } from '../types';
import { clockTime } from '../plaza/loop';

// 3. 2.5D CHARACTER RENDERER (original round chibi animals)
// =========================================================================
export function drawCharacter(ctxTarget: CanvasRenderingContext2D, x: number, y: number, opts: CharacterOpts) {
  ctxTarget.save();
  ctxTarget.translate(x, y);

  const scale = opts.scale || 1.0;
  ctxTarget.scale(scale, scale);

  const bounceY = -Math.abs(Math.sin(opts.walkCycle || 0)) * 5;
  const wag = Math.sin((opts.walkCycle || 0) * 2) * 3;

  ctxTarget.beginPath();
  ctxTarget.ellipse(0, 4, 18, 7, 0, 0, Math.PI * 2);
  ctxTarget.fillStyle = opts.isPlayer ? 'rgba(245, 158, 11, 0.38)' : 'rgba(15, 23, 42, 0.22)';
  ctxTarget.fill();

  if (opts.isPlayer && !opts.isPortrait) {
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, 4, 22, 9, 0, 0, Math.PI * 2);
    ctxTarget.strokeStyle = '#f59e0b';
    ctxTarget.lineWidth = 2;
    ctxTarget.stroke();
  }

  ctxTarget.save();
  ctxTarget.translate(0, bounceY);

  // Monthly reward: soft rainbow aura behind the body (dimmed while angry)
  if (opts.tier === 'aura') {
    ctxTarget.save();
    ctxTarget.globalAlpha = opts.angry ? 0.25 : 0.55 + Math.sin(clockTime * 3) * 0.1;
    const g = ctxTarget.createRadialGradient(0, -28, 6, 0, -28, 44);
    const hue = (clockTime * 40) % 360;
    g.addColorStop(0, `hsla(${hue}, 95%, 75%, 0.9)`);
    g.addColorStop(0.6, `hsla(${(hue + 120) % 360}, 95%, 72%, 0.45)`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctxTarget.fillStyle = g;
    ctxTarget.beginPath();
    ctxTarget.arc(0, -28, 44, 0, Math.PI * 2);
    ctxTarget.fill();
    ctxTarget.restore();
  }

  const bodyColor = opts.color === 'rainbow' ? `hsl(${Math.round((clockTime * 70) % 360)}, 85%, 80%)`
    : (opts.species === 'giraffe' && (!opts.color || opts.color === '#ffffff')) ? '#fcd34d'
    : (opts.color || '#ffffff');
  const species = opts.species || 'bear';
  const outlineColor = '#334155';

  // Per-animal proportions. hw/hh: head half-size, bw/bh: body size, fx/fr: feet spacing/size.
  // The head and face are drawn in a 22 x 19.5 reference frame (centre y -34) and scaled to hw/hh.
  const SHAPE = ({
    bear:           { hw: 22,   hh: 19.5, bw: 22, bh: 16, fx: 5.5, fr: 4.2, head: 'round' },
    cat:            { hw: 20.5, hh: 17,   bw: 17, bh: 15, fx: 4.8, fr: 3.8, head: 'cat' },
    bunny:          { hw: 18,   hh: 19,   bw: 17, bh: 14, fx: 6,   fr: 5.4, head: 'round' },
    squirrel:       { hw: 18.5, hh: 16.5, bw: 16, bh: 14, fx: 4.5, fr: 3.6, head: 'cheeks' },
    flyingsquirrel: { hw: 17.5, hh: 16,   bw: 15, bh: 13, fx: 4.5, fr: 3.4, head: 'cheeks' },
    dog:            { hw: 21,   hh: 18,   bw: 20, bh: 17, fx: 5.5, fr: 4.2, head: 'dog' },
    capybara:       { hw: 21,   hh: 16,   bw: 31, bh: 19, fx: 9.5, fr: 4.4, head: 'box' },
    giraffe:        { hw: 17,   hh: 15.5, bw: 18, bh: 15, fx: 5.5, fr: 3.8, head: 'round', neck: 18 }
  } as Record<string, { hw: number; hh: number; bw: number; bh: number; fx: number; fr: number; head: string; neck?: number }>)[species] || { hw: 22, hh: 19.5, bw: 22, bh: 16, fx: 5.5, fr: 4.2, head: 'round' };
  const headCY = -(SHAPE.bh - 1.5) - (SHAPE.neck || 0) - SHAPE.hh;
  const headTop = headCY - SHAPE.hh;
  const headPath = () => {
    ctxTarget.beginPath();
    if (SHAPE.head === 'box') {
      // capybara: boxy head
      ctxTarget.roundRect(-22, -52, 44, 36, 15);
    } else if (SHAPE.head === 'cat') {
      // cat: rounder top, fluffy cheek points
      ctxTarget.moveTo(0, -53.5);
      ctxTarget.bezierCurveTo(15, -53.5, 22, -46, 22, -37);
      ctxTarget.lineTo(25.5, -31);
      ctxTarget.lineTo(21.5, -28.5);
      ctxTarget.lineTo(24, -24);
      ctxTarget.bezierCurveTo(18, -15.5, 8, -14.5, 0, -14.5);
      ctxTarget.bezierCurveTo(-8, -14.5, -18, -15.5, -24, -24);
      ctxTarget.lineTo(-21.5, -28.5);
      ctxTarget.lineTo(-25.5, -31);
      ctxTarget.lineTo(-22, -37);
      ctxTarget.bezierCurveTo(-22, -46, -15, -53.5, 0, -53.5);
      ctxTarget.closePath();
    } else if (SHAPE.head === 'cheeks') {
      // squirrels: smaller crown, puffy cheek pouches
      ctxTarget.ellipse(0, -36, 20, 18, 0, 0, Math.PI * 2);
      ctxTarget.moveTo(-2.5, -26);
      ctxTarget.arc(-12, -26, 9.5, 0, Math.PI * 2);
      ctxTarget.moveTo(21.5, -26);
      ctxTarget.arc(12, -26, 9.5, 0, Math.PI * 2);
    } else if (SHAPE.head === 'dog') {
      // dog: head + forward muzzle
      ctxTarget.ellipse(0, -36, 21, 18, 0, 0, Math.PI * 2);
      ctxTarget.moveTo(11, -25);
      ctxTarget.ellipse(0, -25, 11, 8, 0, 0, Math.PI * 2);
    } else {
      ctxTarget.ellipse(0, -34, 22, 19.5, 0, 0, Math.PI * 2);
    }
  };

  // Behind-the-body accessories and shapes
  if (opts.fx === 'flame') {
    ctxTarget.save();
    // warm glow around the whole body
    const glow = ctxTarget.createRadialGradient(0, -24, 8, 0, -24, 46);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.45)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctxTarget.fillStyle = glow;
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -24, 40, 48, 0, 0, Math.PI * 2);
    ctxTarget.fill();
    // flames all around the silhouette (head to feet), always rising upward
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const flick = Math.sin(clockTime * 12 + i * 1.7) * 3;
      const bx = Math.cos(a) * 27, by = -24 + Math.sin(a) * 34;
      const h = (by < -30 ? 16 : 12) + flick + (i % 2) * 4;
      const g = ctxTarget.createLinearGradient(bx, by + 6, bx, by - h);
      g.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
      g.addColorStop(0.5, 'rgba(249, 115, 22, 0.8)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0.15)');
      ctxTarget.fillStyle = g;
      ctxTarget.beginPath();
      ctxTarget.moveTo(bx - 6, by + 6);
      ctxTarget.quadraticCurveTo(bx - 7, by - h * 0.4, bx, by - h);
      ctxTarget.quadraticCurveTo(bx + 7, by - h * 0.4, bx + 6, by + 6);
      ctxTarget.closePath();
      ctxTarget.fill();
    }
    ctxTarget.restore();
  }
  if (opts.fx === 'cape') {
    // Big glowing cape: light behind the body, two flowing wings that sweep up past the head
    const t = clockTime;
    ctxTarget.save();
    const glow = ctxTarget.createRadialGradient(0, -34, 6, 0, -34, 54);
    glow.addColorStop(0, 'rgba(255, 228, 230, 0.8)');
    glow.addColorStop(0.5, 'rgba(244, 63, 94, 0.35)');
    glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctxTarget.fillStyle = glow;
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -36, 48, 56, 0, 0, Math.PI * 2);
    ctxTarget.fill();
    [-1, 1].forEach(sx => {
      const w = Math.sin(t * 4 + sx) * 4;
      const g = ctxTarget.createLinearGradient(sx * 6, -10, sx * 36, -70);
      g.addColorStop(0, 'rgba(190, 18, 60, 0.95)');
      g.addColorStop(0.55, 'rgba(244, 63, 94, 0.8)');
      g.addColorStop(1, 'rgba(255, 228, 230, 0.15)');
      ctxTarget.fillStyle = g;
      ctxTarget.beginPath();
      ctxTarget.moveTo(sx * 6, -16);
      ctxTarget.quadraticCurveTo(sx * (30 + w), -12, sx * (38 + w), 4);
      ctxTarget.quadraticCurveTo(sx * (46 + w), -30, sx * (34 + w), -64 + w);
      ctxTarget.quadraticCurveTo(sx * 18, -50, sx * 4, -40);
      ctxTarget.closePath();
      ctxTarget.fill();
    });
    // light particles drifting up through the cape
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.6 + i / 6) % 1;
      ctxTarget.globalAlpha = 1 - ph;
      ctxTarget.fillStyle = '#fff1f2';
      ctxTarget.beginPath();
      ctxTarget.arc(Math.sin(i * 2.3 + t) * 30, 4 - ph * 72, 1.7, 0, Math.PI * 2);
      ctxTarget.fill();
    }
    ctxTarget.restore();
  }
  if (species === 'flyingsquirrel') {
    // gliding membrane between arms and feet
    ctxTarget.save();
    ctxTarget.fillStyle = '#d6bfa0';
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 1.6;
    [-1, 1].forEach(sx => {
      ctxTarget.beginPath();
      ctxTarget.moveTo(sx * 10, -15);
      ctxTarget.quadraticCurveTo(sx * 31, -14, sx * 27, 3);
      ctxTarget.quadraticCurveTo(sx * 17, -1, sx * 7, 2);
      ctxTarget.closePath();
      ctxTarget.fill();
      ctxTarget.stroke();
    });
    ctxTarget.restore();
  }

  if (species === 'giraffe') {
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 2;
    ctxTarget.beginPath();
    ctxTarget.moveTo(SHAPE.bw / 2, -6);
    ctxTarget.quadraticCurveTo(SHAPE.bw / 2 + 8, -8, SHAPE.bw / 2 + 9, -16);
    ctxTarget.stroke();
    ctxTarget.fillStyle = '#78350f';
    ctxTarget.beginPath();
    ctxTarget.ellipse(SHAPE.bw / 2 + 9.5, -18.5, 3, 4, 0.3, 0, Math.PI * 2);
    ctxTarget.fill();
  }

  // Tails (behind the body)
  if (species === 'squirrel' || species === 'flyingsquirrel') {
    ctxTarget.save();
    ctxTarget.translate(SHAPE.bw / 2 + 5, -SHAPE.bh - 4);
    ctxTarget.rotate(0.25 + Math.sin(clockTime * 3) * 0.06);
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2);
    ctxTarget.fillStyle = species === 'flyingsquirrel' ? '#d6bfa0' : '#fde68a';
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 2.2;
    ctxTarget.fill();
    ctxTarget.stroke();
    ctxTarget.restore();
  } else if (species === 'cat' || species === 'dog') {
    const sway = species === 'dog' ? Math.sin(clockTime * 10) * 4 : Math.sin(clockTime * 3) * 3;
    ctxTarget.beginPath();
    ctxTarget.moveTo(SHAPE.bw / 2 - 2, -3);
    if (species === 'cat') ctxTarget.quadraticCurveTo(SHAPE.bw / 2 + 12, -4, SHAPE.bw / 2 + 9 + sway, -SHAPE.bh - 7);
    else ctxTarget.quadraticCurveTo(SHAPE.bw / 2 + 7, -SHAPE.bh * 0.4, SHAPE.bw / 2 + 7 + sway, -SHAPE.bh - 1);
    ctxTarget.lineCap = 'round';
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = species === 'cat' ? 6.4 : 5.6;
    ctxTarget.stroke();
    ctxTarget.strokeStyle = species === 'dog' ? '#c08457' : bodyColor;
    ctxTarget.lineWidth = species === 'cat' ? 3.6 : 3;
    ctxTarget.stroke();
    ctxTarget.lineCap = 'butt';
  } else if (species === 'bunny') {
    ctxTarget.beginPath();
    ctxTarget.arc(SHAPE.bw / 2 + 1, -4, 4, 0, Math.PI * 2);
    ctxTarget.fillStyle = '#ffffff';
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 2;
    ctxTarget.fill();
    ctxTarget.stroke();
  }

  // Tiny Stubby Feet
  ctxTarget.fillStyle = bodyColor;
  ctxTarget.strokeStyle = outlineColor;
  ctxTarget.lineWidth = 2.2;

  ctxTarget.beginPath();
  ctxTarget.ellipse(-SHAPE.fx, 0 + wag * 0.3, SHAPE.fr, SHAPE.fr * 0.76, 0, 0, Math.PI * 2);
  ctxTarget.fill();
  ctxTarget.stroke();

  ctxTarget.beginPath();
  ctxTarget.ellipse(SHAPE.fx, 0 - wag * 0.3, SHAPE.fr, SHAPE.fr * 0.76, 0, 0, Math.PI * 2);
  ctxTarget.fill();
  ctxTarget.stroke();

  if (species === 'giraffe') {
    ctxTarget.fillStyle = '#78350f';
    [-SHAPE.fx, SHAPE.fx].forEach((fx, i) => {
      ctxTarget.beginPath();
      ctxTarget.ellipse(fx, 1.6 + (i ? -wag : wag) * 0.3, SHAPE.fr, 1.7, 0, 0, Math.PI * 2);
      ctxTarget.fill();
    });
  }

  // Tiny Chubby Torso
  ctxTarget.beginPath();
  ctxTarget.roundRect(-SHAPE.bw / 2, -SHAPE.bh, SHAPE.bw, SHAPE.bh, Math.min(9, SHAPE.bh / 2));
  ctxTarget.fillStyle = bodyColor;
  ctxTarget.fill();
  ctxTarget.stroke();

  ctxTarget.beginPath();
  ctxTarget.ellipse(0, -SHAPE.bh + 1, SHAPE.bw * 0.45, 3, 0, 0, Math.PI * 2);
  ctxTarget.fillStyle = opts.isPlayer ? '#f43f5e' : '#6366f1';
  ctxTarget.fill();

  // Tiny Stubby Arms
  ctxTarget.beginPath();
  ctxTarget.ellipse(-(SHAPE.bw / 2 + 1), -SHAPE.bh * 0.62, 4.2, 3.0, -0.4, 0, Math.PI * 2);
  ctxTarget.fillStyle = bodyColor;
  ctxTarget.fill();
  ctxTarget.stroke();

  ctxTarget.beginPath();
  ctxTarget.ellipse(SHAPE.bw / 2 + 1, -SHAPE.bh * 0.62, 4.2, 3.0, 0.4, 0, Math.PI * 2);
  ctxTarget.fillStyle = bodyColor;
  ctxTarget.fill();
  ctxTarget.stroke();

  if (SHAPE.neck) {
    const nb = -SHAPE.bh + 4, nt = headCY + SHAPE.hh - 3;
    ctxTarget.beginPath();
    ctxTarget.moveTo(-8, nb);
    ctxTarget.quadraticCurveTo(-6, (nb + nt) / 2, -5.5, nt);
    ctxTarget.lineTo(5.5, nt);
    ctxTarget.quadraticCurveTo(6, (nb + nt) / 2, 8, nb);
    ctxTarget.closePath();
    ctxTarget.fillStyle = bodyColor;
    ctxTarget.fill();
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 2.2;
    ctxTarget.stroke();
    // rounded hexagon patches on the neck and belly
    ctxTarget.fillStyle = 'rgba(194, 65, 12, 0.75)';
    [[-2.5, nt + 3, 2.2], [2.6, nt + (nb - nt) * 0.35, 2.5], [-2.8, nt + (nb - nt) * 0.65, 2.3], [2.8, nb - 2, 2.1],
     [-SHAPE.bw * 0.3, -SHAPE.bh * 0.45, 2.3], [SHAPE.bw * 0.32, -SHAPE.bh * 0.3, 2.1], [0, -3.5, 1.8]].forEach(([px, py, r]) => {
      ctxTarget.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + px;
        ctxTarget.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
      }
      ctxTarget.closePath();
      ctxTarget.fill();
    });
  }

  // Head frame: map the reference head (centre y -34, 22 x 19.5) onto this animal's head
  ctxTarget.save();
  ctxTarget.translate(0, headCY);
  ctxTarget.scale(SHAPE.hw / 22, SHAPE.hh / 19.5);
  ctxTarget.translate(0, 34);
  ctxTarget.strokeStyle = outlineColor;
  ctxTarget.lineWidth = 2.2;

  // Huge Round Mochi Head & Animal Ears
  if (species === 'bunny') {
    [-9, 9].forEach((ex, i) => {
      ctxTarget.save();
      ctxTarget.translate(ex, -52);
      ctxTarget.rotate(i === 0 ? -0.12 : 0.12);
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, -8, 5.5, 13, 0, 0, Math.PI * 2);
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.fill();
      ctxTarget.stroke();
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, -8, 2.8, 8, 0, 0, Math.PI * 2);
      ctxTarget.fillStyle = '#fda4af';
      ctxTarget.fill();
      ctxTarget.restore();
    });
  } else if (species === 'cat') {
    [[-14, -50, -0.35], [14, -50, 0.35]].forEach(([ex, ey, rot]) => {
      ctxTarget.save();
      ctxTarget.translate(ex, ey);
      ctxTarget.rotate(rot);
      ctxTarget.beginPath();
      ctxTarget.moveTo(-7, 6);
      ctxTarget.lineTo(0, -9);
      ctxTarget.lineTo(7, 6);
      ctxTarget.closePath();
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.fill();
      ctxTarget.stroke();
      ctxTarget.beginPath();
      ctxTarget.moveTo(-3.5, 4);
      ctxTarget.lineTo(0, -4);
      ctxTarget.lineTo(3.5, 4);
      ctxTarget.closePath();
      ctxTarget.fillStyle = '#fda4af';
      ctxTarget.fill();
      ctxTarget.restore();
    });
  } else if (species === 'dog') {
    // floppy ears
    [-1, 1].forEach(sx => {
      ctxTarget.save();
      ctxTarget.translate(sx * 20, -42);
      ctxTarget.rotate(sx * 0.35);
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, 0, 6.5, 12, 0, 0, Math.PI * 2);
      ctxTarget.fillStyle = '#c08457';
      ctxTarget.fill();
      ctxTarget.stroke();
      ctxTarget.restore();
    });
  } else if (species === 'capybara') {
    // tiny round ears
    [-12, 12].forEach(ex => {
      ctxTarget.beginPath();
      ctxTarget.arc(ex, -51, 4.2, 0, Math.PI * 2);
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.fill();
      ctxTarget.stroke();
    });
  } else if (species === 'giraffe') {
    // two knobbed horns + pink-lined side ears
    [-1, 1].forEach(sx => {
      ctxTarget.beginPath();
      ctxTarget.moveTo(sx * 7, -48);
      ctxTarget.lineTo(sx * 8, -60);
      ctxTarget.strokeStyle = outlineColor;
      ctxTarget.lineWidth = 5.5;
      ctxTarget.stroke();
      ctxTarget.strokeStyle = '#f59e0b';
      ctxTarget.lineWidth = 3;
      ctxTarget.stroke();
      ctxTarget.beginPath();
      ctxTarget.arc(sx * 8, -61.5, 3.8, 0, Math.PI * 2);
      ctxTarget.fillStyle = '#78350f';
      ctxTarget.fill();
      ctxTarget.save();
      ctxTarget.translate(sx * 20, -47);
      ctxTarget.rotate(sx * 0.6);
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.strokeStyle = outlineColor;
      ctxTarget.lineWidth = 2.2;
      ctxTarget.fill();
      ctxTarget.stroke();
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2);
      ctxTarget.fillStyle = '#fda4af';
      ctxTarget.fill();
      ctxTarget.restore();
    });
    ctxTarget.strokeStyle = outlineColor;
    ctxTarget.lineWidth = 2.2;
  } else if (species === 'squirrel' || species === 'flyingsquirrel') {
    [-15, 15].forEach(ex => {
      ctxTarget.beginPath();
      ctxTarget.arc(ex, -51, 6.5, 0, Math.PI * 2);
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.fill();
      ctxTarget.stroke();
    });
  } else {
    [-15, 15].forEach(ex => {
      ctxTarget.beginPath();
      ctxTarget.arc(ex, -51, 6.8, 0, Math.PI * 2);
      ctxTarget.fillStyle = bodyColor;
      ctxTarget.fill();
      ctxTarget.stroke();
      ctxTarget.beginPath();
      ctxTarget.arc(ex, -51, 3.3, 0, Math.PI * 2);
      ctxTarget.fillStyle = '#fda4af';
      ctxTarget.fill();
    });
  }

  // Head silhouette (different per animal)
  headPath();
  ctxTarget.fillStyle = bodyColor;
  ctxTarget.save();
  ctxTarget.lineWidth = 4.4;
  ctxTarget.stroke();
  ctxTarget.restore();
  ctxTarget.fill();
  if (species === 'dog') {
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -25, 9.5, 6.5, 0, 0, Math.PI * 2);
    ctxTarget.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctxTarget.fill();
  }

  if (species === 'capybara') {
    // wide snout with nostrils
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -26.5, 15, 8.5, 0, 0, Math.PI * 2);
    ctxTarget.fillStyle = 'rgba(120, 72, 32, 0.18)';
    ctxTarget.fill();
    ctxTarget.fillStyle = '#5b3a1e';
    [-3, 3].forEach(nx => {
      ctxTarget.beginPath();
      ctxTarget.ellipse(nx, -31, 1.2, 1.8, 0, 0, Math.PI * 2);
      ctxTarget.fill();
    });
  } else if (species === 'giraffe') {
    ctxTarget.save();
    headPath();
    ctxTarget.clip();
    ctxTarget.fillStyle = 'rgba(194, 65, 12, 0.7)';
    [[0, -52, 5], [-18, -40, 3], [18, -40, 3]].forEach(([sx, sy, r]) => {
      ctxTarget.beginPath();
      ctxTarget.ellipse(sx, sy, r * 1.3, r, 0, 0, Math.PI * 2);
      ctxTarget.fill();
    });
    ctxTarget.fillStyle = '#fff7ed';
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -24.5, 17.5, 9, 0, 0, Math.PI * 2);
    ctxTarget.fill();
    ctxTarget.restore();
  } else if (species === 'dog') {
    ctxTarget.fillStyle = '#334155';
    ctxTarget.beginPath();
    ctxTarget.ellipse(0, -31.5, 2.2, 1.6, 0, 0, Math.PI * 2);
    ctxTarget.fill();
  }

  if (species === 'cat') {
    ctxTarget.save();
    headPath();
    ctxTarget.clip();
    ctxTarget.strokeStyle = 'rgba(180, 120, 60, 0.55)';
    ctxTarget.lineWidth = 2.4;
    ctxTarget.lineCap = 'round';
    ctxTarget.beginPath();
    [-6, 0, 6].forEach(sx => { ctxTarget.moveTo(sx, -53); ctxTarget.lineTo(sx * 0.8, -45); });
    ctxTarget.stroke();
    ctxTarget.restore();
  }

  // Pink Blush Cheeks
  ctxTarget.fillStyle = 'rgba(251, 113, 133, 0.48)';
  ctxTarget.beginPath();
  ctxTarget.ellipse(-12.5, -30, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctxTarget.ellipse(12.5, -30, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctxTarget.fill();

  // Big Shiny Eyes
  [-7.5, 7.5].forEach(ex => {
    ctxTarget.beginPath();
    ctxTarget.arc(ex, -34, 3.1, 0, Math.PI * 2);
    ctxTarget.fillStyle = '#0f172a';
    ctxTarget.fill();
    ctxTarget.beginPath();
    ctxTarget.arc(ex - 1, -35.2, 1.1, 0, Math.PI * 2);
    ctxTarget.fillStyle = '#ffffff';
    ctxTarget.fill();
  });

  // Eyebrows: slanted down toward the nose when angry
  ctxTarget.strokeStyle = '#0f172a';
  ctxTarget.lineWidth = opts.angry ? 2.2 : 1.5;
  ctxTarget.beginPath();
  if (opts.angry) {
    ctxTarget.moveTo(-11, -42.5);
    ctxTarget.lineTo(-4.5, -38.5);
    ctxTarget.moveTo(11, -42.5);
    ctxTarget.lineTo(4.5, -38.5);
  } else {
    ctxTarget.moveTo(-9.5, -39.5);
    ctxTarget.lineTo(-5.5, -39);
    ctxTarget.moveTo(9.5, -39.5);
    ctxTarget.lineTo(5.5, -39);
  }
  ctxTarget.stroke();

  // Mouth: cute 'ω', or a pouty frown when angry
  ctxTarget.beginPath();
  if (opts.angry) {
    ctxTarget.arc(0, -25.5, 3.4, Math.PI * 1.15, Math.PI * 1.85);
  } else {
    ctxTarget.arc(-2.2, -29.5, 2.2, 0, Math.PI);
    ctxTarget.arc(2.2, -29.5, 2.2, 0, Math.PI);
  }
  ctxTarget.strokeStyle = '#0f172a';
  ctxTarget.lineWidth = 1.5;
  ctxTarget.stroke();

  // Anger vein mark on the head, pulsing
  if (opts.angry) {
    const pulse = 1 + Math.sin(clockTime * 8) * 0.12;
    ctxTarget.save();
    ctxTarget.translate(15, -49);
    ctxTarget.scale(pulse, pulse);
    ctxTarget.strokeStyle = '#ef4444';
    ctxTarget.lineWidth = 2.4;
    ctxTarget.lineCap = 'round';
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
      ctxTarget.beginPath();
      ctxTarget.moveTo(sx * 1.5, sy * 5.5);
      ctxTarget.quadraticCurveTo(sx * 1.5, sy * 1.5, sx * 5.5, sy * 1.5);
      ctxTarget.stroke();
    });
    ctxTarget.restore();
  }

  ctxTarget.restore(); // end head frame

  // Monthly reward: twinkling sparkles (all tiers) and a golden halo (halo, aura)
  if (opts.tier) {
    ctxTarget.save();
    ctxTarget.globalAlpha = opts.angry ? 0.35 : 1;
    for (let i = 0; i < 3; i++) {
      const a = clockTime * 1.6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 30, sy = -30 + Math.sin(a) * 18;
      const r = 2.2 + Math.abs(Math.sin(clockTime * 4 + i)) * 2.2;
      ctxTarget.fillStyle = '#fde047';
      ctxTarget.beginPath();
      ctxTarget.moveTo(sx, sy - r * 1.8);
      ctxTarget.quadraticCurveTo(sx, sy, sx + r * 1.8, sy);
      ctxTarget.quadraticCurveTo(sx, sy, sx, sy + r * 1.8);
      ctxTarget.quadraticCurveTo(sx, sy, sx - r * 1.8, sy);
      ctxTarget.quadraticCurveTo(sx, sy, sx, sy - r * 1.8);
      ctxTarget.fill();
    }
    if (opts.tier === 'halo' || opts.tier === 'aura') {
      const hy = headTop - 15.5 + Math.sin(clockTime * 2.5) * 1.5;
      ctxTarget.shadowColor = '#facc15';
      ctxTarget.shadowBlur = 10;
      ctxTarget.strokeStyle = '#facc15';
      ctxTarget.lineWidth = 3.2;
      ctxTarget.beginPath();
      ctxTarget.ellipse(0, hy, 13, 4, 0, 0, Math.PI * 2);
      ctxTarget.stroke();
      ctxTarget.shadowBlur = 0;
      ctxTarget.strokeStyle = '#fff7ae';
      ctxTarget.lineWidth = 1.2;
      ctxTarget.stroke();
    }
    ctxTarget.restore();
  }

  // Gold medal accessory
  if (opts.fx === 'gold') {
    ctxTarget.save();
    ctxTarget.strokeStyle = '#2563eb';
    ctxTarget.lineWidth = 2;
    ctxTarget.beginPath();
    ctxTarget.moveTo(-5, -SHAPE.bh);
    ctxTarget.lineTo(0, -SHAPE.bh + 6);
    ctxTarget.lineTo(5, -SHAPE.bh);
    ctxTarget.stroke();
    const shine = 0.5 + Math.sin(clockTime * 5) * 0.5;
    ctxTarget.shadowColor = '#facc15';
    ctxTarget.shadowBlur = 6 + shine * 8;
    ctxTarget.beginPath();
    ctxTarget.arc(0, -SHAPE.bh + 9, 4.6, 0, Math.PI * 2);
    ctxTarget.fillStyle = '#facc15';
    ctxTarget.fill();
    ctxTarget.shadowBlur = 0;
    ctxTarget.strokeStyle = '#a16207';
    ctxTarget.lineWidth = 1.2;
    ctxTarget.stroke();
    ctxTarget.restore();
  }

  // Hat / Accessory
  ctxTarget.font = '15px sans-serif';
  ctxTarget.textAlign = 'center';
  const hatEmoji = ({ crown: '👑', chef: '🎀', headset: '🎧', sprout: '🌱', gem: '💎', star: '🌟', rainbow: '🌈' } as Record<string, string>)[opts.hat] || '🌱';
  ctxTarget.fillText(hatEmoji, 0, headTop - 1.5);

  if (opts.itemEmoji) {
    ctxTarget.font = '14px sans-serif';
    ctxTarget.fillText(opts.itemEmoji, SHAPE.bw / 2 + 6, -SHAPE.bh * 0.5);
  }

  if (opts.isPlayer && !opts.isPortrait && opts.hasQuestBulb) {
    const qy = headTop - 18.5 + Math.sin(clockTime * 5) * 3;
    ctxTarget.font = '16px sans-serif';
    ctxTarget.fillText('💡', 0, qy);
  }

  ctxTarget.restore();

  if (opts.isPortrait) {
    ctxTarget.restore();
    return;
  }

  const tagText = `Lv.${opts.level} ${opts.name}`;
  ctxTarget.font = 'bold 10px "Noto Sans KR", sans-serif';
  const tw = ctxTarget.measureText(tagText).width + 14;
  ctxTarget.fillStyle = opts.isPlayer ? 'rgba(15, 23, 42, 0.92)' : 'rgba(67, 56, 202, 0.9)';
  ctxTarget.beginPath();
  ctxTarget.roundRect(-tw / 2, 8, tw, 17, 7);
  ctxTarget.fill();
  ctxTarget.strokeStyle = opts.isPlayer ? '#fbbf24' : '#a5b4fc';
  ctxTarget.lineWidth = 1.2;
  ctxTarget.stroke();

  ctxTarget.fillStyle = opts.isPlayer ? '#fde047' : '#ffffff';
  ctxTarget.textAlign = 'center';
  ctxTarget.fillText(tagText, 0, 20);

  if (opts.bubble) {
    ctxTarget.font = 'bold 10px "Noto Sans KR", sans-serif';
    const clipped = opts.bubble.length > 26 ? opts.bubble.slice(0, 26) + '…' : opts.bubble;
    const bw = Math.min(220, ctxTarget.measureText(clipped).width + 18);
    const by = headTop - 32.5 + bounceY;

    ctxTarget.fillStyle = '#fffbeb';
    ctxTarget.strokeStyle = opts.isPlayer ? '#f59e0b' : '#6366f1';
    ctxTarget.lineWidth = 1.8;
    ctxTarget.beginPath();
    ctxTarget.roundRect(-bw / 2, by - 21, bw, 21, 9);
    ctxTarget.fill();
    ctxTarget.stroke();

    ctxTarget.fillStyle = '#1e293b';
    ctxTarget.fillText(clipped, 0, by - 7);
  }

  if (opts.levelEffect && opts.levelEffect.timer > 0) {
    const isUp = opts.levelEffect.type === 'UP';
    const ey = -102 - (60 - opts.levelEffect.timer) * 0.5;
    ctxTarget.font = '900 12px "Noto Sans KR", sans-serif';
    ctxTarget.fillStyle = isUp ? '#10b981' : '#f43f5e';
    ctxTarget.strokeStyle = '#ffffff';
    ctxTarget.lineWidth = 3;
    const msg = isUp ? '🎉 목표달성! LEVEL & 스탯 UP ▲' : '⚠️ 목표실패! LEVEL & 스탯 DOWN ▼';
    ctxTarget.strokeText(msg, 0, ey);
    ctxTarget.fillText(msg, 0, ey);
  }

  ctxTarget.restore();
}

// =========================================================================
