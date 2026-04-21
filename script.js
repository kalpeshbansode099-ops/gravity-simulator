/* ============================================
   GRAVITY SIM — Physics Engine & UI Controller
   ============================================ */

// ─── PLANET DATA ────────────────────────────────────────────────────────────
const PLANETS = {
  earth: {
    name: 'Earth',
    gravity: 9.81,
    escape: 11.2,
    escapeLabel: '11.2 km/s',
    temp: '15°C avg',
  },
  moon: {
    name: 'Moon',
    gravity: 1.62,
    escape: 2.38,
    escapeLabel: '2.38 km/s',
    temp: '-53°C avg',
  },
  mars: {
    name: 'Mars',
    gravity: 3.72,
    escape: 5.03,
    escapeLabel: '5.03 km/s',
    temp: '-60°C avg',
  },
  jupiter: {
    name: 'Jupiter',
    gravity: 24.79,
    escape: 59.5,
    escapeLabel: '59.5 km/s',
    temp: '-108°C avg',
  },
};

// ─── STATE ───────────────────────────────────────────────────────────────────
let currentPlanet = 'earth';
let simRunning = false;
let rocketRunning = false;
let animFrameId = null;
let rocketFrameId = null;

// Drop object simulation state
let objY = 0;           // pixels from top of arena sky
let objVelocity = 0;    // pixels/sec
let simTime = 0;        // seconds
let bounceCount = 0;
const BOUNCE_DAMPING = 0.55;
const PIXELS_PER_METER = 28;
const SIM_SPEED = 1.0;

// Rocket state
let rocketY = 0;        // bottom offset in px (positive = up)
let rocketVelocity = 0;
let rocketEscaped = false;

// ─── DOM REFS ────────────────────────────────────────────────────────────────
const starCanvas    = document.getElementById('starCanvas');
const ctx           = starCanvas.getContext('2d');
const dropObj       = document.getElementById('dropObj');
const objInner      = document.getElementById('objInner');
const objShadow     = document.getElementById('objShadow');
const objTrail      = document.getElementById('objTrail');
const impactFlash   = document.getElementById('impactFlash');
const arenaMsg      = document.getElementById('arenaMsg');
const resultBanner  = document.getElementById('resultBanner');
const rocketWrap    = document.getElementById('rocketWrap');
const rocket        = document.getElementById('rocket');
const rocketFlame   = document.getElementById('rocketFlame');
const rocketTrailC  = document.getElementById('rocketTrailContainer');
const simArena      = document.getElementById('simArena');

const dropBtn       = document.getElementById('dropBtn');
const resetBtn      = document.getElementById('resetBtn');
const launchBtn     = document.getElementById('launchBtn');
const massSlider    = document.getElementById('massSlider');
const sizeSlider    = document.getElementById('sizeSlider');
const launchSlider  = document.getElementById('launchSlider');
const massVal       = document.getElementById('massVal');
const sizeVal       = document.getElementById('sizeVal');
const launchVal     = document.getElementById('launchVal');
const planetBtns    = document.querySelectorAll('.planet-btn');

const statTime      = document.getElementById('statTime');
const statGravity   = document.getElementById('statGravity');
const statMass      = document.getElementById('statMass');
const statForce     = document.getElementById('statForce');
const statVelocity  = document.getElementById('statVelocity');
const statBounces   = document.getElementById('statBounces');

const infoName      = document.getElementById('infoName');
const infoGravity   = document.getElementById('infoGravity');
const infoEscape    = document.getElementById('infoEscape');
const infoTemp      = document.getElementById('infoTemp');
const escapeRequired = document.getElementById('escapeRequired');

// ─── PARTICLE CANVAS ─────────────────────────────────────────────────────────
const particleCanvas = document.getElementById('particleCanvas');
const pCtx = particleCanvas.getContext('2d');
let particles = [];

function resizeParticleCanvas() {
  particleCanvas.width  = window.innerWidth;
  particleCanvas.height = window.innerHeight;
}

function spawnParticles() {
  particles = [];
  const count = 28;
  for (let i = 0; i < count; i++) {
    particles.push(createParticle(true));
  }
}

