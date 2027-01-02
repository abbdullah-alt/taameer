/**
 * Taameer — Shared Auth & Role-Based Navbar Session Helper
 * Automatically injects Login / User Role / Admin / Logout controls into #primary-nav
 * across all pages, backed by PHP session API (./api/auth.php).
 */

const TaameerAuth = (function () {
  let cachedUser = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function getMe(force = false) {
    if (!force && cachedUser !== null) return cachedUser;
    try {
      const res = await fetch("./api/auth.php?action=me", { credentials: "same-origin" });
      if (!res.ok) return null;
      const data = await res.json();
      cachedUser = data.ok && data.authenticated ? data.user : null;
      return cachedUser;
    } catch {
      return null;
    }
  }

  async function logout() {
    try {
      await fetch("./api/auth.php?action=logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // ignore
    }
    cachedUser = null;
    window.location.href = "./auth.html";
  }

  async function hydrateNav() {
    const nav = document.getElementById("primary-nav");
    if (!nav || nav.querySelector("[data-auth-slot]")) return;

    const user = await getMe(true);
    const slot = document.createElement("span");
    slot.setAttribute("data-auth-slot", "1");
    slot.className = "nav-auth-slot";

    if (!user) {
      slot.innerHTML = `<a href="./auth.html" class="nav-login-btn">Sign in</a>`;
    } else {
      const isAdmin = user.role === "admin";
      const adminLink = isAdmin
        ? `<a href="./admin.html" class="nav-admin-link">Admin</a>`
        : "";
      const first = escapeHtml((user.full_name || "Account").split(" ")[0]);
      const role = escapeHtml(user.role);
      slot.innerHTML = `
        ${adminLink}
        <span class="nav-user-pill">${first} · ${role}</span>
        <button type="button" id="taameer-logout-btn" class="nav-logout-btn">Log out</button>
      `;
    }
    nav.appendChild(slot);

    const logoutBtn = document.getElementById("taameer-logout-btn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);
  }

  document.addEventListener("DOMContentLoaded", hydrateNav);

  return { getMe, logout, hydrateNav, escapeHtml };
})();
