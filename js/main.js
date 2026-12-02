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
const BOOKING_PHONE_DISPLAY = "(762) 543-1986";
const BOOKING_EMAIL = "masontill99@gmail.com";

(function () {
  "use strict";

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad4 = (n) => String(n).padStart(4, "0");
  const MOBILE_MAX = 768;

  /* ================================================================
     SCROLL SEQUENCES (canvas image sequences)
     ================================================================ */
  class Sequence {
    constructor(section) {
      this.section = section;
      this.name = section.dataset.seq;
      this.sticky = $(".seq__sticky", section);
      this.canvas = $(".seq__canvas", section);
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.steps = $$(".step", section).map((el) => ({
        el,
        from: parseFloat(el.dataset.from),
        to: parseFloat(el.dataset.to),
        state: ""
      }));
      this.bar = $(".seq__progress i", section);
      this.hint = $(".seq__hint", section);
      this.loader = $(".loader", section);
      this.progress = -1;
      this.target = 0;
      this.drawn = -1;
      this.forceDraw = true;
      this.restStarted = false;
      this.setSource();
    }

    sizeKey() { return window.innerWidth > MOBILE_MAX ? "d" : "m"; }

    setSource() {
      this.size = this.sizeKey();
      const manifest = (window.GF_FRAMES && window.GF_FRAMES[this.name]) || {};
      this.count = manifest[this.size] || 1;
      this.frames = new Array(this.count).fill(null);
      this.generation = (this.generation || 0) + 1;
      this.restStarted = false;
      this.drawn = -1;
      this.forceDraw = true;
    }

    url(i) { return `assets/frames/${this.name}/${this.size}/${pad4(i + 1)}.webp`; }

    /* Frame one, with real byte progress for the loader */
    async loadFirst() {
      const gen = this.generation;
      const src = this.url(0);
      let img;
      try {
        const res = await fetch(src);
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
        } else {
          blob = await res.blob();
        }
        img = await this.decode(URL.createObjectURL(blob));
      } catch (e) {
        img = await this.decode(src).catch(() => null);
      }
      if (gen !== this.generation) return;
      if (img) this.frames[0] = img;
      this.setLoader(1);
      if (this.loader) this.loader.classList.add("is-done");
      this.forceDraw = true;
      schedule();
    }

    setLoader(p) {
      if (!this.loader) return;
      const pct = Math.round(clamp(p, 0, 1) * 100);
      $(".loader__bar i", this.loader).style.transform = `scaleX(${pct / 100})`;
      $(".loader__pct", this.loader).textContent = pct + "%";
    }

    decode(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          if (img.decode) img.decode().then(() => resolve(img), () => resolve(img));
          else resolve(img);
        };
        img.onerror = reject;
        img.src = src;
      });
    }

    /* Everything else, coarse-to-fine so early scrubbing is already smooth */
    loadRest() {
      if (this.restStarted) return this.restPromise;
      this.restStarted = true;
      const gen = this.generation;
      const order = [];
      const seen = new Set([0]);
      for (let step = 16; step >= 1; step = step / 2) {
        for (let i = 0; i < this.count; i += step) {
          if (!seen.has(i)) { seen.add(i); order.push(i); }
        }
      }
      if (!seen.has(this.count - 1)) order.push(this.count - 1);
      let cursor = 0;
      const worker = async () => {
        while (cursor < order.length) {
          if (gen !== this.generation) return;
          const i = order[cursor++];
          try {
            const img = await this.decode(this.url(i));
            if (gen !== this.generation) return;
            this.frames[i] = img;
            if (this.drawn !== this.target) schedule();
          } catch (e) { /* skip a missing frame, neighbours fill in */ }
        }
      };
      this.restPromise = Promise.all(Array.from({ length: 5 }, worker));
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(this.sticky.clientWidth * dpr);
      const h = Math.round(this.sticky.clientHeight * dpr);
      if (w !== this.canvas.width || h !== this.canvas.height) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = "high";
        this.forceDraw = true;
      }
    }

    measure() {
      const r = this.section.getBoundingClientRect();
      const vh = window.innerHeight;
      this.visible = r.bottom > -50 && r.top < vh + 50;
      const run = r.height - this.sticky.clientHeight;
      return run > 0 ? clamp(-r.top / run, 0, 1) : 0;
    }

    update() {
      const p = this.measure();
      if (p !== this.progress) {
        this.progress = p;
        this.target = Math.round(p * (this.count - 1));
        this.updateCopy(p);
      }
      if (!this.visible) return;
      const idx = this.nearest(this.target);
      if (idx < 0) return;
      if (idx !== this.drawn || this.forceDraw) this.draw(idx);
    }

    draw(i) {
      const img = this.frames[i];
      const cw = this.canvas.width, ch = this.canvas.height;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      if (!iw || !cw) return;
      const s = Math.max(cw / iw, ch / ih);
      const sw = cw / s, sh = ch / s;
      const sx = (iw - sw) * 0.5, sy = (ih - sh) * 0.5;
      this.ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
      this.drawn = i;
      this.forceDraw = false;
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
      if (this.hint) this.hint.classList.toggle("is-gone", p > 0.015);
    }
  }

  const sequences = [];
  let ticking = false;
  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(tick);
  }
  function tick() {
    ticking = false;
    for (const s of sequences) s.update();
  }

  function initSequences() {
    if (reduced) return;
    $$(".seq").forEach((el) => sequences.push(new Sequence(el)));
    if (!sequences.length) return;
    const [wash, closer] = sequences;

    sequences.forEach((s) => s.resize());
    // initial copy state before frames arrive
    sequences.forEach((s) => s.update());

    const startClosure = () => {
      if (!closer) return;
      closer.loadFirst();
      closer.loadRest();
    };

    wash.loadFirst().then(() => wash.loadRest()).then(startClosure);

    // if someone scrolls fast to the closer section, start it right away
    if (closer && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          if (!closer.restStarted) startClosure();
        }
      }, { rootMargin: "100% 0px" });
      io.observe(closer.section);
    }

    window.addEventListener("scroll", schedule, { passive: true });

    let rT;
    window.addEventListener("resize", () => {
      clearTimeout(rT);
      rT = setTimeout(() => {
        sequences.forEach((s) => {
          if (s.sizeKey() !== s.size) {
            s.setSource();
            s.loadFirst().then(() => s.loadRest());
          }
          s.resize();
        });
        schedule();
      }, 80);
    });
  }

  /* ================================================================
     NAVIGATION
     ================================================================ */
  const nav = $("#nav");
  const toggle = $(".nav__toggle");
  const menu = $("#menu");
  const mbar = $("#mbar");

  function onScrollNav() {
    nav.classList.toggle("is-solid", window.scrollY > 40 || menu.classList.contains("is-open"));
  }
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();

  function openMenu() {
    menu.hidden = false;
    void menu.offsetWidth;
    menu.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    document.body.classList.add("is-locked");
    mbar.classList.add("is-hidden");
    onScrollNav();
    const first = $("a", menu);
    if (first) first.focus({ preventScroll: true });
  }
  function closeMenu(focusToggle) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    document.body.classList.remove("is-locked");
    mbar.classList.remove("is-hidden");
    onScrollNav();
    setTimeout(() => { if (!menu.classList.contains("is-open")) menu.hidden = true; }, 450);
    if (focusToggle) toggle.focus();
  }
  toggle.addEventListener("click", () => {
    menu.classList.contains("is-open") ? closeMenu(false) : openMenu();
  });
  $$("a", menu).forEach((a) => a.addEventListener("click", () => closeMenu(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu(true);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > MOBILE_MAX) closeMenu(false);
  });

  /* ================================================================
     REVEAL ON SCROLL
     ================================================================ */
  function initReveal() {
    const items = $$("[data-reveal]");
    if (reduced || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      return;
    }
    // small stagger between siblings
    items.forEach((el) => {
      const sibs = $$(":scope > [data-reveal]", el.parentElement);
      const i = sibs.indexOf(el);
      if (i > 0) el.style.transitionDelay = `${(i % 3) * 90}ms`;
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ================================================================
     GALLERY LIGHTBOX
     ================================================================ */
  function initLightbox() {
    const lb = $("#lightbox");
    const img = $(".lb__img", lb);
    const triggers = $$(".gallery__item");
    const items = triggers.map((b) => {
      const im = $("img", b);
      const cap = b.parentElement.querySelector(".gallery__cap");
      return { src: im.getAttribute("src"), alt: im.alt, cap: cap ? cap.textContent : "" };
    });
    $("#lb-n").textContent = String(items.length).padStart(2, "0");
    let index = 0;
    let lastFocus = null;

    function show(i, animate) {
      index = (i + items.length) % items.length;
      const it = items[index];
      const apply = () => {
        img.src = it.src;
        img.alt = it.alt;
        $("#lb-i").textContent = String(index + 1).padStart(2, "0");
        $("#lb-cap").textContent = it.cap;
        img.classList.remove("is-swap");
      };
      if (animate) {
        img.classList.add("is-swap");
        setTimeout(apply, 180);
      } else apply();
      // warm neighbours
      [index + 1, index - 1].forEach((n) => {
        const p = new Image();
        p.src = items[(n + items.length) % items.length].src;
      });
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
      setTimeout(() => { lb.hidden = true; }, 400);
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    }

    triggers.forEach((b, i) => b.addEventListener("click", () => open(i)));
    lb.addEventListener("click", (e) => {
      const act = e.target.closest("[data-lb]");
      if (act) {
        const a = act.dataset.lb;
        if (a === "close") close();
        else show(index + (a === "next" ? 1 : -1), true);
      } else if (e.target.classList.contains("lb__stage")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowRight") show(index + 1, true);
      else if (e.key === "ArrowLeft") show(index - 1, true);
      else if (e.key === "Tab") {
        const f = $$("button", lb);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // swipe
    let sx = 0, sy = 0, tracking = false;
    const stage = $(".lb__stage", lb);
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { tracking = false; return; }
      tracking = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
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
    const f = (n) => form.elements[n];
    const today = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    f("date").min = iso(today);

    if (SQUARE_BOOKING_URL) {
      const wrap = $(".panel__square");
      $("#square-btn").href = SQUARE_BOOKING_URL;
      wrap.hidden = false;
    }

    // "Book Full / Premium / Ultimate" preselects the service
    $$("[data-service]").forEach((a) => a.addEventListener("click", () => {
      f("service").value = a.dataset.service;
      validate(false);
    }));

    const setErr = (id, msg, inputs) => {
      $("#e-" + id).textContent = msg || "";
      inputs.forEach((el) => {
        if (msg) {
          el.setAttribute("aria-invalid", "true");
          el.setAttribute("aria-describedby", "e-" + id);
        } else el.removeAttribute("aria-invalid");
      });
      return !msg;
    };

    const digits = (v) => v.replace(/\D/g, "");
    let attempted = false;

    function validate(showAll) {
      if (!showAll && !attempted) return true;
      const v = (n) => f(n).value.trim();
      const ok = [];
      ok.push(setErr("name", v("name").length < 2 ? "Please enter your name." : "", [f("name")]));

      let ph = digits(v("phone"));
      if (ph.length === 11 && ph[0] === "1") ph = ph.slice(1);
      ok.push(setErr("phone", ph.length !== 10 ? "Please enter a 10-digit US phone number." : "", [f("phone")]));

      const y = Number(v("year"));
      const maxY = today.getFullYear() + 1;
      const yearBad = !/^\d{4}$/.test(v("year")) || y < 1900 || y > maxY;
      const vehMsg = yearBad ? `Please enter the year (1900 to ${maxY}).`
        : !v("make") ? "Please enter the make."
        : !v("model") ? "Please enter the model." : "";
      setErr("vehicle", "", [f("year"), f("make"), f("model")]);
      const vehInputs = yearBad ? [f("year")] : !v("make") ? [f("make")] : !v("model") ? [f("model")] : [];
      ok.push(setErr("vehicle", vehMsg, vehInputs));

      ok.push(setErr("service", !v("service") ? "Please choose a service." : "", [f("service")]));

      const dv = v("date");
      ok.push(setErr("date", !dv ? "Please choose a date." : dv < iso(today) ? "Please choose today or a later date." : "", [f("date")]));

      ok.push(setErr("area", v("area").length < 2 ? "Please enter an address or area." : "", [f("area")]));
      return ok.every(Boolean);
    }
    form.addEventListener("input", () => validate(false));
    form.addEventListener("change", () => validate(false));

    function prettyDate(v) {
      const [y, m, d] = v.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    }
    function prettyPhone(v) {
      let d = digits(v);
      if (d.length === 11 && d[0] === "1") d = d.slice(1);
      return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      attempted = true;
      if (!validate(true)) {
        const bad = $('[aria-invalid="true"]', form);
        if (bad) bad.focus();
        return;
      }
      const v = (n) => f(n).value.trim();
      const lines = [
        `Name: ${v("name")}`,
        `Phone: ${prettyPhone(v("phone"))}`,
        `Vehicle: ${v("year")} ${v("make")} ${v("model")}`,
        `Service: ${v("service")}`,
        `Preferred date: ${prettyDate(v("date"))}`,
        `Address/area: ${v("area")}`
      ];
      if (v("notes")) lines.push(`Notes: ${v("notes")}`);
      const body = "Booking request - Glass Finish Mobile Detailing\n" + lines.join("\n");

      const isApple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
      const sms = `sms:${BOOKING_PHONE}${isApple ? "&" : "?"}body=${encodeURIComponent(body)}`;
      const mail = `mailto:${BOOKING_EMAIL}?subject=${encodeURIComponent("Booking request: " + v("service"))}&body=${encodeURIComponent(body)}`;

      $("#sms-again").href = sms;
      $("#mail-fallback").href = mail;
      $("#done-summary").textContent = lines.join("\n");

      form.hidden = true;
      done.hidden = false;
      void done.offsetWidth;
      done.classList.add("is-in");
      done.focus({ preventScroll: true });
      $(".panel").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });

      // open the pre-filled text message
      setTimeout(() => { window.location.href = sms; }, 350);
    });

    $("#book-edit").addEventListener("click", () => {
      done.hidden = true;
      done.classList.remove("is-in");
      form.hidden = false;
      f("name").focus();
    });

    // keep the mobile action bar out of the way while typing
    form.addEventListener("focusin", () => mbar.classList.add("is-hidden"));
    form.addEventListener("focusout", () => {
      setTimeout(() => {
        if (!form.contains(document.activeElement) && !menu.classList.contains("is-open")) mbar.classList.remove("is-hidden");
      }, 50);
    });
  }

  /* ================================================================
     INIT
     ================================================================ */
  $("#year").textContent = new Date().getFullYear();
  initSequences();
  initReveal();
  initLightbox();
  initBooking();
})();
