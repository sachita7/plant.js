// auth.js — handles the login and register forms

function showFormMsg(el, message, type) {
  el.textContent = message;
  el.className = `form-msg show ${type}`;
}

async function afterAuthSuccess(token, user) {
  Auth.setSession(token, user);

  const pendingPlantId = localStorage.getItem("plantshop_pending_buy");
  const redirect = localStorage.getItem("plantshop_redirect_after_login") || "index.html";
  localStorage.removeItem("plantshop_redirect_after_login");

  showToast(`Welcome, ${user.name.split(" ")[0]}!`);
  setTimeout(() => {
    window.location.href = pendingPlantId ? "plants.html" : redirect;
  }, 500);
}

function initLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form) return;
  const msg = document.getElementById("formMsg");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = "Logging in…";

    try {
      const data = await apiRequest("/auth/login", { method: "POST", body: { email, password } });
      showFormMsg(msg, data.message, "success");
      afterAuthSuccess(data.token, data.user);
    } catch (err) {
      showFormMsg(msg, err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Log In";
    }
  });
}

function initRegisterForm() {
  const form = document.getElementById("registerForm");
  if (!form) return;
  const msg = document.getElementById("formMsg");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirm = form.confirmPassword.value;
    const btn = form.querySelector('button[type="submit"]');

    if (password !== confirm) {
      showFormMsg(msg, "Passwords do not match.", "error");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Creating account…";

    try {
      const data = await apiRequest("/auth/register", { method: "POST", body: { name, email, password } });
      showFormMsg(msg, data.message, "success");
      afterAuthSuccess(data.token, data.user);
    } catch (err) {
      showFormMsg(msg, err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Create Account";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initLoginForm();
  initRegisterForm();

  // If already logged in, bounce away from auth pages
  if (Auth.isLoggedIn() && (document.getElementById("loginForm") || document.getElementById("registerForm"))) {
    // allow it — user might want to switch accounts — so we don't force redirect
  }
});