function createParticle(randomY = false) {
  return {
    x: Math.random() * particleCanvas.width,
    y: randomY ? Math.random() * particleCanvas.height : particleCanvas.height + 10,
    vy: -(Math.random() * 0.4 + 0.1),
    vx: (Math.random() - 0.5) * 0.2,
    r: Math.random() * 1.8 + 0.4,
    alpha: Math.random() * 0.4 + 0.1,
    life: 1,
  };
}

function animateParticles() {
  pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);

  // Get current accent color for particles
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00f5c3';

  particles.forEach((p, i) => {
    p.x += p.vx;
    p.y += p.vy;
    p.alpha *= 0.997;

    if (p.y < -10 || p.alpha < 0.02) {
      particles[i] = createParticle(false);
    }

    pCtx.beginPath();
    pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    pCtx.fillStyle = `rgba(200,240,255,${p.alpha})`;
    pCtx.fill();
  });

  requestAnimationFrame(animateParticles);
}

window.addEventListener('resize', () => { resizeParticleCanvas(); spawnParticles(); });
resizeParticleCanvas();
spawnParticles();
animateParticles();

// ─── SHOOTING STARS ───────────────────────────────────────────────────────────
function spawnShootingStar() {
  const star = document.createElement('div');
  star.className = 'shooting-star';
  const len = 60 + Math.random() * 120;
  const top = Math.random() * 55;
  const left = Math.random() * 70;
  const dur = 0.6 + Math.random() * 0.8;
  star.style.cssText = `
    top: ${top}%;
    left: ${left}%;
    width: ${len}px;
    animation-duration: ${dur}s;
    opacity: ${0.5 + Math.random() * 0.5};
    transform: rotate(${20 + Math.random() * 25}deg);
  `;
  document.body.appendChild(star);
  setTimeout(() => star.remove(), dur * 1000 + 100);
}

// Schedule shooting stars at random intervals
function scheduleShootingStars() {
  spawnShootingStar();
  setTimeout(scheduleShootingStars, 2000 + Math.random() * 5000);
}
setTimeout(scheduleShootingStars, 1500);

// ─── PLANET TRANSITION FLASH ─────────────────────────────────────────────────
function flashTransition() {
  const flash = document.createElement('div');
  flash.style.cssText = `
    position:fixed; inset:0; z-index:999; pointer-events:none;
    background: radial-gradient(ellipse at center, var(--accent-glow) 0%, transparent 70%);
    animation: transFlash 0.5s ease-out forwards;
  `;
  document.head.insertAdjacentHTML('beforeend', `
    <style>@keyframes transFlash{from{opacity:0.6}to{opacity:0}}</style>
  `);
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 520);
}

// ─── STAT NUMBER ANIMATION ────────────────────────────────────────────────────
function animateStatValue(el, newVal) {
  el.textContent = newVal;
  el.classList.remove('updated');
  void el.offsetWidth;
  el.classList.add('updated');
  setTimeout(() => el.classList.remove('updated'), 300);
}

// ─── BUTTON RIPPLE ────────────────────────────────────────────────────────────
document.querySelectorAll('.cta-btn').forEach(btn => {
  btn.addEventListener('click', function(e) {
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const size = Math.max(rect.width, rect.height);
    ripple.style.cssText = `
      width:${size}px; height:${size}px;
      left:${x - size/2}px; top:${y - size/2}px;
    `;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 520);
  });
});

// ─── COUNTDOWN BEFORE DROP ────────────────────────────────────────────────────
function startDropWithCountdown() {
  if (simRunning) return;
  stopRocket();
  arenaMsg.classList.add('hidden');
  hideResultBanner();

  let count = 3;
  const cd = document.createElement('div');
  cd.id = 'countdown';
  cd.style.cssText = `
    position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    font-family:var(--font-head); font-size:5rem; font-weight:900;
    color:var(--accent); text-shadow:0 0 40px var(--accent), 0 0 80px var(--accent-glow);
    z-index:50; pointer-events:none;
  `;
  simArena.appendChild(cd);

  const tick = () => {
    if (count > 0) {
      cd.textContent = count;
      cd.style.animation = 'none';
      void cd.offsetWidth;
      cd.style.animation = 'countdownPop 0.9s ease-out forwards';
      playCountdownBeep(count);
      count--;
      setTimeout(tick, 900);
    } else {
      cd.textContent = 'GO!';
      cd.style.animation = 'none';
      void cd.offsetWidth;
      cd.style.animation = 'countdownGo 0.6s ease-out forwards';
      playCountdownBeep(0);
      setTimeout(() => { cd.remove(); startDrop(); }, 500);
    }
  };
  tick();
}

