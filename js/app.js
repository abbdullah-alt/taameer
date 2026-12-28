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

  // Studio Page Controller
  function initStudioPage() {
    if (!$("panel-renovate")) return;

    let renovateViewMode = "3d";
    let renovateIsAfter = true;
    let scratchViewMode = "3d";

    function switchStudioTab(mode) {
      const isRenovate = mode === "renovate";
      $("tab-renovate").classList.toggle("is-active", isRenovate);
      $("tab-renovate").setAttribute("aria-selected", String(isRenovate));
      $("tab-scratch").classList.toggle("is-active", !isRenovate);
      $("tab-scratch").setAttribute("aria-selected", String(!isRenovate));
      $("panel-renovate").classList.toggle("is-hidden", !isRenovate);
      $("panel-scratch").classList.toggle("is-hidden", isRenovate);
      if (window.Taameer3D) {
        if (isRenovate) window.Taameer3D.resizeRoom();
        else window.Taameer3D.resizeHouse();
      }
    }

    let sliderPercent = 55;

    function setBeforeAfterPosition(pct) {
      sliderPercent = Math.max(5, Math.min(95, Math.round(pct)));
      $("ba-after-layer").style.clipPath = `inset(0 0 0 ${sliderPercent}%)`;
      $("ba-divider").style.left = `${sliderPercent}%`;
      $("before-after-stage").setAttribute("aria-valuenow", String(sliderPercent));
    }

    function initInteractiveBeforeAfterDrag() {
      const stage = $("before-after-stage");
      let isDragging = false;

      function updateFromClientX(clientX) {
        const rect = stage.getBoundingClientRect();
        if (rect.width <= 0) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setBeforeAfterPosition(pct);
      }

      stage.addEventListener("pointerdown", (e) => {
        isDragging = true;
        stage.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      });

      stage.addEventListener("pointermove", (e) => {
        if (!isDragging) return;
        updateFromClientX(e.clientX);
      });

      stage.addEventListener("pointerup", (e) => {
        isDragging = false;
        if (stage.hasPointerCapture(e.pointerId)) {
          stage.releasePointerCapture(e.pointerId);
        }
      });

      stage.addEventListener("pointercancel", () => {
        isDragging = false;
      });

      stage.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setBeforeAfterPosition(sliderPercent - 5);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setBeforeAfterPosition(sliderPercent + 5);
        }
      });
    }

    function updateRenovateStudio() {
      const roomType = $("renovate-room-type").value;
      const styleKey = $("renovate-style").value;
      const lengthFt = $("room-length").value;
      const widthFt = $("room-width").value;
      const addonInputs = document.querySelectorAll(".renovate-addon:checked");
      const addons = [];
      for (let i = 0; i < addonInputs.length; i += 1) addons.push(addonInputs[i].value);

      currentRenovateEstimate = TaameerEstimator.calculateRenovation({
        roomType,
        styleKey,
        paletteKey: selectedRenovatePalette,
        lengthFt,
        widthFt,
        addons,
      });

      $("preview-style-badge").textContent = `${currentRenovateEstimate.styleLabel} · ${currentRenovateEstimate.palette.name}`;
      $("renovate-palette-name").textContent = currentRenovateEstimate.palette.name;

      if (uploadedPhotoDataUrl) {
        if ($("renovate-3d-wrap")) $("renovate-3d-wrap").classList.add("is-hidden");
        if ($("clear-room-photo-btn")) $("clear-room-photo-btn").classList.remove("is-hidden");
        $("before-after-stage").classList.remove("is-hidden");
        $("before-img").src = uploadedPhotoDataUrl;
        $("after-img").src = uploadedPhotoDataUrl;
        $("after-img").style.filter = currentRenovateEstimate.styleFilter;
        $("ba-style-overlay").style.background = currentRenovateEstimate.palette.overlay;
        $("ba-style-overlay").style.opacity = "0.38";
      } else {
        if ($("renovate-3d-wrap")) $("renovate-3d-wrap").classList.remove("is-hidden");
        if ($("clear-room-photo-btn")) $("clear-room-photo-btn").classList.add("is-hidden");
        $("before-after-stage").classList.add("is-hidden");
        const use3D = renovateViewMode === "3d" && Boolean(window.Taameer3D);
        if (use3D) {
          $("renovate-3d-canvas").classList.remove("is-hidden");
          if ($("renovate-fallback-img")) $("renovate-fallback-img").classList.add("is-hidden");
          if ($("renovate-3d-hint")) $("renovate-3d-hint").classList.remove("is-hidden");
          if ($("room-3d-walls-btn")) $("room-3d-walls-btn").classList.remove("is-hidden");
          window.Taameer3D.updateRoom(currentRenovateEstimate);
        } else if ($("renovate-fallback-img")) {
          $("renovate-3d-canvas").classList.add("is-hidden");
          $("renovate-fallback-img").classList.remove("is-hidden");
          if ($("renovate-3d-hint")) $("renovate-3d-hint").classList.add("is-hidden");
          if ($("room-3d-walls-btn")) $("room-3d-walls-btn").classList.add("is-hidden");
          $("renovate-fallback-img").src = TaameerRenderer.renderInterior({
            roomType,
            isAfter: renovateIsAfter,
            palette: currentRenovateEstimate.palette,
            styleKey,
            addons: currentRenovateEstimate.addons,
          });
        }
      }

      $("renovate-total-pkr").textContent = TaameerEstimator.formatPKR(currentRenovateEstimate.totalPkr);
      $("renovate-meta").textContent = `${currentRenovateEstimate.areaSqFt} sq. ft. (${currentRenovateEstimate.dimensions}) · Est. ${currentRenovateEstimate.durationText}`;
      $("renovate-boq-list").innerHTML = currentRenovateEstimate.items
        .map((item) => `<li><span>${escapeHtml(item.label)}</span><span>${TaameerEstimator.formatPKR(item.amount)}</span></li>`)
        .join("");
    }

    function populatePlotFloorLevels() {
      const plotSizeKey = $("plot-size").value;
      const levels = TaameerEstimator.getFloorLevelsForPlot(plotSizeKey);
      const select = $("plot-stories");
      const previous = select.value;
      select.innerHTML = levels
        .map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.label)}</option>`)
        .join("");
      if (levels.some((f) => f.id === previous)) {
        select.value = previous;
      } else if (levels.length > 1) {
        select.value = levels[1].id;
      }
      if ($("plot-floors-count")) {
        $("plot-floors-count").textContent = `(${levels.length} plans for ${plotSizeKey.replace("-", " ")})`;
      }
    }

    function renderPlotDesignCards(designs, activeId) {
      const container = $("plot-design-cards");
      if (!container) return;
      container.innerHTML = designs
        .map(
          (d) => `
          <button type="button" class="design-idea-card ${d.id === activeId ? "is-active" : ""}" data-design-id="${escapeHtml(d.id)}">
            <strong>${escapeHtml(d.label)}</strong>
            <span>${escapeHtml(d.tag || "Architectural Elevation")}</span>
          </button>`
        )
        .join("");
    }

    function populatePlotDesignDropdown() {
      const plotSizeKey = $("plot-size").value;
      const floorLevelId = $("plot-stories").value;
      const designs = TaameerEstimator.getDesignsForPlot(plotSizeKey, floorLevelId);
      const select = $("plot-style");
      const previous = select.value;
      select.innerHTML = designs
        .map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.label)}</option>`)
        .join("");
      if (designs.some((d) => d.id === previous)) select.value = previous;
      $("plot-designs-count").textContent = `(${designs.length} for this floor plan)`;
      renderPlotDesignCards(designs, select.value);
    }

    function updateScratchStudio() {
      const plotSizeKey = $("plot-size").value;
      const floorLevelId = $("plot-stories").value;
      const designId = $("plot-style").value;
      const tier = $("plot-tier").value;
      const includePool = Boolean($("plot-add-pool") && $("plot-add-pool").checked);

      currentScratchEstimate = TaameerEstimator.calculateFromScratch({
        plotSizeKey,
        floorLevelId,
        designId,
        tier,
        paletteKey: selectedScratchPalette,
        includePool,
      });

      $("scratch-style-badge").textContent = `${currentScratchEstimate.designLabel} · ${currentScratchEstimate.palette.name}`;
      $("scratch-palette-name").textContent = currentScratchEstimate.palette.name;
      const useHouse3D = scratchViewMode === "3d" && Boolean(window.Taameer3D);
      if (useHouse3D) {
        $("scratch-3d-canvas").classList.remove("is-hidden");
        if ($("scratch-fallback-img")) $("scratch-fallback-img").classList.add("is-hidden");
        if ($("scratch-3d-hint")) $("scratch-3d-hint").classList.remove("is-hidden");
        window.Taameer3D.updateHouse(currentScratchEstimate);
      } else if ($("scratch-fallback-img")) {
        $("scratch-3d-canvas").classList.add("is-hidden");
        $("scratch-fallback-img").classList.remove("is-hidden");
        if ($("scratch-3d-hint")) $("scratch-3d-hint").classList.add("is-hidden");
        $("scratch-fallback-img").src = TaameerRenderer.renderHouseElevation(currentScratchEstimate);
      }
      $("scratch-covered-area").textContent = `${currentScratchEstimate.coveredAreaSqFt.toLocaleString("en-PK")} sq. ft.`;
      $("scratch-timeline").textContent = currentScratchEstimate.durationText;
      if ($("scratch-rooms-layout")) {
        $("scratch-rooms-layout").textContent = currentScratchEstimate.roomsLayout;
      }
      $("scratch-total-pkr").textContent = TaameerEstimator.formatPKR(currentScratchEstimate.totalPkr);
      $("scratch-meta").textContent = `${currentScratchEstimate.tierLabel} · PKR ${currentScratchEstimate.ratePerSqFt.toLocaleString("en-PK")} / sq. ft.`;
      $("scratch-boq-list").innerHTML = currentScratchEstimate.items
        .map((item) => `<li><span>${escapeHtml(item.label)}</span><span>${TaameerEstimator.formatPKR(item.amount)}</span></li>`)
        .join("");

      renderPlotDesignCards(TaameerEstimator.getDesignsForPlot(plotSizeKey, floorLevelId), designId);
    }

    function selectRenovatePalette(key) {
      selectedRenovatePalette = key;
      renderPaletteSwatches("renovate-swatch-row", selectedRenovatePalette, selectRenovatePalette);
      updateRenovateStudio();
    }

    function selectScratchPalette(key) {
      selectedScratchPalette = key;
      renderPaletteSwatches("scratch-swatch-row", selectedScratchPalette, selectScratchPalette);
      updateScratchStudio();
    }

    $("tab-renovate").addEventListener("click", () => switchStudioTab("renovate"));
    $("tab-scratch").addEventListener("click", () => switchStudioTab("scratch"));
    initInteractiveBeforeAfterDrag();

    $("room-photo-input").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          uploadedPhotoDataUrl = reader.result;
          updateRenovateStudio();
        }
      };
      reader.readAsDataURL(file);
    });

    if ($("clear-room-photo-btn")) {
      $("clear-room-photo-btn").addEventListener("click", () => {
        uploadedPhotoDataUrl = null;
        $("room-photo-input").value = "";
        updateRenovateStudio();
      });
    }

    ["renovate-room-type", "renovate-style", "room-length", "room-width"].forEach((id) => {
      $(id).addEventListener("change", updateRenovateStudio);
      $(id).addEventListener("input", updateRenovateStudio);
    });
    ["room-length", "room-width"].forEach((id) => {
      $(id).addEventListener("blur", () => {
        const clamped = Math.max(6, Math.min(50, Number($(id).value) || 12));
        $(id).value = String(clamped);
        updateRenovateStudio();
      });
    });
    document.querySelectorAll(".renovate-addon").forEach((cb) => {
      cb.addEventListener("change", () => {
        const checkedCount = document.querySelectorAll(".renovate-addon:checked").length;
        const noteEl = $("boq-helper-note");
        if (checkedCount === 0) {
          cb.checked = true;
          if (noteEl) noteEl.textContent = "At least 1 work item must remain selected.";
        } else if (noteEl) {
          noteEl.textContent = "";
        }
        updateRenovateStudio();
      });
    });

    $("plot-size").addEventListener("change", () => {
      populatePlotFloorLevels();
      populatePlotDesignDropdown();
      updateScratchStudio();
    });
    $("plot-stories").addEventListener("change", () => {
      populatePlotDesignDropdown();
      updateScratchStudio();
    });
    ["plot-style", "plot-tier"].forEach((id) => {
      $(id).addEventListener("change", updateScratchStudio);
    });
    if ($("plot-add-pool")) {
      $("plot-add-pool").addEventListener("change", updateScratchStudio);
    }
    if ($("plot-design-cards")) {
      $("plot-design-cards").addEventListener("click", (e) => {
        const card = e.target.closest(".design-idea-card");
        if (!card) return;
        $("plot-style").value = card.dataset.designId;
        if (card.dataset.designId === "resort-villa" && $("plot-add-pool")) {
          $("plot-add-pool").checked = true;
        }
        updateScratchStudio();
      });
    }

    // Save draft scope & navigate to dedicated book.html page
    $("book-from-renovate-btn").addEventListener("click", () => {
      saveDraftScope(currentRenovateEstimate);
      window.location.href = "./book.html?mode=renovate";
    });
    $("book-from-scratch-btn").addEventListener("click", () => {
      saveDraftScope(currentScratchEstimate);
      window.location.href = "./book.html?mode=scratch";
    });

    function setRenovateViewMode(mode) {
      renovateViewMode = mode;
      if ($("room-view-3d-btn") && $("room-view-2d-btn")) {
        $("room-view-3d-btn").classList.toggle("is-active", mode === "3d");
        $("room-view-3d-btn").setAttribute("aria-pressed", String(mode === "3d"));
        $("room-view-2d-btn").classList.toggle("is-active", mode === "2d");
        $("room-view-2d-btn").setAttribute("aria-pressed", String(mode === "2d"));
      }
      if ($("room-3d-stops")) $("room-3d-stops").classList.toggle("is-hidden", mode === "2d");
      updateRenovateStudio();
    }

    function setScratchViewMode(mode) {
      scratchViewMode = mode;
      if ($("house-view-3d-btn") && $("house-view-2d-btn")) {
        $("house-view-3d-btn").classList.toggle("is-active", mode === "3d");
        $("house-view-3d-btn").setAttribute("aria-pressed", String(mode === "3d"));
        $("house-view-2d-btn").classList.toggle("is-active", mode === "2d");
        $("house-view-2d-btn").setAttribute("aria-pressed", String(mode === "2d"));
      }
      if ($("house-3d-stops")) $("house-3d-stops").classList.toggle("is-hidden", mode === "2d");
      updateScratchStudio();
    }

    if ($("room-view-3d-btn") && $("room-view-2d-btn")) {
      $("room-view-3d-btn").addEventListener("click", () => setRenovateViewMode("3d"));
      $("room-view-2d-btn").addEventListener("click", () => setRenovateViewMode("2d"));
    }

    if ($("house-view-3d-btn") && $("house-view-2d-btn")) {
      $("house-view-3d-btn").addEventListener("click", () => setScratchViewMode("3d"));
      $("house-view-2d-btn").addEventListener("click", () => setScratchViewMode("2d"));
    }

    // 3D Walk-In Camera Stop buttons (Room & House)
    document.querySelectorAll("[data-room-stop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (renovateViewMode !== "3d") setRenovateViewMode("3d");
        document.querySelectorAll("[data-room-stop]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        if (window.Taameer3D) window.Taameer3D.setRoomStop(btn.dataset.roomStop);
      });
    });

    if ($("room-3d-before-btn") && $("room-3d-after-btn")) {
      $("room-3d-before-btn").addEventListener("click", () => {
        renovateIsAfter = false;
        $("room-3d-before-btn").classList.add("is-active");
        $("room-3d-after-btn").classList.remove("is-active");
        if (renovateViewMode === "3d" && window.Taameer3D) {
          window.Taameer3D.setRoomBeforeAfter(false);
        } else {
          updateRenovateStudio();
        }
      });
      $("room-3d-after-btn").addEventListener("click", () => {
        renovateIsAfter = true;
        $("room-3d-after-btn").classList.add("is-active");
        $("room-3d-before-btn").classList.remove("is-active");
        if (renovateViewMode === "3d" && window.Taameer3D) {
          window.Taameer3D.setRoomBeforeAfter(true);
        } else {
          updateRenovateStudio();
        }
      });
    }

    if ($("room-3d-walls-btn")) {
      let wallsOn = true;
      $("room-3d-walls-btn").addEventListener("click", () => {
        wallsOn = !wallsOn;
        $("room-3d-walls-btn").classList.toggle("is-active", wallsOn);
        $("room-3d-walls-btn").setAttribute("aria-pressed", String(wallsOn));
        $("room-3d-walls-btn").textContent = wallsOn ? "Walls: On" : "Walls: Off";
        if (window.Taameer3D) window.Taameer3D.setRoomWallsVisible(wallsOn);
      });
    }

    document.querySelectorAll("[data-house-stop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (scratchViewMode !== "3d") setScratchViewMode("3d");
        document.querySelectorAll("[data-house-stop]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        if (window.Taameer3D) window.Taameer3D.setHouseStop(btn.dataset.houseStop);
      });
    });

    window.addEventListener("taameer-3d-ready", () => {
      if (currentRenovateEstimate) updateRenovateStudio();
      if (currentScratchEstimate) updateScratchStudio();
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "scratch") {
      switchStudioTab("scratch");
    }

    renderPaletteSwatches("renovate-swatch-row", selectedRenovatePalette, selectRenovatePalette);
    renderPaletteSwatches("scratch-swatch-row", selectedScratchPalette, selectScratchPalette);
    populatePlotFloorLevels();
    populatePlotDesignDropdown();
    setBeforeAfterPosition(55);
    updateRenovateStudio();
    updateScratchStudio();
  }

  // Contractors Directory Page Controller
  function initContractorsPage() {
    if (!$("contractors-grid")) return;

    function renderContractors() {
      const query = $("contractor-search").value.trim().toLowerCase();
      const city = $("contractor-city-filter").value;
      const mode = $("contractor-mode-filter").value;
      const specialty = $("contractor-specialty-filter").value;

      const filtered = contractors.filter((c) => {
        if (city !== "all" && c.city !== city) return false;
        if (mode !== "all" && !c.modes.includes(mode)) return false;
        if (specialty !== "all" && c.specialty !== specialty) return false;
        if (query) {
          const haystack = [c.name, c.lead, c.city, c.specialty, ...c.areas, ...c.tags].join(" ").toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      });

      $("contractor-results-count").textContent = `Showing ${filtered.length} of ${contractors.length} verified contractors`;
      const grid = $("contractors-grid");

      if (filtered.length === 0) {
        grid.innerHTML = `<div class="empty-state">No contractors matched your filters. Try clearing the search or choosing "All Cities".</div>`;
        return;
      }

      grid.innerHTML = filtered
        .map(
          (c) => `
        <article class="contractor-card">
          <div class="contractor-head">
            <div>
              <h3>${escapeHtml(c.name)}</h3>
              <p class="contractor-sub">${escapeHtml(c.lead)} · ${escapeHtml(c.city)}</p>
            </div>
            <span class="rating-badge">★ ${c.rating.toFixed(1)}</span>
          </div>
          <span class="pill pill-success">${escapeHtml(c.badge)}</span>
          <p class="contractor-bio">${escapeHtml(c.bio)}</p>
          <div class="contractor-stats">
            <div><strong>${c.completedJobs}</strong><span>Jobs Done</span></div>
            <div><strong>${c.onTimeRate}%</strong><span>On-Time</span></div>
            <div><strong>${c.experienceYears} yrs</strong><span>Experience</span></div>
          </div>
          <div class="tag-row">
            ${c.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <div class="contractor-footer">
            <div class="contractor-rate">
              <span>Site Visit: ${TaameerEstimator.formatPKR(c.visitFeePkr)}</span>
              <strong>${escapeHtml(c.rateLabel)}</strong>
            </div>
            <a href="./book.html?contractor=${encodeURIComponent(c.id)}" class="btn btn-primary btn-sm">
              Book Now
            </a>
          </div>
        </article>`
        )
        .join("");
    }

    $("contractor-search").addEventListener("input", renderContractors);
    $("contractor-city-filter").addEventListener("change", renderContractors);
    $("contractor-mode-filter").addEventListener("change", renderContractors);
    $("contractor-specialty-filter").addEventListener("change", renderContractors);
    renderContractors();
  }

  // Booking Page Controller
  function initBookingPage() {
    if (!$("booking-form")) return;

    function getContractorById(id) {
      for (let i = 0; i < contractors.length; i += 1) {
        if (contractors[i].id === id) return contractors[i];
      }
      return null;
    }

    function showFormAlert(message, type) {
      const box = $("form-alert");
      box.textContent = message;
      box.className = "alert " + (type === "error" ? "alert-error" : "alert-success");
    }

    function clearFormAlert() {
      const box = $("form-alert");
      box.textContent = "";
      box.className = "alert is-hidden";
    }

    function setFieldError(inputId, errorId, message) {
      const input = $(inputId);
      const err = $(errorId);
      if (message) {
        input.classList.add("is-invalid");
        err.textContent = message;
      } else {
        input.classList.remove("is-invalid");
        err.textContent = "";
      }
    }

    function clearAllFieldErrors() {
      [
        ["booking-mode", "err-booking-mode"],
        ["booking-contractor", "err-booking-contractor"],
        ["customer-name", "err-customer-name"],
        ["customer-phone", "err-customer-phone"],
        ["booking-city", "err-booking-city"],
        ["booking-address", "err-booking-address"],
        ["visit-date", "err-visit-date"],
        ["visit-slot", "err-visit-slot"],
      ].forEach(([i, e]) => setFieldError(i, e, ""));
    }

    function getDefaultScopeForMode(mode) {
      if (mode === "scratch") {
        return TaameerEstimator.calculateFromScratch({
          plotSizeKey: "5-marla",
          floorLevelId: "g1",
          designId: "modern-box",
          tier: "turnkey-a",
          paletteKey: "sandstone-walnut",
          includePool: false,
        });
      }
      return TaameerEstimator.calculateRenovation({
        roomType: "TV Lounge",
        styleKey: "walnut-wpc",
        paletteKey: "sandstone-walnut",
        lengthFt: 16,
        widthFt: 14,
        addons: ["paint", "wpc", "ceiling"],
      });
    }

    function populateContractorDropdown() {
      const select = $("booking-contractor");
      const mode = $("booking-mode").value;
      const previous = select.value;
      const eligible = contractors.filter((c) => c.modes.includes(mode));
      select.innerHTML = `<option value="">-- Choose a verified contractor --</option>`;
      for (let i = 0; i < eligible.length; i += 1) {
        const c = eligible[i];
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.name} (${c.city} · ${c.specialty})`;
        select.appendChild(opt);
      }
      if (previous && eligible.some((c) => c.id === previous)) {
        select.value = previous;
      }
    }

    function renderMatchedContractorsForJob() {
      const mode = $("booking-mode").value;
      const city = $("booking-city").value;
      const visitDate = $("visit-date").value;
      const visitSlot = $("visit-slot").value;
      const selectedId = $("booking-contractor").value;
      const editingId = $("editing-booking-id").value || null;

      const sameCityAndMode = contractors.filter((c) => c.modes.includes(mode) && c.city === city);
      const otherCitySameMode = contractors.filter((c) => c.modes.includes(mode) && c.city !== city);
      const matched = [...sameCityAndMode, ...otherCitySameMode].slice(0, 6);

      $("matched-contractors-count").textContent = `${matched.length} Verified Contractors Available`;
      $("matched-contractors-list").innerHTML = matched
        .map((c) => {
          const isBusy =
            visitDate && visitSlot
              ? TaameerStorage.hasSlotConflict(c.id, visitDate, visitSlot, editingId)
              : false;
          const slotText = isBusy
            ? "Booked at this slot"
            : visitDate && visitSlot
            ? "Slot Available"
            : `★ ${c.rating.toFixed(1)} · ${c.onTimeRate}% On-Time`;

          return `
            <button type="button" class="matched-option ${c.id === selectedId ? "is-selected" : ""}" data-contractor-id="${escapeHtml(c.id)}">
              <strong>${escapeHtml(c.name)}</strong>
              <span>${escapeHtml(c.city)} · Visit ${TaameerEstimator.formatPKR(c.visitFeePkr)}</span>
              <span class="matched-slot-pill ${isBusy ? "is-busy" : ""}">${escapeHtml(slotText)}</span>
            </button>`;
        })
        .join("");
    }

    function updateBookingSummary() {
      const mode = $("booking-mode").value;
      const contractor = getContractorById($("booking-contractor").value);
      const visitDate = $("visit-date").value;
      const visitSlot = $("visit-slot").value;
      const editingId = $("editing-booking-id").value || null;

      if (!activeBookingScope || activeBookingScope.mode !== mode) {
        activeBookingScope = getDefaultScopeForMode(mode);
      }

      $("summary-mode-pill").textContent = mode === "scratch" ? "Build from Scratch" : "Renovate / Decorate";
      $("summary-scope-text").textContent = activeBookingScope.scopeSummary;

      const projectPkr = activeBookingScope.totalPkr || 0;
      const visitFee = contractor ? contractor.visitFeePkr : 0;

      $("summary-contractor-text").textContent = contractor
        ? `${contractor.name} (${contractor.city})`
        : "Select a contractor to see visit fee";
      $("summary-project-pkr").textContent = TaameerEstimator.formatPKR(projectPkr);
      $("summary-visit-fee").textContent = TaameerEstimator.formatPKR(visitFee);
      $("summary-due-now").textContent = TaameerEstimator.formatPKR(visitFee);

      const statusEl = $("summary-slot-status");
      if (!contractor || !visitDate || !visitSlot) {
        statusEl.textContent = "Choose contractor, date & time slot";
        statusEl.className = "slot-ok";
      } else if (TaameerStorage.hasSlotConflict(contractor.id, visitDate, visitSlot, editingId)) {
        statusEl.textContent = "Conflict! This contractor is already booked at this slot.";
        statusEl.className = "slot-conflict";
      } else {
        statusEl.textContent = `Available — ${visitDate} (${visitSlot})`;
        statusEl.className = "slot-ok";
      }
    }

    function refreshAvailableSlots() {
      const contractorId = $("booking-contractor").value;
      const visitDate = $("visit-date").value;
      const editingId = $("editing-booking-id").value || null;
      const slotSelect = $("visit-slot");
      const previousSlot = slotSelect.value;

      const taken = TaameerStorage.getTakenSlots(contractorId, visitDate, editingId);
      slotSelect.innerHTML = `<option value="">-- Select time slot --</option>`;

      for (let i = 0; i < timeSlots.length; i += 1) {
        const slot = timeSlots[i];
        const isTaken = taken.has(slot);
        const opt = document.createElement("option");
        opt.value = slot;
        opt.textContent = isTaken ? `${slot} (Already Booked)` : `${slot} (Available)`;
        if (isTaken) opt.dataset.booked = "true";
        slotSelect.appendChild(opt);
      }

      if (previousSlot && timeSlots.includes(previousSlot)) slotSelect.value = previousSlot;
      renderMatchedContractorsForJob();
      updateBookingSummary();
    }

    function validateBookingForm() {
      clearAllFieldErrors();
      let isValid = true;
      const mode = $("booking-mode").value;
      const contractorId = $("booking-contractor").value;
      const contractor = getContractorById(contractorId);
      const customerName = $("customer-name").value.trim();
      const customerPhone = $("customer-phone").value.trim();
      const city = $("booking-city").value;
      const address = $("booking-address").value.trim();
      const visitDate = $("visit-date").value;
      const visitSlot = $("visit-slot").value;
      const editingId = $("editing-booking-id").value || null;

      if (!contractorId || !contractor) {
        setFieldError("booking-contractor", "err-booking-contractor", "Please select a verified contractor.");
        isValid = false;
      } else {
        if (!contractor.modes.includes(mode)) {
          setFieldError(
            "booking-contractor",
            "err-booking-contractor",
            `${contractor.name} does not offer ${mode === "scratch" ? "Build from Scratch" : "Room Makeover"}.`
          );
          isValid = false;
        }
        if (city && contractor.city !== city) {
          setFieldError(
            "booking-city",
            "err-booking-city",
            `${contractor.name} operates in ${contractor.city}. Please match the city or pick a ${city} contractor.`
          );
          isValid = false;
        }
      }
      if (customerName.length < 3) {
        setFieldError("customer-name", "err-customer-name", "Enter your full name (at least 3 characters).");
        isValid = false;
      }
      if (!/^(03\d{2}-?\d{7}|\+923\d{9})$/.test(customerPhone)) {
        setFieldError("customer-phone", "err-customer-phone", "Use a valid Pakistani mobile (e.g. 0300-1234567).");
        isValid = false;
      }
      if (!city) {
        setFieldError("booking-city", "err-booking-city", "Please choose a city.");
        isValid = false;
      }
      if (address.length < 5) {
        setFieldError("booking-address", "err-booking-address", "Enter your sector, society, or street address.");
        isValid = false;
      }
      const todayISO = TaameerStorage.toLocalDateISO(new Date());
      if (!visitDate) {
        setFieldError("visit-date", "err-visit-date", "Please select a site visit date.");
        isValid = false;
      } else if (visitDate < todayISO) {
        setFieldError("visit-date", "err-visit-date", "Visit date cannot be in the past.");
        isValid = false;
      }
      if (!visitSlot) {
        setFieldError("visit-slot", "err-visit-slot", "Please choose a time slot.");
        isValid = false;
      } else if (contractorId && visitDate && TaameerStorage.hasSlotConflict(contractorId, visitDate, visitSlot, editingId)) {
        setFieldError(
          "visit-slot",
          "err-visit-slot",
          "Double booking prevented: this contractor is already booked for that date & time slot."
        );
        showFormAlert("Slot Conflict Detected: Pick another available contractor above or choose a different slot.", "error");
        isValid = false;
      }
      return isValid;
    }

    function resetForm() {
      $("booking-form").reset();
      $("editing-booking-id").value = "";
      $("booking-form-heading").textContent = "Book a Contractor Site Visit & Lock Your Estimate";
      $("submit-booking-btn").textContent = "Confirm Booking & Save";
      $("cancel-edit-btn").classList.add("is-hidden");
      $("visit-date").value = TaameerStorage.getFutureDateISO(1);
      clearAllFieldErrors();
      refreshAvailableSlots();
    }

    $("booking-form").addEventListener("submit", (event) => {
      event.preventDefault();
      clearFormAlert();
      if (!validateBookingForm()) {
        if ($("form-alert").classList.contains("is-hidden")) {
          showFormAlert("Please fix the highlighted form errors before confirming your booking.", "error");
        }
        return;
      }

      const mode = $("booking-mode").value;
      const contractor = getContractorById($("booking-contractor").value);
      const editingId = $("editing-booking-id").value || null;
      const scope = activeBookingScope || getDefaultScopeForMode(mode);

      const payload = {
        mode,
        contractorId: contractor.id,
        contractorName: contractor.name,
        customerName: $("customer-name").value.trim(),
        customerPhone: $("customer-phone").value.trim(),
        city: $("booking-city").value,
        address: $("booking-address").value.trim(),
        visitDate: $("visit-date").value,
        visitSlot: $("visit-slot").value,
        scopeSummary: scope.scopeSummary,
        estimatedPkr: scope.totalPkr || 0,
        estimatedDurationDays:
          mode === "scratch"
            ? scope.tier === "grey"
              ? 150
              : scope.plotSizeKey === "1-kanal"
              ? 365
              : 240
            : scope.addons && scope.addons.length >= 4
            ? 14
            : 10,
        visitFeePkr: contractor.visitFeePkr,
        notes: $("project-notes").value.trim(),
      };

      if (editingId) {
        const updated = TaameerStorage.updateBooking(editingId, payload);
        resetForm();
        showFormAlert(`Booking ${updated.id} updated! Open "My Projects" to view your updated timeline.`, "success");
      } else {
        const created = TaameerStorage.addBooking(payload);
        resetForm();
        showFormAlert(
          `Booking ${created.id} confirmed with ${contractor.name} for ${created.visitDate} (${created.visitSlot}). Open "My Projects" to track milestones & payments.`,
          "success"
        );
      }
      syncGlobalCounters();
    });

    $("matched-contractors-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".matched-option");
      if (!btn) return;
      const contractor = getContractorById(btn.dataset.contractorId);
      if (!contractor) return;
      $("booking-contractor").value = contractor.id;
      $("booking-city").value = contractor.city;
      refreshAvailableSlots();
    });

    $("booking-mode").addEventListener("change", () => {
      activeBookingScope = getDefaultScopeForMode($("booking-mode").value);
      populateContractorDropdown();
      refreshAvailableSlots();
    });
    $("booking-city").addEventListener("change", renderMatchedContractorsForJob);
    $("booking-contractor").addEventListener("change", () => {
      const c = getContractorById($("booking-contractor").value);
      if (c) $("booking-city").value = c.city;
      refreshAvailableSlots();
    });
    $("visit-date").addEventListener("change", refreshAvailableSlots);
    $("visit-slot").addEventListener("change", () => {
      renderMatchedContractorsForJob();
      updateBookingSummary();
    });
    $("reset-booking-btn").addEventListener("click", () => {
      clearFormAlert();
      resetForm();
    });
    $("cancel-edit-btn").addEventListener("click", () => {
      clearFormAlert();
      resetForm();
    });

    // Hydrate from URL params or saved studio draft
    populateContractorDropdown();
    $("visit-date").min = TaameerStorage.toLocalDateISO(new Date());
    $("visit-date").value = TaameerStorage.getFutureDateISO(1);

    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    const preselectedContractor = params.get("contractor");
    const modeParam = params.get("mode");
    const savedDraft = loadDraftScope();

    if (editId) {
      const target = TaameerStorage.loadBookings().find((b) => b.id === editId);
      if (target) {
        $("editing-booking-id").value = target.id;
        $("booking-mode").value = target.mode;
        $("booking-contractor").value = target.contractorId;
        $("customer-name").value = target.customerName;
        $("customer-phone").value = target.customerPhone;
        $("booking-city").value = target.city;
        $("booking-address").value = target.address;
        $("visit-date").value = target.visitDate;
        $("project-notes").value = target.notes || "";
        activeBookingScope = {
          mode: target.mode,
          scopeSummary: target.scopeSummary,
          totalPkr: target.estimatedPkr,
        };
        $("booking-form-heading").textContent = `Update / Reschedule Booking ${target.id}`;
        $("submit-booking-btn").textContent = "Save Booking Changes";
        $("cancel-edit-btn").classList.remove("is-hidden");
        refreshAvailableSlots();
        $("visit-slot").value = target.visitSlot;
        updateBookingSummary();
        return;
      }
    }

    if (savedDraft) {
      activeBookingScope = savedDraft;
      $("booking-mode").value = modeParam || savedDraft.mode || "renovate";
    } else if (modeParam === "scratch" || modeParam === "renovate") {
      $("booking-mode").value = modeParam;
      activeBookingScope = getDefaultScopeForMode(modeParam);
    }

    if (preselectedContractor) {
      const c = getContractorById(preselectedContractor);
      if (c) {
        $("booking-contractor").value = c.id;
        $("booking-city").value = c.city;
        if (c.modes.length === 1) $("booking-mode").value = c.modes[0];
      }
    }

    refreshAvailableSlots();
  }

  // Bookings & Projects Dashboard Page Controller
  function initBookingsDashboardPage() {
    if (!$("bookings-list")) return;

    function getStatusPillClass(status) {
      switch (status) {
        case "Confirmed":
          return "pill-success";
        case "In Progress":
          return "pill-warning";
        case "Completed":
          return "pill-accent";
        case "Cancelled":
          return "pill-danger";
        default:
          return "pill-neutral";
      }
    }

    function renderBookingsDashboard() {
      const allBookings = TaameerStorage.loadBookings();
      let underwayCount = 0;
      let confirmedCount = 0;
      let completedCount = 0;
      let totalSubmittedPkr = 0;
      let totalRemainingPkr = 0;

      for (let i = 0; i < allBookings.length; i += 1) {
        const b = allBookings[i];
        const total = Number(b.estimatedPkr) || 0;
        const paid = Math.min(total, Number(b.paidPkr) || 0);
        const remaining = Math.max(0, total - paid);

        if (b.status === "In Progress") {
          underwayCount += 1;
          totalSubmittedPkr += paid;
          totalRemainingPkr += remaining;
        } else if (b.status === "Confirmed") {
          confirmedCount += 1;
          totalSubmittedPkr += paid;
          totalRemainingPkr += remaining;
        } else if (b.status === "Completed") {
          completedCount += 1;
          totalSubmittedPkr += paid;
          totalRemainingPkr += remaining;
        }
      }

      $("kpi-underway").textContent = String(underwayCount);
      $("kpi-confirmed").textContent = String(confirmedCount);
      $("kpi-completed").textContent = String(completedCount);
      $("kpi-submitted").textContent = TaameerEstimator.formatPKR(totalSubmittedPkr);
      $("kpi-remaining").textContent = TaameerEstimator.formatPKR(totalRemainingPkr);
      syncGlobalCounters();

      const query = $("booking-search").value.trim().toLowerCase();
      const modeFilter = $("booking-filter-mode").value;
      const statusFilter = $("booking-filter-status").value;

      const filtered = allBookings.filter((b) => {
        if (modeFilter !== "all" && b.mode !== modeFilter) return false;
        if (statusFilter !== "all" && b.status !== statusFilter) return false;
        if (query) {
          const text = [b.id, b.customerName, b.contractorName, b.city, b.address, b.scopeSummary].join(" ").toLowerCase();
          if (!text.includes(query)) return false;
        }
        return true;
      });

      const container = $("bookings-list");
      if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state">No projects match your search/filter. <a href="./book.html" class="text-link">Create a new booking →</a></div>`;
        return;
      }

      container.innerHTML = filtered
        .map((b) => {
          const doneCount = b.milestones.filter((m) => m.done).length;
          const pct = Math.round((doneCount / b.milestones.length) * 100);
          const isCancelled = b.status === "Cancelled";
          const isCompleted = b.status === "Completed";
          const isInspectionPhase = !isCancelled && !isCompleted && (b.status === "Confirmed" || doneCount === 0);
          const total = Number(b.estimatedPkr) || 0;
          const paid = Math.min(total, Number(b.paidPkr) || 0);
          const remaining = Math.max(0, total - paid);
          const paidPct = total > 0 ? Math.round((paid / total) * 100) : 0;
          const daysLeft = TaameerStorage.daysRemainingUntil(b.expectedFinishDate);
          const finishCountdown = isCancelled
            ? "Cancelled"
            : isCompleted
            ? "Finished"
            : daysLeft > 0
            ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
            : "Due today";
          const statusLabel =
            b.status === "In Progress"
              ? "Underway (In Progress)"
              : b.status === "Confirmed"
              ? "Inspection Phase"
              : b.status;

          const contractorInfo = contractors.find((c) => c.id === b.contractorId) || null;
          const contractorPanelHtml = contractorInfo
            ? `
            <div class="assigned-contractor-box" aria-label="Assigned contractor information">
              <div class="assigned-contractor-main">
                <small>Assigned Contractor &amp; Project Lead</small>
                <strong>${escapeHtml(contractorInfo.name)} — ${escapeHtml(contractorInfo.lead)}</strong>
                <span>${escapeHtml(contractorInfo.specialty)} · ${escapeHtml(contractorInfo.city)} (${escapeHtml(contractorInfo.areas.slice(0, 3).join(", "))})</span>
              </div>
              <div class="assigned-contractor-stats">
                <span class="pill pill-success">${escapeHtml(contractorInfo.badge)}</span>
                <span class="assigned-stat-pill">★ ${contractorInfo.rating.toFixed(1)}</span>
                <span class="assigned-stat-pill">${contractorInfo.onTimeRate}% On-Time</span>
                <span class="assigned-stat-pill">${contractorInfo.experienceYears} yrs exp · ${contractorInfo.completedJobs} jobs</span>
              </div>
            </div>`
            : "";

          return `
          <article class="booking-card ${isCancelled ? "is-cancelled" : ""}">
            <div class="booking-card-top">
              <div>
                <div class="booking-badges">
                  <span class="pill pill-neutral">${escapeHtml(b.id)}</span>
                  <span class="pill ${getStatusPillClass(b.status)}">${escapeHtml(statusLabel)}</span>
                  <span class="pill pill-accent">${b.mode === "scratch" ? "Build from Scratch" : "Decorate / Renovate"}</span>
                </div>
                <h3>${escapeHtml(b.contractorName)}</h3>
                <p class="contractor-sub">${escapeHtml(b.scopeSummary)}</p>
              </div>
              <div class="contractor-rate">
                <span>Expected Completion</span>
                <strong>${escapeHtml(b.expectedFinishDate)} (${escapeHtml(finishCountdown)})</strong>
              </div>
            </div>

            ${contractorPanelHtml}

            <div class="booking-meta-grid">
              <div><small>Customer</small><strong>${escapeHtml(b.customerName)}</strong></div>
              <div><small>Phone</small><strong>${escapeHtml(b.customerPhone)}</strong></div>
              <div><small>Location</small><strong>${escapeHtml(b.address)}, ${escapeHtml(b.city)}</strong></div>
              <div><small>Site Visit Slot</small><strong>${escapeHtml(b.visitDate)} · ${escapeHtml(b.visitSlot)}</strong></div>
            </div>

            <div class="payment-panel">
              <div class="payment-stats">
                <div>
                  <small>Total Project Budget</small>
                  <strong>${TaameerEstimator.formatPKR(total)}</strong>
                </div>
                <div>
                  <small>Submitted (Paid)</small>
                  <strong class="text-paid">${TaameerEstimator.formatPKR(paid)} (${paidPct}%)</strong>
                </div>
                <div>
                  <small>Remaining Balance</small>
                  <strong class="text-left">${TaameerEstimator.formatPKR(remaining)}</strong>
                </div>
                <div>
                  <small>Finish Date</small>
                  <strong>${escapeHtml(b.expectedFinishDate)}</strong>
                </div>
              </div>
              <div class="payment-bar">
                <div class="payment-fill" style="width: ${paidPct}%"></div>
              </div>
              ${
                !isCancelled && remaining > 0
                  ? `<div class="payment-inline-form">
                      <input type="number" min="1000" max="${remaining}" step="1000" placeholder="Add payment (PKR)" class="payment-amount-input" data-id="${escapeHtml(b.id)}" data-max="${remaining}" aria-label="Payment amount in PKR for ${escapeHtml(b.id)}" />
                      <button type="button" class="btn btn-secondary btn-sm submit-payment-btn" data-id="${escapeHtml(b.id)}">Submit Payment</button>
                      <span class="payment-hint">Max remaining: ${TaameerEstimator.formatPKR(remaining)}</span>
                      <span class="field-error payment-error" data-error-for="${escapeHtml(b.id)}"></span>
                    </div>`
                  : ""
              }
            </div>

            <div class="milestone-track">
              <div class="milestone-track-head">
                <span>Project Milestones (${doneCount}/${b.milestones.length} Completed)</span>
                <span>${pct}%</span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${pct}%"></div>
              </div>
              <div class="milestone-steps">
                ${b.milestones
                  .map((m) => `<span class="milestone-chip ${m.done ? "is-done" : ""}">${m.done ? "✓ " : ""}${escapeHtml(m.label)}</span>`)
                  .join("")}
              </div>
            </div>

            <div class="booking-card-actions">
              <span class="section-note">Visit Fee: <strong>${TaameerEstimator.formatPKR(b.visitFeePkr)}</strong>${b.notes ? " · Note: " + escapeHtml(b.notes) : ""}</span>
              <div class="booking-action-group">
                ${
                  !isCancelled && !isCompleted
                    ? `<button type="button" class="btn btn-primary btn-sm advance-milestone-btn" data-id="${escapeHtml(b.id)}">Advance Milestone</button>`
                    : ""
                }
                ${
                  !isCancelled && !isCompleted
                    ? `<a href="./book.html?edit=${encodeURIComponent(b.id)}" class="btn btn-secondary btn-sm">Edit / Reschedule</a>`
                    : ""
                }
                ${
                  isInspectionPhase
                    ? `<button type="button" class="btn btn-danger-outline cancel-booking-btn" data-id="${escapeHtml(b.id)}">Cancel Booking</button>`
                    : ""
                }
                ${
                  isCancelled || isCompleted
                    ? `<button type="button" class="btn btn-danger-outline remove-booking-btn" data-id="${escapeHtml(b.id)}">Remove</button>`
                    : ""
                }
              </div>
            </div>
          </article>`;
        })
        .join("");
    }

    $("booking-search").addEventListener("input", renderBookingsDashboard);
    $("booking-filter-mode").addEventListener("change", renderBookingsDashboard);
    $("booking-filter-status").addEventListener("change", renderBookingsDashboard);

    $("bookings-list").addEventListener("click", (e) => {
      const payBtn = e.target.closest(".submit-payment-btn");
      if (payBtn) {
        const id = payBtn.dataset.id;
        const input = document.querySelector(`.payment-amount-input[data-id="${id}"]`);
        const errEl = document.querySelector(`.payment-error[data-error-for="${id}"]`);
        const amount = input ? Number(input.value) : 0;
        const maxRemaining = input ? Number(input.dataset.max) : Infinity;

        if (!Number.isFinite(amount) || amount <= 0) {
          if (errEl) errEl.textContent = "Enter a valid positive PKR amount.";
          if (input) {
            input.classList.add("is-invalid");
            input.focus();
          }
          return;
        }
        if (amount > maxRemaining) {
          if (errEl) errEl.textContent = `Amount exceeds remaining balance (${TaameerEstimator.formatPKR(maxRemaining)}).`;
          if (input) {
            input.classList.add("is-invalid");
            input.focus();
          }
          return;
        }
        TaameerStorage.recordPayment(id, amount);
        renderBookingsDashboard();
        return;
      }

      const advBtn = e.target.closest(".advance-milestone-btn");
      if (advBtn) {
        TaameerStorage.advanceMilestone(advBtn.dataset.id);
        renderBookingsDashboard();
        return;
      }

      const cancelBtn = e.target.closest(".cancel-booking-btn");
      if (cancelBtn) {
        TaameerStorage.cancelBooking(cancelBtn.dataset.id);
        renderBookingsDashboard();
        return;
      }

      const removeBtn = e.target.closest(".remove-booking-btn");
      if (removeBtn) {
        TaameerStorage.deleteBooking(removeBtn.dataset.id);
        renderBookingsDashboard();
      }
    });

    renderBookingsDashboard();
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

    initStudioPage();
    initContractorsPage();
    initBookingPage();
    initBookingsDashboardPage();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
