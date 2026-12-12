import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  CURRENCY,
  STORE_NAME,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  WHATSAPP_NUMBER,
} from "./config.js";

const supabaseReady =
  SUPABASE_URL !== "YOUR_SUPABASE_URL" &&
  SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";
const supabase = supabaseReady
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const grid = document.querySelector("#product-grid");
const categoryFilter = document.querySelector("#category-filter");
const searchInput = document.querySelector("#product-search");
const countLabel = document.querySelector("#product-count");
const cartDialog = document.querySelector("#cart-dialog");
const adminDialog = document.querySelector("#admin-dialog");
const productForm = document.querySelector("#product-form");
const loginForm = document.querySelector("#admin-login-form");
const adminPanel = document.querySelector("#admin-panel");
const toast = document.querySelector("#toast");

let products = [];
let isAdmin = false;
let toastTimer;
let cart = loadCart();

document.querySelector("#current-year").textContent = new Date().getFullYear();
document.querySelector("#admin-open").addEventListener("click", openAdmin);
document.querySelector("#cart-open").addEventListener("click", () => {
  renderCart();
  cartDialog.showModal();
});
document.querySelector("#checkout-button").addEventListener("click", checkout);
document.querySelector("#admin-logout").addEventListener("click", signOutAdmin);
document.querySelector("#cancel-edit").addEventListener("click", resetProductForm);
categoryFilter.addEventListener("change", renderProducts);
searchInput.addEventListener("input", renderProducts);
productForm.addEventListener("submit", saveProduct);
loginForm.addEventListener("submit", signInAdmin);

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(button.dataset.close).close());
});

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

renderCart();
loadProducts();

async function loadProducts() {
  if (!supabase) {
    countLabel.textContent = "Configura Supabase para publicar tu colección.";
    grid.innerHTML = '<div class="empty-state"><span class="empty-symbol">✳</span><h3>Tu próxima colección empieza aquí.</h3><p>Conecta Supabase siguiendo los pasos del archivo README.md para mostrar tus productos.</p></div>';
    return;
  }

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, image_url, category")
    .order("created_at", { ascending: false });

  if (error) {
    countLabel.textContent = "No se pudo cargar la colección.";
    grid.innerHTML = '<div class="empty-state"><h3>No pudimos cargar los productos.</h3><p>Revisa la conexión y las políticas de Supabase.</p></div>';
    showToast(`Error al cargar productos: ${error.message}`);
    return;
  }

  products = data ?? [];
  renderCategories();
  renderProducts();
  renderCart();
}

function renderCategories() {
  const selected = categoryFilter.value;
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))].sort();
  categoryFilter.replaceChildren(new Option("Todas las piezas", ""));
  for (const category of categories) categoryFilter.add(new Option(category, category));
  categoryFilter.value = categories.includes(selected) ? selected : "";
}

function renderProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase("es");
  const category = categoryFilter.value;
  const filtered = products.filter((product) => {
    const matchesCategory = !category || product.category === category;
    const matchesSearch =
      !query ||
      `${product.name} ${product.description} ${product.category}`.toLocaleLowerCase("es").includes(query);
    return matchesCategory && matchesSearch;
  });

  countLabel.textContent = `${filtered.length} ${filtered.length === 1 ? "pieza" : "piezas"}`;
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state"><span class="empty-symbol">✳</span><h3>${products.length ? "No encontramos esa pieza." : "Pronto habrá novedades."}</h3><p>${products.length ? "Prueba con otra búsqueda o categoría." : "Estamos preparando una colección para ti."}</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map((product, index) => `
    <article class="product-card">
      <div class="product-image-wrap">
        <img class="product-image" src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy" />
        <span class="product-index">${String(index + 1).padStart(2, "0")}</span>
        <button class="quick-add" type="button" data-add="${escapeHtml(product.id)}" aria-label="Agregar ${escapeHtml(product.name)} a la bolsa">+</button>
      </div>
      <div class="product-info">
        <div><span class="product-category">${escapeHtml(product.category)}</span><h3>${escapeHtml(product.name)}</h3></div>
        <span class="product-price">${formatPrice(product.price)}</span>
      </div>
      <p class="product-description">${escapeHtml(product.description)}</p>
      <button class="product-add" type="button" data-add="${escapeHtml(product.id)}">Agregar a la bolsa <span aria-hidden="true">↗</span></button>
    </article>
  `).join("");

  grid.querySelectorAll("[data-add]").forEach((button) => {
    button.addEventListener("click", () => addToCart(button.dataset.add));
  });
}

function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;
  const existing = cart.find((item) => item.id === productId);
  if (existing) existing.quantity += 1;
  else cart.push({ id: product.id, quantity: 1 });
  saveCart();
  showToast(`${product.name} se agregó a tu bolsa.`);
}

function renderCart() {
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  document.querySelector("#cart-count").textContent = String(itemCount);
  const cartItems = document.querySelector("#cart-items");
  const availableItems = cart
    .map((item) => ({ ...item, product: products.find((product) => product.id === item.id) }))
    .filter((item) => item.product);

  if (!availableItems.length) {
    cartItems.innerHTML = '<div class="cart-empty"><span class="empty-symbol">✳</span><p>Tu bolsa está esperando algo especial.</p></div>';
    document.querySelector("#cart-total").textContent = formatPrice(0);
    document.querySelector("#checkout-button").disabled = true;
    return;
  }

  const total = availableItems.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
  document.querySelector("#cart-total").textContent = formatPrice(total);
  document.querySelector("#checkout-button").disabled = false;
  cartItems.innerHTML = availableItems.map(({ product, quantity }) => `
    <div class="cart-item">
      <img src="${escapeHtml(product.image_url)}" alt="" />
      <div class="cart-item-info"><span class="product-category">${escapeHtml(product.category)}</span><h3>${escapeHtml(product.name)}</h3><strong>${formatPrice(product.price)}</strong></div>
      <div class="quantity-control" aria-label="Cantidad">
        <button type="button" data-quantity="${escapeHtml(product.id)}" data-change="-1" aria-label="Quitar una unidad">−</button>
        <span>${quantity}</span>
        <button type="button" data-quantity="${escapeHtml(product.id)}" data-change="1" aria-label="Agregar una unidad">+</button>
      </div>
    </div>
  `).join("");
  cartItems.querySelectorAll("[data-quantity]").forEach((button) => {
    button.addEventListener("click", () => changeQuantity(button.dataset.quantity, Number(button.dataset.change)));
  });
}

function changeQuantity(productId, change) {
  const item = cart.find((entry) => entry.id === productId);
  if (!item) return;
  item.quantity += change;
  if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== productId);
  saveCart();
}

function checkout() {
  const validItems = cart
    .map((item) => ({ ...item, product: products.find((product) => product.id === item.id) }))
    .filter((item) => item.product);
  if (!validItems.length) return;
  if (!WHATSAPP_NUMBER) {
    showToast("Agrega el número de WhatsApp del negocio en config.js para activar los pedidos.");
    return;
  }

  const total = validItems.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
  const lines = validItems.map(({ product, quantity }) =>
    `• ${product.name} x${quantity} — ${formatPrice(Number(product.price) * quantity)}`,
  );
  const message = `Hola, quiero hacer un pedido en ${STORE_NAME}:\n\n${lines.join("\n")}\n\nTotal: ${formatPrice(total)}`;
  const number = WHATSAPP_NUMBER.replace(/\D/g, "");
  if (!number) {
    showToast("El número de WhatsApp en config.js no es válido.");
    return;
  }
  window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
}

function loadCart() {
  try {
    const stored = JSON.parse(localStorage.getItem("casa-lino-cart") ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((item) => typeof item.id === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
      : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("casa-lino-cart", JSON.stringify(cart));
  renderCart();
}

function formatPrice(value) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

async function openAdmin() {
  adminDialog.showModal();
  if (!supabase) {
    showToast("Configura Supabase antes de habilitar la administración.");
    return;
  }
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    showToast(`No se pudo verificar la sesión: ${error.message}`);
    return;
  }
  if (session) await authorizeAdmin(session.user.id);
}

async function signInAdmin(event) {
  event.preventDefault();
  if (!supabase) return;
  const formData = new FormData(loginForm);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) {
    showToast(`No se pudo iniciar sesión: ${error.message}`);
    return;
  }
  await authorizeAdmin(data.user.id);
}

async function authorizeAdmin(userId) {
  const { data, error } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) {
    showToast(`No se pudo verificar el permiso de administración: ${error.message}`);
    return;
  }
  if (!data) {
    await supabase.auth.signOut();
    showToast("Esta cuenta no tiene acceso al panel de administración.");
    return;
  }

  isAdmin = true;
  loginForm.classList.add("hidden");
  adminPanel.classList.remove("hidden");
  document.querySelector("#admin-description").classList.add("hidden");
  document.querySelector("#admin-title").textContent = "Panel de administración";
  await loadAdminProducts();
}

async function loadAdminProducts() {
  if (!isAdmin) return;
  const list = document.querySelector("#admin-products");
  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, image_url, category")
    .order("created_at", { ascending: false });
  if (error) {
    showToast(`No se pudieron cargar los productos: ${error.message}`);
    return;
  }

  list.innerHTML = data.length ? data.map((product) => `
    <div class="admin-product">
      <img src="${escapeHtml(product.image_url)}" alt="" />
      <div class="admin-product-info"><strong>${escapeHtml(product.name)}</strong><span>${formatPrice(product.price)} · ${escapeHtml(product.category)}</span></div>
      <button class="text-button" type="button" data-edit="${escapeHtml(product.id)}">Editar</button>
      <button class="text-button text-danger" type="button" data-delete="${escapeHtml(product.id)}">Eliminar</button>
    </div>
  `).join("") : '<p class="admin-empty">Aún no hay productos. Agrega el primero arriba.</p>';

  list.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => editProduct(button.dataset.edit, data));
  });
  list.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => deleteProduct(button.dataset.delete));
  });
}

function editProduct(productId, adminProducts) {
  const product = adminProducts.find((item) => item.id === productId);
  if (!product) return;
  for (const [key, value] of Object.entries(product)) {
    if (productForm.elements.namedItem(key)) productForm.elements.namedItem(key).value = value ?? "";
  }
  document.querySelector("#save-product").innerHTML = 'Guardar cambios <span aria-hidden="true">↗</span>';
  document.querySelector("#cancel-edit").classList.remove("hidden");
  document.querySelector("#admin-title").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function saveProduct(event) {
  event.preventDefault();
  if (!isAdmin) return;
  const formData = new FormData(productForm);
  const id = String(formData.get("id"));
  const product = {
    name: String(formData.get("name")).trim(),
    description: String(formData.get("description")).trim(),
    price: Number(formData.get("price")),
    image_url: String(formData.get("image_url")).trim(),
    category: String(formData.get("category")).trim(),
  };
  if (!Number.isFinite(product.price) || product.price < 0) {
    showToast("El precio debe ser un número válido mayor o igual a cero.");
    return;
  }

  const { error } = id
    ? await supabase.from("products").update(product).eq("id", id)
    : await supabase.from("products").insert(product);
  if (error) {
    showToast(`No se pudo guardar el producto: ${error.message}`);
    return;
  }

  resetProductForm();
  await loadAdminProducts();
  await loadProducts();
  showToast(id ? "Los cambios se guardaron." : "El producto se agregó al catálogo.");
}

async function deleteProduct(productId) {
  if (!isAdmin || !window.confirm("¿Eliminar este producto del catálogo?")) return;
  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) {
    showToast(`No se pudo eliminar el producto: ${error.message}`);
    return;
  }
  cart = cart.filter((item) => item.id !== productId);
  saveCart();
  await loadAdminProducts();
  await loadProducts();
  showToast("El producto se eliminó del catálogo.");
}

function resetProductForm() {
  productForm.reset();
  productForm.elements.namedItem("id").value = "";
  document.querySelector("#save-product").innerHTML = 'Agregar producto <span aria-hidden="true">+</span>';
  document.querySelector("#cancel-edit").classList.add("hidden");
}

async function signOutAdmin() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    showToast(`No se pudo cerrar la sesión: ${error.message}`);
    return;
  }
  isAdmin = false;
  adminPanel.classList.add("hidden");
  loginForm.classList.remove("hidden");
  document.querySelector("#admin-description").classList.remove("hidden");
  document.querySelector("#admin-title").textContent = "Acceso de administración";
  loginForm.reset();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("toast-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("toast-visible"), 4200);
}
