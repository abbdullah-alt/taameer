# Taameer — 3D Home Design & Verified Contractor Booking System (Full-Stack PHP + MySQL)

**Taameer** is a complete, database-driven home design, renovation, and plot-to-handover construction booking platform built for Pakistan using **HTML5, CSS3 (Flexbox & Grid), Vanilla JavaScript, Three.js 3D WebGL, PHP 8+, and MySQL (PDO)**.

![Taameer Home Interface](docs/screenshots/01-home-hero.png)

## Requirements Coverage

| Requirement | Implementation |
| :--- | :--- |
| **Front End** | Semantic HTML5, responsive CSS3, Vanilla JS, Three.js 3D WebGL + SVG fallback |
| **Server-Side & Database** | **PHP 8+** REST API (`api/*.php`) + **MySQL** (`database/taameer.sql`) |
| **Layered Architecture** | UI (`*.html`, `css/`, `js/`) → Controllers/Auth (`api/`, `includes/`) → Data Access (`config/database.php`, PDO) |
| **Auth & Role-Based Access** | Signup/Login (`auth.html`), `bcrypt` password hashing, secure PHP sessions, **`homeowner` / `contractor` / `admin`** roles |
| **Full CRUD Operations** | Complete DB-backed Create, Read, Update & Delete for **Bookings**, **Contractors**, **Payments**, and **Users** (`admin.html`) |
| **Validation & Security** | Client + server validation, **PDO prepared statements** (SQLi safe), `htmlspecialchars` / escaping (XSS safe), `HttpOnly` + `SameSite=Lax` cookies, HTTP `409` **double-booking conflict guard** |
| **Deliverables** | Source code, `database/taameer.sql`, README, screenshots & PPTX |

## Demo Accounts (Seeded in `database/taameer.sql`)

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@taameer.pk` | `Admin@123` | Full `admin.html` dashboard — Users, Bookings & Contractors CRUD |
| **Homeowner** | `ali@taameer.pk` | `Home@123` | Create, view, reschedule, pay & cancel own bookings |
| **Contractor** | `usman@taameer.pk` | `Build@123` | View assigned jobs & update project milestones |

## How to Run Locally (XAMPP)

1. Copy or symlink `taameer/` into `C:\xampp\htdocs\taameer\`.
2. Start **Apache** and **MySQL** in the **XAMPP Control Panel**.
3. Open **http://localhost/phpmyadmin** → **Import** → select **`database/taameer.sql`** → click **Go** (creates `taameer_db` with 4 tables, 14 verified contractors, 3 demo users, sample bookings & payments).
4. Open **http://localhost/taameer/index.html** (or log in at **http://localhost/taameer/auth.html**).

## REST API Endpoints

- `POST /api/auth.php?action=register` | `login` | `logout` · `GET ?action=me`
- `GET /api/contractors.php` (filters: `?city=`, `?mode=`, `?q=`) · Admin `POST` / `PUT` / `DELETE`
- `GET / POST / PUT / DELETE /api/bookings.php` (RBAC + server-side double-booking `409 Conflict` guard)
- `GET / POST /api/payments.php` (transactional PKR payment recording)
- `GET / PUT / DELETE /api/admin.php` (Admin-only KPI stats & user role CRUD)

## Project Structure

```text
taameer/
├── index.html | studio.html | contractors.html | book.html | bookings.html
├── auth.html                   # Login & Registration (bcrypt + RBAC)
├── admin.html                  # Role-protected Admin CRUD Dashboard
├── config/database.php         # PDO MySQL connection layer
├── includes/
│   ├── auth.php                # Secure sessions & require_role() guards
│   └── response.php            # JSON response & validation helpers
├── api/
│   ├── auth.php                # Register / Login / Logout / Me
│   ├── contractors.php         # Contractors CRUD API
│   ├── bookings.php            # Bookings CRUD + 409 Conflict Guard
│   ├── payments.php            # Transactional PKR Payments API
│   └── admin.php               # Admin KPIs & User Management API
├── database/
│   ├── taameer.sql             # Complete MySQL schema + seeded data
│   └── generate_sql.php        # Seed generator script
├── css/styles.css              # Responsive CSS3 design system
├── js/
│   ├── auth-client.js          # Shared navbar auth/role/logout client
│   ├── app.js | estimator.js | scene3d.js | renderer.js | storage.js
└── docs/
    ├── Taameer_Presentation.pptx
    └── screenshots/
```
