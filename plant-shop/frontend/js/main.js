// main.js — shared across all pages: API client, auth state, cart drawer, toast

const API_BASE = "http://localhost:4000/api";

// ---------------- Auth helpers ----------------
const Auth = {
  getToken() { return localStorage.getItem("plantshop_token"); },
  getUser() {
    const raw = localStorage.getItem("plantshop_user");
    return raw ? JSON.parse(raw) : null;
  },
  setSession(token, user) {
    localStorage.setItem("plantshop_token", token);
    localStorage.setItem("plantshop_user", JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem("plantshop_token");
    localStorage.removeItem("plantshop_user");
  },
  isLoggedIn() { return !!this.getToken(); }
};

// ---------------- API client ----------------
async function apiRequest(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = Auth.getToken();
    if (!token) throw new Error("AUTH_REQUIRED");
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  let data;
  try { data = await res.json(); } catch { data = {}; }

  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong.");
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------------- Toast ----------------
function showToast(message, duration = 2600) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), duration);
}

// ---------------- Header (auth-aware) ----------------
function renderHeaderState() {
  const user = Auth.getUser();
  const loginSlot = document.querySelector("[data-auth-slot]");
  if (!loginSlot) return;

  if (user) {
    loginSlot.innerHTML = `
      <span class="btn btn-ghost" style="cursor:default;">Hi, ${escapeHtml(user.name.split(" ")[0])}</span>
      <button class="btn btn-outline btn-sm" id="logoutBtn">Log out</button>
    `;
    document.getElementById("logoutBtn").addEventListener("click", () => {
      Auth.clearSession();
      showToast("Logged out.");
      setTimeout(() => (window.location.href = "index.html"), 600);
    });
  } else {
    loginSlot.innerHTML = `<a href="login.html" class="btn btn-primary btn-sm">Log in</a>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------------- Cart drawer (guest-friendly local cart) ----------------
// Cart is kept in localStorage for a snappy UI, and synced to the backend
// (real /api/cart) whenever the user is logged in.
const LocalCart = {
  KEY: "plantshop_cart",
  get() {
    const raw = localStorage.getItem(this.KEY);
    return raw ? JSON.parse(raw) : [];
  },
  save(items) { localStorage.setItem(this.KEY, JSON.stringify(items)); },
  add(plant, qty = 1) {
    const items = this.get();
    const existing = items.find((i) => i.id === plant.id);
    if (existing) existing.qty += qty;
    else items.push({ id: plant.id, name: plant.name, price: plant.price, image_url: plant.image_url, qty });
    this.save(items);
  },
  remove(id) {
    this.save(this.get().filter((i) => i.id !== id));
  },
  clear() { this.save([]); },
  count() { return this.get().reduce((sum, i) => sum + i.qty, 0); },
  total() { return this.get().reduce((sum, i) => sum + i.qty * i.price, 0); }
};

function updateCartBadge() {
  const badge = document.querySelector(".cart-badge");
  if (!badge) return;
  const count = LocalCart.count();
  badge.textContent = count;
  badge.style.display = count > 0 ? "flex" : "none";
}

function renderCartDrawer() {
  const body = document.querySelector(".cart-drawer-body");
  const totalEl = document.querySelector("[data-cart-total]");
  if (!body) return;

  const items = LocalCart.get();

  if (items.length === 0) {
    body.innerHTML = `<div class="empty-state">
      <p>Your cart is empty.</p>
      <a href="plants.html" class="btn btn-outline btn-sm">Browse plants</a>
    </div>`;
  } else {
    body.innerHTML = items.map((i) => `
      <div class="cart-row" data-id="${i.id}">
        <img src="${i.image_url}" alt="${escapeHtml(i.name)}" />
        <div class="info">
          <h4>${escapeHtml(i.name)}</h4>
          <div class="qty">Qty ${i.qty} &middot; NPR ${i.price.toLocaleString()}</div>
          <button class="remove" data-remove="${i.id}">Remove</button>
        </div>
      </div>
    `).join("");

    body.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        LocalCart.remove(Number(btn.dataset.remove));
        renderCartDrawer();
        updateCartBadge();
      });
    });
  }

  if (totalEl) totalEl.textContent = `NPR ${LocalCart.total().toLocaleString()}`;
  updateCartBadge();
}

function openCartDrawer() {
  document.querySelector(".cart-drawer")?.classList.add("open");
  document.querySelector(".overlay")?.classList.add("open");
  renderCartDrawer();
}
function closeCartDrawer() {
  document.querySelector(".cart-drawer")?.classList.remove("open");
  document.querySelector(".overlay")?.classList.remove("open");
}

function initCartUI() {
  document.querySelectorAll("[data-open-cart]").forEach((btn) =>
    btn.addEventListener("click", openCartDrawer)
  );
  document.querySelector(".overlay")?.addEventListener("click", closeCartDrawer);
  document.querySelector("[data-close-cart]")?.addEventListener("click", closeCartDrawer);

  const checkoutAllBtn = document.querySelector("[data-checkout-cart]");
  if (checkoutAllBtn) {
    checkoutAllBtn.addEventListener("click", () => {
      const items = LocalCart.get();
      if (items.length === 0) return showToast("Your cart is empty.");
      // For a multi-item cart, send the buyer to the plants page and let
      // them pay per plant (keeps the single-plant payment modal flow
      // consistent). We surface a hint via toast.
      closeCartDrawer();
      showToast("Tap 'Buy Now' on a plant card to pay for it.");
      window.location.href = "plants.html";
    });
  }

  updateCartBadge();
}

document.addEventListener("DOMContentLoaded", () => {
  renderHeaderState();
  initCartUI();

  // mobile hamburger
  const hamburger = document.querySelector(".hamburger");
  const navLinks = document.querySelector(".nav-links");
  if (hamburger && navLinks) {
    hamburger.addEventListener("click", () => navLinks.classList.toggle("mobile-open"));
  }
});