function playCountdownBeep(n) {
  const ac = getAudioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain); gain.connect(ac.destination);
  osc.type = 'square';
  osc.frequency.value = n === 0 ? 880 : 440 + n * 60;
  gain.gain.setValueAtTime(0.06, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15);
  osc.start(ac.currentTime); osc.stop(ac.currentTime + 0.15);
}

// ─── GRAVITY SHOCKWAVE ON IMPACT ─────────────────────────────────────────────
function spawnGravityWave(cx, cy) {
  for (let r = 0; r < 3; r++) {
    const wave = document.createElement('div');
    wave.style.cssText = `
      position:absolute; border-radius:50%;
      border: 2px solid var(--accent);
      left:${cx}px; top:${cy}px;
      width:0; height:0;
      transform:translate(-50%,-50%);
      pointer-events:none; z-index:25;
      animation: gravWave 0.8s ${r * 0.15}s ease-out forwards;
      box-shadow: 0 0 10px var(--accent-glow);
    `;
    simArena.appendChild(wave);
    setTimeout(() => wave.remove(), 1000);
  }
}

// ─── AURORA BOREALIS PER PLANET ───────────────────────────────────────────────
let auroraEl = null;
function startAurora(planet) {
  stopAurora();
  if (planet === 'moon') return; // No atmosphere, no aurora
  auroraEl = document.createElement('div');
  auroraEl.id = 'aurora';
  const configs = {
    earth:   { c1:'rgba(0,255,180,0.12)', c2:'rgba(0,100,255,0.08)', c3:'rgba(120,0,255,0.06)' },
    mars:    { c1:'rgba(255,80,0,0.10)',  c2:'rgba(200,30,0,0.08)',  c3:'rgba(255,150,50,0.07)' },
    jupiter: { c1:'rgba(255,180,0,0.12)', c2:'rgba(200,100,0,0.09)', c3:'rgba(255,220,100,0.07)' },
  };
  const c = configs[planet] || configs.earth;
  auroraEl.style.cssText = `
    position:absolute; top:0; left:0; right:0; height:40%;
    pointer-events:none; z-index:3; overflow:hidden;
  `;
  auroraEl.innerHTML = `
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 0%,${c.c1} 40%,${c.c2} 70%,transparent 100%);animation:auroraSway1 7s ease-in-out infinite alternate;transform-origin:center top;"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(175deg,transparent 0%,${c.c2} 35%,${c.c3} 65%,transparent 100%);animation:auroraSway2 11s ease-in-out infinite alternate;transform-origin:left top;"></div>
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 80% 60% at 30% 0%,${c.c3},transparent);animation:auroraSway3 9s ease-in-out infinite alternate;"></div>
  `;
  simArena.insertBefore(auroraEl, simArena.firstChild);
}
function stopAurora() {
  if (auroraEl) { auroraEl.remove(); auroraEl = null; }
}

