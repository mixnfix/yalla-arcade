/* =====================================================================
 * Yalla Studio Core — Rich Procedural Audio, 2D Physics, 3D-Shaded Drawing & FX
 * ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- 1. Persistent Storage ---------- */
  const mem = {};
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem('yalla_studio_' + key);
        return raw !== null ? JSON.parse(raw) : fallback;
      } catch (_) {
        return key in mem ? mem[key] : fallback;
      }
    },
    set(key, val) {
      mem[key] = val;
      try { localStorage.setItem('yalla_studio_' + key, JSON.stringify(val)); } catch (_) {}
    }
  };

  /* ---------- 2. Layered Studio Web Audio Synthesizer ---------- */
  let soundEnabled = Store.get('sound', true);
  let audioCtx = null;
  let noiseBuf = null;

  function getAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (audioCtx && !noiseBuf) {
      const len = audioCtx.sampleRate * 0.4;
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return audioCtx;
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.08, endFreq = null, delay = 0) {
    const ctx = getAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(gainVal, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.01);
  }

  function noise(dur, filterFreq, gainVal = 0.08, type = 'bandpass', delay = 0) {
    const ctx = getAudio();
    if (!ctx || !noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(filterFreq, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.01);
  }

  const SFX = {
    isEnabled: () => soundEnabled,
    setEnabled(v) { soundEnabled = Boolean(v); Store.set('sound', soundEnabled); },
    tap() { tone(520, 0.05, 'triangle', 0.06, 680); },
    swoosh() { noise(0.11, 2400, 0.07, 'bandpass'); tone(420, 0.09, 'sine', 0.04, 880); },
    slice() { noise(0.14, 1600, 0.09, 'bandpass'); tone(660, 0.08, 'triangle', 0.07, 1180); tone(240, 0.1, 'sine', 0.06, 130); },
    combo(n = 2) {
      const base = 440 * Math.pow(1.12, Math.min(n, 8));
      tone(base, 0.12, 'triangle', 0.08, base * 1.25, 0);
      tone(base * 1.5, 0.16, 'sine', 0.07, base * 1.52, 0.05);
    },
    launch() { tone(190, 0.16, 'triangle', 0.09, 540); noise(0.12, 900, 0.06, 'lowpass'); },
    wood() { tone(180, 0.07, 'triangle', 0.09, 90); noise(0.05, 650, 0.08, 'bandpass'); },
    stone() { tone(120, 0.09, 'sawtooth', 0.06, 58); noise(0.08, 420, 0.09, 'lowpass'); },
    glass() { tone(1350, 0.09, 'sine', 0.06, 2100); tone(1850, 0.12, 'triangle', 0.04, 980, 0.02); noise(0.08, 3800, 0.05, 'highpass'); },
    explode() {
      tone(110, 0.34, 'sawtooth', 0.11, 32);
      tone(70, 0.38, 'sine', 0.12, 28);
      noise(0.32, 320, 0.14, 'lowpass');
    },
    boom() { this.explode(); },
    putt() { tone(260, 0.06, 'triangle', 0.08, 170); noise(0.03, 1200, 0.04, 'bandpass'); },
    cup() {
      tone(680, 0.07, 'sine', 0.07, 520, 0);
      tone(520, 0.07, 'sine', 0.07, 880, 0.06);
      tone(1046, 0.22, 'triangle', 0.08, 1060, 0.12);
    },
    rim() { tone(310, 0.09, 'triangle', 0.08, 210); tone(620, 0.06, 'sine', 0.05, 420); },
    swish() { noise(0.18, 2600, 0.08, 'bandpass'); tone(523, 0.1, 'triangle', 0.07, 784, 0.02); tone(1046, 0.18, 'sine', 0.06, 1080, 0.08); },
    merge(tier = 1) {
      const f = 290 * Math.pow(1.13, Math.min(tier, 10));
      tone(f, 0.12, 'sine', 0.085, f * 1.45);
      tone(f * 1.5, 0.15, 'triangle', 0.06, f * 1.6, 0.04);
    },
    laser() { tone(920, 0.07, 'sawtooth', 0.04, 340); },
    shield() { tone(440, 0.14, 'sine', 0.07, 880); tone(660, 0.18, 'triangle', 0.06, 1320, 0.06); },
    hit() { tone(170, 0.18, 'sawtooth', 0.09, 64); noise(0.12, 500, 0.08, 'lowpass'); },
    gameover() {
      tone(330, 0.16, 'triangle', 0.08, 260, 0);
      tone(246, 0.18, 'triangle', 0.08, 196, 0.14);
      tone(174, 0.32, 'sawtooth', 0.07, 110, 0.28);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, 0.18, 'triangle', 0.08, f * 1.01, i * 0.085);
        tone(f * 0.5, 0.2, 'sine', 0.04, f * 0.5, i * 0.085);
      });
    }
  };

  function haptic(ms = 10) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  /* ---------- 3. 2D Physics & Math ---------- */
  const Phys = {
    clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },

    resolveCircleCircle(a, b, restitution = 0.8) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (d === 0 || d >= minDist) return false;
      const nx = dx / d, ny = dy / d;
      const overlap = minDist - d;
      const invA = a.static ? 0 : 1 / (a.mass || 1);
      const invB = b.static ? 0 : 1 / (b.mass || 1);
      const sum = invA + invB;
      if (sum === 0) return false;

      // Positional separation with mild slop
      const corr = Math.max(0, overlap - 0.15) * 0.85;
      a.x -= nx * corr * (invA / sum);
      a.y -= ny * corr * (invA / sum);
      b.x += nx * corr * (invB / sum);
      b.y += ny * corr * (invB / sum);

      const rvx = (b.vx || 0) - (a.vx || 0);
      const rvy = (b.vy || 0) - (a.vy || 0);
      const vn = rvx * nx + rvy * ny;
      if (vn > 0) return true;

      const j = -(1 + restitution) * vn / sum;
      if (!a.static) { a.vx -= j * invA * nx; a.vy -= j * invA * ny; }
      if (!b.static) { b.vx += j * invB * nx; b.vy += j * invB * ny; }
      return true;
    },

    resolveCircleRect(ball, rect, restitution = 0.84) {
      const cx = Phys.clamp(ball.x, rect.x, rect.x + rect.w);
      const cy = Phys.clamp(ball.y, rect.y, rect.y + rect.h);
      const dx = ball.x - cx, dy = ball.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= ball.r * ball.r) return false;
      const d = Math.sqrt(d2);
      let nx = 0, ny = 0, pen = 0;
      if (d > 0.0001) { nx = dx / d; ny = dy / d; pen = ball.r - d; }
      else {
        const l = ball.x - rect.x, r = rect.x + rect.w - ball.x, t = ball.y - rect.y, bt = rect.y + rect.h - ball.y;
        const m = Math.min(l, r, t, bt);
        if (m === l) { nx = -1; pen = l + ball.r; }
        else if (m === r) { nx = 1; pen = r + ball.r; }
        else if (m === t) { ny = -1; pen = t + ball.r; }
        else { ny = 1; pen = bt + ball.r; }
      }
      ball.x += nx * pen; ball.y += ny * pen;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
      }
      return true;
    },

    // Segment vs circle intersection for accurate swipe slicing
    segIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) return Math.hypot(cx - x1, cy - y1) <= r;
      const t = Phys.clamp(((cx - x1) * dx + (cy - y1) * dy) / len2, 0, 1);
      return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy)) <= r;
    }
  };

  /* ---------- 4. Studio 3D-Shaded PBR Drawing Helpers ---------- */
  const Draw = {
    glossySphere(ctx, x, y, r, lightCol, midCol, darkCol, shadow = true) {
      if (!Number.isFinite(r) || r <= 0.2 || !Number.isFinite(x) || !Number.isFinite(y)) return;
      ctx.save();
      if (shadow) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(x + r * 0.14, y + r * 0.88, r * 0.84, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // 3D volumetric radial shading
      const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.06, x, y, r);
      g.addColorStop(0, lightCol);
      g.addColorStop(0.48, midCol);
      g.addColorStop(0.9, darkCol);
      g.addColorStop(1, darkCol);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rim bounce light on lower-right edge for 3D depth
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.88, 0.2, 1.35);
      ctx.stroke();

      // Ambient occlusion crisp rim
      ctx.strokeStyle = 'rgba(0,0,0,0.24)';
      ctx.lineWidth = Math.max(0.8, r * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.2, r - 0.4), 0, Math.PI * 2);
      ctx.stroke();

      // Primary soft specular crescent
      ctx.fillStyle = 'rgba(255,255,255,0.44)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.34, r * 0.33, r * 0.16, -0.62, 0, Math.PI * 2);
      ctx.fill();

      // Pinpoint glossy studio highlight
      ctx.fillStyle = 'rgba(255,255,255,0.84)';
      ctx.beginPath();
      ctx.arc(x - r * 0.36, y - r * 0.38, Math.max(1, r * 0.11), 0, Math.PI * 2);
      ctx.fill();

      // Tiny secondary catchlight dot for wet-clay sheen
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(x - r * 0.16, y - r * 0.46, Math.max(0.7, r * 0.055), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    ambientGlow(ctx, x, y, r, color, alpha = 0.28) {
      if (!Number.isFinite(r) || r <= 1 || !Number.isFinite(x) || !Number.isFinite(y)) return;
      const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0.28;
      if (a <= 0.001) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    woodPlank(ctx, x, y, w, h, damaged = false) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      ctx.save();
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#d89a52');
      g.addColorStop(0.45, '#a86428');
      g.addColorStop(1, '#633510');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3.5);
      ctx.fill();
      // Top bevel highlight
      ctx.strokeStyle = 'rgba(255,235,200,0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 1.2); ctx.lineTo(x + w - 2, y + 1.2);
      ctx.stroke();
      // Subtle bottom inner shadow line
      if (h > 4) {
        ctx.strokeStyle = 'rgba(30,12,2,0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + h - 1.4); ctx.lineTo(x + w - 2, y + h - 1.4);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(40,18,5,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3.5);
      ctx.stroke();

      // Wood grain lines
      ctx.strokeStyle = 'rgba(255,220,175,0.22)';
      ctx.lineWidth = 1;
      if (w >= h) {
        ctx.beginPath();
        ctx.moveTo(x + 3, y + h * 0.36); ctx.lineTo(x + w - 3, y + h * 0.36);
        ctx.moveTo(x + 3, y + h * 0.72); ctx.lineTo(x + w - 3, y + h * 0.72);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.4, y + 3); ctx.lineTo(x + w * 0.4, y + h - 3);
        ctx.stroke();
      }
      // Brass rivets
      if (w >= 8 && h >= 8) {
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(x + 3.5, y + 3.5, 1.4, 0, Math.PI * 2);
        ctx.arc(x + w - 3.5, y + h - 3.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (damaged) {
        ctx.strokeStyle = '#1f1005'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3, y + 1); ctx.lineTo(x + w * 0.52, y + h * 0.55); ctx.lineTo(x + w * 0.42, y + h - 1);
        ctx.stroke();
      }
      ctx.restore();
    },

    stoneBlock(ctx, x, y, w, h, damaged = false) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      ctx.save();
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#e2e8f0');
      g.addColorStop(0.5, '#94a3b8');
      g.addColorStop(1, '#334155');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3.5);
      ctx.fill();
      // Subtle chiseled inner facet highlight
      if (w > 10 && h > 10) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + w - 2, y + 2);
        ctx.lineTo(x + w - 5, y + 5);
        ctx.lineTo(x + 5, y + 5);
        ctx.lineTo(x + 5, y + h - 5);
        ctx.lineTo(x + 2, y + h - 2);
        ctx.closePath();
        ctx.fill();
      }
      // Bevel top + left highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 1.5); ctx.lineTo(x + w - 2, y + 1.5);
      ctx.moveTo(x + 1.5, y + 2); ctx.lineTo(x + 1.5, y + h - 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, Math.max(0.5, w - 1), Math.max(0.5, h - 1), 3.5);
      ctx.stroke();
      if (damaged) {
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.25, y); ctx.lineTo(x + w * 0.55, y + h * 0.45); ctx.lineTo(x + w * 0.75, y + h);
        ctx.stroke();
      }
      ctx.restore();
    },

    iceBlock(ctx, x, y, w, h) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      ctx.save();
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, 'rgba(240,249,255,0.96)');
      g.addColorStop(0.48, 'rgba(125,211,252,0.84)');
      g.addColorStop(1, 'rgba(2,132,199,0.82)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Diagonal glass shine
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.moveTo(x + 2, y + h * 0.65); ctx.lineTo(x + w * 0.55, y + 2); ctx.lineTo(x + w * 0.76, y + 2); ctx.lineTo(x + 2, y + h * 0.88);
      ctx.closePath(); ctx.fill();
      // Crisp crystalline sparkle cross-glint
      if (w > 14 && h > 8) {
        const sx = x + w * 0.72, sy = y + h * 0.34, sr = Math.min(4.2, h * 0.28);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx - sr, sy); ctx.lineTo(sx + sr, sy);
        ctx.moveTo(sx, sy - sr); ctx.lineTo(sx, sy + sr);
        ctx.stroke();
      }
      ctx.restore();
    },

    hudBar(ctx, x, y, w, h, progress, colA = '#38bdf8', colB = '#fde047') {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 2 || h <= 1) return;
      const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
      const rad = h * 0.5;
      ctx.save();
      // Dark frosted track
      ctx.fillStyle = 'rgba(2,6,23,0.58)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fill();
      // Clipped gradient fill + top glass sheen
      if (p > 0.001) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, rad);
        ctx.clip();
        const fg = ctx.createLinearGradient(x, y, x + w, y);
        fg.addColorStop(0, colA);
        fg.addColorStop(1, colB);
        ctx.fillStyle = fg;
        ctx.fillRect(x, y, w * p, h);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x, y, w * p, h * 0.45);
        ctx.restore();
      }
      // Subtle rim stroke
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.stroke();
      ctx.restore();
    },

    hudPill(ctx, x, y, w, h) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 2 || h <= 2) return;
      ctx.save();
      const rad = Math.min(10, h * 0.5);
      ctx.fillStyle = 'rgba(7,11,20,0.56)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    },

    godRays(ctx, W, H, elapsed = 0, color = 'rgba(255,248,220,0.065)', count = 3) {
      if (!Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0 || count <= 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = color;
      const t = Number.isFinite(elapsed) ? elapsed : 0;
      for (let i = 0; i < count; i++) {
        const sway = Math.sin(t * 0.45 + i * 1.7) * (W * 0.06);
        const topX = W * ((i + 0.5) / count) - W * 0.08 + sway;
        const topW = W * 0.11;
        const botX = topX + W * 0.14 + sway * 0.6;
        const botW = W * 0.24;
        ctx.beginPath();
        ctx.moveTo(topX, 0);
        ctx.lineTo(topX + topW, 0);
        ctx.lineTo(botX + botW, H * 0.92);
        ctx.lineTo(botX, H * 0.92);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    waterShimmer(ctx, x, y, w, h, elapsed = 0, alpha = 0.14) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 4 || h <= 4) return;
      const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0.14;
      const t = Number.isFinite(elapsed) ? elapsed : 0;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      const rows = Math.max(2, Math.min(9, Math.floor(h / 46)));
      for (let i = 0; i < rows; i++) {
        const ry = y + ((i + 0.5) / rows) * h;
        const segW = Math.min(w * 0.34, 42 + (i % 3) * 18);
        const drift = ((t * (18 + (i % 3) * 9) + i * 73) % (w + segW)) - segW;
        const sx = x + drift;
        const wave = Math.sin(t * 2.2 + i * 1.4) * 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, ry + wave);
        ctx.quadraticCurveTo(sx + segW * 0.5, ry - wave, sx + segW, ry + wave);
        ctx.stroke();
      }
      ctx.restore();
    },

    cuteEyes(ctx, x, y, gap, r, lookX = 0, lookY = 0, elapsed = 0, blush = true) {
      if (!Number.isFinite(r) || r <= 0.4 || !Number.isFinite(gap)) return;
      const t = Number.isFinite(elapsed) ? elapsed : 0;
      const phase = ((t + Math.abs(x) * 0.013) % 3.8);
      const blinking = phase > 3.66;
      ctx.save();
      if (blush) {
        ctx.fillStyle = 'rgba(251,113,133,0.42)';
        ctx.beginPath();
        ctx.ellipse(x - gap * 1.35, y + r * 1.15, Math.max(0.8, r * 0.95), Math.max(0.5, r * 0.52), 0, 0, Math.PI * 2);
        ctx.ellipse(x + gap * 1.35, y + r * 1.15, Math.max(0.8, r * 0.95), Math.max(0.5, r * 0.52), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      [-gap, gap].forEach(ox => {
        const ex = x + ox;
        if (blinking) {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(1.2, r * 0.36);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(ex, y + r * 0.25, r * 0.85, Math.PI + 0.35, -0.35);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(ex + lookX, y + lookY, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + lookX - r * 0.32, y + lookY - r * 0.34, Math.max(0.5, r * 0.38), 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + lookX + r * 0.3, y + lookY + r * 0.28, Math.max(0.35, r * 0.18), 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
    },

    crown(ctx, x, y, s = 10) {
      if (!Number.isFinite(s) || s <= 1) return;
      ctx.save();
      ctx.translate(x, y);
      const cg = ctx.createLinearGradient(0, -s * 0.7, 0, s * 0.5);
      cg.addColorStop(0, '#fef08a');
      cg.addColorStop(0.55, '#f59e0b');
      cg.addColorStop(1, '#b45309');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(0.9, s * 0.1);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, s * 0.45);
      ctx.lineTo(-s * 0.95, -s * 0.45);
      ctx.lineTo(-s * 0.38, -s * 0.02);
      ctx.lineTo(0, -s * 0.72);
      ctx.lineTo(s * 0.38, -s * 0.02);
      ctx.lineTo(s * 0.95, -s * 0.45);
      ctx.lineTo(s * 0.85, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tiny jewel dots at tips
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(0, -s * 0.72, Math.max(1, s * 0.13), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-s * 0.95, -s * 0.45, Math.max(0.8, s * 0.1), 0, Math.PI * 2);
      ctx.arc(s * 0.95, -s * 0.45, Math.max(0.8, s * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  /* ---------- 5. Studio Particle, Bloom Shockwave, Hit-Stop & Cinema FX ---------- */
  function drawSparkleStar(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.45);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r * 1.45, 0);
    ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r * 1.45);
    ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r * 1.45, 0);
    ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r * 1.45);
    ctx.closePath();
    ctx.fill();
  }

  function createFX() {
    const particles = [];
    const rings = [];
    const popups = [];
    let shake = 0;
    let flash = 0;
    let hitStop = 0;

    return {
      burst(x, y, color, count = 16, speed = 170, gravity = 280) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = speed * (0.28 + Math.random() * 0.85);
          const roll = Math.random();
          const shape = roll < 0.28 ? 'star' : roll < 0.52 ? 'rect' : 'circle';
          particles.push({
            x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 35,
            g: gravity, life: 0.42 + Math.random() * 0.36, maxLife: 0.78,
            r: 2.2 + Math.random() * 3.4, color, shape,
            rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9
          });
        }
      },
      splinters(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 70 + Math.random() * 140;
          particles.push({
            x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
            g: 460, life: 0.55 + Math.random() * 0.35, maxLife: 0.9,
            r: 4 + Math.random() * 4, color, shape: 'splinter',
            rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14
          });
        }
      },
      ring(x, y, color, maxR = 64) {
        rings.push({ x, y, r: 8, maxR, color, life: 0.36, maxLife: 0.36 });
      },
      popup(x, y, text, color = '#fbbf24', size = 15) {
        popups.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
      },
      shake(amt = 8) { shake = Math.max(shake, amt); },
      flash(amt = 0.28) { flash = Math.max(flash, amt); },
      freeze(sec = 0.038) { hitStop = Math.max(hitStop, sec); },
      consumeFreeze(dt) {
        if (hitStop > 0) { hitStop = Math.max(0, hitStop - dt); return true; }
        return false;
      },
      update(dt) {
        if (shake > 0) shake = Math.max(0, shake - dt * 28);
        if (flash > 0) flash = Math.max(0, flash - dt * 1.4);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.vy += p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.rot += p.vr * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i];
          rg.life -= dt;
          rg.r = Phys.lerp(rg.maxR, 8, rg.life / rg.maxLife);
          if (rg.life <= 0) rings.splice(i, 1);
        }
        for (let i = popups.length - 1; i >= 0; i--) {
          const t = popups[i];
          t.y -= 42 * dt;
          t.life -= dt;
          if (t.life <= 0) popups.splice(i, 1);
        }
      },
      beginShake(ctx) {
        ctx.save();
        if (shake > 0.25) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      },
      endShake(ctx) { ctx.restore(); },
      draw(ctx, W, H) {
        // Additive bloom pass for shockwave rings & star sparkles
        if (rings.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          rings.forEach(rg => {
            const a = Math.max(0, rg.life / rg.maxLife);
            ctx.globalAlpha = a * 0.9;
            ctx.strokeStyle = rg.color;
            ctx.lineWidth = Math.max(0.5, 4.2 * a);
            ctx.beginPath();
            ctx.arc(rg.x, rg.y, Math.max(0.5, rg.r), 0, Math.PI * 2);
            ctx.stroke();
            if (rg.r > 3) {
              ctx.globalAlpha = a * 0.72;
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = Math.max(0.4, 1.6 * a);
              ctx.beginPath();
              ctx.arc(rg.x, rg.y, rg.r * 0.9, 0, Math.PI * 2);
              ctx.stroke();
            }
          });
          ctx.restore();
        }
        particles.forEach(p => {
          const a = Math.max(0, p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          if (p.shape === 'star') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            drawSparkleStar(ctx, p.r * (0.65 + a * 0.55));
          } else if (p.shape === 'splinter') {
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillRect(-p.r, -2, p.r * 2, 4);
          } else if (p.shape === 'rect') {
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillRect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
          } else {
            ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.4, p.r * a + 0.6), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        });
        popups.forEach(t => {
          const a = Math.max(0, t.life / t.maxLife);
          const age = 1 - a;
          const popScale = age < 0.14 ? (0.72 + (age / 0.14) * 0.36) : 1;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(t.x, t.y);
          ctx.scale(popScale, popScale);
          if (t.size >= 16) Draw.ambientGlow(ctx, 0, -4, t.size * 1.9, t.color, a * 0.22);
          ctx.font = `900 ${t.size}px Cairo, Tajawal, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillText(t.text, 0, 2);
          ctx.lineWidth = 4.5;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(0,0,0,0.72)';
          ctx.strokeText(t.text, 0, 0);
          ctx.fillStyle = t.color;
          ctx.fillText(t.text, 0, 0);
          ctx.restore();
        });
        if (W && H) {
          ctx.save();
          // Subtle atmospheric edge vignette & crisp studio top glass sheen
          const vg = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(1, 'rgba(2,6,23,0.22)');
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = 'rgba(255,255,255,0.09)';
          ctx.fillRect(0, 0, W, 1.5);
          if (flash > 0.01) {
            ctx.fillStyle = `rgba(255,255,255,${flash})`;
            ctx.fillRect(0, 0, W, H);
          }
          ctx.restore();
        }
      },
      clear() { particles.length = 0; rings.length = 0; popups.length = 0; shake = 0; flash = 0; hitStop = 0; }
    };
  }

  /* ---------- 6. Stage & Overlay Builders ---------- */
  function setupHiDPICanvas(canvas, cssW, cssH) {
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    }
    return ctx;
  }

  function createOverlay(parent) {
    const el = document.createElement('div');
    el.className = 'hidden absolute inset-0 z-20 rounded-2xl bg-[#070b13]/88 backdrop-blur-lg flex flex-col items-center justify-center p-5 text-center gap-3 text-white';
    parent.appendChild(el);
    return {
      show({ icon, title, subtitle, scoreText, stars = 0, isNewBest, buttonText, primaryText, onAction, secondaryText, onSecondary }) {
        const btnLabel = buttonText || primaryText || 'متابعة';
        const starsHtml = stars > 0
          ? `<div class="flex items-center gap-2.5 text-4xl">${[1, 2, 3].map(n => `<span style="color:${n <= stars ? '#fbbf24' : 'rgba(255,255,255,0.18)'};text-shadow:${n <= stars ? '0 0 18px rgba(251,191,36,0.75)' : 'none'}">★</span>`).join('')}</div>`
          : (icon ? `<div class="text-4xl leading-none drop-shadow-lg">${icon}</div>` : '');
        el.innerHTML = `
          ${isNewBest ? '<span class="px-3 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-extrabold ring-1 ring-amber-400/30">رقم قياسي جديد!</span>' : ''}
          ${starsHtml}
          <h3 class="text-2xl font-black tracking-tight drop-shadow">${title}</h3>
          ${subtitle ? `<p class="text-xs text-slate-200/90 max-w-xs leading-relaxed">${subtitle}</p>` : ''}
          ${scoreText ? `<div class="px-4 py-1.5 rounded-xl bg-white/10 border border-white/15 text-base font-extrabold tabular-nums shadow-inner">${scoreText}</div>` : ''}
          <div class="flex items-center gap-2.5 mt-1">
            <button type="button" data-ov-p class="btn-tactile px-6 py-2.5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white text-sm font-black shadow-lg shadow-sky-500/30 ring-1 ring-white/25">${btnLabel}</button>
            ${secondaryText ? `<button type="button" data-ov-s class="btn-tactile px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/20 text-white text-sm font-bold ring-1 ring-white/15">${secondaryText}</button>` : ''}
          </div>`;
        el.classList.remove('hidden');
        const pb = el.querySelector('[data-ov-p]');
        if (pb) pb.addEventListener('click', () => { SFX.tap(); haptic(10); onAction && onAction(); });
        const sb = el.querySelector('[data-ov-s]');
        if (sb) sb.addEventListener('click', () => { SFX.tap(); haptic(8); onSecondary && onSecondary(); });
      },
      hide() { el.classList.add('hidden'); }
    };
  }

  function makeCanvasStage(container, maxW = 400, hRatio = 0.62, maxH = 500) {
    const cw = container.clientWidth || 350;
    const wh = (typeof window !== 'undefined' && window.innerHeight) || 760;
    const W = Math.min(maxW, Math.max(300, cw));
    const H = Math.min(maxH, Math.max(320, Math.round(wh * hRatio)));
    const wrap = document.createElement('div');
    wrap.className = 'w-full flex flex-col items-center gap-2.5';
    const frame = document.createElement('div');
    frame.className = 'relative rounded-2xl overflow-hidden shadow-[0_18px_46px_rgba(0,0,0,0.65)] ring-2 ring-white/15 game-stage-surface';
    frame.style.width = W + 'px';
    frame.style.height = H + 'px';
    const canvas = document.createElement('canvas');
    const ctx = setupHiDPICanvas(canvas, W, H);
    frame.appendChild(canvas);
    const overlay = createOverlay(frame);
    wrap.appendChild(frame);
    container.appendChild(wrap);
    return { W, H, wrap, frame, canvas, ctx, overlay };
  }

  const GAMES_REGISTRY = {};
  global.YallaStudio = {
    Store, SFX, haptic, Phys, Draw, createFX, setupHiDPICanvas, createOverlay, makeCanvasStage,
    registerGame(id, factory) { GAMES_REGISTRY[id] = factory; },
    getGameFactory(id) { return GAMES_REGISTRY[id]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
