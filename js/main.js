/* Glass Finish Mobile Detailing */

/* ------------------------------------------------------------------
   SQUARE BOOKING LINK
   Paste the Square Appointments URL between the quotes to show a
   "Book instantly online" button above the booking form.
   ------------------------------------------------------------------ */
const SQUARE_BOOKING_URL = "";

const BOOKING_PHONE = "+17625431986";
const BOOKING_EMAIL = "masontill99@gmail.com";

(function () {
  "use strict";

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const pad2 = (n) => String(n).padStart(2, "0");

  $("#year").textContent = new Date().getFullYear();

  /* ---------- Reviews: real client reviews from js/reviews.js ---------- */
  const reviews = (window.GF_REVIEWS || []).filter((r) => r && r.quote && r.name);
  if (reviews.length) {
    const box = $("#quotes");
    reviews.forEach((r) => {
      const q = document.createElement("blockquote");
      const p = document.createElement("p");
      p.textContent = r.quote;
      const f = document.createElement("footer");
      const b = document.createElement("b");
      b.textContent = r.name;
      f.appendChild(b);
      const meta = [r.place, r.vehicle, r.source].filter(Boolean).join(", ");
      if (meta) f.appendChild(document.createTextNode(", " + meta));
      q.append(p, f);
      box.appendChild(q);
    });
    $("#reviews").hidden = false;
  }

  /* ---------- Photograph viewer ---------- */
  const viewer = $("#viewer");
  const links = $$("[data-plate]");
  if (viewer && typeof viewer.showModal === "function" && links.length) {
    const vImg = $("#viewer-img");
    let i = 0;
    const show = (n) => {
      i = (n + links.length) % links.length;
      const a = links[i];
      const img = $("img", a);
      vImg.src = a.getAttribute("href");
      vImg.alt = img.alt;
      $("#viewer-cap").textContent = a.parentElement.querySelector("figcaption").textContent;
      $("#viewer-count").textContent = `${pad2(i + 1)} of ${pad2(links.length)}`;
    };
    links.forEach((a, n) => a.addEventListener("click", (e) => {
      e.preventDefault();
      show(n);
      viewer.showModal();
      document.body.style.overflow = "hidden";
    }));
    viewer.addEventListener("close", () => {
      document.body.style.overflow = "";
      links[i].focus({ preventScroll: true });
    });
    viewer.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (b) {
        if (b.dataset.v === "close") viewer.close();
        else show(i + (b.dataset.v === "next" ? 1 : -1));
      } else if (e.target === viewer || e.target.tagName === "FIGURE") viewer.close();
    });
    viewer.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") show(i + 1);
      if (e.key === "ArrowLeft") show(i - 1);
    });
    let sx = 0, sy = 0;
    viewer.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    viewer.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  /* ---------- Booking ---------- */
  const form = $("#book-form");
  const sent = $("#sent");
  const f = (n) => form.elements[n];
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  f("date").min = iso(today);

  if (SQUARE_BOOKING_URL) {
    $("#square-btn").href = SQUARE_BOOKING_URL;
    $(".square").hidden = false;
  }

  const v = (n) => f(n).value.trim();
  const phoneDigits = () => { let d = v("phone").replace(/\D/g, ""); if (d.length === 11 && d[0] === "1") d = d.slice(1); return d; };

  const rules = {
    name: () => (v("name").length < 2 ? "Please write your name." : ""),
    phone: () => (phoneDigits().length !== 10 ? "Please give a 10-digit phone number." : ""),
    year: () => {
      const y = Number(v("year")), max = today.getFullYear() + 1;
      return !/^\d{4}$/.test(v("year")) || y < 1900 || y > max ? "Four digits, e.g. 2021." : "";
    },
    make: () => (!v("make") ? "Please add the make." : ""),
    model: () => (!v("model") ? "Please add the model." : ""),
    service: () => (!v("service") ? "Please choose a service." : ""),
    date: () => (!v("date") ? "Please choose a date." : v("date") < iso(today) ? "Please choose today or later." : ""),
    area: () => (v("area").length < 2 ? "Please give an address or area." : "")
  };
  let tried = false;
  const check = (name) => {
    const msg = rules[name]();
    $("#e-" + name).textContent = msg;
    if (msg) { f(name).setAttribute("aria-invalid", "true"); f(name).setAttribute("aria-describedby", "e-" + name); }
    else f(name).removeAttribute("aria-invalid");
    return !msg;
  };
  form.addEventListener("input", (e) => { if (tried && rules[e.target.name]) check(e.target.name); });
  form.addEventListener("change", (e) => { if (tried && rules[e.target.name]) check(e.target.name); });

  const prettyDate = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    tried = true;
    const ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) { const bad = $('[aria-invalid="true"]', form); if (bad) bad.focus(); return; }

    const d = phoneDigits();
    const lines = [
      `Name: ${v("name")}`,
      `Phone: (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`,
      `Vehicle: ${v("year")} ${v("make")} ${v("model")}`,
      `Service: ${v("service")}`,
      `Preferred date: ${prettyDate(v("date"))}`,
      `Address/area: ${v("area")}`
    ];
    if (v("notes")) lines.push(`Notes: ${v("notes")}`);
    const body = "Booking request for Glass Finish\n" + lines.join("\n");
    const apple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
    const sms = `sms:${BOOKING_PHONE}${apple ? "&" : "?"}body=${encodeURIComponent(body)}`;
    const mail = `mailto:${BOOKING_EMAIL}?subject=${encodeURIComponent("Booking request: " + v("service"))}&body=${encodeURIComponent(body)}`;

    $("#sms-again").href = sms;
    $("#mail-fallback").href = mail;
    $("#sent-summary").textContent = lines.join("\n");
    form.hidden = true;
    sent.hidden = false;
    sent.focus();
    sent.scrollIntoView({ block: "start" });
    window.location.href = sms;
  });

  $("#book-edit").addEventListener("click", () => {
    sent.hidden = true;
    form.hidden = false;
    f("name").focus();
  });
})();
