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

  return {
    COLOR_PALETTES,
    STYLE_CONFIG,
    formatPKR,
    calculateRenovation,
  };
})();
