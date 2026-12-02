/* ==========================================================================
   Glass Finish Mobile Detailing
   ========================================================================== */

/* ------------------------------------------------------------------
   SQUARE BOOKING LINK
   Paste the Square Appointments URL between the quotes to show a
   "Book instantly online" button above the booking form.
   ------------------------------------------------------------------ */
const SQUARE_BOOKING_URL = "";

/* Business details used by the booking form. */
const BOOKING_PHONE = "+17625431986";
const BOOKING_EMAIL = "masontill99@gmail.com";

(function () {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = (n, l) => String(n).padStart(l, "0");
  const MOBILE_MAX = 768;

  /* ================================================================
     ONE ANIMATION LOOP FOR EVERYTHING SCROLL-DRIVEN
     ================================================================ */
  const updaters = [];
  let rafId = 0;
  let lastT = 0;
  function kick() {
    if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(frame); }
  }
  function frame(t) {
    const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
    lastT = t;
    let busy = false;
    for (const u of updaters) if (u(dt)) busy = true;
    rafId = busy ? requestAnimationFrame(frame) : 0;
  }
  window.addEventListener("scroll", kick, { passive: true });

  /* ================================================================
     SCROLL SEQUENCES
     - eased playhead so wheel steps and trackpads glide
     - adjacent frames cross-blended for sub-frame smoothness
     - canvas backed at the source crop size (1:1 blit, GPU scales)
     ================================================================ */
  class Sequence {
    constructor(section) {
      this.section = section;
      this.name = section.dataset.seq;
      this.sticky = $(".seq__sticky", section);
      this.canvas = $(".seq__canvas", section);
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.steps = $$(".step", section).map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to, state: "" }));
      this.bar = $(".seq__progress i", section);
      this.hint = $(".seq__hint", section);
      this.loader = $(".loader", section);
      this.frameEl = $(".hud-frame", section);
      this.stages = $$(".hud-stages li", section).map((el) => ({ el, at: +el.dataset.at }));
      this.progress = -1;
      this.pos = null;
      this.drawnPos = -1;
      this.shownFrame = -1;
      this.stageIdx = -1;
      this.restStarted = false;
      this.setSource();
    }

    sizeKey() { return window.innerWidth > MOBILE_MAX ? "d" : "m"; }

    setSource() {
      this.size = this.sizeKey();
      const m = (window.GF_FRAMES && window.GF_FRAMES[this.name]) || {};
      this.count = m[this.size] || 1;
      this.frames = new Array(this.count).fill(null);
      this.gen = (this.gen || 0) + 1;
      this.restStarted = false;
      this.drawnPos = -1;
      this.iw = this.size === "d" ? 1600 : 900;
      this.ih = this.size === "d" ? 900 : 506;
      const total = $(".hud-read span:last-child", this.section);
      if (total) total.textContent = "/ " + pad(this.count, 3);
    }

    url(i) { return `assets/frames/${this.name}/${this.size}/${pad(i + 1, 4)}.webp`; }

    decode(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => (img.decode ? img.decode().then(() => resolve(img), () => resolve(img)) : resolve(img));
        img.onerror = reject;
        img.src = src;
      });
    }

    async loadFirst() {
      const gen = this.gen;
      let img = null;
      try {
        const res = await fetch(this.url(0));
        if (!res.ok) throw new Error(res.status);
        const total = Number(res.headers.get("content-length")) || 0;
        let blob;
        if (res.body && total && this.loader) {
          const reader = res.body.getReader();
          const chunks = [];
          let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            got += value.length;
            this.setLoader(got / total);
          }
          blob = new Blob(chunks, { type: "image/webp" });
        } else blob = await res.blob();
        img = await this.decode(URL.createObjectURL(blob));
      } catch (e) {
        img = await this.decode(this.url(0)).catch(() => null);
      }
      if (gen !== this.gen) return;
      if (img) {
        this.frames[0] = img;
        this.iw = img.naturalWidth || this.iw;
        this.ih = img.naturalHeight || this.ih;
        this.resize();
      }
      this.setLoader(1);
      if (this.loader) setTimeout(() => this.loader.classList.add("is-done"), 120);
      this.drawnPos = -1;
      kick();
    }

    setLoader(p) {
      if (!this.loader) return;
      const pct = Math.round(clamp(p, 0, 1) * 100);
      $(".loader__bar i", this.loader).style.transform = `scaleX(${pct / 100})`;
      $(".loader__pct", this.loader).textContent = pad(pct, 2);
    }

    /* coarse-to-fine order, so any scroll position has a near frame early */
    loadRest() {
      if (this.restStarted) return this.restPromise;
      this.restStarted = true;
      const gen = this.gen;
      const order = [];
      const seen = new Set([0]);
      for (let s = 32; s >= 1; s /= 2) {
        for (let i = 0; i < this.count; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
      }
      if (!seen.has(this.count - 1)) order.push(this.count - 1);
      let cur = 0;
      const worker = async () => {
        while (cur < order.length) {
          if (gen !== this.gen) return;
          const i = order[cur++];
          try {
            const img = await this.decode(this.url(i));
            if (gen !== this.gen) return;
            this.frames[i] = img;
            this.drawnPos = -1;
            kick();
          } catch (e) { /* a missing frame is covered by its neighbours */ }
        }
      };
      this.restPromise = Promise.all(Array.from({ length: 6 }, worker));
      return this.restPromise;
    }

    nearest(i) {
      if (this.frames[i]) return i;
      for (let d = 1; d < this.count; d++) {
        if (i - d >= 0 && this.frames[i - d]) return i - d;
        if (i + d < this.count && this.frames[i + d]) return i + d;
      }
      return -1;
    }

    resize() {
      const cssW = this.sticky.clientWidth;
      const cssH = this.sticky.clientHeight;
      if (!cssW || !cssH) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cover = Math.max(cssW / this.iw, cssH / this.ih);
      // backing store: never larger than the source pixels we actually show
      const scale = Math.min(dpr, 1 / cover);
      const w = Math.max(1, Math.round(cssW * scale));
      const h = Math.max(1, Math.round(cssH * scale));
      if (w !== this.canvas.width || h !== this.canvas.height) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = "high";
        this.drawnPos = -1;
      }
      const sw = cssW / cover, sh = cssH / cover;
      this.crop = { sx: (this.iw - sw) / 2, sy: (this.ih - sh) / 2, sw, sh };
    }

    measure() {
      const r = this.section.getBoundingClientRect();
      const vh = window.innerHeight;
      this.visible = r.bottom > 0 && r.top < vh;
      const run = r.height - this.sticky.clientHeight;
      return run > 0 ? clamp(-r.top / run, 0, 1) : 0;
    }

    step(dt) {
      const p = this.measure();
      if (p !== this.progress) { this.progress = p; this.updateCopy(p); }
      const target = p * (this.count - 1);
      if (this.pos === null || !this.visible) this.pos = target;
      else {
        const k = 1 - Math.exp(-dt / 0.12);
        this.pos += (target - this.pos) * k;
        if (Math.abs(target - this.pos) < 0.004) this.pos = target;
      }
      if (this.visible) { this.render(this.pos); this.updateHud(this.pos); }
      return this.visible && this.pos !== target;
    }

    render(f) {
      if (!this.crop) this.resize();
      if (Math.abs(f - this.drawnPos) < 0.003) return;
      const i = Math.floor(f);
      const frac = f - i;
      const a = this.nearest(i);
      if (a < 0) return;
      const { sx, sy, sw, sh } = this.crop;
      const cw = this.canvas.width, ch = this.canvas.height, ctx = this.ctx;
      ctx.globalAlpha = 1;
      ctx.drawImage(this.frames[a], sx, sy, sw, sh, 0, 0, cw, ch);
      if (frac > 0.02 && i + 1 < this.count) {
        const b = this.nearest(i + 1);
        if (b > a) {
          ctx.globalAlpha = frac;
          ctx.drawImage(this.frames[b], sx, sy, sw, sh, 0, 0, cw, ch);
          ctx.globalAlpha = 1;
        }
      }
      this.drawnPos = f;
    }

    updateHud(f) {
      const n = Math.round(f) + 1;
      if (this.frameEl && n !== this.shownFrame) { this.shownFrame = n; this.frameEl.textContent = pad(n, 3); }
      if (this.stages.length) {
        const p = f / (this.count - 1);
        let idx = 0;
        this.stages.forEach((s, k) => { if (p >= s.at) idx = k; });
        if (idx !== this.stageIdx) {
          this.stageIdx = idx;
          this.stages.forEach((s, k) => {
            s.el.classList.toggle("is-now", k === idx);
            s.el.classList.toggle("is-done", k < idx);
          });
        }
      }
    }

    updateCopy(p) {
      for (const s of this.steps) {
        const state = p >= s.to ? "past" : p >= s.from ? "on" : "";
        if (state !== s.state) {
          s.el.classList.toggle("is-on", state === "on");
          s.el.classList.toggle("is-past", state === "past");
          s.state = state;
        }
      }
      if (this.bar) this.bar.style.transform = `scaleX(${p})`;
      if (this.hint) this.hint.classList.toggle("is-gone", p > 0.012);
    }
  }

  function initSequences() {
    if (reduced) return;
    const seqs = $$(".seq").map((el) => new Sequence(el));
    if (!seqs.length) return;
    const [wash, closer] = seqs;
    seqs.forEach((s) => { s.resize(); updaters.push((dt) => s.step(dt)); });

    const startCloser = () => { if (closer && !closer.restStarted) closer.loadFirst().then(() => closer.loadRest()); };
    wash.loadFirst().then(() => wash.loadRest()).then(startCloser);
    if (closer && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { io.disconnect(); startCloser(); }
      }, { rootMargin: "150% 0px" });
      io.observe(closer.section);
    }

    let t;
    window.addEventListener("resize", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        seqs.forEach((s) => {
          if (s.sizeKey() !== s.size) { s.setSource(); s.loadFirst().then(() => s.loadRest()); }
          s.resize();
        });
        kick();
      }, 100);
    });
    kick();
  }

  /* ================================================================
     NAV + MENU
     ================================================================ */
  const nav = $("#nav");
  const toggle = $(".nav__toggle");
  const menu = $("#menu");
  const mbar = $("#mbar");

  const navSolid = () => nav.classList.toggle("is-solid", window.scrollY > 40 || menu.classList.contains("is-open"));
  window.addEventListener("scroll", navSolid, { passive: true });
  navSolid();

  function openMenu() {
    menu.hidden = false;
    void menu.offsetWidth;
    menu.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    document.body.classList.add("is-locked");
    mbar.classList.add("is-hidden");
    navSolid();
    const first = $("a", menu);
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
  }
  function closeMenu(focusToggle) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    document.body.classList.remove("is-locked");
    mbar.classList.remove("is-hidden");
    navSolid();
    setTimeout(() => { if (!menu.classList.contains("is-open")) menu.hidden = true; }, 700);
    if (focusToggle) toggle.focus();
  }
  toggle.addEventListener("click", () => (menu.classList.contains("is-open") ? closeMenu(false) : openMenu()));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => closeMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(true); });
  window.addEventListener("resize", () => { if (window.innerWidth > MOBILE_MAX) closeMenu(false); });

  /* ================================================================
     REVEAL ON SCROLL
     ================================================================ */
  function initReveal() {
    const items = $$("[data-reveal]");
    if (reduced || !("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("is-in")); return; }
    items.forEach((el) => {
      const sibs = $$(":scope > [data-reveal]", el.parentElement);
      const i = sibs.indexOf(el);
      if (i > 0) el.style.transitionDelay = `${(i % 4) * 80}ms`;
    });
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ================================================================
     MANIFESTO: words light up as you read
     ================================================================ */
  function initManifesto() {
    const el = $("#manifesto");
    if (!el) return;
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(" ");
    const spans = $$(".w", el);
    if (reduced) { spans.forEach((s) => s.classList.add("on")); return; }
    let lit = -1;
    updaters.push(() => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < -100 || r.top > vh + 100) return false;
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      const n = Math.round(p * spans.length);
      if (n !== lit) {
        spans.forEach((s, i) => s.classList.toggle("on", i < n));
        lit = n;
      }
      return false;
    });
  }

  /* ================================================================
     BEFORE / AFTER
     ================================================================ */
  function initCompare() {
    const box = $("#compare");
    if (!box) return;
    const range = $(".compare__range", box);
    const set = (v) => { box.style.setProperty("--pos", v + "%"); range.value = v; };
    range.style.pointerEvents = "none";
    range.addEventListener("input", () => set(+range.value));
    let dragging = false;
    const fromEvent = (e) => {
      const r = box.getBoundingClientRect();
      set(clamp(((e.clientX - r.left) / r.width) * 100, 0, 100));
    };
    box.addEventListener("pointerdown", (e) => {
      dragging = true; box.setPointerCapture(e.pointerId); fromEvent(e);
    });
    box.addEventListener("pointermove", (e) => { if (dragging) fromEvent(e); });
    const end = () => { dragging = false; };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);

    // a one-time sweep when it first comes into view, so people know it moves
    if (!reduced && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const keys = [[0, 50], [0.45, 82], [1.1, 22], [1.6, 50]];
        const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
        const tick = (t) => {
          if (dragging) return;
          const s = (t - t0) / 1000;
          if (s >= keys[keys.length - 1][0]) { set(50); return; }
          let k = 0;
          while (s > keys[k + 1][0]) k++;
          const [ta, va] = keys[k], [tb, vb] = keys[k + 1];
          set(va + (vb - va) * ease((s - ta) / (tb - ta)));
          requestAnimationFrame(tick);
        };
        setTimeout(() => requestAnimationFrame((t) => { tick(t); }), 500);
      }, { threshold: 0.55 });
      io.observe(box);
    }
  }

  /* ================================================================
     SERVICES: segmented control on mobile
     ================================================================ */
  function initSpec() {
    const spec = $("#spec");
    const btns = $$(".seg button");
    const thumb = $(".seg__thumb");
    btns.forEach((b, i) => b.addEventListener("click", () => {
      spec.dataset.show = b.dataset.show;
      btns.forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      thumb.style.transform = `translateX(${i * 100}%)`;
    }));
  }

  /* ================================================================
     WORK: pinned horizontal film strip (desktop) / swipe (mobile)
     ================================================================ */
  function initWork() {
    const sec = $("#work");
    const strip = $("#gallery");
    const vp = $(".work__viewport", sec);
    const bar = $(".work__bar i", sec);
    const posEl = $("#work-pos");
    const shots = $$(".shot", strip);
    let pinned = false, dist = 0, x = 0, tx = 0, shownIdx = -1;

    const setCount = (p) => {
      bar.style.transform = `scaleX(${p})`;
      const idx = Math.min(shots.length, Math.round(p * (shots.length - 1)) + 1);
      if (idx !== shownIdx) { shownIdx = idx; posEl.textContent = pad(idx, 2); }
    };

    function layout() {
      const want = !reduced && window.innerWidth > 900;
      if (want !== pinned) {
        pinned = want;
        sec.classList.toggle("is-pinned", pinned);
        if (!pinned) { strip.style.transform = ""; sec.style.height = ""; }
      }
      if (pinned) {
        dist = Math.max(0, strip.scrollWidth - window.innerWidth);
        sec.style.height = window.innerHeight + dist + "px";
      }
      kick();
    }

    updaters.push((dt) => {
      if (!pinned) return false;
      const r = sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return false;
      const p = dist ? clamp(-r.top / dist, 0, 1) : 0;
      tx = p * dist;
      const k = 1 - Math.exp(-dt / 0.1);
      x += (tx - x) * k;
      if (Math.abs(tx - x) < 0.3) x = tx;
      strip.style.transform = `translate3d(${-x.toFixed(2)}px,0,0)`;
      setCount(dist ? x / dist : 0);
      return x !== tx;
    });

    vp.addEventListener("scroll", () => {
      if (pinned) return;
      const max = vp.scrollWidth - vp.clientWidth;
      setCount(max > 0 ? vp.scrollLeft / max : 0);
    }, { passive: true });

    window.addEventListener("resize", layout);
    window.addEventListener("load", layout);
    $$("img", strip).forEach((im) => im.addEventListener("load", layout, { once: true }));
    layout();
  }

  /* ================================================================
     PROCESS: the line fills as you read
     ================================================================ */
  function initFlow() {
    const flow = $("#flow");
    if (!flow) return;
    const items = $$("li", flow);
    if (reduced) { flow.style.setProperty("--fill", 1); items.forEach((li) => li.classList.add("is-lit")); return; }
    updaters.push(() => {
      const r = flow.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < -50 || r.top > vh + 50) return false;
      const line = vh * 0.62;
      flow.style.setProperty("--fill", clamp((line - r.top) / r.height, 0, 1).toFixed(4));
      items.forEach((li) => li.classList.toggle("is-lit", li.getBoundingClientRect().top < line));
      return false;
    });
  }

  /* ================================================================
     BOOKING BACKGROUND: slow parallax
     ================================================================ */
  function initParallax() {
    const bg = $(".book__bg");
    if (!bg || reduced) return;
    updaters.push(() => {
      const r = bg.parentElement.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return false;
      const c = (r.top + r.height / 2 - vh / 2) / (vh + r.height);
      bg.style.transform = `translate3d(0, ${(c * -9).toFixed(3)}%, 0)`;
      return false;
    });
  }

  /* ================================================================
     REVIEWS (real reviews only, from js/reviews.js)
     ================================================================ */
  function initReviews() {
    const list = (window.GF_REVIEWS || []).filter((r) => r && r.quote && r.name);
    if (!list.length) return;
    const box = $("#rv");
    box.hidden = false;
    const q = $("#rv-quote"), nm = $("#rv-name"), meta = $("#rv-meta");
    $("#rv-n").textContent = pad(list.length, 2);
    let i = 0;
    const show = (n, anim) => {
      i = (n + list.length) % list.length;
      const r = list[i];
      const apply = () => {
        q.textContent = r.quote;
        nm.textContent = r.name;
        meta.textContent = [r.place, r.vehicle, r.source].filter(Boolean).join(" / ");
        $("#rv-i").textContent = pad(i + 1, 2);
        box.classList.remove("is-swap");
      };
      if (anim && !reduced) { box.classList.add("is-swap"); setTimeout(apply, 280); } else apply();
    };
    $("#rv-prev").addEventListener("click", () => show(i - 1, true));
    $("#rv-next").addEventListener("click", () => show(i + 1, true));
    if (list.length < 2) $(".rv__ctrl > div", box).hidden = true;
    let sx = 0;
    box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50 && list.length > 1) show(i + (dx < 0 ? 1 : -1), true);
    }, { passive: true });
    show(0, false);
  }

  /* ================================================================
     LIGHTBOX
     ================================================================ */
  function initLightbox() {
    const lb = $("#lightbox");
    const img = $(".lb__img", lb);
    const triggers = $$(".shot");
    const items = triggers.map((b) => {
      const im = $("img", b);
      const cap = b.parentElement.querySelector(".shot__cap");
      return { src: im.getAttribute("src"), alt: im.alt, cap: cap ? cap.lastChild.textContent.trim() : "" };
    });
    $("#lb-n").textContent = pad(items.length, 2);
    let index = 0, lastFocus = null, downX = 0, moved = false;

    function show(i, animate) {
      index = (i + items.length) % items.length;
      const it = items[index];
      const apply = () => {
        img.src = it.src; img.alt = it.alt;
        $("#lb-i").textContent = pad(index + 1, 2);
        $("#lb-cap").textContent = it.cap;
        img.classList.remove("is-swap");
      };
      if (animate) { img.classList.add("is-swap"); setTimeout(apply, 180); } else apply();
      [index + 1, index - 1].forEach((n) => { new Image().src = items[(n + items.length) % items.length].src; });
    }
    function open(i) {
      lastFocus = document.activeElement;
      show(i, false);
      lb.hidden = false;
      void lb.offsetWidth;
      lb.classList.add("is-open");
      document.body.classList.add("is-locked");
      $('[data-lb="close"]', lb).focus();
    }
    function close() {
      lb.classList.remove("is-open");
      document.body.classList.remove("is-locked");
      setTimeout(() => { lb.hidden = true; }, 450);
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    }

    // don't open the viewer at the end of a horizontal swipe on the strip
    triggers.forEach((b, i) => {
      b.addEventListener("pointerdown", (e) => { downX = e.clientX; moved = false; });
      b.addEventListener("pointermove", (e) => { if (Math.abs(e.clientX - downX) > 8) moved = true; });
      b.addEventListener("click", (e) => { if (moved) { e.preventDefault(); return; } open(i); });
    });
    lb.addEventListener("click", (e) => {
      const act = e.target.closest("[data-lb]");
      if (act) {
        const a = act.dataset.lb;
        if (a === "close") close(); else show(index + (a === "next" ? 1 : -1), true);
      } else if (e.target.classList.contains("lb__stage")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowRight") show(index + 1, true);
      else if (e.key === "ArrowLeft") show(index - 1, true);
      else if (e.key === "Tab") {
        const f = $$("button", lb), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    let sx = 0, sy = 0, track = false;
    const stage = $(".lb__stage", lb);
    stage.addEventListener("touchstart", (e) => {
      track = e.touches.length === 1;
      if (track) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (!track) return;
      track = false;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) show(index + (dx < 0 ? 1 : -1), true);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
    }, { passive: true });
  }

  /* ================================================================
     BOOKING FORM
     ================================================================ */
  function initBooking() {
    const form = $("#book-form");
    const done = $("#book-done");
    const panel = $(".panel");
    const chips = $("#service-chips");
    const f = (n) => form.elements[n];
    const today = new Date();
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
    f("date").min = iso(today);

    if (SQUARE_BOOKING_URL) {
      $("#square-btn").href = SQUARE_BOOKING_URL;
      $(".panel__square").hidden = false;
    }

    const pick = (val) => {
      const r = $$('input[name="service"]', form).find((x) => x.value === val);
      if (r) { r.checked = true; validate(false); progress(); }
    };
    $$("[data-service]").forEach((a) => a.addEventListener("click", () => pick(a.dataset.service)));

    const digits = (v) => v.replace(/\D/g, "");
    const val = (n) => (n === "service" ? (($('input[name="service"]:checked', form) || {}).value || "") : f(n).value.trim());
    const phoneDigits = () => { let d = digits(val("phone")); if (d.length === 11 && d[0] === "1") d = d.slice(1); return d; };

    function progress() {
      const y = val("year");
      const okYear = /^\d{4}$/.test(y);
      const checks = [
        val("name").length >= 2,
        phoneDigits().length === 10,
        okYear && val("make") && val("model"),
        !!val("service"),
        !!val("date"),
        val("area").length >= 2
      ];
      const n = checks.filter(Boolean).length;
      $("#form-filled").textContent = n;
      panel.style.setProperty("--filled", `calc(${(n / checks.length) * 100}% + 2px)`);
    }

    const setErr = (id, msg, inputs) => {
      $("#e-" + id).textContent = msg || "";
      inputs.forEach((el) => {
        if (msg) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", "e-" + id); }
        else el.removeAttribute("aria-invalid");
      });
      return !msg;
    };

    let attempted = false;
    function validate(force) {
      if (!force && !attempted) return true;
      const ok = [];
      ok.push(setErr("name", val("name").length < 2 ? "Please enter your name." : "", [f("name")]));
      ok.push(setErr("phone", phoneDigits().length !== 10 ? "Please enter a 10-digit US phone number." : "", [f("phone")]));
      const y = Number(val("year")), maxY = today.getFullYear() + 1;
      const yearBad = !/^\d{4}$/.test(val("year")) || y < 1900 || y > maxY;
      setErr("vehicle", "", [f("year"), f("make"), f("model")]);
      const vMsg = yearBad ? `Please enter the year (1900 to ${maxY}).` : !val("make") ? "Please enter the make." : !val("model") ? "Please enter the model." : "";
      ok.push(setErr("vehicle", vMsg, yearBad ? [f("year")] : !val("make") ? [f("make")] : !val("model") ? [f("model")] : []));
      ok.push(setErr("service", !val("service") ? "Please choose a service." : "", [chips]));
      const dv = val("date");
      ok.push(setErr("date", !dv ? "Please choose a date." : dv < iso(today) ? "Please choose today or a later date." : "", [f("date")]));
      ok.push(setErr("area", val("area").length < 2 ? "Please enter an address or area." : "", [f("area")]));
      return ok.every(Boolean);
    }
    form.addEventListener("input", () => { validate(false); progress(); });
    form.addEventListener("change", () => { validate(false); progress(); });

    const prettyDate = (v) => {
      const [y, m, d] = v.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    };
    const prettyPhone = () => { const d = phoneDigits(); return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      attempted = true;
      if (!validate(true)) {
        const bad = $('[aria-invalid="true"]', form);
        if (bad) (bad === chips ? $("input", chips) : bad).focus();
        return;
      }
      const lines = [
        `Name: ${val("name")}`,
        `Phone: ${prettyPhone()}`,
        `Vehicle: ${val("year")} ${val("make")} ${val("model")}`,
        `Service: ${val("service")}`,
        `Preferred date: ${prettyDate(val("date"))}`,
        `Address/area: ${val("area")}`
      ];
      if (val("notes")) lines.push(`Notes: ${val("notes")}`);
      const body = "Booking request - Glass Finish Mobile Detailing\n" + lines.join("\n");
      const apple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
      const sms = `sms:${BOOKING_PHONE}${apple ? "&" : "?"}body=${encodeURIComponent(body)}`;
      const mail = `mailto:${BOOKING_EMAIL}?subject=${encodeURIComponent("Booking request: " + val("service"))}&body=${encodeURIComponent(body)}`;

      $("#sms-again").href = sms;
      $("#mail-fallback").href = mail;
      $("#done-summary").textContent = lines.join("\n");
      form.hidden = true;
      $(".panel__head").hidden = true;
      done.hidden = false;
      void done.offsetWidth;
      done.classList.add("is-in");
      done.focus({ preventScroll: true });
      panel.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      setTimeout(() => { window.location.href = sms; }, 350);
    });

    $("#book-edit").addEventListener("click", () => {
      done.hidden = true;
      done.classList.remove("is-in");
      form.hidden = false;
      $(".panel__head").hidden = false;
      f("name").focus();
    });

    form.addEventListener("focusin", () => mbar.classList.add("is-hidden"));
    form.addEventListener("focusout", () => setTimeout(() => {
      if (!form.contains(document.activeElement) && !menu.classList.contains("is-open")) mbar.classList.remove("is-hidden");
    }, 50));
    progress();
  }

  /* ================================================================
     INIT
     ================================================================ */
  $("#year").textContent = new Date().getFullYear();
  initSequences();
  initReveal();
  initManifesto();
  initCompare();
  initSpec();
  initWork();
  initFlow();
  initParallax();
  initReviews();
  initLightbox();
  initBooking();
  window.addEventListener("resize", kick);
  kick();
})();
