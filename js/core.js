/* =====================================================================
 * Yalla Arcade 100 — Shared Core, 2D Physics, Web Audio, Storage & Art
 * ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- 1. Safe Local Storage ---------- */
  const mem = {};
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem('yalla100_' + key);
        return raw !== null ? JSON.parse(raw) : fallback;
      } catch (_) {
        return key in mem ? mem[key] : fallback;
      }
    },
    set(key, val) {
      mem[key] = val;
      try {
        localStorage.setItem('yalla100_' + key, JSON.stringify(val));
      } catch (_) {}
    }
  };

  /* ---------- 2. Procedural Web Audio Sound Engine ---------- */
  let soundEnabled = Store.get('sound', true);
  let audioCtx = null;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.075, endFreq = null, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  const SFX = {
    isEnabled: () => soundEnabled,
    setEnabled(v) {
      soundEnabled = Boolean(v);
      Store.set('sound', soundEnabled);
    },
    tap() { tone(520, 0.05, 'triangle', 0.055, 670); },
    shoot() { tone(300, 0.09, 'triangle', 0.07, 680); },
    bounce() { tone(340, 0.055, 'sine', 0.065, 490); },
    pop() { tone(620, 0.06, 'sine', 0.065, 920); },
    slice() { tone(760, 0.08, 'sawtooth', 0.05, 240); },
    score() {
      tone(587, 0.075, 'triangle', 0.07, 880, 0);
      tone(880, 0.1, 'sine', 0.065, 1174, 0.055);
    },
    merge(lvl = 1) {
      const f = 310 + Math.min(lvl, 10) * 52;
      tone(f, 0.095, 'triangle', 0.075, f * 1.35);
    },
    powerup() {
      tone(523, 0.08, 'triangle', 0.07, 659, 0);
      tone(659, 0.08, 'triangle', 0.07, 784, 0.065);
      tone(784, 0.12, 'sine', 0.07, 1046, 0.13);
    },
    explode() {
      tone(150, 0.19, 'sawtooth', 0.08, 42, 0);
      tone(95, 0.22, 'square', 0.05, 38, 0.03);
    },
    hit() { tone(210, 0.16, 'sawtooth', 0.075, 72); },
    gameover() {
      tone(300, 0.14, 'sawtooth', 0.065, 210, 0);
      tone(210, 0.24, 'sawtooth', 0.065, 105, 0.13);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.075, f * 1.04, i * 0.08));
    },
    note(idx) {
      const scale = [330, 392, 494, 587, 659, 784];
      tone(scale[idx % scale.length], 0.18, 'triangle', 0.08, scale[idx % scale.length] * 1.01);
    }
  };

  function haptic(ms = 10) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  /* ---------- 3. Deterministic Seeded RNG (for reproducible levels) ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* ---------- 4. 2D Physics & Math Helpers ---------- */
  const Phys = {
    clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },

    // Elastic circle vs circle collision with positional correction
    resolveCircleCircle(a, b, restitution = 0.85) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (d === 0 || d >= minDist) return false;
      const nx = dx / d;
      const ny = dy / d;
      const overlap = minDist - d;
      const invA = a.static ? 0 : 1 / (a.mass || 1);
      const invB = b.static ? 0 : 1 / (b.mass || 1);
      const invSum = invA + invB;
      if (invSum === 0) return false;

      // Separate overlap
      a.x -= nx * overlap * (invA / invSum);
      a.y -= ny * overlap * (invA / invSum);
      b.x += nx * overlap * (invB / invSum);
      b.y += ny * overlap * (invB / invSum);

      // Relative velocity along normal
      const rvx = (b.vx || 0) - (a.vx || 0);
      const rvy = (b.vy || 0) - (a.vy || 0);
      const velNormal = rvx * nx + rvy * ny;
      if (velNormal > 0) return true;

      const j = -(1 + restitution) * velNormal / invSum;
      if (!a.static) {
        a.vx -= j * invA * nx;
        a.vy -= j * invA * ny;
      }
      if (!b.static) {
        b.vx += j * invB * nx;
        b.vy += j * invB * ny;
      }
      return true;
    },

    // Circle vs static AABB rect reflection
    resolveCircleRect(ball, rect, restitution = 0.85) {
      const cx = Phys.clamp(ball.x, rect.x, rect.x + rect.w);
      const cy = Phys.clamp(ball.y, rect.y, rect.y + rect.h);
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= ball.r * ball.r) return false;

      const d = Math.sqrt(d2);
      let nx = 0, ny = 0, pen = 0;
      if (d > 0.0001) {
        nx = dx / d;
        ny = dy / d;
        pen = ball.r - d;
      } else {
        const left = ball.x - rect.x;
        const right = rect.x + rect.w - ball.x;
        const top = ball.y - rect.y;
        const bot = rect.y + rect.h - ball.y;
        const m = Math.min(left, right, top, bot);
        if (m === left) { nx = -1; pen = left + ball.r; }
        else if (m === right) { nx = 1; pen = right + ball.r; }
        else if (m === top) { ny = -1; pen = top + ball.r; }
        else { ny = 1; pen = bot + ball.r; }
      }

      ball.x += nx * pen;
      ball.y += ny * pen;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
      }
      return true;
    },

    // Circle vs line segment (flippers, angled ramps)
    resolveCircleSegment(ball, x1, y1, x2, y2, restitution = 0.88, segVelX = 0, segVelY = 0) {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const len2 = sx * sx + sy * sy || 1;
      const t = Phys.clamp(((ball.x - x1) * sx + (ball.y - y1) * sy) / len2, 0, 1);
      const px = x1 + t * sx;
      const py = y1 + t * sy;
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= ball.r) return false;
      const nx = dx / d;
      const ny = dy / d;
      ball.x += nx * (ball.r - d);
      ball.y += ny * (ball.r - d);
      const rvx = ball.vx - segVelX;
      const rvy = ball.vy - segVelY;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
      }
      return true;
    }
  };

  /* ---------- 5. FX Manager (Particles, Floating Text & Screen Shake) ---------- */
  function createFX() {
    const particles = [];
    const popups = [];
    let shake = 0;

    return {
      burst(x, y, color, count = 12, speed = 130) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = speed * (0.35 + Math.random() * 0.75);
          particles.push({
            x, y,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            life: 0.35 + Math.random() * 0.3,
            maxLife: 0.65,
            r: 2 + Math.random() * 2.5,
            color
          });
        }
      },
      popup(x, y, text, color = '#fbbf24') {
        popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
      },
      shake(amt = 7) { shake = Math.max(shake, amt); },
      update(dt) {
        if (shake > 0) shake = Math.max(0, shake - dt * 26);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 120 * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = popups.length - 1; i >= 0; i--) {
          const t = popups[i];
          t.y -= 36 * dt;
          t.life -= dt;
          if (t.life <= 0) popups.splice(i, 1);
        }
      },
      beginShake(ctx) {
        ctx.save();
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }
      },
      endShake(ctx) { ctx.restore(); },
      draw(ctx) {
        particles.forEach(p => {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        popups.forEach(t => {
          ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
          ctx.fillStyle = t.color;
          ctx.font = 'bold 13px Tajawal, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(t.text, t.x, t.y);
        });
        ctx.globalAlpha = 1;
      },
      clear() {
        particles.length = 0;
        popups.length = 0;
        shake = 0;
      }
    };
  }

  /* ---------- 6. Canvas & UI Helpers ---------- */
  function getCanvasTheme() {
    const isLight = typeof document !== 'undefined' && document.documentElement.classList.contains('light');
    return {
      isLight,
      bg: isLight ? '#f8fafc' : '#0f1623',
      card: isLight ? '#ffffff' : '#161f2e',
      surface: isLight ? '#e2e8f0' : '#1e293b',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      grid: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)'
    };
  }

  function setupHiDPICanvas(canvas, cssW, cssH) {
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function createOverlay(parent) {
    const el = document.createElement('div');
    el.className = 'hidden absolute inset-0 z-20 rounded-2xl bg-[var(--background)]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center gap-2.5';
    parent.appendChild(el);
    return {
      show({ title, subtitle, scoreText, stars = 0, isNewBest, buttonText, onAction, secondaryText, onSecondary }) {
        const starsHtml = stars > 0
          ? `<div class="flex items-center gap-1.5 text-2xl">${[1, 2, 3].map(n => `<span style="color:${n <= stars ? '#f59e0b' : 'var(--border)'}">★</span>`).join('')}</div>`
          : '';
        el.innerHTML = `
          ${isNewBest ? '<span class="px-2.5 py-0.5 rounded-full bg-[var(--warning)]/20 text-[var(--warning)] text-xs font-bold">رقم قياسي جديد!</span>' : ''}
          ${starsHtml}
          <h3 class="text-xl font-extrabold">${title}</h3>
          ${subtitle ? `<p class="text-xs text-[var(--muted-foreground)] max-w-xs leading-relaxed">${subtitle}</p>` : ''}
          ${scoreText ? `<div class="px-4 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-extrabold tabular-nums">${scoreText}</div>` : ''}
          <div class="flex items-center gap-2 mt-1">
            <button type="button" data-ov-primary class="btn-tactile px-5 py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold">${buttonText}</button>
            ${secondaryText ? `<button type="button" data-ov-sec class="btn-tactile px-4 py-2.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold">${secondaryText}</button>` : ''}
          </div>
        `;
        el.classList.remove('hidden');
        const pBtn = el.querySelector('[data-ov-primary]');
        if (pBtn) pBtn.addEventListener('click', () => { SFX.tap(); haptic(10); onAction && onAction(); });
        const sBtn = el.querySelector('[data-ov-sec]');
        if (sBtn) sBtn.addEventListener('click', () => { SFX.tap(); haptic(8); onSecondary && onSecondary(); });
      },
      hide() { el.classList.add('hidden'); }
    };
  }

  function makeCanvasStage(container, maxW = 380, hRatio = 0.52, maxH = 440) {
    const cw = container.clientWidth || 340;
    const wh = (typeof window !== 'undefined' && window.innerHeight) || 740;
    const W = Math.min(maxW, Math.max(296, cw));
    const H = Math.min(maxH, Math.max(300, Math.round(wh * hRatio)));
    const wrap = document.createElement('div');
    wrap.className = 'w-full flex flex-col items-center gap-2';
    const frame = document.createElement('div');
    frame.className = 'relative rounded-2xl overflow-hidden border border-[var(--border)] game-stage-surface';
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

  /* ---------- 7. Rich Custom Vector Thumbnail Generator (Unique art per game) ---------- */
  function buildThumbnail(game) {
    const [bg1, bg2, acc, acc2] = game.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'];
    const uid = 'g_' + game.id.replace(/[^a-z0-9]/gi, '');
    const motif = game.motif || game.engine;

    let scene = '';
    if (motif === 'slingshot') {
      scene = `
        <path d="M26 122 L26 92 M18 92 L26 104 L34 92" stroke="${acc2}" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M36 92 Q98 34 156 68" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 5" fill="none" opacity="0.65"/>
        <circle cx="84" cy="60" r="10" fill="${acc}"/>
        <rect x="148" y="84" width="16" height="38" rx="3" fill="${acc2}" opacity="0.9"/>
        <rect x="184" y="84" width="16" height="38" rx="3" fill="${acc2}" opacity="0.9"/>
        <rect x="142" y="72" width="64" height="12" rx="3" fill="#e2e8f0" opacity="0.85"/>
        <circle cx="174" cy="106" r="11" fill="#10b981"/>
        <circle cx="170" cy="104" r="2" fill="#0f172a"/><circle cx="178" cy="104" r="2" fill="#0f172a"/>`;
    } else if (motif === 'golf') {
      scene = `
        <rect x="26" y="30" width="188" height="90" rx="18" fill="${acc2}" opacity="0.22" stroke="${acc2}" stroke-width="3"/>
        <path d="M62 96 L122 50 L176 74" stroke="#ffffff" stroke-width="2.2" stroke-dasharray="5 5" fill="none" opacity="0.6"/>
        <circle cx="178" cy="74" r="11" fill="#090d14"/>
        <line x1="178" y1="74" x2="178" y2="34" stroke="#ffffff" stroke-width="2.5"/>
        <polygon points="178,34 202,42 178,50" fill="${acc}"/>
        <circle cx="62" cy="96" r="9" fill="#ffffff"/>`;
    } else if (motif === 'arcshot') {
      scene = `
        <rect x="176" y="34" width="10" height="44" rx="3" fill="#e2e8f0"/>
        <ellipse cx="158" cy="66" rx="20" ry="6" fill="none" stroke="${acc}" stroke-width="4"/>
        <path d="M44 114 Q102 18 156 58" stroke="#ffffff" stroke-width="2.2" stroke-dasharray="5 5" fill="none" opacity="0.65"/>
        <circle cx="84" cy="62" r="14" fill="${acc2}"/>
        <path d="M71 62 H97 M84 49 V75" stroke="#0f172a" stroke-width="1.6" opacity="0.45"/>`;
    } else if (motif === 'breaker') {
      scene = `
        <g transform="translate(24,22)">
          <rect x="0" y="0" width="44" height="14" rx="4" fill="${acc}"/>
          <rect x="50" y="0" width="44" height="14" rx="4" fill="${acc2}"/>
          <rect x="100" y="0" width="44" height="14" rx="4" fill="${acc}"/>
          <rect x="150" y="0" width="44" height="14" rx="4" fill="${acc2}"/>
          <rect x="24" y="20" width="44" height="14" rx="4" fill="#38bdf8"/>
          <rect x="74" y="20" width="44" height="14" rx="4" fill="#10b981"/>
          <rect x="124" y="20" width="44" height="14" rx="4" fill="#38bdf8"/>
        </g>
        <circle cx="122" cy="84" r="7.5" fill="#ffffff"/>
        <rect x="84" y="122" width="72" height="11" rx="5.5" fill="${acc}"/>`;
    } else if (motif === 'meteor') {
      scene = `
        <circle cx="58" cy="44" r="14" fill="${acc2}"/><circle cx="182" cy="52" r="11" fill="#ea580c"/>
        <circle cx="124" cy="48" r="7" fill="#2dd4bf"/>
        <g transform="translate(120,108)">
          <polygon points="0,-20 15,12 0,6 -15,12" fill="${acc}"/>
          <polygon points="-5,10 0,21 5,10" fill="#fb923c"/>
        </g>`;
    } else if (motif === 'flappy') {
      scene = `
        <rect x="152" y="0" width="26" height="44" rx="4" fill="${acc2}"/>
        <rect x="152" y="96" width="26" height="54" rx="4" fill="${acc2}"/>
        <circle cx="165" cy="70" r="8" fill="#fbbf24"/>
        <g transform="translate(86,68) rotate(-8)">
          <ellipse cx="0" cy="0" rx="16" ry="12" fill="${acc}"/>
          <circle cx="7" cy="-3" r="4" fill="#ffffff"/><circle cx="8.5" cy="-3" r="2" fill="#0f172a"/>
          <polygon points="14,-1 23,2 14,6" fill="#f97316"/>
        </g>`;
    } else if (motif === 'platformer') {
      scene = `
        <rect x="34" y="114" width="56" height="10" rx="5" fill="${acc2}"/>
        <rect x="116" y="84" width="56" height="10" rx="5" fill="${acc}"/>
        <rect x="64" y="52" width="56" height="10" rx="5" fill="${acc2}"/>
        <rect x="152" y="34" width="44" height="10" rx="5" fill="#fbbf24"/>
        <circle cx="92" cy="36" r="12" fill="#ffffff"/>
        <circle cx="88" cy="34" r="2" fill="#0f172a"/><circle cx="96" cy="34" r="2" fill="#0f172a"/>`;
    } else if (motif === 'pinball') {
      scene = `
        <circle cx="78" cy="48" r="15" fill="${acc}" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="162" cy="48" r="15" fill="${acc2}" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="120" cy="76" r="12" fill="#fbbf24"/>
        <circle cx="104" cy="40" r="6" fill="#ffffff"/>
        <path d="M58 118 L108 130 M182 118 L132 130" stroke="${acc}" stroke-width="9" stroke-linecap="round"/>`;
    } else if (motif === 'stack') {
      scene = `
        <rect x="62" y="110" width="116" height="18" rx="4" fill="${acc}" opacity="0.7"/>
        <rect x="70" y="90" width="100" height="18" rx="4" fill="${acc2}"/>
        <rect x="78" y="70" width="84" height="18" rx="4" fill="${acc}"/>
        <rect x="94" y="42" width="76" height="18" rx="4" fill="#ffffff" opacity="0.92"/>`;
    } else if (motif === 'snake') {
      scene = `
        <rect x="46" y="88" width="22" height="22" rx="7" fill="${acc2}"/>
        <rect x="72" y="88" width="22" height="22" rx="7" fill="${acc}"/>
        <rect x="98" y="88" width="22" height="22" rx="7" fill="${acc}"/>
        <rect x="98" y="62" width="22" height="22" rx="7" fill="${acc}"/>
        <rect x="124" y="62" width="24" height="24" rx="8" fill="#ffffff"/>
        <circle cx="186" cy="74" r="11" fill="#fb7185"/>`;
    } else if (motif === 'racing') {
      scene = `
        <rect x="64" y="0" width="112" height="150" fill="#0f172a" opacity="0.55"/>
        <line x1="120" y1="8" x2="120" y2="142" stroke="#ffffff" stroke-width="3" stroke-dasharray="14 12" opacity="0.5"/>
        <rect x="82" y="28" width="24" height="38" rx="6" fill="${acc2}"/>
        <rect x="134" y="86" width="26" height="44" rx="7" fill="${acc}"/>
        <rect x="139" y="94" width="16" height="12" rx="3" fill="#e0f2fe"/>`;
    } else if (motif === 'merge') {
      scene = `
        <g transform="translate(52,18)">
          <rect x="0" y="0" width="136" height="114" rx="14" fill="#0f172a" opacity="0.45"/>
          <rect x="10" y="10" width="36" height="36" rx="8" fill="${acc2}"/>
          <rect x="52" y="10" width="36" height="36" rx="8" fill="${acc}"/>
          <rect x="94" y="10" width="32" height="36" rx="8" fill="#fbbf24"/>
          <rect x="10" y="52" width="78" height="52" rx="10" fill="${acc}"/>
          <text x="49" y="85" text-anchor="middle" font-size="20" font-weight="900" fill="#ffffff">2048</text>
          <circle cx="110" cy="78" r="16" fill="#fb7185"/>
        </g>`;
    } else if (motif === 'match') {
      scene = `
        <g transform="translate(46,24)">
          <circle cx="24" cy="24" r="16" fill="${acc}"/>
          <polygon points="74,8 90,24 74,40 58,24" fill="${acc2}"/>
          <rect x="108" y="8" width="32" height="32" rx="8" fill="#fbbf24"/>
          <polygon points="24,58 40,90 8,90" fill="#10b981"/>
          <circle cx="74" cy="74" r="16" fill="${acc}"/>
          <circle cx="124" cy="74" r="16" fill="#fb7185"/>
        </g>`;
    } else if (motif === 'memory') {
      scene = `
        <g transform="translate(42,24)">
          <rect x="0" y="0" width="44" height="44" rx="10" fill="${acc}"/>
          <polygon points="22,10 26,18 35,19 28,25 30,34 22,29 14,34 16,25 9,19 18,18" fill="#ffffff"/>
          <rect x="56" y="0" width="44" height="44" rx="10" fill="#ffffff" opacity="0.16"/>
          <rect x="112" y="0" width="44" height="44" rx="10" fill="${acc2}"/>
          <rect x="0" y="56" width="44" height="44" rx="10" fill="#ffffff" opacity="0.16"/>
          <rect x="56" y="56" width="44" height="44" rx="10" fill="${acc}"/>
          <rect x="112" y="56" width="44" height="44" rx="10" fill="#fbbf24"/>
        </g>`;
    } else if (motif === 'shooter') {
      scene = `
        <circle cx="68" cy="44" r="13" fill="${acc2}"/>
        <circle cx="120" cy="36" r="15" fill="#fb7185"/>
        <circle cx="174" cy="48" r="12" fill="${acc2}"/>
        <line x1="120" y1="92" x2="120" y2="60" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <polygon points="120,96 138,124 102,124" fill="${acc}"/>`;
    } else {
      // reflex / maze / pipes
      scene = `
        <path d="M36 42 H104 V104 H196" stroke="${acc}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M36 42 H104 V104 H196" stroke="#ffffff" stroke-width="3" stroke-dasharray="8 8" fill="none" opacity="0.7"/>
        <circle cx="36" cy="42" r="11" fill="${acc2}"/>
        <circle cx="196" cy="104" r="11" fill="#10b981"/>`;
    }

    return `<svg viewBox="0 0 240 150" class="w-full h-full block" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="240" height="150" fill="url(#${uid})"/>
      <circle cx="204" cy="24" r="34" fill="${acc}" opacity="0.12"/>
      <circle cx="26" cy="132" r="40" fill="${acc2}" opacity="0.12"/>
      ${scene}
    </svg>`;
  }

  /* ---------- 8. Engine Registry ---------- */
  const ENGINES = {};

  global.YallaCore = {
    Store,
    SFX,
    haptic,
    mulberry32,
    hashStr,
    Phys,
    createFX,
    getCanvasTheme,
    setupHiDPICanvas,
    createOverlay,
    makeCanvasStage,
    buildThumbnail,
    registerEngine(name, factory) { ENGINES[name] = factory; },
    getEngine(name) { return ENGINES[name]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
