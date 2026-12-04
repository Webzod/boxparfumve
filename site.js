const THEME_STORAGE_KEY = "box-parfum-theme";
const EXCHANGE_RATE_URL = "https://ve.dolarapi.com/v1/dolares/oficial";

window.BOX_PARFUM_RATE = { rate: null, updatedAt: null, error: null };

function applyTheme(theme, persist = false) {
  const isLight = theme === "light";

  if (isLight) {
    document.documentElement.dataset.theme = "light";
  } else {
    delete document.documentElement.dataset.theme;
  }

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", isLight ? "#f5f0e6" : "#090909");

  const toggle = document.querySelector("[data-theme-toggle]");
  const label = document.querySelector("[data-theme-label]");
  if (toggle) {
    const nextAction = isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
    toggle.setAttribute("aria-pressed", String(isLight));
    toggle.setAttribute("aria-label", nextAction);
    toggle.title = nextAction;
  }
  if (label) label.textContent = isLight ? "Oscuro" : "Claro";

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isLight ? "light" : "dark");
    } catch (error) {
      console.error("No se pudo guardar la preferencia de tema.", error);
    }
  }
}

function initThemeToggle() {
  let savedTheme = "dark";
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY) === "light") savedTheme = "light";
  } catch (error) {
    console.error("No se pudo leer la preferencia de tema.", error);
  }

  applyTheme(savedTheme);
  const toggle = document.querySelector("[data-theme-toggle]");
  if (!toggle) return;

  toggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    applyTheme(nextTheme, true);
  });
}

function initRevealAnimations() {
  const elements = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    elements.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      currentObserver.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  elements.forEach((element) => observer.observe(element));
}

function renderRateStatus(rateInfo) {
  const statuses = document.querySelectorAll("[data-rate-status]");
  if (!statuses.length) return;

  let message = "consultando tasa oficial…";
  if (rateInfo.error) {
    message = "no disponible; la conversión a Bs está temporalmente desactivada";
  } else if (Number.isFinite(rateInfo.rate)) {
    const updatedAt = new Intl.DateTimeFormat("es-VE", {
      timeZone: "America/Caracas",
      dateStyle: "short",
      timeStyle: "short"
    }).format(new Date(rateInfo.updatedAt));
    const formattedRate = new Intl.NumberFormat("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(rateInfo.rate);
    message = `1 USD = Bs ${formattedRate} · actualizada ${updatedAt} (Venezuela)`;
  }

  statuses.forEach((status) => {
    status.textContent = message;
  });
}

async function updateExchangeRate() {
  try {
    const response = await fetch(EXCHANGE_RATE_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`La fuente de tasa respondió con HTTP ${response.status}.`);

    const data = await response.json();
    const rate = Number(data.promedio);
    const updatedAt = new Date(data.fechaActualizacion);
    if (!Number.isFinite(rate) || rate <= 0 || Number.isNaN(updatedAt.getTime())) {
      throw new Error("La fuente de tasa devolvió datos incompletos o inválidos.");
    }

    window.BOX_PARFUM_RATE = { rate, updatedAt: updatedAt.toISOString(), error: null };
  } catch (error) {
    console.error("No se pudo actualizar la tasa oficial del dólar.", error);
    window.BOX_PARFUM_RATE = { rate: null, updatedAt: null, error: error.message };
  }

  renderRateStatus(window.BOX_PARFUM_RATE);
  window.dispatchEvent(new CustomEvent("box-parfum-rate-updated", { detail: window.BOX_PARFUM_RATE }));
}

document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

initThemeToggle();
initRevealAnimations();
renderRateStatus(window.BOX_PARFUM_RATE);
updateExchangeRate();
window.setInterval(updateExchangeRate, 30 * 60_000);
