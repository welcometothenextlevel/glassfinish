/* Glass Finish Mobile Detailing */

/* ------------------------------------------------------------------
   SQUARE BOOKING LINK
   Paste the Square Appointments URL between the quotes to show a
   "Book instantly online" button in the booking section.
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

  /* ---------- Real work: photo slider ---------- */
  const photos = [
    ["truck-side-gloss.jpg", "F-150 XLT, paintwork", "Side of a black F-150 XLT, the glossy paint mirroring trees and sky"],
    ["truck-front.jpg", "F-150, exterior", "A black Ford F-150 on a wet driveway after an exterior detail"],
    ["classic-jaguar.jpg", "Jaguar roadster", "White classic Jaguar roadster with polished chrome grille and wire wheels"],
    ["wheel-detail.jpg", "Wheel and tire", "Close-up of a gloss black and gold wheel on an off-road tire after cleaning"],
    ["classic-convertible.jpg", "1940s convertible, engine bay", "Teal 1940s convertible with its hood open, showing a cleaned engine bay"],
    ["truck-interior-rear.jpg", "Pickup, rear bench", "Rear bench of a black pickup truck with cleaned leather seats and carpets"],
    ["suv-interior.jpg", "SUV interior", "Clean SUV cabin with light cloth seats, steering wheel and center console"],
    ["leather-seats.jpg", "Leather, second row", "Second-row black leather captain's seats after a deep interior clean"],
    ["truck-doors-open.jpg", "F-150, interior day", "Black Ford F-150 on a driveway with every door open during an interior detail"],
    ["truck-interior-front.jpg", "Pickup, front cabin", "Front cabin of a black pickup truck with cleaned leather seats and dashboard"]
  ];
  const img = $("#slide-img");
  if (img) {
    let i = 0;
    const show = (n) => {
      i = (n + photos.length) % photos.length;
      const [file, cap, alt] = photos[i];
      img.src = "assets/gallery/" + file;
      img.alt = alt;
      $("#slide-cap").textContent = cap;
      $("#slide-count").textContent = "/" + pad2(i + 1);
      const next = new Image();
      next.src = "assets/gallery/" + photos[(i + 1) % photos.length][0];
    };
    $("#slide-prev").addEventListener("click", () => show(i - 1));
    $("#slide-next").addEventListener("click", () => show(i + 1));
    let sx = 0;
    img.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    img.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  /* ---------- Reviews: real client reviews only, from js/reviews.js ---------- */
  const reviews = (window.GF_REVIEWS || []).filter((r) => r && r.quote && r.name);
  if (reviews.length) {
    const box = $("#reviews");
    reviews.forEach((r) => {
      const q = document.createElement("blockquote");
      q.className = "review";
      q.style.margin = "0";
      const p = document.createElement("p");
      p.textContent = "“" + r.quote + "”";
      const f = document.createElement("footer");
      f.className = "mono";
      const b = document.createElement("b");
      b.textContent = r.name;
      f.appendChild(b);
      const meta = [r.place, r.vehicle, r.source].filter(Boolean).join(" / ");
      if (meta) f.appendChild(document.createTextNode(" / " + meta));
      q.append(p, f);
      box.appendChild(q);
    });
    box.hidden = false;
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

  $$("[data-service]").forEach((a) => a.addEventListener("click", () => { f("service").value = a.dataset.service; }));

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
    sent.scrollIntoView({ block: "center" });
    window.location.href = sms;
  });

  $("#book-edit").addEventListener("click", () => {
    sent.hidden = true;
    form.hidden = false;
    f("name").focus();
  });
})();
