/* Glass Finish Mobile Detailing */

/* ------------------------------------------------------------------
   SQUARE BOOKING LINK
   If Noah sets up Square Appointments, paste the booking URL between
   the quotes. A "Book online instantly" button then appears above the
   booking form. Leave it empty to hide the button.
   ------------------------------------------------------------------ */
const SQUARE_BOOKING_URL = "";

const PHONE = "+17625431986";

(function () {
  "use strict";

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const smsHref = (body) => `sms:${PHONE}${isIOS ? "?&" : "?"}body=${encodeURIComponent(body)}`;

  $("#year").textContent = new Date().getFullYear();

  /* Keep keyboard focus inside an open dialog */
  function trapFocus(container, e) {
    if (e.key !== "Tab") return;
    const items = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => el.offsetParent !== null && !el.hidden);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Mobile menu ---------- */
  const menu = $("#menu");
  const menuBtn = $(".header__menu");
  function openMenu() {
    menu.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("is-locked");
    $(".menu__close", menu).focus();
  }
  function closeMenu(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("is-locked");
    if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener("click", openMenu);
  $(".menu__close", menu).addEventListener("click", () => closeMenu(true));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => closeMenu(false)));
  menu.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu(true);
    trapFocus(menu, e);
  });
  window.addEventListener("resize", () => { if (window.innerWidth >= 1024) closeMenu(false); });

  /* ---------- Reviews (real ones only, from js/reviews.js) ---------- */
  const reviews = (typeof REVIEWS !== "undefined" ? REVIEWS : [])
    .filter((r) => r && r.text && r.name)
    .slice(0, 6);
  if (reviews.length) {
    const list = $("#reviews-list");
    reviews.forEach((r) => {
      const q = document.createElement("blockquote");
      q.className = "review";
      const p = document.createElement("p");
      p.textContent = "“" + r.text + "”";
      const f = document.createElement("footer");
      const who = document.createElement("strong");
      who.textContent = r.name;
      f.appendChild(who);
      const extra = [r.place, r.source ? "via " + r.source : ""].filter(Boolean).join(", ");
      if (extra) f.appendChild(document.createTextNode(", " + extra));
      q.append(p, f);
      list.appendChild(q);
    });
    if (reviews.length >= 3) list.classList.add("reviews--3");
    $("#reviews").hidden = false;
    $$("[data-reviews-link]").forEach((a) => { a.hidden = false; });
  }

  /* ---------- Gallery: show more + lightbox ---------- */
  const gallery = $("#gallery");
  const moreBtn = $("#gallery-more");
  moreBtn.addEventListener("click", () => {
    gallery.classList.add("is-open");
    moreBtn.setAttribute("aria-expanded", "true");
    moreBtn.hidden = true;
    const firstNew = $$(".gallery__item", gallery).find((li) =>
      li.classList.contains(window.innerWidth >= 1024 ? "gallery__item--more" : "gallery__item--more-m") ||
      li.classList.contains("gallery__item--more"));
    if (firstNew) $(".gallery__btn", firstNew).focus({ preventScroll: true });
  });

  const lb = $("#lightbox");
  const lbImg = $("#lightbox-img");
  const lbCap = $("#lightbox-cap");
  const shots = $$(".gallery__btn", gallery);
  let current = 0;
  let lastFocus = null;

  function showShot(i) {
    current = (i + shots.length) % shots.length;
    const btn = shots[current];
    const img = $("img", btn);
    lbImg.src = btn.dataset.full;
    lbImg.alt = img.alt;
    const cap = btn.parentElement.querySelector(".gallery__cap");
    lbCap.textContent = `${cap ? cap.textContent : ""}  (${current + 1} of ${shots.length})`;
  }
  function openLightbox(i) {
    lastFocus = document.activeElement;
    showShot(i);
    lb.hidden = false;
    document.body.classList.add("is-locked");
    $('[data-lb="close"]', lb).focus();
  }
  function closeLightbox() {
    lb.hidden = true;
    document.body.classList.remove("is-locked");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  shots.forEach((btn, i) => btn.addEventListener("click", () => openLightbox(i)));
  lb.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lb]");
    if (b) {
      if (b.dataset.lb === "close") closeLightbox();
      else showShot(current + (b.dataset.lb === "next" ? 1 : -1));
    } else if (e.target.classList.contains("lightbox__stage")) closeLightbox();
  });
  lb.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
    else if (e.key === "ArrowRight") showShot(current + 1);
    else if (e.key === "ArrowLeft") showShot(current - 1);
    else trapFocus(lb, e);
  });
  let touchX = 0, touchY = 0;
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showShot(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* ---------- FAQ accordion ---------- */
  $$(".faq__item button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      document.getElementById(btn.getAttribute("aria-controls")).hidden = open;
    });
  });

  /* ---------- Booking form ---------- */
  const form = $("#book-form");
  const done = $("#done");
  const field = (n) => form.elements[n];

  if (SQUARE_BOOKING_URL) {
    $("#square-btn").href = SQUARE_BOOKING_URL;
    $(".square").hidden = false;
  }

  // "Book this detail" links preselect the package
  function preselect(pkg) {
    const sel = field("package");
    if ([...sel.options].some((o) => o.value === pkg)) sel.value = pkg;
  }
  $$("[data-package]").forEach((a) => a.addEventListener("click", () => preselect(a.dataset.package)));
  const hashPkg = new URLSearchParams(location.hash.split("?")[1] || "").get("package");
  if (hashPkg) preselect(hashPkg);

  const today = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  field("date").min = todayIso;

  const val = (n) => field(n).value.trim();
  const phoneDigits = () => {
    let d = val("phone").replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return d;
  };
  const rules = {
    name: () => (val("name").length < 2 ? "Please tell me your name." : ""),
    phone: () => (phoneDigits().length !== 10 ? "Please enter a 10-digit phone number so I can text you back." : ""),
    vehicle: () => (val("vehicle").length < 3 ? "Please add the year, make and model, for example 2021 Ford F-150." : ""),
    date: () => (val("date") && val("date") < todayIso ? "Please pick today or a later date." : ""),
    address: () => (val("address").length < 3 ? "Please add your address or neighborhood." : "")
  };
  let submitted = false;
  function check(name) {
    const msg = rules[name]();
    const input = field(name);
    $("#e-" + name).textContent = msg;
    if (msg) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", "e-" + name);
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    return !msg;
  }
  form.addEventListener("input", (e) => { if (submitted && rules[e.target.name]) check(e.target.name); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitted = true;
    const ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) {
      const bad = $('[aria-invalid="true"]', form);
      if (bad) bad.focus();
      return;
    }
    const d = phoneDigits();
    let dateText = "Flexible";
    if (val("date")) {
      const [y, m, dd] = val("date").split("-").map(Number);
      dateText = new Date(y, m - 1, dd).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    }
    const lines = [
      "Hi Noah, I'd like to book a detail.",
      "",
      `Name: ${val("name")}`,
      `Phone: (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`,
      `Vehicle: ${val("vehicle")} (${val("type")})`,
      `Package: ${val("package")}`,
      `Preferred date: ${dateText}`,
      `Address: ${val("address")}`
    ];
    if (val("notes")) lines.push(`Notes: ${val("notes")}`);
    const href = smsHref(lines.join("\n"));

    $("#sms-again").href = href;
    form.hidden = true;
    done.hidden = false;
    done.focus();
    window.location.href = href;
  });

  $("#done-edit").addEventListener("click", () => {
    done.hidden = true;
    form.hidden = false;
    field("name").focus();
  });

  /* ---------- Mobile sticky bar: hide while the booking form is on screen ---------- */
  const bar = $("#stickybar");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      bar.classList.toggle("is-hidden", entries[0].isIntersecting);
    }, { threshold: 0.15 }).observe($("#book-card"));
  }
})();