// ─── HYPERSPACE WARP ON ESCAPE ────────────────────────────────────────────────
function triggerHyperspaceWarp() {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position:fixed; inset:0; z-index:9000; pointer-events:none;
    background:#000; opacity:0;
    animation: warpIn 1.8s ease-in-out forwards;
  `;
  // Warp streaks canvas
  const wc = document.createElement('canvas');
  wc.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  wc.width = window.innerWidth; wc.height = window.innerHeight;
  overlay.appendChild(wc);
  document.body.appendChild(overlay);

  const wCtx = wc.getContext('2d');
  const cx = wc.width / 2, cy = wc.height / 2;
  let streaks = Array.from({length:120}, () => ({
    angle: Math.random() * Math.PI * 2,
    speed: 2 + Math.random() * 8,
    len:   20 + Math.random() * 60,
    dist:  30 + Math.random() * 200,
    alpha: 0.4 + Math.random() * 0.6,
    color: Math.random() > 0.5 ? '#00f5c3' : '#ffffff',
  }));
  let warpT = 0;

  function drawWarp() {
    warpT += 0.03;
    wCtx.fillStyle = `rgba(0,0,0,${Math.min(warpT * 0.4, 0.85)})`;
    wCtx.fillRect(0, 0, wc.width, wc.height);
    streaks.forEach(s => {
      s.dist += s.speed * (1 + warpT * 4);
      const x1 = cx + Math.cos(s.angle) * s.dist;
      const y1 = cy + Math.sin(s.angle) * s.dist;
      const x2 = cx + Math.cos(s.angle) * (s.dist + s.len * (1 + warpT * 3));
      const y2 = cy + Math.sin(s.angle) * (s.dist + s.len * (1 + warpT * 3));
      const grad = wCtx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, s.color.replace(')', `,${s.alpha * Math.min(warpT * 3, 1)})`).replace('rgb','rgba').replace('#00f5c3', `rgba(0,245,195,${s.alpha * Math.min(warpT*3,1)})`).replace('#ffffff',`rgba(255,255,255,${s.alpha*Math.min(warpT*3,1)})`));
      wCtx.strokeStyle = s.color;
      wCtx.globalAlpha = s.alpha * Math.min(warpT * 2, 1);
      wCtx.lineWidth = 1 + warpT;
      wCtx.beginPath(); wCtx.moveTo(x1,y1); wCtx.lineTo(x2,y2); wCtx.stroke();
      wCtx.globalAlpha = 1;
      if (s.dist > Math.max(wc.width, wc.height)) s.dist = 10;
    });
    if (warpT < 2) requestAnimationFrame(drawWarp);
  }
  drawWarp();

  // Flash white then fade out overlay
  setTimeout(() => {
    overlay.style.animation = 'warpOut 0.8s ease-out forwards';
    setTimeout(() => overlay.remove(), 850);
  }, 1600);

  // Add warp CSS if not present
  if (!document.getElementById('warp-style')) {
    const s = document.createElement('style');
    s.id = 'warp-style';
    s.textContent = `
      @keyframes warpIn { 0%{opacity:0} 50%{opacity:0.4} 90%{opacity:0.9} 100%{opacity:1} }
      @keyframes warpOut { 0%{opacity:1} 100%{opacity:0} }
    `;
    document.head.appendChild(s);
  }

  playWarpSound();
}

function playWarpSound() {
  const ac = getAudioCtx();
  if (!ac) return;
  // Whoosh
  const buf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.5);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filt = ac.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.setValueAtTime(200, ac.currentTime);
  filt.frequency.exponentialRampToValueAtTime(3000, ac.currentTime + 1.2);
  filt.Q.value = 0.5;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.3, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 1.5);
  src.connect(filt); filt.connect(gain); gain.connect(ac.destination);
  src.start(ac.currentTime); src.stop(ac.currentTime + 1.5);
}

// ─── LAUNCH CHARGE BAR ────────────────────────────────────────────────────────
function animateLaunchCharge(onComplete) {
  let existing = document.getElementById('chargeBar');
  if (existing) existing.remove();

  const bar = document.createElement('div');
  bar.id = 'chargeBar';
  bar.style.cssText = `
    position:absolute; bottom:84px; left:10%; right:10%; height:6px;
    background:rgba(255,255,255,0.08); border-radius:6px;
    border:1px solid var(--accent); z-index:40; overflow:hidden;
  `;
  const fill = document.createElement('div');
  fill.style.cssText = `
    height:100%; width:0%; background:linear-gradient(to right, var(--accent2), var(--accent));
    border-radius:6px; transition:width 0.05s linear;
    box-shadow:0 0 10px var(--accent);
  `;
  bar.appendChild(fill);
  simArena.appendChild(bar);

  const power = parseInt(launchSlider.value);
  let w = 0;
  const target = power;
  const spd = target / 40; // fills over ~40 steps = ~0.7s

  const step = () => {
    w = Math.min(w + spd, target);
    fill.style.width = w + '%';
    if (w >= target) {
      setTimeout(() => { bar.remove(); onComplete(); }, 120);
    } else {
      requestAnimationFrame(step);
    }
  };
  step();
}

// ─── HUD SCAN ANIMATION ON STAT BOXES ────────────────────────────────────────
function pulseHUD() {
  document.querySelectorAll('.stat-box').forEach((box, i) => {
    setTimeout(() => {
      box.style.transition = 'box-shadow 0.2s';
      box.style.boxShadow = `0 0 15px var(--accent-glow), inset 0 0 8px rgba(0,245,195,0.08)`;
      setTimeout(() => { box.style.boxShadow = ''; }, 300);
    }, i * 80);
  });
}
// Run HUD pulse every 4 seconds
setInterval(pulseHUD, 4000);

// ─── INJECT ANIMATION KEYFRAMES ───────────────────────────────────────────────
const extraStyles = document.createElement('style');
extraStyles.textContent = `
  @keyframes countdownPop {
    0%   { transform:translate(-50%,-50%) scale(0.4); opacity:0; }
    40%  { transform:translate(-50%,-50%) scale(1.3); opacity:1; }
    70%  { transform:translate(-50%,-50%) scale(0.95); }
    100% { transform:translate(-50%,-60%) scale(0.7); opacity:0; }
  }
  @keyframes countdownGo {
    0%  { transform:translate(-50%,-50%) scale(0.5); opacity:0; color:#fff; }
    30% { transform:translate(-50%,-50%) scale(1.5); opacity:1; }
    100%{ transform:translate(-50%,-50%) scale(2);   opacity:0; }
  }
  @keyframes gravWave {
    0%   { width:0;    height:0;    opacity:0.9; border-width:3px; }
    100% { width:200px;height:200px;opacity:0;   border-width:1px; }
  }
  @keyframes auroraSway1 {
    0%   { transform:skewX(-8deg) scaleY(0.8);  opacity:0.6; }
    100% { transform:skewX(12deg) scaleY(1.2);  opacity:1;   }
  }
  @keyframes auroraSway2 {
    0%   { transform:skewX(6deg)  scaleX(0.9);  opacity:0.5; }
    100% { transform:skewX(-10deg) scaleX(1.15); opacity:0.9; }
  }
  @keyframes auroraSway3 {
    0%   { opacity:0.4; transform:translateX(-5%); }
    100% { opacity:0.9; transform:translateX(5%);  }
  }
`;
document.head.appendChild(extraStyles);

let stars = [];

function resizeCanvas() {
  starCanvas.width  = window.innerWidth;
  starCanvas.height = window.innerHeight;
  generateStars();
}

function generateStars() {
  stars = [];
  const count = Math.floor((starCanvas.width * starCanvas.height) / 3500);
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * starCanvas.width,
      y: Math.random() * starCanvas.height,
      r: Math.random() * 1.5 + 0.3,
      alpha: Math.random() * 0.7 + 0.3,
      twinkleSpeed: Math.random() * 0.02 + 0.005,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

let starAnimFrame = 0;
function animateStars() {
  ctx.clearRect(0, 0, starCanvas.width, starCanvas.height);
  starAnimFrame += 0.016;
  stars.forEach(s => {
    const a = s.alpha * (0.6 + 0.4 * Math.sin(starAnimFrame * s.twinkleSpeed * 60 + s.phase));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200, 215, 255, ${a})`;
    ctx.fill();
  });
  requestAnimationFrame(animateStars);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
