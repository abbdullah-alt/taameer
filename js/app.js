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
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
