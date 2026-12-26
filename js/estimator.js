/**
 * Taameer — Pakistani PKR Cost, Plot-Tiered Floor Levels & Architectural Designs Estimator
 */

const TaameerEstimator = (function () {
  const COLOR_PALETTES = {
    "sandstone-walnut": {
      name: "Sandstone & Walnut",
      wall: "#f5efe6",
      accent: "#a34824",
      trim: "#3d2b1f",
      wood: "#7c4a2d",
      floor: "#cbb79d",
      furniture: "#5c493b",
      overlay: "linear-gradient(135deg, rgba(163, 72, 36, 0.28), rgba(124, 74, 45, 0.22))",
    },
    "ivory-charcoal": {
      name: "Ivory & Charcoal",
      wall: "#f7f6f2",
      accent: "#292524",
      trim: "#c29b59",
      wood: "#44403c",
      floor: "#d6d3cd",
      furniture: "#3f3b38",
      overlay: "linear-gradient(135deg, rgba(41, 37, 36, 0.24), rgba(194, 155, 89, 0.22))",
    },
    "sage-oak": {
      name: "Sage & Warm Oak",
      wall: "#eef3ed",
      accent: "#4a6754",
      trim: "#34473b",
      wood: "#9a6b42",
      floor: "#d2c2ab",
      furniture: "#4f5d52",
      overlay: "linear-gradient(135deg, rgba(74, 103, 84, 0.28), rgba(154, 107, 66, 0.2))",
    },
    "pearl-slate": {
      name: "Pearl & Slate Blue",
      wall: "#f1f5f9",
      accent: "#334155",
      trim: "#1e293b",
      wood: "#a3754a",
      floor: "#cbd5e1",
      furniture: "#475569",
      overlay: "linear-gradient(135deg, rgba(51, 65, 85, 0.28), rgba(163, 117, 74, 0.2))",
    },
    "cream-terracotta": {
      name: "Cream & Terracotta",
      wall: "#fdf6ec",
      accent: "#b45309",
      trim: "#44403c",
      wood: "#8a4b24",
      floor: "#dcc6a8",
      furniture: "#6b4f3b",
      overlay: "linear-gradient(135deg, rgba(180, 83, 9, 0.3), rgba(217, 119, 6, 0.18))",
    },
    "graphite-brass": {
      name: "Graphite & Brass",
      wall: "#e8e6e1",
      accent: "#1c1917",
      trim: "#b8860b",
      wood: "#524943",
      floor: "#bfb8ae",
      furniture: "#2e2a27",
      overlay: "linear-gradient(135deg, rgba(28, 25, 23, 0.3), rgba(184, 134, 11, 0.25))",
    },
  };

  const STYLE_CONFIG = {
    "walnut-wpc": {
      label: "Warm Walnut & WPC Louvers",
      multiplier: 1.15,
      filter: "contrast(1.08) saturate(1.22) sepia(0.14) brightness(1.03)",
    },
    minimalist: {
      label: "Modern Pakistani Minimalist",
      multiplier: 1.0,
      filter: "contrast(1.06) saturate(0.9) brightness(1.08)",
    },
    "marble-brass": {
      label: "Contemporary Marble & Brass",
      multiplier: 1.3,
      filter: "contrast(1.12) saturate(1.12) brightness(1.05)",
    },
    "terracotta-warm": {
      label: "Sandstone & Warm Plaster",
      multiplier: 1.1,
      filter: "contrast(1.06) saturate(1.18) sepia(0.2) brightness(1.02)",
    },
  };

  const RENOVATE_ADDONS = {
    paint: { label: "Premium Emulsion Paint & Wall Prep", ratePerSqFt: 165 },
    wpc: { label: "WPC Louvers & Feature Media Wall", ratePerSqFt: 320 },
    ceiling: { label: "Gypsum False Ceiling + Warm LED Profiles", ratePerSqFt: 245 },
    flooring: { label: "Porcelain / Wooden Vinyl Flooring", ratePerSqFt: 390 },
    woodwork: { label: "Custom UV Cabinets / Wardrobe Refresh", ratePerSqFt: 460 },
  };

  const PLOT_BASE_SQFT = {
    "3-marla": { label: "3 Marla", plotSqFt: 675 },
    "5-marla": { label: "5 Marla", plotSqFt: 1125 },
    "7-marla": { label: "7 Marla", plotSqFt: 1575 },
    "10-marla": { label: "10 Marla", plotSqFt: 2250 },
    "1-kanal": { label: "1 Kanal", plotSqFt: 4500 },
  };

  // Floor level configurations tailored to real Pakistani plot bylaws (CDA / LDA / DHA)
  const FLOOR_LEVELS_BY_PLOT = {
    "3-marla": [
      { id: "g", label: "Ground Floor Only", aboveGround: 1, basement: false, barsati: false, factor: 0.92, rooms: "Ground: Car Porch, TV Lounge, Kitchen, 1 Bedroom + Bath" },
      { id: "g1", label: "Ground + 1st Floor", aboveGround: 2, basement: false, barsati: false, factor: 1.78, rooms: "Ground: Porch, Lounge, Kitchen, 1 Bed · 1st: 2 Master Beds, Terrace" },
      { id: "g1b", label: "Ground + 1st + Barsati (Roof Room)", aboveGround: 2, basement: false, barsati: true, factor: 2.05, rooms: "Ground: 1 Bed + Lounge · 1st: 2 Beds · Roof: Servant Room + Laundry" },
    ],
    "5-marla": [
      { id: "g", label: "Ground Floor Only", aboveGround: 1, basement: false, barsati: false, factor: 0.9, rooms: "Ground: Car Porch, Drawing Room, Lounge, Kitchen, 2 Bedrooms" },
      { id: "g1", label: "Ground + 1st Floor (Standard)", aboveGround: 2, basement: false, barsati: false, factor: 1.76, rooms: "Ground: Porch, Drawing, Lounge, Kitchen, 1 Bed · 1st: 3 Beds, Terrace" },
      { id: "g1b", label: "Ground + 1st + Barsati", aboveGround: 2, basement: false, barsati: true, factor: 2.02, rooms: "Ground: 1 Bed + Drawing · 1st: 3 Beds · Roof: Mumty, Store, Terrace" },
      { id: "bg1", label: "Basement + Ground + 1st Floor", aboveGround: 2, basement: true, barsati: false, factor: 2.48, rooms: "Basement: Cinema/Hall + Store · Ground: 1 Bed + Lounge · 1st: 3 Beds" },
    ],
    "7-marla": [
      { id: "g1", label: "Ground + 1st Floor", aboveGround: 2, basement: false, barsati: false, factor: 1.72, rooms: "Ground: 2-Car Porch, Drawing, Lounge, 2 Beds · 1st: 3 Beds, Study" },
      { id: "g1b", label: "Ground + 1st + Barsati", aboveGround: 2, basement: false, barsati: true, factor: 1.98, rooms: "Ground: 2 Beds · 1st: 3 Beds + Lounge · Roof: Servant Quarter + BBQ" },
      { id: "bg1", label: "Basement + Ground + 1st", aboveGround: 2, basement: true, barsati: false, factor: 2.42, rooms: "Basement: Gym + Lounge · Ground: 2 Beds · 1st: 3 Master Beds" },
      { id: "bg12", label: "Basement + Ground + 1st + 2nd", aboveGround: 3, basement: true, barsati: false, factor: 3.05, rooms: "Basement: Hall · Ground: 2 Beds · 1st: 3 Beds · 2nd: 2 Beds + Terrace" },
    ],
    "10-marla": [
      { id: "g1", label: "Ground + 1st Floor Villa", aboveGround: 2, basement: false, barsati: false, factor: 1.65, rooms: "Ground: 2-Car Porch, Drawing/Dining, 2 Beds · 1st: 3 Master Beds, Lounge" },
      { id: "bg1", label: "Basement + Ground + 1st Villa", aboveGround: 2, basement: true, barsati: false, factor: 2.35, rooms: "Basement: Home Theater + Gym · Ground: 2 Beds · 1st: 3 Master Beds" },
      { id: "g12", label: "Ground + 1st + 2nd (3-Story)", aboveGround: 3, basement: false, barsati: false, factor: 2.38, rooms: "Ground: 2 Beds · 1st: 3 Beds · 2nd: 2 Guest Suites + Roof Lounge" },
      { id: "bg1b", label: "Basement + Ground + 1st + Roof Pavilion", aboveGround: 2, basement: true, barsati: true, factor: 2.62, rooms: "Basement: Theater · Ground: 2 Beds · 1st: 3 Beds · Roof: Pergola + Servant" },
    ],
    "1-kanal": [
      { id: "g", label: "Single-Level Luxury Bungalow", aboveGround: 1, basement: false, barsati: false, factor: 0.82, rooms: "Ground: Front Lawn, 4-Car Porch, Formal Drawing/Dining, 4 Master Suites" },
      { id: "g1", label: "Ground + 1st Grand Villa", aboveGround: 2, basement: false, barsati: false, factor: 1.55, rooms: "Ground: Lawn, 2 Suites, Double-Height Lounge · 1st: 4 Master Suites" },
      { id: "bg1", label: "Basement + Ground + 1st Estate", aboveGround: 2, basement: true, barsati: false, factor: 2.22, rooms: "Basement: Cinema, Gym, Indoor Pool · Ground: 2 Suites · 1st: 4 Suites" },
      { id: "bg1b", label: "Basement + Ground + 1st + Rooftop Pavilion", aboveGround: 2, basement: true, barsati: true, factor: 2.48, rooms: "Basement: Entertainment · Ground: 2 Suites · 1st: 4 Suites · Roof: Pavilion" },
    ],
  };

  // Larger plot sizes unlock progressively more architectural designs
  const PLOT_DESIGNS_BY_SIZE = {
    "3-marla": [
      { id: "modern-box", label: "Urban Minimalist Box", tag: "Clean vertical facade", multiplier: 1.0 },
      { id: "brick-loft", label: "Brick & Terracotta Loft", tag: "Warm exposed texture", multiplier: 1.04 },
      { id: "walnut-louvers", label: "Compact Walnut Louver", tag: "Wood slats + LED", multiplier: 1.05 },
    ],
    "5-marla": [
      { id: "modern-box", label: "Modern Double-Cantilever", tag: "Asymmetric floating slabs", multiplier: 1.0 },
      { id: "spanish-arch", label: "Classic Spanish Villa", tag: "Arched portico & clay tiles", multiplier: 1.07 },
      { id: "walnut-louvers", label: "Stepped Walnut Twin-Wing", tag: "Timber fins & glass", multiplier: 1.05 },
      { id: "corner-glass", label: "Stepped Terrace & Glass", tag: "Recessed open sun-terrace", multiplier: 1.07 },
      { id: "brick-loft", label: "Brick & Steel Loft", tag: "Stepped industrial parapet", multiplier: 1.06 },
    ],
    "7-marla": [
      { id: "modern-box", label: "Modern Double-Cantilever", tag: "Asymmetric overhang slab", multiplier: 1.0 },
      { id: "spanish-arch", label: "Classic Spanish Villa", tag: "Arched portico & clay tiles", multiplier: 1.07 },
      { id: "walnut-louvers", label: "Stepped Walnut Twin-Wing", tag: "Twin-volume timber facade", multiplier: 1.05 },
      { id: "corner-glass", label: "Stepped Terrace & Glass", tag: "Recessed open sun-terrace", multiplier: 1.08 },
      { id: "brick-loft", label: "Brick & Steel Loft", tag: "Stepped industrial parapet", multiplier: 1.07 },
      { id: "glass-atrium", label: "Twin-Wing Glass Atrium", tag: "Central full-height atrium", multiplier: 1.12 },
    ],
    "10-marla": [
      { id: "modern-box", label: "Modern Double-Cantilever", tag: "Asymmetric floating volume", multiplier: 1.0 },
      { id: "spanish-arch", label: "Grand Spanish Villa", tag: "Columns, portico & clay tiles", multiplier: 1.08 },
      { id: "walnut-louvers", label: "Stepped Walnut Twin-Wing", tag: "Offset timber & glass wings", multiplier: 1.06 },
      { id: "corner-glass", label: "Stepped Terrace Villa", tag: "Wrap-around open terrace", multiplier: 1.09 },
      { id: "glass-atrium", label: "Twin-Wing Glass Atrium", tag: "Central full-height atrium", multiplier: 1.14 },
      { id: "mediterranean-travertine", label: "Colonnaded Travertine Mansion", tag: "Grand pillars & wide portico", multiplier: 1.15 },
    ],
    "1-kanal": [
      { id: "modern-box", label: "Signature Cantilever Pavilion", tag: "Dramatic cantilevered wing", multiplier: 1.04 },
      { id: "spanish-arch", label: "Grand Spanish Estate", tag: "Double portico & balustrade", multiplier: 1.1 },
      { id: "walnut-louvers", label: "Stepped Walnut Twin-Wing", tag: "Split-height timber estate", multiplier: 1.08 },
      { id: "corner-glass", label: "Stepped Terrace Estate", tag: "Tiered open-air terraces", multiplier: 1.1 },
      { id: "glass-atrium", label: "Twin-Wing Glass Atrium", tag: "Soaring central glass bridge", multiplier: 1.16 },
      { id: "mediterranean-travertine", label: "Colonnaded Travertine Mansion", tag: "Classical stone colonnade", multiplier: 1.18 },
      { id: "resort-villa", label: "Resort Cabana & Pool Villa", tag: "Wide pavilion + shaded deck", multiplier: 1.24 },
    ],
  };

  // Designs dynamically adapt to BOTH Plot Size AND selected Floor Level!
  function getDesignsForPlot(plotSizeKey, floorLevelId) {
    const baseDesigns = PLOT_DESIGNS_BY_SIZE[plotSizeKey] || PLOT_DESIGNS_BY_SIZE["5-marla"];
    const levels = getFloorLevelsForPlot(plotSizeKey);
    const floorPlan = levels.find((f) => f.id === floorLevelId) || levels[Math.min(1, levels.length - 1)];

    // Map each base design to a floor-level-tailored variant + add floor-specific signature designs
    if (floorPlan.aboveGround === 1 && !floorPlan.basement) {
      // Single-story bungalow designs
      const bungalowList = [
        { id: "modern-box", label: "Horizontal Courtyard Bungalow", tag: "Wide single-level slab", multiplier: 1.0 },
        { id: "spanish-arch", label: "Spanish Courtyard Bungalow", tag: "Hipped clay tiles & arched veranda", multiplier: 1.06 },
        { id: "walnut-louvers", label: "Timber Veranda Bungalow", tag: "Warm wood slats & deck", multiplier: 1.04 },
        { id: "brick-loft", label: "Terracotta Loft Bungalow", tag: "Exposed masonry & steel", multiplier: 1.05 },
      ];
      if (plotSizeKey === "1-kanal" || plotSizeKey === "10-marla") {
        bungalowList.push({ id: "resort-villa", label: "Poolside Lawn Bungalow", tag: "Single-level resort deck", multiplier: 1.18 });
      }
      return bungalowList;
    }

    if (floorPlan.aboveGround >= 3) {
      // 3-Story vertical designs
      const towerList = [
        { id: "modern-box", label: "Triple-Tier Cantilever", tag: "3 staggered floating slabs", multiplier: 1.03 },
        { id: "spanish-arch", label: "3-Level Spanish Mansion", tag: "Tiered balconies & balustrade roof", multiplier: 1.08 },
        { id: "walnut-louvers", label: "Stepped Twin-Tower Timber", tag: "Asymmetric vertical wings", multiplier: 1.06 },
        { id: "brick-loft", label: "3-Story Brick & Steel Loft", tag: "Industrial masonry tower", multiplier: 1.07 },
        { id: "glass-atrium", label: "Triple-Height Glass Atrium", tag: "Split wings + glass core", multiplier: 1.14 },
        { id: "corner-glass", label: "3-Story Stepped Terrace", tag: "Set-back sky terraces", multiplier: 1.1 },
      ];
      return towerList.slice(0, Math.min(towerList.length, baseDesigns.length));
    }

    if (floorPlan.hasBarsati || floorPlan.barsati) {
      // Rooftop Barsati / Sky Pavilion designs
      return baseDesigns.map((d) => {
        if (d.id === "modern-box") return { ...d, label: "Sky-Terrace Cantilever Modern", tag: "Cantilever + rooftop lounge" };
        if (d.id === "spanish-arch") return { ...d, label: "Spanish Villa + Rooftop Cupola", tag: "Arched roof pavilion & tile cap" };
        if (d.id === "walnut-louvers") return { ...d, label: "Twin-Wing Walnut + Sky Deck", tag: "Timber wing + roof deck" };
        if (d.id === "corner-glass") return { ...d, label: "Stepped Terrace + Roof Suite", tag: "Multi-level open terraces" };
        if (d.id === "brick-loft") return { ...d, label: "Loft + Rooftop Studio", tag: "Industrial roof room" };
        return { ...d, label: d.label + " + Roof Suite", tag: "Includes rooftop pavilion" };
      });
    }

    if (floorPlan.basement) {
      // Basement / Split-Level designs
      return baseDesigns.map((d) => {
        if (d.id === "modern-box") return { ...d, label: "Sunken Courtyard Modern", tag: "Basement light-well + plinth" };
        if (d.id === "spanish-arch") return { ...d, label: "Elevated Spanish Plinth Villa", tag: "Grand portico & lower level" };
        if (d.id === "walnut-louvers") return { ...d, label: "Split-Level Walnut & Glass", tag: "Elevated terrace + basement" };
        if (d.id === "brick-loft") return { ...d, label: "Split-Level Brick Loft", tag: "Lower studio + brick upper" };
        if (d.id === "glass-atrium") return { ...d, label: "Atrium + Basement Cinema Villa", tag: "Full entertainment lower level" };
        if (d.id === "resort-villa") return { ...d, label: "Estate Pool + Basement Club", tag: "Resort lawn + lower lounge" };
        return { ...d, label: d.label + " (Split-Level)", tag: "Waterproofed RCC basement" };
      });
    }

    return baseDesigns;
  }

  function getFloorLevelsForPlot(plotSizeKey) {
    return FLOOR_LEVELS_BY_PLOT[plotSizeKey] || FLOOR_LEVELS_BY_PLOT["5-marla"];
  }

  function formatPKR(amount) {
    const rounded = Math.round(amount);
    if (rounded >= 10000000) return "PKR " + (rounded / 10000000).toFixed(2) + " Crore";
    if (rounded >= 100000) return "PKR " + (rounded / 100000).toFixed(2) + " Lac";
    return "PKR " + rounded.toLocaleString("en-PK");
  }

  function calculateRenovation({ roomType, styleKey, paletteKey, lengthFt, widthFt, addons }) {
    const safeLength = Math.max(6, Math.min(50, Number(lengthFt) || 12));
    const safeWidth = Math.max(6, Math.min(50, Number(widthFt) || 12));
    const areaSqFt = safeLength * safeWidth;
    const style = STYLE_CONFIG[styleKey] || STYLE_CONFIG["walnut-wpc"];
    const palette = COLOR_PALETTES[paletteKey] || COLOR_PALETTES["sandstone-walnut"];

    const selectedAddons = Array.isArray(addons) && addons.length > 0 ? addons : ["paint"];
    const items = [];
    let subtotal = 0;

    for (let i = 0; i < selectedAddons.length; i += 1) {
      const addon = RENOVATE_ADDONS[selectedAddons[i]];
      if (!addon) continue;
      const lineCost = Math.round(areaSqFt * addon.ratePerSqFt * style.multiplier);
      subtotal += lineCost;
      items.push({ label: addon.label, amount: lineCost });
    }

    const finishingCost = Math.round(subtotal * 0.08);
    items.push({ label: "Site Prep, Protection & Electrical Finish", amount: finishingCost });
    const totalPkr = subtotal + finishingCost;

    let durationText = "4–6 days";
    if (selectedAddons.length >= 4 || areaSqFt > 350) durationText = "10–14 days";
    else if (selectedAddons.length >= 2) durationText = "6–10 days";

    return {
      mode: "renovate",
      roomType,
      styleKey,
      styleLabel: style.label,
      styleFilter: style.filter,
      paletteKey: paletteKey || "sandstone-walnut",
      palette,
      addons: selectedAddons,
      areaSqFt,
      dimensions: `${safeLength} × ${safeWidth} ft`,
      durationText,
      items,
      totalPkr,
      scopeSummary: `${roomType} Makeover · ${style.label} · ${palette.name} (${safeLength}×${safeWidth} ft, ${selectedAddons.length} items)`,
    };
  }

  const POOL_COST_BY_PLOT = {
    "3-marla": 1400000,
    "5-marla": 1800000,
    "7-marla": 2200000,
    "10-marla": 2800000,
    "1-kanal": 3800000,
  };

  function calculateFromScratch({ plotSizeKey, floorLevelId, designId, tier, paletteKey, includePool }) {
    const plotInfo = PLOT_BASE_SQFT[plotSizeKey] || PLOT_BASE_SQFT["5-marla"];
    const floorLevels = getFloorLevelsForPlot(plotSizeKey);
    const floorPlan = floorLevels.find((f) => f.id === floorLevelId) || floorLevels[Math.min(1, floorLevels.length - 1)];
    const designs = getDesignsForPlot(plotSizeKey, floorPlan.id);
    const design = designs.find((d) => d.id === designId) || designs[0];
    const palette = COLOR_PALETTES[paletteKey] || COLOR_PALETTES["sandstone-walnut"];

    const coveredAreaSqFt = Math.round(plotInfo.plotSqFt * floorPlan.factor);

    let baseRatePerSqFt = 5400;
    let tierLabel = "A-Category Turnkey";
    let durationText = "7–9 Months";

    switch (tier) {
      case "grey":
        baseRatePerSqFt = 2750;
        tierLabel = "Grey Structure Only";
        durationText = floorPlan.basement ? "5–6 Months" : "4–5 Months";
        break;
      case "turnkey-luxury":
        baseRatePerSqFt = 6850;
        tierLabel = "A+ Luxury Turnkey";
        durationText = floorPlan.basement ? "11–14 Months" : "9–12 Months";
        break;
      default:
        baseRatePerSqFt = 5400;
        tierLabel = "A-Category Turnkey";
        durationText = floorPlan.basement ? "9–11 Months" : "7–9 Months";
        break;
    }

    if (plotSizeKey === "1-kanal") {
      durationText = tier === "grey" ? "6–8 Months" : "12–15 Months";
    }

    const ratePerSqFt = Math.round(baseRatePerSqFt * design.multiplier);
    const baseHousePkr = coveredAreaSqFt * ratePerSqFt;
    const hasPool = Boolean(includePool);
    const poolCost = hasPool ? POOL_COST_BY_PLOT[plotSizeKey] || 2000000 : 0;
    const totalPkr = baseHousePkr + poolCost;
    const items = [];

    if (tier === "grey") {
      items.push({ label: "Excavation, Foundation & Waterproofed DPC", amount: Math.round(baseHousePkr * 0.24) });
      items.push({ label: "Bricks, Cement, Sand & Grade-60 Steel", amount: Math.round(baseHousePkr * 0.54) });
      items.push({ label: "Plaster, Plumbing Piping & Electrical Conduits", amount: Math.round(baseHousePkr * 0.22) });
    } else {
      items.push({ label: "Grey Structure (Foundation, Masonry & Steel)", amount: Math.round(baseHousePkr * 0.48) });
      items.push({ label: "Plumbing, Sanitary & Electrical Wiring (MEP)", amount: Math.round(baseHousePkr * 0.16) });
      items.push({ label: "Tiles, Marble, Doors & Kitchen Woodwork", amount: Math.round(baseHousePkr * 0.24) });
      items.push({ label: "Paint, False Ceiling, Glass & Final Handover", amount: Math.round(baseHousePkr * 0.12) });
    }

    if (hasPool) {
      items.push({ label: "Swimming Pool, Filtration Plant & Decking", amount: poolCost });
    }

    return {
      mode: "scratch",
      plotSizeKey,
      plotLabel: plotInfo.label,
      floorLevelId: floorPlan.id,
      floorPlanLabel: floorPlan.label,
      aboveGroundFloors: floorPlan.aboveGround,
      hasBasement: floorPlan.basement,
      hasBarsati: floorPlan.barsati,
      includePool: hasPool,
      roomsLayout: floorPlan.rooms + (hasPool ? " · Exterior: Swimming Pool & Deck" : ""),
      designId: design.id,
      designLabel: design.label,
      availableDesignCount: designs.length,
      tier,
      tierLabel,
      paletteKey: paletteKey || "sandstone-walnut",
      palette,
      coveredAreaSqFt,
      ratePerSqFt,
      durationText,
      items,
      totalPkr,
      scopeSummary: `${plotInfo.label} (${floorPlan.label}) · ${design.label}${hasPool ? " + Swimming Pool" : ""} · ${palette.name} (${tierLabel}, ${coveredAreaSqFt.toLocaleString("en-PK")} sq. ft.)`,
    };
  }

  return {
    COLOR_PALETTES,
    STYLE_CONFIG,
    getDesignsForPlot,
    getFloorLevelsForPlot,
    formatPKR,
    calculateRenovation,
    calculateFromScratch,
  };
})();