animateStars();

// ─── PLANET SELECTION ────────────────────────────────────────────────────────
function selectPlanet(key) {
  currentPlanet = key;
  const p = PLANETS[key];

  // Flash transition effect
  flashTransition();

  // Update body class for theme
  document.body.className = key;

  // Update planet buttons
  planetBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.planet === key);
  });

  // Update info card with animated values
  infoName.textContent    = p.name;
  infoGravity.textContent = `${p.gravity} m/s²`;
  infoEscape.textContent  = p.escapeLabel;
  infoTemp.textContent    = p.temp;
  escapeRequired.textContent = p.escapeLabel;

  // Start aurora for this planet
  startAurora(key);

  // Update stats with pop animation
  animateStatValue(statGravity, p.gravity.toFixed(2));
  updateForceDisplay();

  // Reset sim
  resetSim();
}

planetBtns.forEach(btn => {
  btn.addEventListener('click', () => selectPlanet(btn.dataset.planet));
});

// ─── SLIDER CONTROLS ─────────────────────────────────────────────────────────
massSlider.addEventListener('input', () => {
  massVal.textContent = `${massSlider.value} kg`;
  statMass.textContent = massSlider.value;
  updateForceDisplay();
});

sizeSlider.addEventListener('input', () => {
  sizeVal.textContent = `${sizeSlider.value} px`;
  if (dropObj.style.display !== 'none') {
    dropObj.style.width  = `${sizeSlider.value}px`;
    dropObj.style.height = `${sizeSlider.value}px`;
  }
});

