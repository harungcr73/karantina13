/* Karantina 13 — v2 */
(() => {
  "use strict";
  const root = document.documentElement;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ================= AUDIO (Web Audio, opt-in) ================= */
  const SFX = ["adim1", "adim2", "kos", "ates", "stinger", "ciglik", "hirlama", "surungen", "fisilti", "inilti", "boss", "kalp", "flicker", "kapi", "tik", "telsiz"];
  const Audio = {
    ctx: null, on: false, buf: {}, master: null, amb: null, ambGain: null,
    async init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
      SFX.forEach((n) => this.load(n));
      this.load("ambiyans").then(() => this.on && this.startAmb());
    },
    async load(n) {
      try {
        const r = await fetch(`assets/sfx/${n}.mp3`);
        const a = await r.arrayBuffer();
        this.buf[n] = await new Promise((res, rej) => this.ctx.decodeAudioData(a, res, rej));
      } catch (e) { /* missing sound is not fatal */ }
    },
    play(n, { vol = 1, pan = 0, rate = 1 } = {}) {
      if (!this.on || !this.ctx || !this.buf[n]) return null;
      const s = this.ctx.createBufferSource(); s.buffer = this.buf[n]; s.playbackRate.value = rate;
      const g = this.ctx.createGain(); g.gain.value = vol;
      let node = g;
      if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
      s.connect(g); node.connect(this.master); s.start();
      return s;
    },
    startAmb() {
      if (this.amb || !this.buf.ambiyans) return;
      this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0;
      this.amb = this.ctx.createBufferSource(); this.amb.buffer = this.buf.ambiyans; this.amb.loop = true;
      this.amb.connect(this.ambGain); this.ambGain.connect(this.master); this.amb.start();
      this.ambGain.gain.linearRampToValueAtTime(0.45, this.ctx.currentTime + 2);
    },
    async set(on) {
      this.on = on;
      if (on) { await this.init(); if (this.ctx.state === "suspended") await this.ctx.resume(); this.startAmb(); if (this.ambGain) this.ambGain.gain.linearRampToValueAtTime(0.45, this.ctx.currentTime + 1); }
      else if (this.ambGain) this.ambGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.4);
      const t = $("#sound-toggle");
      t.setAttribute("aria-pressed", String(on));
      t.setAttribute("aria-label", on ? "Sesi kapat" : "Sesi aç");
      $(".sound-label", t).textContent = on ? "Ses açık" : "Ses kapalı";
      try { localStorage.setItem("k13-sound", on ? "1" : "0"); } catch (e) {}
    },
  };
  $("#sound-toggle").addEventListener("click", () => Audio.set(!Audio.on));
  // the film's own audio must not fight the ambience
  const duck = (down) => { if (Audio.ambGain) Audio.ambGain.gain.linearRampToValueAtTime(down ? 0.05 : 0.45, Audio.ctx.currentTime + 0.5); };

  /* ================= GATE ================= */
  const gate = $("#gate");
  const enter = (withSound) => {
    if (withSound) Audio.set(true).then(() => Audio.play("kapi", { vol: 0.8 }));
    gate.classList.add("is-open");
    root.classList.remove("gate-open");
    setTimeout(() => { gate.classList.add("is-gone"); }, 1100);
    setTimeout(() => document.body.classList.add("is-entered"), 350);
    try { sessionStorage.setItem("k13-in", "1"); } catch (e) {}
  };
  let seen = false;
  try { seen = sessionStorage.getItem("k13-in") === "1"; } catch (e) {}
  if (seen || RM) {
    gate.classList.add("is-gone");
    document.body.classList.add("is-entered");
  } else {
    root.classList.add("gate-open");
    const bar = $("#gate-bar");
    let p = 0;
    const vid = $("#hero-video");
    const ready = Promise.all([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise((r) => { if (vid.readyState >= 3) r(); else { vid.addEventListener("canplay", r, { once: true }); setTimeout(r, 3500); } }),
      new Promise((r) => setTimeout(r, 1300)),
    ]);
    const iv = setInterval(() => { p = Math.min(p + rand(4, 14), 92); bar.style.width = p + "%"; }, 120);
    ready.then(() => {
      clearInterval(iv); bar.style.width = "100%";
      setTimeout(() => { gate.classList.add("is-ready"); $("[data-enter='sound']", gate).focus({ preventScroll: true }); }, 250);
    });
    $$("[data-enter]", gate).forEach((b) => b.addEventListener("click", () => enter(b.dataset.enter === "sound")));
  }
  // remember sound choice across pages / reloads (needs a gesture to resume)
  try {
    if (seen && localStorage.getItem("k13-sound") === "1") {
      const resume = () => { Audio.set(true); removeEventListener("pointerdown", resume); removeEventListener("keydown", resume); };
      addEventListener("pointerdown", resume, { once: true }); addEventListener("keydown", resume, { once: true });
    }
  } catch (e) {}

  /* ================= SPLIT LOGO ================= */
  $$("[data-split]").forEach((el) => {
    const txt = el.textContent; el.textContent = ""; el.setAttribute("aria-label", txt);
    let i = 0;
    txt.split(" ").forEach((word, wi) => {
      if (wi) el.appendChild(document.createTextNode(" "));
      const w = document.createElement("span");
      w.className = "word"; w.setAttribute("aria-hidden", "true");
      [...word].forEach((c) => {
        const s = document.createElement("span");
        s.className = "ch"; s.style.setProperty("--i", i++); s.textContent = c; w.appendChild(s);
      });
      el.appendChild(w);
    });
  });
  // periodic glitch on the subtitle
  const gl = $(".glitch");
  if (gl && !RM) setInterval(() => { gl.classList.add("is-glitching"); setTimeout(() => gl.classList.remove("is-glitching"), 360); }, 3800);

  /* ================= NAV / PROGRESS ================= */
  const nav = $("#nav"), prog = $("#progress");
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    nav.classList.toggle("is-solid", y > 40);
    nav.classList.toggle("is-hidden", y > lastY && y > innerHeight * 0.9);
    lastY = y;
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ================= CURSOR + MAGNETIC ================= */
  const cur = $("#cursor");
  let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
  if (FINE) {
    addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    document.addEventListener("pointerover", (e) => cur.classList.toggle("is-link", !!e.target.closest("a,button")));
    $$(".magnetic").forEach((m) => {
      m.addEventListener("pointermove", (e) => {
        const r = m.getBoundingClientRect();
        m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
      });
      m.addEventListener("pointerleave", () => { m.style.transform = ""; });
    });
  }

  /* ================= HERO: flashlight + noise ================= */
  const hero = $(".hero");
  const bars = $(".meter-bars"), valEl = $("#meter-val"), statusEl = $("#meter-status");
  const N = 24, barEls = [];
  for (let i = 0; i < N; i++) {
    const b = document.createElement("i");
    b.style.setProperty("--h", ((i / (N - 1)) * 0.75 + 0.25 * Math.abs(Math.sin(i * 1.7))).toFixed(3));
    bars.appendChild(b); barEls.push(b);
  }
  const STATES = [[0, "Sessizsin. Seni duymuyorlar."], [0.25, "Ayak sesin yankılanıyor."], [0.55, "Karanlıkta bir şey başını çevirdi."], [0.85, "Seni duydular. Hepsi geliyor."]];
  let noise = 0, heardUntil = 0, lastState = -1, heroVis = true;
  let lx = null, ly = null, lt = 0;
  let beamX = innerWidth * 0.62, beamY = innerHeight * 0.45, beamTX = beamX, beamTY = beamY, userBeam = false;
  const addNoise = (a) => { noise = Math.min(1, noise + a); };

  const track = (x, y, kind) => {
    if (!heroVis) return;
    const t = performance.now();
    const r = hero.getBoundingClientRect();
    beamTX = x - r.left; beamTY = y - r.top; userBeam = true;
    if (lx !== null && t - lt < 150) {
      const sp = Math.hypot(x - lx, y - ly) / Math.max(8, t - lt);
      const th = kind === "touch" ? 0.8 : 0.6;
      if (sp > th) addNoise((sp - th) * (kind === "touch" ? 0.02 : 0.012));
    }
    lx = x; ly = y; lt = t;
  };
  hero.addEventListener("pointermove", (e) => track(e.clientX, e.clientY, e.pointerType), { passive: true });
  hero.addEventListener("touchmove", (e) => track(e.touches[0].clientX, e.touches[0].clientY, "touch"), { passive: true });

  const renderMeter = (now) => {
    const lit = Math.round(noise * N);
    for (let i = 0; i < N; i++) {
      const on = i < lit, b = barEls[i];
      b.classList.toggle("on", on); b.classList.toggle("hot", on && i >= N * 0.55); b.classList.toggle("max", on && i >= N * 0.85);
    }
    const v = Math.round(noise * 100); valEl.value = v; valEl.textContent = v;
    if (noise >= 0.85 && now > heardUntil) {
      heardUntil = now + 2800;
      Audio.play("stinger", { vol: 0.9 }); Audio.play("ciglik", { vol: 0.8, pan: rand(-0.6, 0.6) });
      setTimeout(() => Audio.play("kalp", { vol: 0.9 }), 600);
      setTimeout(() => Audio.play("hirlama", { vol: 0.7, pan: rand(-0.8, 0.8) }), 900);
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
    }
    const heard = now < heardUntil;
    hero.classList.toggle("is-heard", heard);
    document.body.classList.toggle("is-heard-page", heard);
    let s = 0; for (let i = STATES.length - 1; i >= 0; i--) if (noise >= STATES[i][0]) { s = i; break; }
    if (heard) s = 3;
    if (s !== lastState) { statusEl.textContent = STATES[s][1]; lastState = s; }
    root.style.setProperty("--noise", heard ? 1 : noise.toFixed(3));
  };

  /* rain */
  const rc = $("#rain"), rx = rc.getContext("2d");
  let drops = [], W = 0, H = 0;
  const sizeRain = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    W = rc.clientWidth; H = rc.clientHeight; rc.width = W * d; rc.height = H * d; rx.setTransform(d, 0, 0, d, 0, 0);
    drops = Array.from({ length: Math.round((W * H) / 7000) }, () => ({ x: rand(0, W), y: rand(0, H), l: rand(10, 34), v: rand(0.8, 1.8), a: rand(0.08, 0.3) }));
  };
  const drawRain = (dt) => {
    rx.clearRect(0, 0, W, H);
    for (const p of drops) {
      p.y += p.v * dt * (1 + noise); p.x -= p.v * dt * 0.15;
      if (p.y > H) { p.y = -p.l; p.x = rand(0, W + 100); }
      // drops inside the beam catch the light
      const lit = Math.hypot(p.x - beamX, p.y - beamY) < 200;
      rx.strokeStyle = `rgba(230,240,236,${lit ? p.a * 2.6 : p.a})`;
      rx.beginPath(); rx.moveTo(p.x, p.y); rx.lineTo(p.x - p.l * 0.15, p.y + p.l); rx.stroke();
    }
  };
  addEventListener("resize", sizeRain); sizeRain();
  new IntersectionObserver(([e]) => {
    heroVis = e.isIntersecting;
    const v = $("#hero-video"); if (heroVis) v.play().catch(() => {}); else v.pause();
  }, { threshold: 0.02 }).observe(hero);

  /* ================= MAIN LOOP ================= */
  let prev = performance.now(), t0 = prev;
  const loop = (now) => {
    const dt = Math.min(50, now - prev); prev = now;
    if (FINE) { cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22; cur.style.transform = `translate(${cx}px, ${cy}px)`; }
    if (heroVis) {
      noise = Math.max(0, noise - (now < heardUntil ? 0.00012 : 0.0004) * dt);
      if (!userBeam || (now - lt > 2600 && !FINE)) {
        // the beam wanders on its own when nobody is holding it
        const k = (now - t0) / 1000;
        beamTX = hero.clientWidth * (0.6 + 0.22 * Math.sin(k * 0.5)); beamTY = hero.clientHeight * (0.42 + 0.14 * Math.sin(k * 0.83));
      }
      beamX += (beamTX - beamX) * 0.14; beamY += (beamTY - beamY) * 0.14;
      root.style.setProperty("--mx", beamX + "px"); root.style.setProperty("--my", beamY + "px");
      renderMeter(now);
      if (!RM) drawRain(dt);
    }
    radarTick(dt);
    emberTick(dt);
    requestAnimationFrame(loop);
  };

  /* ================= REVEAL ================= */
  const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); rio.unobserve(e.target); } }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach((el) => {
    const sib = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.setProperty("--d", Math.min(sib.indexOf(el), 6) * 0.08 + "s");
    rio.observe(el);
  });

  /* ================= RADAR ================= */
  const rcv = $("#radar"), rg = rcv.getContext("2d");
  const RS = 640, C = RS / 2;
  const zs = Array.from({ length: 26 }, () => { const a = rand(0, Math.PI * 2), d = rand(90, 300); return { a, d, home: d, heard: false, wob: rand(0, 6) }; });
  let rLevel = 0.32, rTarget = 0.32, sweep = 0, ring = 0, radarVis = false, autoDemo = true, autoT = 0;
  const radarAct = $("#radar-act"), radarCount = $("#radar-count");
  const loudBtns = $$("#loud-list button");
  const setLevel = (btn, sound) => {
    loudBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
    rTarget = parseFloat(btn.dataset.lvl); ring = 0;
    radarAct.textContent = btn.dataset.label;
    if (sound) {
      const n = btn.dataset.sfx;
      if (n === "kos") { [0, 170, 340, 510].forEach((d, i) => setTimeout(() => Audio.play(i % 2 ? "kos" : "adim1", { vol: 0.9 }), d)); }
      else if (n === "ates") { Audio.play("ates", { vol: 0.8 }); setTimeout(() => Audio.play("hirlama", { vol: 0.6, pan: rand(-0.7, 0.7) }), 500); }
      else if (n === "stinger") { Audio.play("stinger", { vol: 0.8 }); setTimeout(() => Audio.play("ciglik", { vol: 0.7, pan: rand(-0.7, 0.7) }), 350); }
      else Audio.play(n, { vol: n === "adim2" ? 0.5 : 0.9 });
    }
  };
  loudBtns.forEach((b) => {
    b.addEventListener("click", () => { autoDemo = false; setLevel(b, true); });
    if (FINE) b.addEventListener("pointerenter", () => { autoDemo = false; setLevel(b, true); });
  });
  setLevel(loudBtns[1], false);
  new IntersectionObserver(([e]) => { radarVis = e.isIntersecting; }, { threshold: 0.1 }).observe(rcv);

  function radarTick(dt) {
    if (!radarVis) return;
    if (autoDemo && !RM) { autoT += dt; if (autoT > 2600) { autoT = 0; const i = (loudBtns.findIndex((b) => b.classList.contains("is-active")) + 1) % loudBtns.length; setLevel(loudBtns[i], false); } }
    rLevel += (rTarget - rLevel) * 0.06;
    sweep = (sweep + dt * 0.0024) % (Math.PI * 2);
    ring = Math.min(1, ring + dt * 0.0012);
    const hearR = 40 + rLevel * 270;
    rg.clearRect(0, 0, RS, RS);
    // grid
    rg.strokeStyle = "rgba(232,240,236,.16)"; rg.lineWidth = 1;
    [80, 160, 240, 310].forEach((r) => { rg.beginPath(); rg.arc(C, C, r, 0, Math.PI * 2); rg.stroke(); });
    rg.beginPath(); rg.moveTo(C, 10); rg.lineTo(C, RS - 10); rg.moveTo(10, C); rg.lineTo(RS - 10, C); rg.stroke();
    // hearing zone
    const hot = rLevel > 0.55;
    const grd = rg.createRadialGradient(C, C, 0, C, C, hearR);
    grd.addColorStop(0, hot ? "rgba(224,38,28,.28)" : "rgba(232,240,236,.12)"); grd.addColorStop(1, "rgba(0,0,0,0)");
    rg.fillStyle = grd; rg.beginPath(); rg.arc(C, C, hearR, 0, Math.PI * 2); rg.fill();
    rg.strokeStyle = hot ? "rgba(255,59,47,.85)" : "rgba(232,240,236,.5)"; rg.setLineDash([6, 8]); rg.beginPath(); rg.arc(C, C, hearR, 0, Math.PI * 2); rg.stroke(); rg.setLineDash([]);
    // expanding sound pulse
    rg.strokeStyle = `rgba(${hot ? "255,59,47" : "232,240,236"},${(1 - ring) * 0.7})`; rg.lineWidth = 2;
    rg.beginPath(); rg.arc(C, C, hearR * ring, 0, Math.PI * 2); rg.stroke(); rg.lineWidth = 1;
    // sweep
    rg.save(); rg.translate(C, C); rg.rotate(sweep);
    const sg = rg.createLinearGradient(0, 0, 310, 0); sg.addColorStop(0, "rgba(232,240,236,.0)"); sg.addColorStop(1, "rgba(232,240,236,.25)");
    rg.fillStyle = sg; rg.beginPath(); rg.moveTo(0, 0); rg.arc(0, 0, 310, -0.35, 0); rg.closePath(); rg.fill(); rg.restore();
    // zombies
    let count = 0;
    for (const z of zs) {
      z.heard = z.home < hearR;
      if (z.heard) { count++; z.d = Math.max(34, z.d - dt * 0.03); } else { z.d += (z.home - z.d) * 0.02; }
      z.wob += dt * 0.004;
      const a = z.a + Math.sin(z.wob) * 0.03;
      const x = C + Math.cos(a) * z.d, y = C + Math.sin(a) * z.d;
      rg.fillStyle = z.heard ? "#ff3b2f" : "rgba(232,240,236,.45)";
      if (z.heard) { rg.shadowColor = "#e0261c"; rg.shadowBlur = 14; }
      rg.beginPath(); rg.arc(x, y, z.heard ? 6 : 4.5, 0, Math.PI * 2); rg.fill(); rg.shadowBlur = 0;
    }
    // player
    rg.fillStyle = "#e8f0ec"; rg.beginPath(); rg.arc(C, C, 8, 0, Math.PI * 2); rg.fill();
    rg.strokeStyle = "#e8f0ec"; rg.beginPath(); rg.arc(C, C, 14, 0, Math.PI * 2); rg.stroke();
    if (radarCount.textContent !== String(count)) radarCount.textContent = count;
  }

  /* ================= FILM (scale on scroll) ================= */
  const film = $(".film"), frame = $("#film-frame"), fvid = $("#film-video"), unmute = $("#film-unmute");
  let filmLoaded = false;
  const filmScroll = () => {
    const r = film.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight) * 1.6, 0, 1);
    frame.style.setProperty("--p", RM || innerWidth <= 760 ? 1 : p.toFixed(3));
    const inView = r.top < innerHeight && r.bottom > 0;
    if (inView && !filmLoaded) { fvid.preload = "auto"; fvid.load(); filmLoaded = true; }
    if (inView && fvid.paused && !fvid.dataset.userPaused) fvid.play().catch(() => {});
    if (!inView && !fvid.paused) { fvid.pause(); if (!fvid.muted) { fvid.muted = true; unmute.setAttribute("aria-pressed", "false"); $("span", unmute).textContent = "Sesi aç"; duck(false); } }
  };
  addEventListener("scroll", filmScroll, { passive: true }); filmScroll();
  unmute.addEventListener("click", () => {
    fvid.muted = !fvid.muted;
    if (!fvid.muted) { fvid.currentTime = Math.max(0, fvid.currentTime); fvid.play().catch(() => {}); }
    unmute.setAttribute("aria-pressed", String(!fvid.muted));
    $("span", unmute).textContent = fvid.muted ? "Sesi aç" : "Sesi kapat";
    duck(!fvid.muted);
  });
  $$("[data-trailer]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const top = film.getBoundingClientRect().top + scrollY + (film.offsetHeight - innerHeight) * 0.7;
    scrollTo({ top, behavior: RM ? "auto" : "smooth" });
    setTimeout(() => { if (fvid.muted) unmute.click(); }, RM ? 0 : 900);
  }));

  /* ================= HORIZONTAL GALLERY ================= */
  const hs = $(".hscroll"), htrack = $("#hscroll-track"), idx = $("#shot-idx");
  const hsScroll = () => {
    if (RM || innerWidth <= 760) return;
    const r = hs.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
    const max = htrack.scrollWidth - innerWidth;
    htrack.style.transform = `translate3d(${-p * max}px,0,0)`;
    const mid = innerWidth / 2; let best = 0, bd = 1e9; [...htrack.children].forEach((c, i) => { const r2 = c.getBoundingClientRect(), d = Math.abs(r2.left + r2.width / 2 - mid); if (d < bd) { bd = d; best = i; } }); idx.textContent = String(best + 1).padStart(2, "0");
  };
  addEventListener("scroll", hsScroll, { passive: true }); addEventListener("resize", hsScroll); hsScroll();
  if (FINE && !RM) $$(".tilt").forEach((t) => {
    t.addEventListener("pointermove", (e) => {
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
    });
    t.addEventListener("pointerleave", () => { t.style.transform = ""; });
  });

  /* ================= COUNTERS ================= */
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count;
    if (RM) { el.textContent = end; return; }
    const t0 = performance.now(), dur = 1400 + end * 2;
    const step = (t) => { const k = clamp((t - t0) / dur, 0, 1), ease = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(end * ease); if (k < 1) requestAnimationFrame(step); };
    el.textContent = "0"; requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => cio.observe(el));
  $$(".counts li").forEach((li) => li.addEventListener("pointermove", (e) => {
    const r = li.getBoundingClientRect(); li.style.setProperty("--cx", e.clientX - r.left + "px"); li.style.setProperty("--cy", e.clientY - r.top + "px");
  }));

  /* ================= ZOMBIE CARDS ================= */
  $$(".zcard").forEach((c) => {
    const w = $(".zcard-wave", c); for (let i = 0; i < 7; i++) { const s = document.createElement("i"); s.style.animationDelay = -(i * 0.07) + "s"; w.appendChild(s); }
    const fire = () => {
      c.classList.remove("is-playing"); void c.offsetWidth; c.classList.add("is-playing");
      const src = Audio.play(c.dataset.sfx, { vol: 0.95, pan: rand(-0.4, 0.4) });
      const len = src && src.buffer ? src.buffer.duration * 1000 : 900;
      clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove("is-playing"), Math.max(800, len));
      if (!Audio.on) nudgeSound();
    };
    c.addEventListener("click", fire);
  });
  let nudged = false;
  const nudgeSound = () => {
    if (nudged) return; nudged = true;
    const t = $("#sound-toggle"); t.animate([{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 500, iterations: 3 });
  };

  /* ================= CO-OP LOBBY ================= */
  const letters = $$("#lobby-code i"), finalCode = letters.map((l) => l.textContent);
  const CH = "ABCDEFGHJKLMNPRSTUVYZ23456789";
  const players = $("#lobby-players"), chat = $("#lobby-chat");
  const NAMES = ["Sen", "Efe", "Zeynep", "Kaan", "Elif", "Mert"];
  const LINES = [["Efe", "Arkamı kollayın"], ["Zeynep", "Mermim azaldı, kimde var?"], ["Kaan", "Feneri kapatın, geliyorlar"], ["Elif", "Boss C blokta!"], ["Mert", "Rehineleri ben alırım"], ["Efe", "Koşmayın, duyarlar"], ["Zeynep", "Çıkış kapısı açık"]];
  NAMES.forEach((n) => { const li = document.createElement("li"); li.innerHTML = `<span class="av"></span><span>Boş</span>`; players.appendChild(li); });
  const slots = $$("li", players);
  let lobbyRun = false;
  const runLobby = () => {
    if (lobbyRun) return; lobbyRun = true;
    letters.forEach((l, i) => { let n = 0; const stop = 8 + i * 4; const id = setInterval(() => { l.textContent = n++ >= stop ? finalCode[i] : CH[Math.floor(Math.random() * CH.length)]; if (n > stop) clearInterval(id); }, 55); });
    let k = 0, line = 0;
    const join = () => {
      if (k < NAMES.length) {
        const li = slots[k]; li.classList.add("on"); li.querySelector("span:last-child").textContent = NAMES[k];
        li.querySelector(".av").textContent = NAMES[k][0];
        if (k > 0) say("", `${NAMES[k]} odaya katıldı`); k++; setTimeout(join, 1300);
      } else setTimeout(talk, 1200);
    };
    const talk = () => {
      const [who, msg] = LINES[line++ % LINES.length]; say(who, msg);
      if (line % 7 === 0) { setTimeout(reset, 2600); return; }
      setTimeout(talk, 2100);
    };
    const reset = () => { slots.forEach((s, i) => { if (i > 0) { s.classList.remove("on"); s.querySelector("span:last-child").textContent = "Boş"; s.querySelector(".av").textContent = ""; } }); chat.innerHTML = ""; k = 1; setTimeout(join, 900); };
    setTimeout(join, 900);
  };
  const say = (who, msg) => {
    const p = document.createElement("p");
    p.innerHTML = who ? `<b></b>` : "";
    if (who) p.firstChild.textContent = who;
    p.appendChild(document.createTextNode(msg));
    if (!who) p.style.color = "#5fd38a";
    chat.appendChild(p); while (chat.children.length > 6) chat.firstChild.remove();
  };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) runLobby(); }, { threshold: 0.4 }).observe($(".lobby"));
  if (RM) { letters.forEach((l, i) => (l.textContent = finalCode[i])); }

  /* ================= EARS GAME ================= */
  const eg = $("#ears-game"), ep = $("#ears-play"), eGuess = $("#ears-guess"), eRes = $("#ears-result");
  let side = 0, score = 0, tries = 0;
  ep.addEventListener("click", async () => {
    if (!Audio.on) await Audio.set(true);
    await Audio.init();
    side = Math.random() < 0.5 ? -1 : 1;
    eg.classList.add("is-listening"); $$(".ear", eg).forEach((e) => e.classList.remove("hit", "good"));
    const go = () => { Audio.play("inilti", { vol: 1, pan: side * 0.95 }); setTimeout(() => Audio.play("fisilti", { vol: 0.8, pan: side * 0.95 }), 900); };
    if (Audio.buf.inilti) go(); else setTimeout(go, 600);
    ep.textContent = "Tekrar dinle"; eGuess.hidden = false; eRes.textContent = "Hangi taraftan geldi?";
  });
  $$("[data-side]", eGuess).forEach((b) => b.addEventListener("click", () => {
    const g = +b.dataset.side; tries++; eg.classList.remove("is-listening");
    const ear = $(side < 0 ? ".ear-l" : ".ear-r", eg);
    if (g === side) { score++; ear.classList.add("good"); eRes.textContent = `Doğru. Skor: ${score} / ${tries}`; Audio.play("tik"); }
    else { ear.classList.add("hit"); eRes.textContent = `Yanlış taraf. Seni yakaladı. Skor: ${score} / ${tries}`; Audio.play("ciglik", { vol: 0.8, pan: side * 0.9 }); }
    eGuess.hidden = true; ep.textContent = "Yeni zombi";
  }));

  /* ================= EMBERS ================= */
  const ec = $("#embers"), ex = ec.getContext("2d");
  let emb = [], EW = 0, EH = 0, embVis = false;
  const sizeEmb = () => { const d = Math.min(2, devicePixelRatio || 1); EW = ec.clientWidth; EH = ec.clientHeight; ec.width = EW * d; ec.height = EH * d; ex.setTransform(d, 0, 0, d, 0, 0); emb = Array.from({ length: Math.round(EW / 14) }, () => newEmber(true)); };
  const newEmber = (any) => ({ x: rand(0, EW), y: any ? rand(0, EH) : EH + 10, r: rand(0.8, 2.6), v: rand(0.02, 0.08), w: rand(0, 6), life: rand(0.4, 1) });
  addEventListener("resize", sizeEmb); sizeEmb();
  new IntersectionObserver(([e]) => { embVis = e.isIntersecting; }).observe(ec);
  function emberTick(dt) {
    if (!embVis || RM) return;
    ex.clearRect(0, 0, EW, EH);
    for (let i = 0; i < emb.length; i++) {
      const p = emb[i]; p.y -= p.v * dt; p.w += dt * 0.002; p.x += Math.sin(p.w) * 0.4;
      const a = clamp(p.y / EH, 0, 1) * p.life;
      ex.fillStyle = `rgba(255,${120 + Math.round(p.r * 30)},60,${a})`; ex.shadowColor = "#ff5a1f"; ex.shadowBlur = 8;
      ex.beginPath(); ex.arc(p.x, p.y, p.r, 0, Math.PI * 2); ex.fill();
      if (p.y < -10) emb[i] = newEmber(false);
    }
    ex.shadowBlur = 0;
  }

  /* ================= UI click sound ================= */
  document.addEventListener("click", (e) => { if (e.target.closest(".btn, .store, .nav-links a, .gate-btn")) Audio.play("tik", { vol: 0.5 }); });

  requestAnimationFrame(loop);
})();
