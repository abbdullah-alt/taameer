/**
 * Taameer — High-Detail Architectural SVG Renderer
 * Renders true 1-point perspective interior makeovers (Before & After)
 * and detailed Pakistani house elevations (3 Marla to 1 Kanal, Grey & Turnkey).
 */

const TaameerRenderer = (function () {
  function toUri(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * True 1-point perspective architectural interior (Before OR After)
   */
  function renderInterior({ roomType, isAfter, palette, styleKey, addons }) {
    const p = isAfter
      ? palette
      : {
          wall: "#dcd6cc",
          accent: "#b8afa3",
          trim: "#6b655e",
          wood: "#8a7f73",
          floor: "#c2b7a8",
          furniture: "#7c746b",
        };

    const hasPaint = isAfter && addons.includes("paint");
    const hasWpc = isAfter && addons.includes("wpc");
    const hasCeiling = isAfter && addons.includes("ceiling");
    const hasFlooring = isAfter && addons.includes("flooring");
    const hasWoodwork = isAfter && addons.includes("woodwork");

    const backWall = hasPaint ? p.wall : "#dcd6cc";
    const sideWall = hasPaint ? p.wall : "#d3ccc1";
    const floorBase = hasFlooring ? p.floor : "#bfb4a4";

    // Perspective floor planks / marble tiles
    let floorLines = "";
    if (hasFlooring) {
      const rays = [80, 175, 275, 385, 505, 625, 725];
      for (let i = 0; i < rays.length; i += 1) {
        const bx = rays[i];
        const tx = 140 + (bx / 800) * 520;
        floorLines += `<line x1="${tx}" y1="355" x2="${bx}" y2="500" stroke="${p.trim}" stroke-width="1" opacity="0.22" />`;
      }
      const horz = [375, 402, 436, 472];
      for (let i = 0; i < horz.length; i += 1) {
        floorLines += `<line x1="0" y1="${horz[i]}" x2="800" y2="${horz[i]}" stroke="${p.trim}" stroke-width="1" opacity="0.2" />`;
      }
    }

    // Ceiling: Plain vs. Recessed Gypsum False Ceiling + Warm LED Cove + Spotlights
    const ceilingSvg = hasCeiling
      ? `
        <polygon points="0,0 800,0 660,92 140,92" fill="#f7f4ef" />
        <polygon points="110,18 690,18 615,74 185,74" fill="#ffffff" stroke="${p.trim}" stroke-width="1.5" opacity="0.95" />
        <polygon points="130,26 670,26 604,68 196,68" fill="url(#ledGlow)" opacity="0.72" />
        <line x1="185" y1="74" x2="615" y2="74" stroke="#f59e0b" stroke-width="4" opacity="0.85" />
        <ellipse cx="260" cy="48" rx="9" ry="4" fill="#fef3c7" />
        <ellipse cx="400" cy="48" rx="9" ry="4" fill="#fef3c7" />
        <ellipse cx="540" cy="48" rx="9" ry="4" fill="#fef3c7" />
        <polygon points="245,52 275,52 305,240 215,240" fill="url(#spotCone)" opacity="0.32" />
        <polygon points="385,52 415,52 455,240 345,240" fill="url(#spotCone)" opacity="0.32" />
        <polygon points="525,52 555,52 595,240 485,240" fill="url(#spotCone)" opacity="0.32" />
      `
      : `
        <polygon points="0,0 800,0 660,92 140,92" fill="#ebe6de" />
        <line x1="400" y1="0" x2="400" y2="42" stroke="#78716c" stroke-width="2" />
        <ellipse cx="400" cy="46" rx="18" ry="8" fill="#f5efe6" stroke="#857c71" stroke-width="1.5" />
      `;

    // Left Window with sheer curtains & daylight beam
    const windowSvg = `
      <polygon points="24,95 112,128 112,312 24,368" fill="url(#daylight)" stroke="${p.trim}" stroke-width="4" />
      <line x1="68" y1="111" x2="68" y2="340" stroke="${p.trim}" stroke-width="3" />
      <line x1="24" y1="225" x2="112" y2="225" stroke="${p.trim}" stroke-width="3" />
      ${
        isAfter
          ? `<polygon points="16,86 44,98 40,378 14,392" fill="${p.wall}" opacity="0.88" />
             <polygon points="94,122 122,130 120,318 96,324" fill="${p.wall}" opacity="0.82" />
             <polygon points="112,138 350,355 210,490 24,368" fill="#fffbeb" opacity="0.14" />`
          : ""
      }
    `;

    // Back Feature Wall: Room-aware & Style-aware so ZERO elements overlap furniture!
    let featureWallSvg = "";
    if (isAfter && roomType !== "Kitchen") {
      if (styleKey === "marble-brass") {
        // Contemporary Marble & Brass: Veined marble slab + brushed brass inlays positioned cleanly for each room
        const inlayLeft = roomType === "Home Office" ? 274 : 258;
        const inlayRight = roomType === "Home Office" ? 526 : 538;
        featureWallSvg = `
          <rect x="204" y="102" width="392" height="248" rx="4" fill="#f8fafc" stroke="#d4af37" stroke-width="3" />
          <path d="M 220 140 Q 300 185 370 155 T 560 220" fill="none" stroke="#cbd5e1" stroke-width="2.5" opacity="0.7" />
          <path d="M 240 280 Q 350 230 440 275 T 580 310" fill="none" stroke="#cbd5e1" stroke-width="2" opacity="0.6" />
          <rect x="${inlayLeft}" y="104" width="4" height="244" fill="#d4af37" />
          <rect x="${inlayRight}" y="104" width="4" height="244" fill="#d4af37" />
          ${hasWpc ? `<rect x="210" y="106" width="38" height="240" fill="${p.wood}" opacity="0.82" /><rect x="552" y="106" width="38" height="240" fill="${p.wood}" opacity="0.82" />` : ""}
          <line x1="400" y1="68" x2="400" y2="94" stroke="#d4af37" stroke-width="2" />
          <ellipse cx="400" cy="98" rx="26" ry="5.5" fill="none" stroke="#d4af37" stroke-width="2.5" />
        `;
      } else if (styleKey === "terracotta-warm") {
        // Sandstone & Warm Plaster: Room-fitted arched plaster niches (never colliding with beds, lamps, sofas, or shelves!)
        const isBedroom = roomType === "Master Bedroom";
        const isDrawing = roomType === "Drawing Room";
        const isOffice = roomType === "Home Office";

        const lx = isBedroom ? 164 : isOffice ? 176 : 210;
        const rx = isBedroom ? 574 : isOffice ? 556 : 522;
        const nw = isBedroom ? 62 : 68;
        const nyTop = isBedroom ? 150 : 158;
        const nyBot = isBedroom ? 240 : isDrawing ? 274 : 332;
        const r = Math.round(nw / 2);
        const shelf1 = Math.round(nyTop + (nyBot - nyTop) * 0.42);
        const shelf2 = Math.round(nyTop + (nyBot - nyTop) * 0.74);

        featureWallSvg = `
          <rect x="156" y="102" width="488" height="248" rx="6" fill="${p.accent}" opacity="0.14" />
          <!-- Left Arched Plaster Niche -->
          <path d="M ${lx} ${nyBot} L ${lx} ${nyTop} A ${r} ${r} 0 0 1 ${lx + nw} ${nyTop} L ${lx + nw} ${nyBot} Z" fill="${p.wall}" stroke="${p.accent}" stroke-width="2.5" />
          <ellipse cx="${lx + r}" cy="${nyTop - 10}" rx="12" ry="5" fill="#fef3c7" opacity="0.9" />
          <line x1="${lx + 6}" y1="${shelf1}" x2="${lx + nw - 6}" y2="${shelf1}" stroke="${p.wood}" stroke-width="3.5" />
          <line x1="${lx + 6}" y1="${shelf2}" x2="${lx + nw - 6}" y2="${shelf2}" stroke="${p.wood}" stroke-width="3.5" />
          <!-- Right Arched Plaster Niche -->
          <path d="M ${rx} ${nyBot} L ${rx} ${nyTop} A ${r} ${r} 0 0 1 ${rx + nw} ${nyTop} L ${rx + nw} ${nyBot} Z" fill="${p.wall}" stroke="${p.accent}" stroke-width="2.5" />
          <ellipse cx="${rx + r}" cy="${nyTop - 10}" rx="12" ry="5" fill="#fef3c7" opacity="0.9" />
          <line x1="${rx + 6}" y1="${shelf1}" x2="${rx + nw - 6}" y2="${shelf1}" stroke="${p.wood}" stroke-width="3.5" />
          <line x1="${rx + 6}" y1="${shelf2}" x2="${rx + nw - 6}" y2="${shelf2}" stroke="${p.wood}" stroke-width="3.5" />
          ${hasWpc ? `<rect x="296" y="114" width="208" height="220" rx="4" fill="${p.wood}" opacity="0.2" />` : ""}
        `;
      } else if (styleKey === "minimalist") {
        // Modern Pakistani Minimalist: Clean frameless architectural panels with crisp shadow-gap grooves & linear LED
        featureWallSvg = `
          <rect x="200" y="102" width="400" height="248" fill="${p.wall}" />
          <rect x="208" y="110" width="120" height="232" rx="2" fill="#ffffff" fill-opacity="0.55" stroke="${p.trim}" stroke-width="1" stroke-opacity="0.35" />
          <rect x="340" y="110" width="120" height="232" rx="2" fill="#ffffff" fill-opacity="0.72" stroke="${p.trim}" stroke-width="1" stroke-opacity="0.35" />
          <rect x="472" y="110" width="120" height="232" rx="2" fill="#ffffff" fill-opacity="0.55" stroke="${p.trim}" stroke-width="1" stroke-opacity="0.35" />
          <line x1="208" y1="108" x2="592" y2="108" stroke="#fef9c3" stroke-width="3.5" opacity="0.9" />
          ${hasWpc ? `<rect x="208" y="110" width="14" height="232" fill="${p.wood}" opacity="0.75" /><rect x="578" y="110" width="14" height="232" fill="${p.wood}" opacity="0.75" />` : ""}
        `;
      } else {
        // Warm Walnut & WPC Louvers (retains warm walnut frame & wainscot trim even if WPC slats are unchecked)
        if (hasWpc) {
          let slats = "";
          for (let x = 215; x <= 578; x += 13) {
            slats += `<rect x="${x}" y="106" width="7" height="242" fill="${p.wood}" opacity="0.92" />`;
          }
          featureWallSvg = `
            <rect x="208" y="102" width="384" height="250" rx="4" fill="${p.accent}" opacity="0.22" />
            ${slats}
            <rect x="275" y="118" width="250" height="196" rx="4" fill="${p.wall}" stroke="${p.trim}" stroke-width="1.5" />
          `;
        } else {
          featureWallSvg = `
            <rect x="208" y="106" width="384" height="242" rx="4" fill="${p.accent}" opacity="0.18" stroke="${p.wood}" stroke-width="3" />
            <rect x="208" y="258" width="384" height="8" fill="${p.wood}" opacity="0.85" />
          `;
        }
      }
    }

    // Right Perspective UV Wardrobe / Shelving if checked
    const woodworkSvg = hasWoodwork
      ? `
        <polygon points="668,108 776,72 776,408 668,354" fill="${p.wood}" stroke="${p.trim}" stroke-width="2" />
        <line x1="722" y1="90" x2="722" y2="381" stroke="${p.wall}" stroke-width="2" opacity="0.45" />
        <line x1="712" y1="215" x2="712" y2="260" stroke="#f59e0b" stroke-width="3" stroke-linecap="round" />
        <line x1="732" y1="215" x2="732" y2="260" stroke="#f59e0b" stroke-width="3" stroke-linecap="round" />
      `
      : "";

    // Room-Specific Perspective Furniture
    let roomFurniture = "";
    if (roomType === "Master Bedroom") {
      roomFurniture = `
        <!-- Headboard & Layered Luxury Bed -->
        <rect x="265" y="210" width="270" height="125" rx="10" fill="${isAfter ? p.accent : "#8c8379"}" />
        ${isAfter ? `<line x1="310" y1="210" x2="310" y2="335" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2" /><line x1="355" y1="210" x2="355" y2="335" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2" /><line x1="445" y1="210" x2="445" y2="335" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2" /><line x1="490" y1="210" x2="490" y2="335" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2" />` : ""}
        <!-- Side Tables & Warm Lamps -->
        <rect x="192" y="290" width="58" height="62" rx="4" fill="${p.wood}" />
        <rect x="550" y="290" width="58" height="62" rx="4" fill="${p.wood}" />
        ${
          isAfter
            ? `<circle cx="221" cy="266" r="13" fill="#fef3c7" stroke="${p.trim}" stroke-width="1.5" />
               <circle cx="579" cy="266" r="13" fill="#fef3c7" stroke="${p.trim}" stroke-width="1.5" />`
            : ""
        }
        <!-- Bed Mattress in Perspective -->
        <polygon points="270,295 530,295 588,438 212,438" fill="${isAfter ? "#ffffff" : "#d6d0c6"}" stroke="${p.trim}" stroke-width="1.5" />
        <polygon points="242,352 558,352 588,438 212,438" fill="${p.furniture}" />
        <polygon points="258,352 542,352 554,386 246,386" fill="${p.accent}" opacity="0.9" />
        <!-- Pillows -->
        <rect x="292" y="258" width="96" height="40" rx="10" fill="#ffffff" stroke="#d6d3cd" />
        <rect x="412" y="258" width="96" height="40" rx="10" fill="#ffffff" stroke="#d6d3cd" />
      `;
    } else if (roomType === "Kitchen") {
      // Kitchen styles applied directly to cabinetry, backsplash, island & island pendants (zero hidden overlaps!)
      const isMarble = isAfter && styleKey === "marble-brass";
      const isWarm = isAfter && styleKey === "terracotta-warm";
      const isMin = isAfter && styleKey === "minimalist";
      const upperFill = isMin ? "#f5f4f0" : p.wood;
      const lowerFill = isMin ? p.trim : p.accent;
      const backsplashFill = isMarble ? "#f8fafc" : isWarm ? "#f3e3d3" : isAfter ? "#f5f5f4" : "#cfc9bf";

      let islandSlats = "";
      if (isAfter && (hasWpc || styleKey === "walnut-wpc")) {
        for (let sx = 240; sx <= 555; sx += 16) {
          islandSlats += `<line x1="${sx}" y1="396" x2="${sx}" y2="466" stroke="${p.trim}" stroke-width="2" opacity="0.35" />`;
        }
      }

      const marbleVein = isMarble
        ? `<path d="M 170 218 Q 270 238 350 214 T 620 234" fill="none" stroke="#cbd5e1" stroke-width="2" />
           <line x1="330" y1="68" x2="330" y2="108" stroke="#d4af37" stroke-width="2" />
           <circle cx="330" cy="108" r="7" fill="#fef3c7" stroke="#d4af37" stroke-width="2" />
           <line x1="470" y1="68" x2="470" y2="108" stroke="#d4af37" stroke-width="2" />
           <circle cx="470" cy="108" r="7" fill="#fef3c7" stroke="#d4af37" stroke-width="2" />`
        : "";

      const warmArches = isWarm
        ? `<path d="M 188 196 L 188 144 A 24 22 0 0 1 236 144 L 236 196 Z" fill="${p.wall}" stroke="${p.accent}" stroke-width="2" />
           <path d="M 564 196 L 564 144 A 24 22 0 0 1 612 144 L 612 196 Z" fill="${p.wall}" stroke="${p.accent}" stroke-width="2" />`
        : "";

      roomFurniture = `
        <!-- Upper Cabinets -->
        <rect x="155" y="114" width="490" height="84" rx="4" fill="${upperFill}" stroke="${p.trim}" stroke-width="2" />
        <line x1="255" y1="114" x2="255" y2="198" stroke="${p.trim}" opacity="0.28" stroke-width="1.5" />
        <line x1="345" y1="114" x2="345" y2="198" stroke="${p.trim}" opacity="0.28" stroke-width="1.5" />
        <line x1="455" y1="114" x2="455" y2="198" stroke="${p.trim}" opacity="0.28" stroke-width="1.5" />
        <line x1="545" y1="114" x2="545" y2="198" stroke="${p.trim}" opacity="0.28" stroke-width="1.5" />
        ${warmArches}
        <!-- Range Hood & Styled Backsplash -->
        <rect x="155" y="198" width="490" height="54" fill="${backsplashFill}" />
        ${marbleVein}
        <polygon points="365,114 435,114 452,198 348,198" fill="${p.trim}" stroke="${isMarble ? "#d4af37" : p.trim}" stroke-width="${isMarble ? 2.5 : 1.5}" />
        ${isAfter ? `<line x1="165" y1="201" x2="635" y2="201" stroke="#fbbf24" stroke-width="3" opacity="0.85" />` : ""}
        <!-- Lower Cabinets & Quartz Countertop -->
        <rect x="155" y="252" width="490" height="14" fill="#ffffff" stroke="${p.trim}" stroke-width="1" />
        <rect x="155" y="266" width="490" height="90" fill="${lowerFill}" stroke="${p.trim}" stroke-width="2" />
        <rect x="355" y="278" width="90" height="66" rx="4" fill="#1c1917" />
        <!-- Kitchen Island -->
        <polygon points="245,392 555,392 585,468 215,468" fill="${p.wood}" stroke="${p.trim}" stroke-width="2" />
        ${islandSlats}
        <polygon points="235,382 565,382 555,396 245,396" fill="#ffffff" stroke="${isMarble ? "#d4af37" : p.trim}" stroke-width="1.5" />
      `;
    } else if (roomType === "Home Office") {
      roomFurniture = `
        <!-- Centered Floating Bookshelf (fits cleanly between arched niches & brass inlays!) -->
        <rect x="296" y="122" width="208" height="118" rx="4" fill="${p.wood}" opacity="0.18" stroke="${p.trim}" stroke-width="1.8" />
        <line x1="296" y1="162" x2="504" y2="162" stroke="${p.wood}" stroke-width="5" />
        <line x1="296" y1="202" x2="504" y2="202" stroke="${p.wood}" stroke-width="5" />
        ${isAfter ? `<line x1="304" y1="167" x2="496" y2="167" stroke="#fbbf24" stroke-width="2.5" opacity="0.8" />` : ""}
        <!-- Floating Executive Desk & Ultrawide Monitor -->
        <polygon points="225,318 575,318 605,356 195,356" fill="${p.wood}" stroke="${p.trim}" stroke-width="2" />
        <rect x="215" y="356" width="20" height="86" fill="${p.trim}" />
        <rect x="565" y="356" width="20" height="86" fill="${p.trim}" />
        <rect x="315" y="246" width="170" height="72" rx="6" fill="#18181b" stroke="${p.trim}" stroke-width="2" />
        <rect x="323" y="254" width="154" height="56" rx="3" fill="${isAfter ? "#38bdf8" : "#52525b"}" opacity="0.45" />
        <!-- Rug -->
        <polygon points="180,445 620,445 660,492 140,492" fill="${p.accent}" opacity="0.35" />
      `;
    } else if (roomType === "Drawing Room") {
      roomFurniture = `
        <!-- Framed Artwork / Mirror -->
        <rect x="310" y="128" width="180" height="122" rx="4" fill="${p.wall}" stroke="${isAfter ? "#d4af37" : p.trim}" stroke-width="5" />
        <circle cx="400" cy="189" r="34" fill="${p.accent}" opacity="0.4" />
        <!-- Twin Formal Sofas -->
        <rect x="168" y="286" width="178" height="78" rx="14" fill="${p.furniture}" />
        <rect x="454" y="286" width="178" height="78" rx="14" fill="${p.furniture}" />
        <!-- Area Rug & Marble Coffee Table -->
        <polygon points="210,382 590,382 650,482 150,482" fill="${p.accent}" opacity="0.28" />
        <polygon points="315,388 485,388 505,436 295,436" fill="${isAfter ? "#ffffff" : p.wood}" stroke="${isAfter ? "#d4af37" : p.trim}" stroke-width="2.5" />
      `;
    } else {
      // TV Lounge
      roomFurniture = `
        <!-- Large 65" Smart TV + Floating Media Console -->
        <rect x="295" y="142" width="210" height="118" rx="6" fill="#18181b" stroke="${p.trim}" stroke-width="3" />
        <rect x="305" y="152" width="190" height="98" rx="2" fill="${isAfter ? p.accent : "#3f3f46"}" opacity="0.32" />
        <rect x="240" y="286" width="320" height="44" rx="5" fill="${p.wood}" stroke="${p.trim}" stroke-width="2" />
        ${isAfter ? `<line x1="250" y1="332" x2="550" y2="332" stroke="#fbbf24" stroke-width="3" opacity="0.8" />` : ""}
        <!-- Rug & Sectional Sofa in Foreground -->
        <polygon points="185,374 615,374 685,488 115,488" fill="${p.accent}" opacity="0.26" />
        <rect x="148" y="388" width="504" height="78" rx="18" fill="${p.furniture}" />
        <rect x="172" y="366" width="456" height="36" rx="12" fill="${p.accent}" />
        <rect x="200" y="374" width="68" height="34" rx="8" fill="#ffffff" opacity="0.88" />
        <rect x="532" y="374" width="68" height="34" rx="8" fill="#ffffff" opacity="0.88" />
      `;
    }

    return toUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="daylight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e0f2fe" />
            <stop offset="100%" stop-color="#fef9c3" />
          </linearGradient>
          <linearGradient id="ledGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fef3c7" />
            <stop offset="100%" stop-color="#f59e0b" />
          </linearGradient>
          <linearGradient id="spotCone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fef3c7" />
            <stop offset="100%" stop-color="#fef3c7" stop-opacity="0" />
          </linearGradient>
        </defs>
        <!-- Left & Right Perspective Side Walls -->
        <polygon points="0,0 140,92 140,355 0,500" fill="${sideWall}" />
        <polygon points="800,0 660,92 660,355 800,500" fill="${sideWall}" />
        <polygon points="0,0 140,92 140,355 0,500" fill="#1c1917" opacity="0.06" />
        <polygon points="800,0 660,92 660,355 800,500" fill="#1c1917" opacity="0.09" />
        <!-- Back Wall -->
        <rect x="140" y="92" width="520" height="263" fill="${backWall}" />
        <!-- Floor -->
        <polygon points="140,355 660,355 800,500 0,500" fill="${floorBase}" />
        ${floorLines}
        <!-- Baseboard Trim -->
        <rect x="140" y="347" width="520" height="8" fill="${p.trim}" opacity="0.28" />
        <!-- Ceiling -->
        ${ceilingSvg}
        <!-- Window & Curtains -->
        ${windowSvg}
        <!-- Feature Wall -->
        ${featureWallSvg}
        <!-- UV Woodwork -->
        ${woodworkSvg}
        <!-- Room Furniture -->
        ${roomFurniture}
      </svg>
    `);
  }

  return {
    renderInterior,
  };
})();
