const products = window.BOX_PARFUM_PRODUCTS;
const state = {
  filter: "todos",
  search: "",
  cart: new Map(),
  rate: window.BOX_PARFUM_RATE.rate
};
const productGrid = document.querySelector("[data-product-grid]");
const cartDrawer = document.querySelector("[data-cart-drawer]");
const backdrop = document.querySelector("[data-drawer-backdrop]");
const toast = document.querySelector("[data-toast]");
const cartTrigger = document.querySelector("[data-open-cart]");
let toastTimer;

function formatUsd(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);
}

function formatBolivares(amount) {
  if (!Number.isFinite(state.rate)) return "Tasa BCV no disponible";
  const formattedAmount = new Intl.NumberFormat("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount * state.rate);
  return `≈ Bs ${formattedAmount}`;
}

function renderProducts() {
  const query = state.search.trim().toLocaleLowerCase("es");
  const visibleProducts = products.filter((product) => {
    const matchesFilter = state.filter === "todos" || product.category === state.filter;
    const searchableText = `${product.name} ${product.categoryLabel} ${product.description}`.toLocaleLowerCase("es");
    return matchesFilter && (!query || searchableText.includes(query));
  });

  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card reveal is-visible">
      <div class="product-image-wrap">
        <img src="${product.image}" alt="${product.alt}" loading="lazy">
        <span class="product-tag">SELECCIÓN BOX</span>
        <button class="product-add" type="button" data-add="${product.id}" aria-label="Agregar ${product.name} a mi pedido">+</button>
      </div>
      <div class="product-info">
        <p class="product-category">${product.categoryLabel}</p>
        <h3>${product.name}</h3>
        <p class="product-description">${product.description}</p>
        <div class="product-price">
          <span class="reference-price-label">PRECIO REFERENCIAL</span>
          <strong>${formatUsd(product.priceUsd)}</strong>
        </div>
        <p class="product-price-bs" data-price-bs="${product.id}">${formatBolivares(product.priceUsd)}</p>
        <a class="product-price-link" href="contact.html" data-product-inquiry="${product.id}">Consultar disponibilidad <span aria-hidden="true">→</span></a>
      </div>
    </article>
  `).join("");

  document.querySelector("[data-empty-state]").hidden = visibleProducts.length > 0;
  document.querySelector("[data-catalog-note]").textContent = query || state.filter !== "todos"
    ? `${visibleProducts.length} ${visibleProducts.length === 1 ? "fragancia encontrada" : "fragancias encontradas"}`
    : `${visibleProducts.length} fragancias en la selección.`;
}

function renderFilterCounts() {
  document.querySelectorAll("[data-filter-count]").forEach((counter) => {
    const filter = counter.dataset.filterCount;
    const count = filter === "todos"
      ? products.length
      : products.filter((product) => product.category === filter).length;
    counter.textContent = String(count).padStart(2, "0");
  });
}

function renderCart() {
  const entries = [...state.cart.entries()];
  const itemCount = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
  const subtotal = entries.reduce((sum, [id, quantity]) => {
    const product = products.find((item) => item.id === id);
    return sum + (product ? product.priceUsd * quantity : 0);
  }, 0);
  const empty = document.querySelector("[data-cart-empty]");
  const footer = document.querySelector("[data-drawer-footer]");

  document.querySelectorAll("[data-cart-count]").forEach((count) => {
    count.textContent = String(itemCount);
  });
  empty.classList.toggle("is-visible", entries.length === 0);
  footer.classList.toggle("is-hidden", entries.length === 0);
  document.querySelector("[data-cart-items]").innerHTML = entries.map(([id, quantity]) => {
    const product = products.find((item) => item.id === id);
    if (!product) return "";
    return `
      <article class="cart-item">
        <img src="${product.image}" alt="">
        <div>
          <h3>${product.name}</h3>
          <p>Precio referencial: ${formatUsd(product.priceUsd)} c/u</p>
          <p class="cart-item-subtotal">${formatUsd(product.priceUsd * quantity)} · ${formatBolivares(product.priceUsd * quantity)}</p>
          <div class="quantity-control" aria-label="Cantidad de ${product.name}">
            <button type="button" data-quantity="${id}" data-change="-1" aria-label="Quitar una unidad de ${product.name}">−</button>
            <span>${quantity}</span>
            <button type="button" data-quantity="${id}" data-change="1" aria-label="Agregar una unidad de ${product.name}">+</button>
          </div>
        </div>
        <button class="cart-item-remove" type="button" data-remove="${id}" aria-label="Eliminar ${product.name} del pedido">×</button>
      </article>
    `;
  }).join("");
  document.querySelector("[data-cart-total-usd]").textContent = formatUsd(subtotal);
  document.querySelector("[data-cart-total-bs]").textContent = formatBolivares(subtotal);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function setCartOpen(isOpen, restoreFocus = false) {
  cartDrawer.classList.toggle("is-open", isOpen);
  backdrop.classList.toggle("is-open", isOpen);
  cartDrawer.setAttribute("aria-hidden", String(!isOpen));
  cartTrigger.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("cart-open", isOpen);

  if (isOpen) {
    document.querySelector("[data-close-cart]").focus();
  } else if (restoreFocus) {
    cartTrigger.focus();
  }
}

function saveOrderForContact() {
  try {
    sessionStorage.setItem("box-parfum-order", JSON.stringify({ items: [...state.cart.entries()] }));
    sessionStorage.removeItem("box-parfum-inquiry");
    return true;
  } catch (error) {
    console.error("No se pudo preparar el pedido para la página de contacto.", error);
    showToast("No pudimos preparar el pedido. Inténtalo otra vez.");
    return false;
  }
}

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle("is-active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
    });
    renderProducts();
  });
});

document.querySelector("[data-search]").addEventListener("input", (event) => {
  state.search = event.target.value;
  renderProducts();
});

productGrid.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  const inquiryLink = event.target.closest("[data-product-inquiry]");

  if (addButton) {
    const product = products.find((item) => item.id === addButton.dataset.add);
    if (!product) return;
    state.cart.set(product.id, (state.cart.get(product.id) || 0) + 1);
    renderCart();
    showToast(`${product.name} agregado a tu pedido`);
    return;
  }

  if (inquiryLink) {
    const product = products.find((item) => item.id === inquiryLink.dataset.productInquiry);
    if (!product) return;
    try {
      sessionStorage.removeItem("box-parfum-order");
      sessionStorage.setItem("box-parfum-inquiry", product.id);
    } catch (error) {
      console.error("No se pudo preparar la consulta de fragancia.", error);
      event.preventDefault();
      showToast("No pudimos preparar la consulta. Inténtalo otra vez.");
    }
  }
});

document.querySelector("[data-cart-items]").addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");

  if (removeButton) {
    state.cart.delete(removeButton.dataset.remove);
    renderCart();
    return;
  }
  if (!quantityButton) return;

  const id = quantityButton.dataset.quantity;
  const nextQuantity = (state.cart.get(id) || 0) + Number(quantityButton.dataset.change);
  if (nextQuantity <= 0) state.cart.delete(id);
  else state.cart.set(id, nextQuantity);
  renderCart();
});

cartTrigger.addEventListener("click", () => setCartOpen(true));
document.querySelectorAll("[data-close-cart]").forEach((button) => {
  button.addEventListener("click", () => setCartOpen(false, true));
});
backdrop.addEventListener("click", () => setCartOpen(false, true));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && cartDrawer.classList.contains("is-open")) setCartOpen(false, true);
});

document.querySelector("[data-checkout]").addEventListener("click", () => {
  if (state.cart.size === 0) return;
  if (!saveOrderForContact()) return;
  window.location.href = "contact.html";
});

window.addEventListener("box-parfum-rate-updated", (event) => {
  state.rate = event.detail.rate;
  renderProducts();
  renderCart();
});

document.querySelectorAll('a[href="contact.html"]:not([data-product-inquiry])').forEach((link) => {
  link.addEventListener("click", (event) => {
    if (state.cart.size > 0) {
      if (!saveOrderForContact()) event.preventDefault();
      return;
    }

    try {
      sessionStorage.removeItem("box-parfum-order");
      sessionStorage.removeItem("box-parfum-inquiry");
    } catch (error) {
      console.error("No se pudo limpiar el pedido anterior.", error);
      event.preventDefault();
      showToast("No pudimos preparar la consulta. Inténtalo otra vez.");
    }
  });
});

renderFilterCounts();
renderProducts();
renderCart();
