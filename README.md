# Taameer — 3D Home Design & Verified Contractor Booking System (Pakistan)

**Taameer** is a multi-page, booking-first home design, renovation, and plot-to-handover construction web application built for Pakistan using **Semantic HTML5, CSS3 (Flexbox & Grid), Vanilla JavaScript, Three.js 3D WebGL, JSON `fetch()`, and `localStorage`** — fulfilling all requirements of the **Web Technologies (IT271) Complex Computing Project (CCP)**.

![Taameer Home Interface](docs/screenshots/01-home-hero.png)

## Dedicated Pages

1. **Home Hub (`index.html`)** — Value proposition, 3-step booking workflow, and live project status linking into each dedicated workspace.
2. **3D Walk-In Design Studio (`studio.html`)**
   - **Decorate / Renovate:** Interactive **Three.js 3D Walk-In Room** (`Walk In`, `Feature Wall`, `Dollhouse`, `Before / After 3D`, and `Walls: On / Off` toggles) or custom room photo upload with a draggable Before/After slider, 4 interior makeover styles, 6 Pakistani color combinations, and itemized PKR BOQ.
   - **Build from Scratch:** Interactive **Three.js 3D House Architecture Viewer** (`3D Orbit`, `Walk to Porch`, `Aerial Plan`, `Side View`) supporting `3 Marla` to `1 Kanal`, plot-specific floor levels (1/2/3 stories, Barsati, Basement), 8 distinct 3D building designs (including *Grand Spanish Villa*, *Modern Double-Cantilever*, *Stepped Walnut Twin-Wing*, *Twin-Wing Glass Atrium*, *Resort Villa*), Grey Structure vs. Turnkey tiers, and an optional 3D Swimming Pool.
   - Includes automatic 2D SVG fallback (`js/renderer.js`) if WebGL or CDN is unavailable.
3. **Verified Contractors (`contractors.html`)** — Loads 14 vetted Pakistani contractors across Lahore, Islamabad, Karachi, Rawalpindi, and Faisalabad from [`data/contractors.json`](data/contractors.json) via `fetch()`, with live search and city/mode/specialty filters.
4. **Book Contractor (`book.html`)** — Core booking engine with matching contractor quick-compare cards, strict inline validation, **live double-booking prevention** (blocks same contractor + date + time slot), and itemized site-visit charge summary.
5. **My Projects & Payments (`bookings.html`)** — Persistent `localStorage` dashboard showing **Projects Underway**, **Expected Completion Dates** with day countdowns, **Assigned Contractor & Lead Info**, **Submitted vs. Remaining PKR** payment progress bars, milestone tracking, rescheduling, and cancellation.

## Screenshots

| 3D Room Makeover Studio | 3D House Builder (Build from Scratch) |
| :---: | :---: |
| ![Design Studio](docs/screenshots/02-design-studio.png) | ![Build from Scratch](docs/screenshots/06-build-from-scratch.png) |

| Double-Booking Conflict Guard | Persistent Projects, Payments & Milestones |
| :---: | :---: |
| ![Booking Conflict Guard](docs/screenshots/04-booking-conflict-guard.png) | ![Bookings Dashboard](docs/screenshots/05-bookings-dashboard.png) |

## How to Run Locally

Because the app fetches `./data/contractors.json`, open it using any local static server (such as **VS Code Live Server** or Node):

```bash
# Option 1: VS Code Live Server
# Right-click index.html -> "Open with Live Server"

# Option 2: npx serve
npx serve .
```

## Project Structure

```text
taameer/
├── index.html                  # Home hub page
├── studio.html                 # 3D Walk-In Design Studio (Decorate + Build from Scratch)
├── contractors.html            # Verified Contractors Directory
├── book.html                   # Conflict-free Contractor Booking & Charge Summary
├── bookings.html               # Underway Projects, Payments & Milestone Tracker
├── css/
│   └── styles.css              # Responsive CSS3 Flexbox & Grid design system
├── js/
│   ├── estimator.js            # Pakistani PKR renovation & Marla/Kanal cost calculator
│   ├── scene3d.js              # Three.js 3D Walk-In House & Room WebGL engine
│   ├── renderer.js             # Offline / non-WebGL 2D architectural SVG fallback
│   ├── storage.js              # localStorage CRUD, milestones, payments & conflict guard
│   └── app.js                  # Multi-page controller, JSON fetch, validation & events
├── data/
│   └── contractors.json        # 14 verified Pakistani contractors & time slots
└── docs/screenshots/           # Verified browser screenshots for CCP report
```
