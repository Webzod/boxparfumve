const products = window.BOX_PARFUM_PRODUCTS;
const contactForm = document.querySelector("[data-contact-form]");
const shippingFields = document.querySelector("[data-shipping-fields]");
const shippingNote = document.querySelector("[data-shipping-note]");
const deliveryMethod = document.querySelector("[data-delivery-method]");
const orderList = document.querySelector("[data-order-list]");
const formatterUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatterBs = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let orderItems = loadOrderItems();
let inquiryId = loadInquiryId();
let exchangeRate = window.BOX_PARFUM_RATE.rate;
let exchangeRateUpdatedAt = window.BOX_PARFUM_RATE.updatedAt;

function showContactError(message, error) {
  console.error(message, error);
  document.querySelector("[data-contact-status]").textContent = "No pudimos recuperar tu pedido. Vuelve al catálogo e inténtalo otra vez.";
}

function loadOrderItems() {
  try {
    const savedOrder = sessionStorage.getItem("box-parfum-order");
    if (!savedOrder) return [];

    const parsedOrder = JSON.parse(savedOrder);
    if (!Array.isArray(parsedOrder.items)) throw new Error("El pedido guardado no contiene una lista de productos.");

    return parsedOrder.items.filter(([id, quantity]) => (
      products.some((product) => product.id === id) &&
      Number.isInteger(quantity) &&
      quantity > 0
    ));
  } catch (error) {
    showContactError("No se pudo recuperar el pedido guardado.", error);
    return [];
  }
}

function loadInquiryId() {
  try {
    const savedId = sessionStorage.getItem("box-parfum-inquiry");
    return products.some((product) => product.id === savedId) ? savedId : "";
  } catch (error) {
    console.error("No se pudo recuperar la fragancia consultada.", error);
    return "";
  }
}

function getOrderTotal(items = orderItems) {
  return items.reduce((sum, [id, quantity]) => {
    const product = products.find((item) => item.id === id);
    return sum + (product ? product.priceUsd * quantity : 0);
  }, 0);
}

function formatBolivares(amount) {
  if (!Number.isFinite(exchangeRate)) return "Equivalente en Bs no disponible";
  return `≈ Bs ${formatterBs.format(amount * exchangeRate)}`;
}

function updateDeliveryMethod() {
  const hasOrder = orderItems.length > 0;
  const selectedMethod = contactForm.querySelector('input[name="deliveryMethod"]:checked')?.value;
  const showShippingFields = hasOrder && selectedMethod === "delivery";
  const showShippingNote = hasOrder && selectedMethod === "coordinate";

  deliveryMethod.hidden = !hasOrder;
  shippingFields.hidden = !showShippingFields;
  shippingNote.hidden = !showShippingNote;
  document.querySelector("#contact-state").required = showShippingFields;
  document.querySelector("#contact-city").required = showShippingFields;
  document.querySelector("#contact-address").required = showShippingFields;
}

function renderOrderSummary() {
  const hasOrder = orderItems.length > 0;
  const inquiryProduct = !hasOrder && inquiryId
    ? products.find((product) => product.id === inquiryId)
    : null;
  const hasSelection = hasOrder || Boolean(inquiryProduct);
  const selectedItems = hasOrder
    ? orderItems
    : inquiryProduct ? [[inquiryProduct.id, 1]] : [];
  const total = getOrderTotal(selectedItems);

  document.querySelector("[data-order-empty]").hidden = hasSelection;
  document.querySelector("[data-order-total]").hidden = !hasSelection;
  document.querySelector("[data-order-rate]").hidden = !hasSelection;
  document.querySelector("[data-submit-label]").firstChild.textContent = hasOrder
    ? "Enviar pedido por WhatsApp "
    : "Enviar consulta por WhatsApp ";
  document.querySelector("[data-message-label]").textContent = hasOrder
    ? "Notas para la tienda (opcional)"
    : "¿En qué podemos ayudarte?";
  document.querySelector("[data-form-note]").textContent = hasOrder
    ? "Al continuar, WhatsApp abrirá el pedido para que lo revises y lo envíes. El sitio no almacena tus datos ni procesa pagos."
    : "Al continuar, WhatsApp abrirá tu consulta para que la revises y la envíes. El sitio no almacena tus datos ni procesa pagos.";
  document.querySelector("#contact-message").required = !hasSelection;

  orderList.replaceChildren();
  selectedItems.forEach(([id, quantity]) => {
    const product = products.find((item) => item.id === id);
    if (!product) return;

    const row = document.createElement("div");
    row.className = "order-summary-item";
    const productInfo = document.createElement("div");
    productInfo.className = "order-item-info";
    const title = document.createElement("strong");
    title.textContent = product.name;
    const price = document.createElement("span");
    price.textContent = `${formatterUSD.format(product.priceUsd)} c/u · ${formatterUSD.format(product.priceUsd * quantity)}`;
    productInfo.append(title, price);

    const quantityControl = document.createElement("div");
    quantityControl.className = "order-quantity-control";
    quantityControl.setAttribute("aria-label", `Cantidad de ${product.name}`);
    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.dataset.orderChange = "-1";
    decrease.dataset.productId = id;
    decrease.setAttribute("aria-label", quantity === 1
      ? `Quitar ${product.name} del pedido`
      : `Quitar una unidad de ${product.name}`);
    decrease.textContent = "−";
    const quantityOutput = document.createElement("output");
    quantityOutput.setAttribute("aria-live", "polite");
    quantityOutput.textContent = String(quantity);
    const increase = document.createElement("button");
    increase.type = "button";
    increase.dataset.orderChange = "1";
    increase.dataset.productId = id;
    increase.setAttribute("aria-label", `Agregar una unidad de ${product.name}`);
    increase.textContent = "+";
    quantityControl.append(decrease, quantityOutput, increase);
    row.append(productInfo, quantityControl);
    orderList.append(row);
  });

  document.querySelector("[data-order-usd]").textContent = formatterUSD.format(total);
  document.querySelector("[data-order-bs]").textContent = formatBolivares(total);
  const rateNote = document.querySelector("[data-order-rate]");
  if (!hasSelection) {
    rateNote.textContent = "";
  } else if (Number.isFinite(exchangeRate) && exchangeRateUpdatedAt) {
    const updatedAt = new Intl.DateTimeFormat("es-VE", {
      timeZone: "America/Caracas",
      dateStyle: "short",
      timeStyle: "short"
    }).format(new Date(exchangeRateUpdatedAt));
    rateNote.textContent = `Tasa oficial BCV publicada ${updatedAt} (hora de Venezuela). Precios referenciales; confirma el total antes de comprar.`;
  } else {
    rateNote.textContent = "No se pudo consultar la tasa oficial. El equivalente en bolívares no está disponible.";
  }

  updateDeliveryMethod();
}

