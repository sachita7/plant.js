// payment.js — the "Buy Now" payment modal: pick quantity, pick eSewa or
// Bank transfer, then create a real order via the backend and either
// redirect to eSewa or submit a bank transfer reference for confirmation.

let CURRENT_PLANT = null;
let CURRENT_QTY = 1;
let CURRENT_METHOD = null;

function paymentModalEl() { return document.getElementById("paymentModal"); }

function openPaymentModal(plant) {
  if (!Auth.isLoggedIn()) {
    localStorage.setItem("plantshop_redirect_after_login", "plants.html");
    localStorage.setItem("plantshop_pending_buy", JSON.stringify({ id: plant.id }));
    showToast("Please log in to continue to payment.");
    setTimeout(() => (window.location.href = "login.html"), 700);
    return;
  }

  CURRENT_PLANT = plant;
  CURRENT_QTY = 1;
  CURRENT_METHOD = null;

  const modal = paymentModalEl();
  modal.querySelector("[data-pay-img]").src = plant.image_url;
  modal.querySelector("[data-pay-img]").alt = plant.name;
  modal.querySelector("[data-pay-name]").textContent = plant.name;
  modal.querySelector("[data-pay-unit-price]").textContent = `NPR ${plant.price.toLocaleString()} / plant`;
  modal.querySelectorAll('input[name="payMethod"]').forEach((r) => (r.checked = false));
  modal.querySelectorAll(".pay-method").forEach((el) => el.classList.remove("selected"));
  modal.querySelector("[data-bank-box]").classList.remove("show");
  modal.querySelector("[data-esewa-box]").classList.remove("show");
  modal.querySelector("[data-bank-ref]").value = "";
  modal.querySelector("[data-pay-step-success]").style.display = "none";
  modal.querySelector("[data-pay-step-main]").style.display = "block";

  updateModalQty();
  modal.classList.add("open");
}

function closePaymentModal() {
  paymentModalEl()?.classList.remove("open");
}

function updateModalQty() {
  const modal = paymentModalEl();
  modal.querySelector("[data-qty-value]").textContent = CURRENT_QTY;
  const total = CURRENT_PLANT.price * CURRENT_QTY;
  modal.querySelector("[data-pay-total]").textContent = `NPR ${total.toLocaleString()}`;
}

function selectPaymentMethod(method) {
  CURRENT_METHOD = method;
  const modal = paymentModalEl();
  modal.querySelectorAll(".pay-method").forEach((el) => {
    el.classList.toggle("selected", el.dataset.method === method);
  });
  modal.querySelector(`input[name="payMethod"][value="${method}"]`).checked = true;

  modal.querySelector("[data-bank-box]").classList.toggle("show", method === "bank");
  modal.querySelector("[data-esewa-box]").classList.toggle("show", method === "esewa");

  if (method === "bank") loadBankDetails();
}

async function loadBankDetails() {
  const box = document.querySelector("[data-bank-fields]");
  try {
    const data = await apiRequest("/payment/bank/details", { auth: true });
    box.innerHTML = `
      <dt>Bank</dt><dd>${escapeHtml(data.bank.bank_name)}</dd>
      <dt>Account name</dt><dd>${escapeHtml(data.bank.account_name)}</dd>
      <dt>Account no.</dt><dd>${escapeHtml(data.bank.account_number)}</dd>
      <dt>Branch</dt><dd>${escapeHtml(data.bank.branch)}</dd>
    `;
  } catch (err) {
    box.innerHTML = `<dd style="color:var(--danger);">Couldn't load bank details.</dd>`;
  }
}

async function handlePayNow() {
  if (!CURRENT_METHOD) {
    showToast("Please choose a payment method.");
    return;
  }

  const payBtn = document.querySelector("[data-pay-submit]");
  payBtn.disabled = true;
  payBtn.textContent = "Processing…";

  try {
    // 1. Create a real pending order in the database
    const orderRes = await apiRequest("/orders", {
      method: "POST",
      auth: true,
      body: { plant_id: CURRENT_PLANT.id, quantity: CURRENT_QTY, payment_method: CURRENT_METHOD }
    });
    const order = orderRes.order;

    if (CURRENT_METHOD === "esewa") {
      // 2a. Get signed eSewa form fields and auto-submit to eSewa's gateway
      const initRes = await apiRequest("/payment/esewa/initiate", {
        method: "POST",
        auth: true,
        body: { order_id: order.id }
      });
      submitToEsewa(initRes.payment_url, initRes.fields);
      return; // page will navigate away
    }

    // 2b. Bank transfer: submit the reference number for manual verification
    const ref = document.querySelector("[data-bank-ref]").value.trim();
    if (!ref) {
      showToast("Please enter your bank transfer reference number.");
      payBtn.disabled = false;
      payBtn.textContent = "Complete Payment";
      return;
    }

    await apiRequest("/payment/bank/confirm", {
      method: "POST",
      auth: true,
      body: { order_id: order.id, reference_number: ref }
    });

    LocalCart.remove(CURRENT_PLANT.id);
    updateCartBadge();

    const modal = paymentModalEl();
    modal.querySelector("[data-pay-step-main]").style.display = "none";
    const successStep = modal.querySelector("[data-pay-step-success]");
    successStep.style.display = "block";
    successStep.querySelector("[data-success-msg]").textContent =
      `We've recorded your transfer for order #${order.id}. Our team will confirm it against the bank statement shortly.`;
  } catch (err) {
    showToast(err.message || "Payment could not be started.");
  } finally {
    payBtn.disabled = false;
    payBtn.textContent = "Complete Payment";
  }
}

function submitToEsewa(url, fields) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = url;
  Object.entries(fields).forEach(([key, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

function initPaymentModal() {
  const modal = paymentModalEl();
  if (!modal) return;

  modal.querySelector("[data-close-modal]").addEventListener("click", closePaymentModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closePaymentModal(); });

  modal.querySelector("[data-qty-minus]").addEventListener("click", () => {
    if (CURRENT_QTY > 1) { CURRENT_QTY--; updateModalQty(); }
  });
  modal.querySelector("[data-qty-plus]").addEventListener("click", () => {
    CURRENT_QTY++; updateModalQty();
  });

  modal.querySelectorAll(".pay-method").forEach((el) => {
    el.addEventListener("click", () => selectPaymentMethod(el.dataset.method));
  });

  modal.querySelector("[data-pay-submit]").addEventListener("click", handlePayNow);
  modal.querySelector("[data-pay-done]").addEventListener("click", () => {
    closePaymentModal();
    window.location.href = "orders.html";
  });
}

document.addEventListener("DOMContentLoaded", initPaymentModal);