launchSlider.addEventListener('input', () => {
  launchVal.textContent = `${launchSlider.value}%`;
});

function updateForceDisplay() {
  const g = PLANETS[currentPlanet].gravity;
  const m = parseFloat(massSlider.value);
  const F = (m * g).toFixed(2);
  statForce.textContent = F;
}

// ─── GROUND POSITION ─────────────────────────────────────────────────────────
function getArenaHeight() {
  return simArena.clientHeight;
}
function getGroundY() {
  // Ground is 80px from bottom; returns top-offset in arena
  return getArenaHeight() - 80;
}
function getDropStartY() {
  return 20; // top padding
}

// ─── DROP SIMULATION ─────────────────────────────────────────────────────────
function startDrop() {
  if (simRunning) return;
  stopRocket();

  const size = parseInt(sizeSlider.value);
  objY = getDropStartY();
  objVelocity = 0;
  simTime = 0;
  bounceCount = 0;
  statTime.textContent = '0.00';
  statVelocity.textContent = '0.00';
  statBounces.textContent = '0';

  dropObj.style.width  = `${size}px`;
  dropObj.style.height = `${size}px`;
  dropObj.style.top    = `${objY}px`;
  dropObj.style.display = 'block';
  objTrail.style.height = '0px';

  arenaMsg.classList.add('hidden');
  hideResultBanner();
  simRunning = true;

  let lastTime = performance.now();

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05) * SIM_SPEED;
    lastTime = now;

    const g = PLANETS[currentPlanet].gravity;
    const groundY = getGroundY() - parseInt(sizeSlider.value);

    // Physics: v = v + g*dt, y += v*dt (scaled to px)
    objVelocity += g * dt;
    objY += objVelocity * PIXELS_PER_METER * dt;

    simTime += dt;

    // Trail effect
    const speed = Math.abs(objVelocity);
    const trailH = Math.min(speed * 3, 80);
    objTrail.style.height = `${trailH}px`;
    objTrail.style.opacity = Math.min(speed / 20, 0.6).toString();

    // Bounce at ground
    if (objY >= groundY) {
      objY = groundY;

      if (Math.abs(objVelocity) > 1.5) {
        // Bounce
        objVelocity = -objVelocity * BOUNCE_DAMPING;
        bounceCount++;
        statBounces.textContent = bounceCount;
        triggerImpact(bounceCount === 1);
      } else {
        // Settle
        objVelocity = 0;
        objY = groundY;
        simRunning = false;
        objTrail.style.opacity = '0';
        showResultBanner(`🪨 Object settled after ${bounceCount} bounce${bounceCount !== 1 ? 's' : ''} in ${simTime.toFixed(2)}s`);
      }
    }

    dropObj.style.top = `${objY}px`;

    // Shadow shrinks as object rises
    const distToGround = groundY - objY;
    const shadowScale = Math.max(0.2, 1 - distToGround / (groundY + 1));
    objShadow.style.opacity = shadowScale.toString();

    // Update stats with pop animation every 10 frames
    statTime.textContent     = simTime.toFixed(2);
    statVelocity.textContent = Math.abs(objVelocity).toFixed(2);

    if (simRunning) animFrameId = requestAnimationFrame(tick);
  }

  animFrameId = requestAnimationFrame(tick);
}

// ─── IMPACT EFFECT ───────────────────────────────────────────────────────────
function triggerImpact(first) {
  impactFlash.classList.remove('pop');
  void impactFlash.offsetWidth; // reflow
  impactFlash.classList.add('pop');
  impactFlash.style.left = dropObj.style.left || '50%';

  // Spawn burst particles at impact point
  const cx = simArena.clientWidth / 2;
  spawnImpactBurst(cx, getGroundY());

  // Gravity shockwave rings
  spawnGravityWave(cx, getGroundY());

  // Screen shake on first bounce
  if (first) screenShake();

  // Sound via AudioContext
  playBounceSound(first);
}

