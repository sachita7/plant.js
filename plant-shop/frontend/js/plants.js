// plants.js — Plants listing page: fetch from API, render 3-per-row grid,
// category filters, Add to Cart, and Buy Now (opens the payment modal).

let ALL_PLANTS = [];
let ACTIVE_CATEGORY = "All";

async function loadPlants() {
  const grid = document.getElementById("plantGrid");
  grid.innerHTML = `<p style="grid-column:1/-1;color:var(--ash-deep);">Loading plants…</p>`;
  try {
    const data = await apiRequest("/plants");
    ALL_PLANTS = data.plants;
    renderPlantGrid();
    renderCategoryChips();
  } catch (err) {
    grid.innerHTML = `<p style="grid-column:1/-1;color:var(--danger);">
      Couldn't load plants. Is the backend running at http://localhost:4000?<br>
      <span style="font-size:0.8rem;color:var(--ash-deep);">${escapeHtml(err.message)}</span>
    </p>`;
  }
}

function renderCategoryChips() {
  const bar = document.getElementById("filterBar");
  if (!bar) return;
  const categories = ["All", ...new Set(ALL_PLANTS.map((p) => p.category))];
  bar.innerHTML = categories.map((c) => `
    <button class="filter-chip ${c === ACTIVE_CATEGORY ? "active" : ""}" data-cat="${c}">${c}</button>
  `).join("");

  bar.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      ACTIVE_CATEGORY = chip.dataset.cat;
      renderCategoryChips();
      renderPlantGrid();
    });
  });
}

function renderPlantGrid() {
  const grid = document.getElementById("plantGrid");
  const filtered = ACTIVE_CATEGORY === "All"
    ? ALL_PLANTS
    : ALL_PLANTS.filter((p) => p.category === ACTIVE_CATEGORY);

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="grid-column:1/-1;color:var(--ash-deep);">No plants in this category yet.</p>`;
    return;
  }

  grid.innerHTML = filtered.map((p) => `
    <article class="plant-card" data-id="${p.id}">
      <div class="plant-thumb">
        <span class="plant-category-tag">${escapeHtml(p.category)}</span>
        <img src="${p.image_url}" alt="${escapeHtml(p.name)}" loading="lazy" />
      </div>
      <div class="plant-body">
        <h3>${escapeHtml(p.name)}</h3>
        <p class="plant-desc">${escapeHtml(p.description)}</p>
        <div class="plant-meta">
          <div class="plant-price">NPR ${p.price.toLocaleString()}<br><small>per plant</small></div>
          <div class="plant-stock">${p.stock} in stock</div>
        </div>
        <div class="plant-actions">
          <button class="btn btn-outline btn-sm" data-add-cart="${p.id}">Add to Cart</button>
          <button class="btn btn-primary btn-sm" data-buy-now="${p.id}">Buy Now</button>
        </div>
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-add-cart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const plant = ALL_PLANTS.find((p) => p.id === Number(btn.dataset.addCart));
      LocalCart.add(plant, 1);
      updateCartBadge();
      showToast(`${plant.name} added to cart.`);
    });
  });

  grid.querySelectorAll("[data-buy-now]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const plant = ALL_PLANTS.find((p) => p.id === Number(btn.dataset.buyNow));
      openPaymentModal(plant);
    });
  });
}

document.addEventListener("DOMContentLoaded", loadPlants);