function saveUpdatedOrder() {
  try {
    if (orderItems.length) {
      sessionStorage.setItem("box-parfum-order", JSON.stringify({ items: orderItems }));
    } else {
      sessionStorage.removeItem("box-parfum-order");
    }
  } catch (error) {
    console.error("No se pudo guardar la cantidad actualizada del pedido.", error);
    document.querySelector("[data-contact-status]").textContent = "No se pudo guardar el cambio en el navegador; el pedido actual sí está actualizado.";
  }
}

function buildWhatsAppMessage(formData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const note = String(formData.get("message") || "").trim();
  const lines = [
    orderItems.length ? "Hola, quiero coordinar este pedido de Box Parfum:" : "Hola, tengo una consulta para Box Parfum:",
    "",
    `Nombre: ${name}`,
    `Correo: ${email}`
  ];

  if (orderItems.length) {
    lines.push("", "Fragancias:");
    orderItems.forEach(([id, quantity]) => {
      const product = products.find((item) => item.id === id);
      if (product) {
        lines.push(`• ${product.name} x${quantity} — ${formatterUSD.format(product.priceUsd * quantity)}`);
      }
    });

    const total = getOrderTotal();
    lines.push(`Subtotal referencial: ${formatterUSD.format(total)}`);
    if (Number.isFinite(exchangeRate)) {
      lines.push(`Equivalente referencial: ${formatBolivares(total)}`);
      lines.push(`Tasa BCV publicada: Bs ${formatterBs.format(exchangeRate)} por USD`);
    } else {
      lines.push("La tasa y el equivalente en bolívares están pendientes de confirmación.");
    }

    if (formData.get("deliveryMethod") === "delivery") {
      lines.push(
        "",
        "Entrega: Envío a domicilio",
        `Estado: ${String(formData.get("state") || "")}`,
        `Ciudad o municipio: ${String(formData.get("city") || "").trim()}`,
        `Dirección: ${String(formData.get("address") || "").trim()}`
      );
    } else {
      lines.push("", "Entrega: Coordinar opciones por WhatsApp");
    }
  } else if (inquiryId) {
    const product = products.find((item) => item.id === inquiryId);
    if (product) {
      lines.push(`Fragancia de interés: ${product.name} — precio referencial ${formatterUSD.format(product.priceUsd)}`);
    }
  }

  if (note) lines.push("", `${orderItems.length ? "Notas" : "Consulta"}: ${note}`);
  lines.push("", "Los precios son referenciales y deben confirmarse antes de comprar.");
  lines.push("¿Me confirman disponibilidad, precio definitivo y opciones de entrega?");
  return lines.join("\n");
}

orderList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-order-change]");
  if (!button) return;

  const productId = button.dataset.productId;
  const change = Number(button.dataset.orderChange);
  const itemIndex = orderItems.findIndex(([id]) => id === productId);
  if (itemIndex < 0) return;

  const nextQuantity = orderItems[itemIndex][1] + change;
  orderItems = nextQuantity > 0
    ? orderItems.map(([id, quantity]) => id === productId ? [id, nextQuantity] : [id, quantity])
    : orderItems.filter(([id]) => id !== productId);

  document.querySelector("[data-contact-status]").textContent = "";
  saveUpdatedOrder();
  renderOrderSummary();
});

contactForm.addEventListener("change", (event) => {
  if (event.target.name === "deliveryMethod") updateDeliveryMethod();
});

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!contactForm.reportValidity()) return;

  const message = buildWhatsAppMessage(new FormData(contactForm));
  const phone = window.BOX_PARFUM_CONFIG.whatsappNumber.replace(/\D/g, "");
  const baseUrl = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  window.open(`${baseUrl}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");

  document.querySelector("[data-contact-status]").textContent = phone
    ? "WhatsApp se abrió con el pedido. Revísalo y confirma allí el envío."
    : "WhatsApp abrió el mensaje. Configura el número del negocio en products.js para dirigirlo a Box Parfum.";
});

window.addEventListener("box-parfum-rate-updated", (event) => {
  exchangeRate = event.detail.rate;
  exchangeRateUpdatedAt = event.detail.updatedAt;
  renderOrderSummary();
});

renderOrderSummary();
