/**
 * Taameer — localStorage Booking, Completion Timeline & Payment Persistence Layer
 * Handles CRUD operations, double-booking conflict detection, milestone progression,
 * expected finish dates, and submitted vs. remaining PKR payment tracking.
 */

const TaameerStorage = (function () {
  const STORAGE_KEY = "taameer_bookings_v2";
  const LEGACY_STORAGE_KEY = "taameer_bookings_v1";

  const MILESTONES_BY_MODE = {
    renovate: [
      "Site Visit & Measurement",
      "Material Approval & Prep",
      "Room Execution & Paint/WPC",
      "Final Inspection & Handover",
    ],
    scratch: [
      "Plot Survey & Map Review",
      "Excavation, Foundation & DPC",
      "Grey Structure & Roof Slab",
      "MEP & Plaster Work",
      "Finishing & Key Handover",
    ],
  };

  function toLocalDateISO(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getFutureDateISO(daysAhead) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return toLocalDateISO(d);
  }

  function addDaysToISO(baseISO, days) {
    const d = new Date((baseISO || getFutureDateISO(0)) + "T00:00:00");
    d.setDate(d.getDate() + (Number(days) || 10));
    return toLocalDateISO(d);
  }

  function daysRemainingUntil(dateISO) {
    if (!dateISO) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateISO + "T00:00:00");
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  function normalizeBooking(b) {
    const durationDays =
      Number(b.estimatedDurationDays) || (b.mode === "scratch" ? 240 : 10);
    const expectedFinishDate =
      b.expectedFinishDate || addDaysToISO(b.visitDate, durationDays);
    const total = Number(b.estimatedPkr) || 0;
    const paidPkr =
      typeof b.paidPkr === "number"
        ? Math.min(total, Math.max(0, b.paidPkr))
        : Math.min(total, Number(b.visitFeePkr) || 0);

    return {
      ...b,
      estimatedDurationDays: durationDays,
      expectedFinishDate,
      paidPkr,
    };
  }

  function createSeedBookings() {
    const visit1 = getFutureDateISO(-4);
    const visit2 = getFutureDateISO(-42);
    const visit3 = getFutureDateISO(4);
    const visit4 = getFutureDateISO(6);
    const visit5 = getFutureDateISO(-95);
    const visit6 = getFutureDateISO(-24);
    const visit7 = getFutureDateISO(-7);
    return [
      {
        id: "TMR-1003",
        mode: "renovate",
        contractorId: "ctr-103",
        contractorName: "Karachi Craft Studio",
        customerName: "Zeeshan Malik",
        customerPhone: "0321-8841209",
        city: "Karachi",
        address: "DHA Phase 5, Khayaban-e-Sahar",
        visitDate: visit3,
        visitSlot: "09:00 AM - 11:00 AM",
        scopeSummary: "Kitchen Makeover · Coastal Minimal · Pearl & Oak (12×10 ft, 3 items)",
        estimatedPkr: 185000,
        visitFeePkr: 2000,
        paidPkr: 2000,
        estimatedDurationDays: 9,
        expectedFinishDate: addDaysToISO(visit3, 9),
        notes: "Site measurement and moisture check required before ordering UV sheets.",
        status: "Confirmed",
        milestones: MILESTONES_BY_MODE.renovate.map((label) => ({
          label,
          done: false,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1004",
        mode: "scratch",
        contractorId: "ctr-109",
        contractorName: "Lahore Archline & Finishers",
        customerName: "Tariq Mehmood",
        customerPhone: "0301-7721940",
        city: "Lahore",
        address: "DHA Phase 8, Block T",
        visitDate: visit4,
        visitSlot: "11:00 AM - 01:00 PM",
        scopeSummary: "10 Marla Double Story + Barsati · Authentic Spanish Villa · Sandstone & Terracotta (A-Category Turnkey + Pool, 3,450 sq. ft.)",
        estimatedPkr: 21450000,
        visitFeePkr: 3500,
        paidPkr: 3500,
        estimatedDurationDays: 300,
        expectedFinishDate: addDaysToISO(visit4, 300),
        notes: "Plot soil test & LDA setback verification scheduled during initial inspection.",
        status: "Confirmed",
        milestones: MILESTONES_BY_MODE.scratch.map((label) => ({
          label,
          done: false,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1001",
        mode: "renovate",
        contractorId: "ctr-101",
        contractorName: "Zainab & Sons Interiors",
        customerName: "Salman Ahmed",
        customerPhone: "0300-4512890",
        city: "Lahore",
        address: "DHA Phase 6, Sector K",
        visitDate: visit1,
        visitSlot: "11:00 AM - 01:00 PM",
        scopeSummary: "TV Lounge Makeover · Warm Walnut & WPC Louvers · Sandstone & Walnut (16×14 ft, 3 items)",
        estimatedPkr: 202960,
        visitFeePkr: 2500,
        paidPkr: 95000,
        estimatedDurationDays: 10,
        expectedFinishDate: addDaysToISO(visit1, 10),
        notes: "Prefer matte walnut WPC louvers behind 65-inch TV wall.",
        status: "In Progress",
        milestones: MILESTONES_BY_MODE.renovate.map((label, idx) => ({
          label,
          done: idx < 2,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1002",
        mode: "scratch",
        contractorId: "ctr-102",
        contractorName: "Margalla Builders & Developers",
        customerName: "Ayesha Farooq",
        customerPhone: "0333-9823411",
        city: "Islamabad",
        address: "Sector G-11/3, Street 42",
        visitDate: visit2,
        visitSlot: "02:00 PM - 04:00 PM",
        scopeSummary: "5 Marla Double Story · Modern Box Elevation · Sandstone & Walnut (A-Category Turnkey, 1,980 sq. ft.)",
        estimatedPkr: 10692000,
        visitFeePkr: 5000,
        paidPkr: 3850000,
        estimatedDurationDays: 240,
        expectedFinishDate: addDaysToISO(visit2, 240),
        notes: "Overseas family — require weekly stage photos on dashboard.",
        status: "In Progress",
        milestones: MILESTONES_BY_MODE.scratch.map((label, idx) => ({
          label,
          done: idx < 2,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1005",
        mode: "scratch",
        contractorId: "ctr-113",
        contractorName: "Rawal Bricks & Turnkey Builders",
        customerName: "Kamran Qureshi",
        customerPhone: "0345-5109284",
        city: "Rawalpindi",
        address: "Bahria Town Phase 7, Street 18",
        visitDate: visit5,
        visitSlot: "04:00 PM - 06:00 PM",
        scopeSummary: "7 Marla Double Story · Stepped Terrace Villa · Warm Travertine (Grey Structure, 2,520 sq. ft.)",
        estimatedPkr: 7180000,
        visitFeePkr: 3000,
        paidPkr: 4650000,
        estimatedDurationDays: 195,
        expectedFinishDate: addDaysToISO(visit5, 195),
        notes: "Roof slab poured; moving into MEP conduits and internal plaster.",
        status: "In Progress",
        milestones: MILESTONES_BY_MODE.scratch.map((label, idx) => ({
          label,
          done: idx < 3,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1006",
        mode: "renovate",
        contractorId: "ctr-107",
        contractorName: "Capital Wood & Lounge Makers",
        customerName: "Hina Shahzad",
        customerPhone: "0312-6094312",
        city: "Islamabad",
        address: "Sector F-8/2, Street 14",
        visitDate: visit6,
        visitSlot: "02:00 PM - 04:00 PM",
        scopeSummary: "Master Bedroom Makeover · Modern Warm Luxury · Charcoal & Brass (15×13 ft, 4 items)",
        estimatedPkr: 268000,
        visitFeePkr: 2500,
        paidPkr: 268000,
        estimatedDurationDays: 12,
        expectedFinishDate: addDaysToISO(visit6, 12),
        notes: "Handover signed off with 1-year woodwork and LED warranty.",
        status: "Completed",
        milestones: MILESTONES_BY_MODE.renovate.map((label) => ({
          label,
          done: true,
        })),
        createdAt: new Date().toISOString(),
      },
      {
        id: "TMR-1007",
        mode: "renovate",
        contractorId: "ctr-108",
        contractorName: "Chenab Modern Construction",
        customerName: "Bilal Javed",
        customerPhone: "0300-6649120",
        city: "Faisalabad",
        address: "Peoples Colony No. 1, Block C",
        visitDate: visit7,
        visitSlot: "09:00 AM - 11:00 AM",
        scopeSummary: "Drawing Room Makeover · Classic Ivory & Oak · Ivory & Sage (18×14 ft, 3 items)",
        estimatedPkr: 215000,
        visitFeePkr: 3000,
        paidPkr: 3000,
        estimatedDurationDays: 10,
        expectedFinishDate: addDaysToISO(visit7, 10),
        notes: "Cancelled during inspection phase due to family travel schedule.",
        status: "Cancelled",
        milestones: MILESTONES_BY_MODE.renovate.map((label) => ({
          label,
          done: false,
        })),
        createdAt: new Date().toISOString(),
      },
    ];
  }

  function loadBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedBookings();
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          try {
            const legacyParsed = JSON.parse(legacyRaw);
            if (Array.isArray(legacyParsed)) {
              const seedIds = new Set(seeded.map((b) => b.id));
              const customOnes = legacyParsed
                .filter((b) => b && b.id && !seedIds.has(b.id))
                .map(normalizeBooking);
              const merged = [...customOnes, ...seeded];
              saveBookings(merged);
              return merged;
            }
          } catch (_) {
            // ignore corrupt legacy data
          }
        }
        saveBookings(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeBooking) : [];
    } catch (err) {
      console.error("Failed to load bookings from localStorage:", err);
      return [];
    }
  }

  function saveBookings(bookings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch (err) {
      console.error("Failed to save bookings to localStorage:", err);
    }
  }

  function hasSlotConflict(contractorId, visitDate, visitSlot, excludeBookingId) {
    if (!contractorId || !visitDate || !visitSlot) return false;
    const bookings = loadBookings();
    for (let i = 0; i < bookings.length; i += 1) {
      const b = bookings[i];
      if (excludeBookingId && b.id === excludeBookingId) continue;
      if (b.status === "Cancelled") continue;
      if (
        b.contractorId === contractorId &&
        b.visitDate === visitDate &&
        b.visitSlot === visitSlot
      ) {
        return true;
      }
    }
    return false;
  }

  function getTakenSlots(contractorId, visitDate, excludeBookingId) {
    const taken = new Set();
    if (!contractorId || !visitDate) return taken;
    const bookings = loadBookings();
    for (let i = 0; i < bookings.length; i += 1) {
      const b = bookings[i];
      if (excludeBookingId && b.id === excludeBookingId) continue;
      if (b.status === "Cancelled") continue;
      if (b.contractorId === contractorId && b.visitDate === visitDate) {
        taken.add(b.visitSlot);
      }
    }
    return taken;
  }

  function generateId(bookings) {
    let maxNum = 1000;
    for (let i = 0; i < bookings.length; i += 1) {
      const match = String(bookings[i].id).match(/(\d+)$/);
      if (match) {
        const n = Number(match[1]);
        if (n > maxNum) maxNum = n;
      }
    }
    return "TMR-" + (maxNum + 1);
  }

  function addBooking(payload) {
    const bookings = loadBookings();
    const milestoneLabels = MILESTONES_BY_MODE[payload.mode] || MILESTONES_BY_MODE.renovate;
    const durationDays =
      Number(payload.estimatedDurationDays) || (payload.mode === "scratch" ? 240 : 10);
    const record = normalizeBooking({
      id: generateId(bookings),
      ...payload,
      estimatedDurationDays: durationDays,
      expectedFinishDate: addDaysToISO(payload.visitDate, durationDays),
      paidPkr: Number(payload.visitFeePkr) || 0,
      status: "Confirmed",
      milestones: milestoneLabels.map((label) => ({ label, done: false })),
      createdAt: new Date().toISOString(),
    });
    bookings.unshift(record);
    saveBookings(bookings);
    return record;
  }

  function updateBooking(bookingId, updates) {
    const bookings = loadBookings();
    for (let i = 0; i < bookings.length; i += 1) {
      if (bookings[i].id === bookingId) {
        const merged = { ...bookings[i], ...updates };
        if (updates.mode && updates.mode !== bookings[i].mode) {
          const labels = MILESTONES_BY_MODE[updates.mode] || MILESTONES_BY_MODE.renovate;
          merged.milestones = labels.map((label) => ({ label, done: false }));
          merged.status = "Confirmed";
        }
        if (updates.visitDate && !updates.expectedFinishDate) {
          merged.expectedFinishDate = addDaysToISO(
            updates.visitDate,
            merged.estimatedDurationDays || (merged.mode === "scratch" ? 240 : 10)
          );
        }
        bookings[i] = normalizeBooking(merged);
        saveBookings(bookings);
        return bookings[i];
      }
    }
    return null;
  }

  function cancelBooking(bookingId) {
    const bookings = loadBookings();
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return null;
    const doneCount = Array.isArray(target.milestones)
      ? target.milestones.filter((m) => m.done).length
      : 0;
    const isInspectionPhase =
      target.status !== "Cancelled" &&
      target.status !== "Completed" &&
      (target.status === "Confirmed" || doneCount === 0);
    if (!isInspectionPhase) return null;
    return updateBooking(bookingId, { status: "Cancelled" });
  }

  function deleteBooking(bookingId) {
    const bookings = loadBookings();
    const updated = bookings.filter((b) => b.id !== bookingId);
    saveBookings(updated);
    return updated.length !== bookings.length;
  }

  function advanceMilestone(bookingId) {
    const bookings = loadBookings();
    for (let i = 0; i < bookings.length; i += 1) {
      const b = bookings[i];
      if (b.id !== bookingId || b.status === "Cancelled") continue;
      const nextIdx = b.milestones.findIndex((m) => !m.done);
      if (nextIdx !== -1) {
        b.milestones[nextIdx].done = true;
      }
      const allDone = b.milestones.every((m) => m.done);
      b.status = allDone ? "Completed" : "In Progress";
      saveBookings(bookings);
      return b;
    }
    return null;
  }

  function recordPayment(bookingId, amountPkr) {
    const amount = Number(amountPkr);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const bookings = loadBookings();
    for (let i = 0; i < bookings.length; i += 1) {
      const b = bookings[i];
      if (b.id !== bookingId || b.status === "Cancelled") continue;
      const total = Number(b.estimatedPkr) || 0;
      const updatedPaid = Math.min(total, (Number(b.paidPkr) || 0) + Math.round(amount));
      b.paidPkr = updatedPaid;
      if (b.status === "Confirmed" && updatedPaid > (Number(b.visitFeePkr) || 0)) {
        b.status = "In Progress";
      }
      saveBookings(bookings);
      return b;
    }
    return null;
  }

  return {
    loadBookings,
    saveBookings,
    hasSlotConflict,
    getTakenSlots,
    addBooking,
    updateBooking,
    cancelBooking,
    deleteBooking,
    advanceMilestone,
    recordPayment,
    toLocalDateISO,
    getFutureDateISO,
    daysRemainingUntil,
  };
})();