function spawnImpactBurst(x, y) {
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    const angle = (Math.PI * 2 * i) / 14 - Math.PI;
    const speed = 40 + Math.random() * 60;
    const size  = 3 + Math.random() * 5;
    const dur   = 0.4 + Math.random() * 0.4;
    const tx    = Math.cos(angle) * speed;
    const ty    = Math.sin(angle) * speed - 30;
    p.style.cssText = `
      position:absolute; border-radius:50%;
      width:${size}px; height:${size}px;
      background: var(--accent);
      box-shadow: 0 0 6px var(--accent);
      left:${x}px; top:${y}px;
      pointer-events:none; z-index:30;
      animation: burst${i} ${dur}s ease-out forwards;
    `;
    const style = document.createElement('style');
    style.textContent = `@keyframes burst${i}{from{opacity:1;transform:translate(0,0) scale(1)}to{opacity:0;transform:translate(${tx}px,${ty}px) scale(0.2)}}`;
    document.head.appendChild(style);
    simArena.appendChild(p);
    setTimeout(() => { p.remove(); style.remove(); }, dur * 1000 + 50);
  }
}

function screenShake() {
  simArena.style.transition = 'transform 0.05s';
  const shakeSteps = [
    [2,2],[-2,-1],[3,-2],[-1,2],[0,0]
  ];
  let i = 0;
  const step = () => {
    if (i >= shakeSteps.length) { simArena.style.transform = ''; return; }
    const [x,y] = shakeSteps[i++];
    simArena.style.transform = `translate(${x}px,${y}px)`;
    setTimeout(step, 50);
  };
  step();
}

// ─── AUDIO ───────────────────────────────────────────────────────────────────
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  }
  return audioCtx;
}

function playBounceSound(big) {
  const ac = getAudioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.type = 'sine';
  osc.frequency.setValueAtTime(big ? 200 : 340, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(big ? 80 : 120, ac.currentTime + 0.18);
  gain.gain.setValueAtTime(big ? 0.35 : 0.18, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.22);
  osc.start(ac.currentTime);
  osc.stop(ac.currentTime + 0.22);
}

function playRocketSound(success) {
  const ac = getAudioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.type = 'sawtooth';
  if (success) {
    osc.frequency.setValueAtTime(300, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, ac.currentTime + 0.8);
    gain.gain.setValueAtTime(0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.9);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.9);
  } else {
    osc.frequency.setValueAtTime(400, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ac.currentTime + 0.6);
    gain.gain.setValueAtTime(0.1, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.65);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.65);
  }
}

// ─── ROCKET SIMULATION ───────────────────────────────────────────────────────
function launchRocket() {
  if (rocketRunning) return;
  resetSim();
  arenaMsg.classList.add('hidden');
  // Show charge bar, then launch
  animateLaunchCharge(() => _doLaunch());
}

