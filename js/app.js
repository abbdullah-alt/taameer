/**
 * Taameer — Multi-Page Interactive Application Controller
 * Powers index.html, studio.html, contractors.html, book.html, and bookings.html
 * with shared JSON fetch, localStorage state, live SVG studio previews, and conflict-free booking.
 */

(function () {
  const DRAFT_SCOPE_KEY = "taameer_draft_scope_v1";

  let contractors = [];
  let timeSlots = [];
  let currentRenovateEstimate = null;
  let currentScratchEstimate = null;
  let activeBookingScope = null;
  let uploadedPhotoDataUrl = null;
  let selectedRenovatePalette = "sandstone-walnut";
  let selectedScratchPalette = "sandstone-walnut";

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function saveDraftScope(scopeObj) {
    try {
      localStorage.setItem(DRAFT_SCOPE_KEY, JSON.stringify(scopeObj));
    } catch (err) {
      console.error("Failed to save draft scope:", err);
    }
  }

  function loadDraftScope() {
    try {
      const raw = localStorage.getItem(DRAFT_SCOPE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  // Update shared header badge & home status counts across all pages
  function syncGlobalCounters() {
    const allBookings = TaameerStorage.loadBookings();
    let underway = 0;
    let confirmed = 0;
    for (let i = 0; i < allBookings.length; i += 1) {
      if (allBookings[i].status === "In Progress") underway += 1;
      else if (allBookings[i].status === "Confirmed") confirmed += 1;
    }
    const navBadge = $("nav-booking-count");
    if (navBadge) navBadge.textContent = String(underway + confirmed);

    const heroActive = $("hero-active-bookings");
    if (heroActive) {
      heroActive.textContent = `${underway} Underway · ${confirmed} Scheduled`;
    }
  }

  function renderPaletteSwatches(containerId, activeKey, onSelect) {
    const container = $(containerId);
    if (!container) return;
    const keys = Object.keys(TaameerEstimator.COLOR_PALETTES);
    container.innerHTML = keys
      .map((key) => {
        const pal = TaameerEstimator.COLOR_PALETTES[key];
        const active = key === activeKey ? "is-active" : "";
        return `
          <button type="button" class="swatch-btn ${active}" data-palette="${key}" role="radio" aria-checked="${key === activeKey}">
            <span class="swatch-dots">
              <span class="swatch-dot" style="background:${pal.wall}"></span>
              <span class="swatch-dot" style="background:${pal.accent}"></span>
              <span class="swatch-dot" style="background:${pal.wood}"></span>
            </span>
            <span>${escapeHtml(pal.name)}</span>
          </button>`;
      })
      .join("");

    container.querySelectorAll(".swatch-btn").forEach((btn) => {
      btn.addEventListener("click", () => onSelect(btn.dataset.palette));
    });
  }


  // Bootstrap all pages cleanly
  async function boot() {
    const navToggle = $("nav-toggle");
    if (navToggle && $("primary-nav")) {
      navToggle.addEventListener("click", () => {
        const expanded = $("primary-nav").classList.toggle("is-open");
        navToggle.setAttribute("aria-expanded", String(expanded));
      });
    }

    syncGlobalCounters();

    let dataLoaded = false;
    try {
      const response = await fetch("./data/contractors.json");
      if (response.ok) {
        const data = await response.json();
        contractors = Array.isArray(data.contractors) ? data.contractors : [];
        timeSlots = Array.isArray(data.timeSlots) ? data.timeSlots : [];
        dataLoaded = true;
      }
    } catch (err) {
      console.error("Failed to fetch contractors.json:", err);
    }

    if (!dataLoaded) {
      const notice =
        "Could not load contractors.json. If you opened this file directly via file://, start VS Code Live Server or run npx serve . to enable JSON loading.";
      if ($("contractors-grid")) {
        $("contractors-grid").innerHTML = `<div class="empty-state">${notice}</div>`;
      }
      if ($("form-alert")) {
        $("form-alert").textContent = notice;
        $("form-alert").className = "alert alert-error";
      }
    }

    if ($("metric-contractors")) {
      $("metric-contractors").textContent = String(contractors.length);
    }

  }

  document.addEventListener("DOMContentLoaded", boot);
})();