function _doLaunch() {
  const power = parseInt(launchSlider.value) / 100;
  const p = PLANETS[currentPlanet];

  // Map power 0→1 to velocity 0→(escape * 1.1) in km/s
  // At 100% power = 110% of escape velocity → guaranteed escape
  const launchVelocity = power * p.escape * 1.1 * 1000; // m/s
  const escapeVelocity = p.escape * 1000; // m/s

  const willEscape = launchVelocity >= escapeVelocity;

  // Initial rocket position
  rocketY = 0; // px from ground (bottom-up)
  rocketVelocity = launchVelocity * 0.008; // scale to screen px/s
  rocketEscaped = false;
  rocketRunning = true;

  rocketWrap.style.display = 'block';
  rocketWrap.style.bottom = `${82 + rocketY}px`;
  rocketFlame.classList.add('active');
  arenaMsg.classList.add('hidden');
  hideResultBanner();

  const g = p.gravity * 0.008; // screen scale
  const arenaH = getArenaHeight() - 82;

  let lastTime = performance.now();
  let trailTimer = 0;

  function rocketTick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (willEscape) {
      // Rocket accelerates away
      rocketVelocity = Math.max(rocketVelocity * 0.997, 4);
    } else {
      // Decelerate under gravity, arc back
      rocketVelocity -= g * dt * 60;
    }

    rocketY += rocketVelocity * dt * 60;

    // Spawn trail dots
    trailTimer += dt;
    if (trailTimer > 0.06) {
      trailTimer = 0;
      spawnRocketTrail();
    }

    // Update position
    const bottomPx = 82 + rocketY;
    rocketWrap.style.bottom = `${bottomPx}px`;

    // Tilt rocket slightly based on velocity
    const tilt = willEscape ? -5 : Math.min(30, Math.max(-5, -(rocketVelocity) * 2));
    rocket.style.transform = `rotate(${tilt}deg)`;

    // Escape: exits top of screen
    if (rocketY > arenaH + 100) {
      rocketEscaped = true;
      rocketRunning = false;
      rocketFlame.classList.remove('active');
      rocketWrap.style.display = 'none';
      playRocketSound(true);
      triggerHyperspaceWarp();
      setTimeout(() => {
        showResultBanner(`🚀 ESCAPED! ${(power * 100).toFixed(0)}% power — velocity: ${(launchVelocity / 1000).toFixed(2)} km/s ≥ ${p.escapeLabel}`);
        resultBanner.style.animation = 'escapeWin 1.5s ease infinite';
      }, 1800);
      return;
    }

    // Fall back to ground
    if (rocketY <= 0 && rocketVelocity < 0) {
      rocketY = 0;
      rocketVelocity = 0;
      rocketRunning = false;
      rocketFlame.classList.remove('active');
      rocketWrap.style.bottom = '82px';
      rocket.style.transform = 'rotate(180deg)';
      playRocketSound(false);
      triggerImpact(true);
      showResultBanner(`💥 FAILED — ${(launchVelocity / 1000).toFixed(2)} km/s < required ${p.escapeLabel}`);
      return;
    }

    if (rocketRunning) rocketFrameId = requestAnimationFrame(rocketTick);
  }

  playRocketSound(false); // Launch sound
  rocketFrameId = requestAnimationFrame(rocketTick);
}

function spawnRocketTrail() {
  const dot = document.createElement('div');
  const colors = ['#fff', '#ffdd00', '#ff8c00', '#ff4400', 'var(--accent)'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const size = 3 + Math.random() * 8;
  const drift = (Math.random() - 0.5) * 14;
  dot.style.cssText = `
    width: ${size}px;
    height: ${size}px;
    background: radial-gradient(circle, ${color} 0%, transparent 80%);
    border-radius: 50%;
    position: absolute;
    left: calc(50% + ${drift}px);
    transform: translateX(-50%);
    animation: rocketTrailDot ${0.4 + Math.random()*0.3}s ease forwards;
    box-shadow: 0 0 ${size}px ${color};
  `;
  rocketTrailC.appendChild(dot);
  setTimeout(() => dot.remove(), 750);
}

function stopRocket() {
  if (rocketFrameId) cancelAnimationFrame(rocketFrameId);
  rocketRunning = false;
  rocketFlame.classList.remove('active');
  rocketWrap.style.display = 'none';
  rocketTrailC.innerHTML = '';
}

// ─── RESET ───────────────────────────────────────────────────────────────────
function resetSim() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  simRunning = false;

  dropObj.style.display = 'none';
  dropObj.style.top = `${getDropStartY()}px`;
  objTrail.style.opacity = '0';
  objTrail.style.height = '0px';

  simTime = 0;
  objVelocity = 0;
  bounceCount = 0;

  statTime.textContent     = '0.00';
  statVelocity.textContent = '0.00';
  statBounces.textContent  = '0';

  arenaMsg.classList.remove('hidden');
  hideResultBanner();
  stopRocket();
}

// ─── RESULT BANNER ───────────────────────────────────────────────────────────
function showResultBanner(msg) {
  resultBanner.textContent = msg;
  resultBanner.style.animation = '';
  resultBanner.classList.add('show');
}
function hideResultBanner() {
  resultBanner.classList.remove('show');
  resultBanner.style.animation = '';
}

// ─── BUTTON EVENTS ───────────────────────────────────────────────────────────
dropBtn.addEventListener('click', startDropWithCountdown);
resetBtn.addEventListener('click', resetSim);
launchBtn.addEventListener('click', launchRocket);

// ─── INIT ─────────────────────────────────────────────────────────────────────
function init() {
  selectPlanet('earth');
  statMass.textContent = massSlider.value;
  massVal.textContent  = `${massSlider.value} kg`;
  sizeVal.textContent  = `${sizeSlider.value} px`;
  launchVal.textContent = `${launchSlider.value}%`;
  updateForceDisplay();
}

init();