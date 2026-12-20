const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const dashboard = document.querySelector("#dashboard");
const adminLogout = document.querySelector("#admin-logout");
const setupNotice = document.querySelector("#setup-notice");
const currentSectionTitle = document.querySelector("#current-section-title");
const metricGrid = document.querySelector("#metric-grid");
const recentOrders = document.querySelector("#recent-orders");
const sidebarOrderCount = document.querySelector("#sidebar-order-count");
const productForm = document.querySelector("#product-form");
const productList = document.querySelector("#product-list");
const productListSearch = document.querySelector("#product-list-search");
const productStatusFilter = document.querySelector("#product-status-filter");
const productResultCount = document.querySelector("#product-result-count");
const categoryForm = document.querySelector("#category-form");
const categoryList = document.querySelector("#category-list");
const eventForm = document.querySelector("#event-form");
const eventList = document.querySelector("#event-list");
const vipPlanForm = document.querySelector("#vip-plan-form");
const vipPlanList = document.querySelector("#vip-plan-list");
const orderList = document.querySelector("#order-list");
const orderSearch = document.querySelector("#order-search");
const orderStatusFilter = document.querySelector("#order-status-filter");
const orderResultCount = document.querySelector("#order-result-count");
const adminToast = document.querySelector("#admin-toast");

let store = null;
let toastTimer;
let categoryDraft = null;
const openCategoryIds = new Set();

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
  if (!response.ok) {
    const error = new Error(result.error || "A operação não foi concluída.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function message(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("is-error", isError);
}

function toast(text) {
  adminToast.textContent = text;
  adminToast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => adminToast.classList.remove("is-visible"), 3200);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function setAuthenticated(authenticated) {
  loginPanel.hidden = authenticated;
  dashboard.hidden = !authenticated;
  adminLogout.hidden = !authenticated;
}

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function parseRoleIds(value) {
  return [...new Set(value.split(/[,\s]+/).map((id) => id.trim()).filter(Boolean))];
}

function renderStatus() {
  const flags = [
    ["Pix", store.configuration.pixConfigured],
    ["Entrega na cidade", store.configuration.cityDeliveryConfigured],
    ["Login Discord", store.configuration.discordEnabled],
    ["Bot de cargos", store.configuration.discordBotEnabled],
  ];
  setupNotice.replaceChildren();
  const intro = document.createElement("strong");
  intro.textContent = "CONFIGURAÇÃO DO SERVIDOR";
  setupNotice.append(intro);
  flags.forEach(([label, enabled]) => {
    const badge = document.createElement("span");
    badge.className = enabled ? "config-badge is-ready" : "config-badge";
    badge.textContent = `${label}: ${enabled ? "configurado" : "pendente"}`;
    setupNotice.append(badge);
  });
  if (!store.configuration.pixConfigured || !store.configuration.cityDeliveryConfigured || !store.configuration.discordEnabled) {
    const help = document.createElement("p");
    help.textContent = "Configure Mercado Pago, a ponte de entrega da cidade e o Discord no arquivo .env e reinicie o servidor.";
    setupNotice.append(help);
  }

  renderDashboardOverview();
}

function fillProductCategories(selected = "") {
  const select = productForm.elements.category;
  select.replaceChildren();
  store.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    option.selected = category.id === selected;
    select.append(option);
  });
}

function fillProductSelect(select, selected = "") {
  select.replaceChildren();
  const none = document.createElement("option");
  none.value = "";
  none.textContent = "Nenhum";
  select.append(none);
  store.products.forEach((product) => {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = product.name;
    option.selected = product.id === selected;
    select.append(option);
  });
}

function makeButton(label, className, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function renderProducts() {
  fillProductCategories(productForm.elements.category.value);
  const eventProductSelect = eventForm.elements.productId;
  const eventProductValue = eventProductSelect.value;
  fillProductSelect(eventProductSelect, eventProductValue);
  productList.replaceChildren();
  const searchTerm = normalize(productListSearch.value);
  const status = productStatusFilter.value;
  const products = store.products.filter((product) => {
    const matchesSearch = normalize(`${product.name} ${product.description} ${product.category}`).includes(searchTerm);
    const matchesStatus = status === "all" ||
      (status === "active" && product.active) ||
      (status === "inactive" && !product.active) ||
      (status === "featured" && product.featured);
    return matchesSearch && matchesStatus;
  });
  productResultCount.textContent = `${products.length} de ${store.products.length} produtos`;
  if (!products.length) {
    productList.append(createEmpty(store.products.length ? "Nenhum produto corresponde a esses filtros." : "Nenhum produto cadastrado."));
    renderDashboardOverview();
    return;
  }

  products.forEach((product) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    const preview = document.createElement("div");
    preview.className = "list-thumbnail";
    if (product.image) {
      const image = document.createElement("img");
      image.src = product.image;
      image.alt = "";
      preview.append(image);
    } else {
      preview.textContent = product.artSymbol || "✦";
    }

    const details = document.createElement("div");
    details.className = "list-details";
    const title = document.createElement("strong");
    title.textContent = product.name;
    const categoryName = store.categories.find((category) => category.id === product.category)?.name || product.category;
    const meta = document.createElement("span");
    meta.textContent = `${categoryName} • ${formatCurrency(product.price)}`;
    const badges = document.createElement("div");
    badges.className = "row-badges";
    badges.append(makeBadge(product.active ? "ATIVO" : "INATIVO", product.active ? "success" : "muted"));
    if (product.featured) badges.append(makeBadge("DESTAQUE", "featured"));
    details.append(title, meta, badges);
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      makeButton("EDITAR", "admin-secondary", () => editProduct(product)),
      makeButton("EXCLUIR", "admin-danger", () => deleteProduct(product.id)),
    );
    row.append(preview, details, actions);
    productList.append(row);
  });
  renderDashboardOverview();
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function makeBadge(label, kind = "muted") {
  const badge = document.createElement("span");
  badge.className = `row-badge ${kind}`;
  badge.textContent = label;
  return badge;
}

function renderDashboardOverview() {
  if (!store) return;
  const paidOrders = store.orders.filter((order) => order.status === "paid");
  const pendingOrders = store.orders.filter((order) => order.status !== "paid");
  const paidTotal = paidOrders.reduce((total, order) => total + Number(order.total || 0), 0);
  const activeProducts = store.products.filter((product) => product.active).length;
  const cards = [
    { label: "FATURAMENTO CONFIRMADO", value: formatCurrency(paidTotal), note: `${paidOrders.length} pedidos pagos`, icon: "R$", tone: "red" },
    { label: "PEDIDOS PENDENTES", value: String(pendingOrders.length), note: "Aguardando confirmação automática do Pix", icon: "▧", tone: "amber", tab: "orders" },
    { label: "PRODUTOS ATIVOS", value: String(activeProducts), note: `${store.products.length} produtos cadastrados`, icon: "▣", tone: "green", tab: "products" },
    { label: "BANNERS ATIVOS", value: String(store.events.filter((event) => event.active).length), note: `${store.events.length} banners cadastrados`, icon: "✦", tone: "violet", tab: "events" },
  ];

  metricGrid.replaceChildren();
  cards.forEach((card) => {
    const element = document.createElement(card.tab ? "button" : "article");
    element.className = `metric-card ${card.tab ? "is-clickable" : ""}`;
    if (card.tab) {
      element.type = "button";
      element.addEventListener("click", () => showTab(card.tab));
    }
    const icon = document.createElement("span");
    icon.className = `metric-icon ${card.tone}`;
    icon.textContent = card.icon;
    const label = document.createElement("span");
    label.className = "metric-label";
    label.textContent = card.label;
    const value = document.createElement("strong");
    value.className = "metric-value";
    value.textContent = card.value;
    const note = document.createElement("small");
    note.textContent = card.note;
    element.append(icon, label, value, note);
    metricGrid.append(element);
  });
  sidebarOrderCount.textContent = String(pendingOrders.length);
  renderRecentOrders();
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function renderRecentOrders() {
  recentOrders.replaceChildren();
  const orders = store.orders.slice(0, 5);
  if (!orders.length) {
    recentOrders.append(createEmpty("Os pedidos recebidos aparecerão aqui."));
    return;
  }
  orders.forEach((order) => {
    const row = document.createElement("article");
    row.className = "recent-order-row";
    const orderName = document.createElement("strong");
    orderName.textContent = `#${order.id.slice(0, 8).toUpperCase()}`;
    const customer = document.createElement("span");
    customer.textContent = order.discordUser.username;
    const total = document.createElement("strong");
    total.textContent = formatCurrency(order.total);
    const status = makeBadge(order.status === "paid" ? "PAGO" : "PENDENTE", order.status === "paid" ? "success" : "warning");
    const date = document.createElement("small");
    date.textContent = formatDate(order.createdAt);
    row.append(orderName, customer, total, status, date);
    recentOrders.append(row);
  });
}

function renderCategories() {
  if (!categoryDraft) categoryDraft = store.categories.map((category) => ({ ...category }));
  categoryList.replaceChildren();
  categoryDraft.forEach((category, index) => {
    const row = document.createElement("article");
    row.className = "admin-row category-row";
    const input = document.createElement("input");
    input.value = category.name;
    input.maxLength = 60;
    input.setAttribute("aria-label", `Nome do catálogo ${category.id}`);
    input.addEventListener("input", () => {
      category.name = input.value;
      updateCategorySaveState();
    });
    const products = store.products.filter((product) => product.category === category.id);
    const count = document.createElement("span");
    count.className = "category-count";
    count.textContent = `${products.length} ${products.length === 1 ? "produto" : "produtos"}`;
    const actions = document.createElement("div");
    actions.className = "row-actions category-actions";
    const up = makeButton("↑", "admin-secondary move-button", () => moveCategory(index, -1));
    const down = makeButton("↓", "admin-secondary move-button", () => moveCategory(index, 1));
    up.setAttribute("aria-label", `Mover ${category.name} para cima`);
    down.setAttribute("aria-label", `Mover ${category.name} para baixo`);
    up.disabled = index === 0;
    down.disabled = index === categoryDraft.length - 1;
    const remove = makeButton("EXCLUIR", "admin-danger", async () => {
      if (hasCategoryChanges()) return toast("Salve ou descarte as alterações dos catálogos primeiro.");
      if (!window.confirm(`Excluir o catálogo "${category.name}"?`)) return;
      const next = store.categories.filter((entry) => entry.id !== category.id);
      try {
        await api("/api/admin/categories", { method: "PUT", body: JSON.stringify({ categories: next }) });
        await refreshStore();
        toast("Catálogo excluído.");
      } catch (error) {
        toast(error.message);
      }
    });
    remove.disabled = products.length > 0;
    if (remove.disabled) remove.title = "Mova os produtos antes de excluir esta categoria.";
    actions.append(up, down, remove);
    row.append(input, count, actions);
    if (products.length) {
      const details = document.createElement("details");
      details.className = "category-products";
      details.open = openCategoryIds.has(category.id);
      details.addEventListener("toggle", () => {
        if (details.open) openCategoryIds.add(category.id);
        else openCategoryIds.delete(category.id);
      });
      const summary = document.createElement("summary");
      summary.textContent = "Ver produtos e mover para outra categoria";
      details.append(summary);
      products.forEach((product) => {
        const item = document.createElement("div");
        item.className = "category-product-row";
        const name = document.createElement("span");
        name.textContent = product.name;
        const select = document.createElement("select");
        select.setAttribute("aria-label", `Categoria de ${product.name}`);
        store.categories.forEach((entry) => {
          const option = document.createElement("option");
          option.value = entry.id;
          option.textContent = entry.name;
          select.append(option);
        });
        select.value = category.id;
        const move = makeButton("MOVER", "admin-secondary", async () => {
          if (hasCategoryChanges()) return toast("Salve ou descarte as alterações dos catálogos primeiro.");
          move.disabled = true;
          try {
            await api(`/api/admin/products/${encodeURIComponent(product.id)}/category`, {
              method: "PATCH",
              body: JSON.stringify({ category: select.value }),
            });
            await refreshStore();
            toast("Produto movido.");
          } catch (error) {
            toast(error.message);
            move.disabled = select.value === category.id;
          }
        });
        move.disabled = true;
        select.addEventListener("change", () => { move.disabled = select.value === category.id; });
        item.append(name, select, move);
        details.append(item);
      });
      row.append(details);
    }
    categoryList.append(row);
  });
  const saveButton = makeButton("SALVAR ALTERAÇÕES", "admin-primary", async () => {
    const categories = categoryDraft.map((category) => ({ ...category, name: category.name.trim() }));
    if (categories.some((category) => !category.name)) return toast("Preencha todos os nomes.");
    if (new Set(categories.map((category) => normalize(category.name))).size !== categories.length) {
      return toast("Os nomes das categorias precisam ser diferentes.");
    }
    saveButton.disabled = true;
    try {
      await api("/api/admin/categories", { method: "PUT", body: JSON.stringify({ categories }) });
      await refreshStore();
      toast("Catálogos atualizados.");
    } catch (error) {
      toast(error.message);
      updateCategorySaveState();
    }
  });
  saveButton.id = "category-save";
  const discardButton = makeButton("DESCARTAR", "admin-secondary", () => {
    categoryDraft = null;
    renderCategories();
  });
  discardButton.id = "category-discard";
  const footer = document.createElement("div");
  footer.className = "list-footer category-footer";
  footer.append(discardButton, saveButton);
  categoryList.append(footer);
  updateCategorySaveState();
}

function hasCategoryChanges() {
  return Boolean(categoryDraft && JSON.stringify(categoryDraft) !== JSON.stringify(store.categories));
}

function updateCategorySaveState() {
  const changed = hasCategoryChanges();
  const save = document.querySelector("#category-save");
  const discard = document.querySelector("#category-discard");
  if (save) save.disabled = !changed;
  if (discard) discard.disabled = !changed;
}

function moveCategory(index, offset) {
  const target = index + offset;
  if (target < 0 || target >= categoryDraft.length) return;
  [categoryDraft[index], categoryDraft[target]] = [categoryDraft[target], categoryDraft[index]];
  renderCategories();
}

function renderEvents() {
  fillProductSelect(eventForm.elements.productId, eventForm.elements.productId.value);
  eventList.replaceChildren();
  if (!store.events.length) {
    eventList.append(createEmpty("Nenhum evento cadastrado."));
    return;
  }

  store.events.forEach((event, index) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    const preview = document.createElement("div");
    preview.className = "list-thumbnail event-thumbnail";
    if (event.image) {
      const image = document.createElement("img");
      image.src = event.image;
      image.alt = "";
      preview.append(image);
    } else {
      preview.textContent = "✦";
    }
    const details = document.createElement("div");
    details.className = "list-details";
    const title = document.createElement("strong");
    title.textContent = event.title;
    const meta = document.createElement("span");
    const associatedProduct = store.products.find((product) => product.id === event.productId);
    meta.textContent = `${event.eyebrow || "EVENTO"}${associatedProduct ? ` • ${associatedProduct.name}` : ""}${event.active ? "" : " • INATIVO"}`;
    details.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      makeButton("↑", "admin-secondary move-button", () => moveEvent(index, -1)),
      makeButton("↓", "admin-secondary move-button", () => moveEvent(index, 1)),
      makeButton("EDITAR", "admin-secondary", () => editEvent(event)),
      makeButton("EXCLUIR", "admin-danger", () => deleteEvent(event.id)),
    );
    actions.querySelectorAll(".move-button").forEach((button) => {
      button.disabled = button.textContent === "↑" ? index === 0 : index === store.events.length - 1;
    });
    row.append(preview, details, actions);
    eventList.append(row);
  });
}

function renderVipPlans() {
  vipPlanList.replaceChildren();
  const plans = [...(store.vipPlans || [])].sort((left, right) => left.sortOrder - right.sortOrder);
  if (!plans.length) {
    vipPlanList.append(createEmpty("Nenhum plano VIP cadastrado."));
    return;
  }

  plans.forEach((plan, index) => {
    const row = document.createElement("article");
    row.className = "admin-row";
    const preview = document.createElement("div");
    preview.className = "list-thumbnail";
    if (plan.image) {
      const image = document.createElement("img");
      image.src = plan.image;
      image.alt = "";
      image.addEventListener("error", () => { preview.textContent = "VIP"; }, { once: true });
      preview.append(image);
    } else {
      preview.textContent = "VIP";
    }

    const details = document.createElement("div");
    details.className = "list-details";
    const title = document.createElement("strong");
    title.textContent = plan.name;
    const meta = document.createElement("span");
    meta.textContent = `${plan.subtitle || "Plano VIP"} • ${formatCurrency(plan.price)} • ordem ${index + 1}`;
    const badges = document.createElement("div");
    badges.className = "row-badges";
    badges.append(makeBadge(plan.active ? "VISÍVEL" : "OCULTO", plan.active ? "success" : "muted"));
    if (plan.recommended) badges.append(makeBadge("RECOMENDADO", "featured"));
    details.append(title, meta, badges);
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      makeButton("↑", "admin-secondary move-button", () => moveVipPlan(index, -1)),
      makeButton("↓", "admin-secondary move-button", () => moveVipPlan(index, 1)),
      makeButton("EDITAR", "admin-secondary", () => editVipPlan(plan)),
      makeButton("EXCLUIR", "admin-danger", () => deleteVipPlan(plan.id)),
    );
    actions.querySelectorAll(".move-button").forEach((button) => {
      button.disabled = button.textContent === "↑" ? index === 0 : index === plans.length - 1;
    });
    row.append(preview, details, actions);
    vipPlanList.append(row);
  });
}

function renderOrders() {
  orderList.replaceChildren();
  const searchTerm = normalize(orderSearch.value);
  const statusFilter = orderStatusFilter.value;
  const orders = store.orders.filter((order) => {
    const matchesStatus = statusFilter === "all" ||
      (statusFilter === "pending" && order.status !== "paid") ||
      (statusFilter === "paid" && order.status === "paid");
    const searchable = `${order.id} ${order.discordUser.username} ${order.items.map((item) => item.name).join(" ")}`;
    return matchesStatus && normalize(searchable).includes(searchTerm);
  });
  orderResultCount.textContent = `${orders.length} de ${store.orders.length} pedidos`;
  if (!orders.length) {
    orderList.append(createEmpty(store.orders.length ? "Nenhum pedido corresponde a esses filtros." : "Nenhum pedido recebido ainda."));
    return;
  }

  orders.forEach((order) => {
    const row = document.createElement("article");
    row.className = "admin-order panel";
    const header = document.createElement("div");
    header.className = "order-header";
    const id = document.createElement("strong");
    id.textContent = `PEDIDO #${order.id.slice(0, 8).toUpperCase()}`;
    const status = document.createElement("span");
    status.className = `order-status ${order.status}`;
    status.textContent = order.status === "paid" ? "PAGO" : "AGUARDANDO PIX";
    header.append(id, status);
    const customer = document.createElement("p");
    customer.textContent = `Discord: ${order.discordUser.username} (${order.discordUser.id})`;
    const items = document.createElement("ul");
    order.items.forEach((item) => {
      const line = document.createElement("li");
      const originalPrice = item.originalUnitPrice ?? item.unitPrice;
      const discountNote = item.discountPercent
        ? ` (${item.discountPercent}% OFF; antes ${formatCurrency(originalPrice * item.quantity)})`
        : "";
      line.textContent = `${item.quantity} × ${item.name} — ${formatCurrency(item.unitPrice * item.quantity)}${discountNote}`;
      items.append(line);
    });
    const total = document.createElement("strong");
    total.className = "order-total";
    total.textContent = `Total: ${formatCurrency(order.total)}`;
    if (Number(order.discount) > 0) {
      const discountDetails = document.createElement("p");
      discountDetails.className = "order-fee-details";
      discountDetails.textContent = `Desconto aplicado: ${formatCurrency(order.discount)}.`;
      row.append(discountDetails);
    }
    const processingFee = Number(order.processingFee || 0);
    if (processingFee > 0) {
      const feeDetails = document.createElement("p");
      feeDetails.className = "order-fee-details";
      feeDetails.textContent = `Subtotal: ${formatCurrency(order.subtotal ?? order.total - processingFee)} • Taxa de processamento (${order.processingFeePercent || 0}%): ${formatCurrency(processingFee)}`;
      row.append(feeDetails);
    }
    const roleStatus = document.createElement("p");
    roleStatus.className = "role-status";
    roleStatus.textContent = order.roleStatus === "granted"
      ? "Cargos Discord liberados."
      : order.roleStatus === "failed"
        ? `Pagamento confirmado; erro ao liberar cargos: ${order.roleError || "verifique a configuração do bot"}.`
        : order.roleStatus === "not_required"
          ? "Este pedido não tem cargos para liberar."
          : "Cargos serão liberados após a confirmação automática do Pix.";
    const deliveryStatus = document.createElement("p");
    deliveryStatus.className = "role-status";
    deliveryStatus.textContent = order.deliveryStatus === "delivered"
      ? `Produto enviado para o ID da cidade ${order.cityUserId}.`
      : order.deliveryStatus === "failed"
        ? `Falha na entrega automática: ${order.deliveryError || "verifique a integração da cidade"}.`
        : order.deliveryStatus === "not_configured"
          ? "Integração de entrega da cidade não configurada."
          : order.status === "paid"
            ? "Entrega na cidade em processamento."
            : "O produto será enviado à cidade após a confirmação automática do Pix.";
    row.append(header, customer, items, total, roleStatus, deliveryStatus);
    orderList.append(row);
  });
}

function createEmpty(text) {
  const empty = document.createElement("p");
  empty.className = "admin-empty";
  empty.textContent = text;
  return empty;
}

async function refreshStore() {
  store = await api("/api/admin/store");
  categoryDraft = null;
  store.vipPlans = Array.isArray(store.vipPlans) ? store.vipPlans : [];
  renderStatus();
  renderProducts();
  renderCategories();
  renderEvents();
  renderVipPlans();
  renderOrders();
}

function showTab(tabName) {
  const tab = document.querySelector(`.admin-tab[data-tab="${tabName}"]`);
  if (!tab) return;
  document.querySelectorAll(".admin-tab").forEach((entry) => entry.classList.toggle("is-active", entry === tab));
  document.querySelectorAll(".admin-section").forEach((panel) => {
    const isActive = panel.dataset.panel === tabName;
    panel.hidden = !isActive;
    panel.classList.toggle("is-active", isActive);
  });
  currentSectionTitle.textContent = {
    overview: "Visão geral",
    products: "Produtos",
    categories: "Catálogos",
    events: "Eventos e banners",
    "vip-plans": "Gerenciar VIPs",
    orders: "Pedidos e cargos",
  }[tabName] || "Painel";
}

function resetImagePreview(prefix) {
  const form = prefix === "product" ? productForm : eventForm;
  const preview = document.querySelector(`#${prefix}-image-preview`);
  const placeholder = document.querySelector(`#${prefix}-image-placeholder`);
  const remove = document.querySelector(`#remove-${prefix}-image`);
  form.elements.image.value = "";
  form.elements.imageFile.value = "";
  preview.removeAttribute("src");
  preview.hidden = true;
  placeholder.hidden = false;
  remove.hidden = true;
}

function updateImagePreview(prefix, image) {
  const preview = document.querySelector(`#${prefix}-image-preview`);
  const placeholder = document.querySelector(`#${prefix}-image-placeholder`);
  const remove = document.querySelector(`#remove-${prefix}-image`);
  const form = prefix === "product" ? productForm : eventForm;
  form.elements.image.value = image;
  if (image) {
    preview.src = image;
    preview.hidden = false;
    placeholder.hidden = true;
    remove.hidden = false;
  } else {
    resetImagePreview(prefix);
  }
}

function updateVipImage(image) {
  const preview = document.querySelector("#vip-image-preview");
  const placeholder = document.querySelector("#vip-image-placeholder");
  const remove = document.querySelector("#remove-vip-image");
  vipPlanForm.elements.image.value = image;
  if (!image) {
    preview.removeAttribute("src");
    preview.hidden = true;
    placeholder.hidden = false;
    remove.hidden = true;
    return;
  }
  preview.onerror = () => {
    preview.hidden = true;
    placeholder.hidden = false;
  };
  preview.onload = () => {
    preview.hidden = false;
    placeholder.hidden = true;
  };
  preview.src = image;
  remove.hidden = false;
}

async function uploadImage(file) {
  if (!file) return "";
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Use uma imagem PNG, JPG ou WebP.");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 5 MB.");
  const response = await fetch("/api/admin/upload", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": file.type },
    body: file,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Não foi possível enviar a imagem.");
  return result.image;
}

function clearProductForm() {
  productForm.reset();
  productForm.elements.id.value = "";
  productForm.elements.active.checked = true;
  productForm.elements.featured.checked = false;
  fillProductCategories();
  updateImagePreview("product", "");
  message(document.querySelector("#product-message"), "");
}

function editProduct(product) {
  productForm.elements.id.value = product.id;
  productForm.elements.name.value = product.name;
  productForm.elements.description.value = product.description;
  productForm.elements.price.value = product.price;
  productForm.elements.category.value = product.category;
  productForm.elements.tag.value = product.tag || "";
  productForm.elements.artClass.value = product.artClass || "art-vip";
  productForm.elements.artSymbol.value = product.artSymbol || "";
  productForm.elements.artTitle.value = product.artTitle || "";
  productForm.elements.artCaption.value = product.artCaption || "";
  productForm.elements.requiredDiscordRoleIds.value = (product.requiredDiscordRoleIds || []).join(", ");
  productForm.elements.rewardDiscordRoleIds.value = (product.rewardDiscordRoleIds || []).join(", ");
  productForm.elements.active.checked = product.active;
  productForm.elements.featured.checked = product.featured;
  updateImagePreview("product", product.image || "");
  showTab("products");
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteProduct(id) {
  const product = store.products.find((entry) => entry.id === id);
  if (!product || !window.confirm(`Excluir "${product.name}"?`)) return;
  try {
    await api(`/api/admin/products/${id}`, { method: "DELETE" });
    await refreshStore();
    toast("Produto excluído.");
  } catch (error) {
    toast(error.message);
  }
}

function clearEventForm() {
  eventForm.reset();
  eventForm.elements.id.value = "";
  eventForm.elements.active.checked = true;
  fillProductSelect(eventForm.elements.productId);
  updateImagePreview("event", "");
  message(document.querySelector("#event-message"), "");
}

function editEvent(event) {
  eventForm.elements.id.value = event.id;
  eventForm.elements.eyebrow.value = event.eyebrow || "";
  eventForm.elements.title.value = event.title;
  eventForm.elements.description.value = event.description || "";
  eventForm.elements.buttonText.value = event.buttonText || "";
  eventForm.elements.productId.value = event.productId || "";
  eventForm.elements.active.checked = event.active;
  updateImagePreview("event", event.image || "");
  showTab("events");
  eventForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveEvents() {
  const result = await api("/api/admin/events", {
    method: "PUT",
    body: JSON.stringify({ events: store.events }),
  });
  store.events = result.events;
  renderEvents();
}

async function moveEvent(index, offset) {
  const targetIndex = index + offset;
  if (targetIndex < 0 || targetIndex >= store.events.length) return;
  [store.events[index], store.events[targetIndex]] = [store.events[targetIndex], store.events[index]];
  try {
    await saveEvents();
    toast("Ordem dos eventos atualizada.");
  } catch (error) {
    toast(error.message);
    await refreshStore();
  }
}

async function deleteEvent(id) {
  const event = store.events.find((entry) => entry.id === id);
  if (!event || !window.confirm(`Excluir o evento "${event.title}"?`)) return;
  store.events = store.events.filter((entry) => entry.id !== id);
  try {
    await saveEvents();
    toast("Evento excluído.");
  } catch (error) {
    toast(error.message);
    await refreshStore();
  }
}

function clearVipPlanForm() {
  vipPlanForm.reset();
  vipPlanForm.elements.id.value = "";
  vipPlanForm.elements.active.checked = true;
  vipPlanForm.elements.sortOrder.value = String((store.vipPlans || []).length);
  updateVipImage("");
  message(document.querySelector("#vip-plan-message"), "");
}

function editVipPlan(plan) {
  vipPlanForm.elements.id.value = plan.id;
  vipPlanForm.elements.name.value = plan.name;
  vipPlanForm.elements.subtitle.value = plan.subtitle || "";
  vipPlanForm.elements.price.value = String(plan.price);
  vipPlanForm.elements.sortOrder.value = String(plan.sortOrder);
  vipPlanForm.elements.benefits.value = (plan.benefits || []).join("\n");
  vipPlanForm.elements.details.value = plan.details || "";
  vipPlanForm.elements.buttonText.value = plan.buttonText || "";
  vipPlanForm.elements.detailsButtonText.value = plan.detailsButtonText || "";
  vipPlanForm.elements.active.checked = plan.active;
  vipPlanForm.elements.recommended.checked = plan.recommended;
  updateVipImage(plan.image || "");
  showTab("vip-plans");
  vipPlanForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveVipPlans() {
  const result = await api("/api/admin/vip-plans", {
    method: "PUT",
    body: JSON.stringify({ vipPlans: store.vipPlans }),
  });
  store.vipPlans = result.vipPlans;
  renderVipPlans();
}

async function moveVipPlan(index, offset) {
  const plans = [...(store.vipPlans || [])].sort((left, right) => left.sortOrder - right.sortOrder);
  const targetIndex = index + offset;
  if (targetIndex < 0 || targetIndex >= plans.length) return;
  [plans[index], plans[targetIndex]] = [plans[targetIndex], plans[index]];
  store.vipPlans = plans.map((plan, order) => ({ ...plan, sortOrder: order }));
  try {
    await saveVipPlans();
    toast("Ordem dos planos VIP atualizada.");
  } catch (error) {
    toast(error.message);
    await refreshStore();
  }
}

async function deleteVipPlan(id) {
  const plan = (store.vipPlans || []).find((entry) => entry.id === id);
  if (!plan || !window.confirm(`Excluir o plano "${plan.name}"?`)) return;
  store.vipPlans = store.vipPlans.filter((entry) => entry.id !== id);
  store.vipPlans = store.vipPlans.map((entry, order) => ({ ...entry, sortOrder: order }));
  try {
    await saveVipPlans();
    clearVipPlanForm();
    toast("Plano VIP excluído.");
  } catch (error) {
    toast(error.message);
    await refreshStore();
  }
}

document.querySelectorAll(".admin-tab").forEach((tab) => {
  tab.addEventListener("click", () => showTab(tab.dataset.tab));
});

document.querySelectorAll("[data-go-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.goTab));
});

productListSearch.addEventListener("input", renderProducts);
productStatusFilter.addEventListener("change", renderProducts);
orderSearch.addEventListener("input", renderOrders);
orderStatusFilter.addEventListener("change", renderOrders);

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  message(loginMessage, "Verificando acesso...");
  const values = new FormData(loginForm);
  try {
    await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username: values.get("username"), password: values.get("password") }),
    });
    await refreshStore();
    loginForm.reset();
    setAuthenticated(true);
  } catch (error) {
    message(loginMessage, error.message, true);
  }
});

adminLogout.addEventListener("click", async () => {
  try {
    await api("/api/admin/logout", { method: "POST", body: "{}" });
  } catch (error) {
    console.error("Não foi possível encerrar a sessão administrativa.", error);
    toast("Não foi possível encerrar a sessão. Tente novamente.");
    return;
  }
  setAuthenticated(false);
  toast("Sessão encerrada.");
});

document.querySelector("#new-product").addEventListener("click", () => {
  clearProductForm();
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
});
document.querySelector("#overview-new-product").addEventListener("click", () => {
  showTab("products");
  clearProductForm();
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
});
document.querySelector("#cancel-product").addEventListener("click", clearProductForm);
document.querySelector("#remove-product-image").addEventListener("click", () => updateImagePreview("product", ""));
document.querySelector("#remove-event-image").addEventListener("click", () => updateImagePreview("event", ""));

productForm.elements.imageFile.addEventListener("change", async (event) => {
  try {
    const image = await uploadImage(event.target.files[0]);
    if (image) {
      updateImagePreview("product", image);
      event.target.value = "";
    }
  } catch (error) {
    message(document.querySelector("#product-message"), error.message, true);
  }
});

eventForm.elements.imageFile.addEventListener("change", async (event) => {
  try {
    const image = await uploadImage(event.target.files[0]);
    if (image) {
      updateImagePreview("event", image);
      event.target.value = "";
    }
  } catch (error) {
    message(document.querySelector("#event-message"), error.message, true);
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = productForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  message(document.querySelector("#product-message"), "Salvando produto...");
  const values = new FormData(productForm);
  const existingId = String(values.get("id") || "");
  const productName = String(values.get("name") || "").trim();
  let id = existingId || slugify(productName);
  if (!existingId && id) {
    const baseId = id;
    let suffix = 2;
    while (store.products.some((product) => product.id === id)) id = `${baseId}-${suffix++}`;
  }
  if (!id) {
    message(document.querySelector("#product-message"), "Informe um nome válido para gerar o ID.", true);
    submitButton.disabled = false;
    return;
  }

  try {
    let image = String(values.get("image") || "");
    const file = values.get("imageFile");
    if (file instanceof File && file.size) image = await uploadImage(file);
    await api("/api/admin/products", {
      method: "PUT",
      body: JSON.stringify({
        product: {
          id,
          name: productName,
          description: values.get("description"),
          price: Number(values.get("price")),
          category: values.get("category"),
          tag: values.get("tag"),
          artClass: values.get("artClass"),
          artSymbol: values.get("artSymbol"),
          artTitle: values.get("artTitle"),
          artCaption: values.get("artCaption"),
          image,
          active: values.get("active") === "on",
          featured: values.get("featured") === "on",
          requiredDiscordRoleIds: parseRoleIds(String(values.get("requiredDiscordRoleIds") || "")),
          rewardDiscordRoleIds: parseRoleIds(String(values.get("rewardDiscordRoleIds") || "")),
        },
      }),
    });
    await refreshStore();
    clearProductForm();
    message(document.querySelector("#product-message"), "Produto salvo.");
  } catch (error) {
    message(document.querySelector("#product-message"), error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

categoryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (hasCategoryChanges()) return message(document.querySelector("#category-message"), "Salve ou descarte as alterações primeiro.", true);
  const name = String(new FormData(categoryForm).get("name") || "").trim();
  const id = slugify(name);
  if (!id) return message(document.querySelector("#category-message"), "Informe um nome válido.", true);
  if (store.categories.some((category) => category.id === id)) {
    return message(document.querySelector("#category-message"), "Já existe um catálogo com esse nome.", true);
  }
  try {
    await api("/api/admin/categories", {
      method: "PUT",
      body: JSON.stringify({ categories: [...store.categories, { id, name }] }),
    });
    categoryForm.reset();
    await refreshStore();
    message(document.querySelector("#category-message"), "Catálogo criado.");
  } catch (error) {
    message(document.querySelector("#category-message"), error.message, true);
  }
});

document.querySelector("#cancel-event").addEventListener("click", clearEventForm);
document.querySelector("#cancel-vip-plan").addEventListener("click", clearVipPlanForm);
document.querySelector("#remove-vip-image").addEventListener("click", () => updateVipImage(""));
document.querySelector("#new-vip-plan").addEventListener("click", () => {
  clearVipPlanForm();
  vipPlanForm.scrollIntoView({ behavior: "smooth", block: "start" });
});
vipPlanForm.elements.image.addEventListener("input", (event) => updateVipImage(event.target.value.trim()));
vipPlanForm.elements.imageFile.addEventListener("change", async (event) => {
  try {
    const image = await uploadImage(event.target.files[0]);
    if (image) {
      updateVipImage(image);
      event.target.value = "";
    }
  } catch (error) {
    message(document.querySelector("#vip-plan-message"), error.message, true);
  }
});
document.querySelector("#new-event").addEventListener("click", () => {
  clearEventForm();
  eventForm.scrollIntoView({ behavior: "smooth", block: "start" });
});
eventForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = eventForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  message(document.querySelector("#event-message"), "Salvando evento...");
  const values = new FormData(eventForm);
  const title = String(values.get("title") || "").trim();
  const existingId = String(values.get("id") || "");
  let id = existingId || slugify(title);
  if (!existingId && id) {
    const baseId = id;
    let suffix = 2;
    while (store.events.some((entry) => entry.id === id)) id = `${baseId}-${suffix++}`;
  }
  try {
    let image = String(values.get("image") || "");
    const file = values.get("imageFile");
    if (file instanceof File && file.size) image = await uploadImage(file);
    const eventData = {
      id,
      eyebrow: values.get("eyebrow"),
      title,
      description: values.get("description"),
      buttonText: values.get("buttonText"),
      productId: values.get("productId"),
      image,
      active: values.get("active") === "on",
    };
    const index = store.events.findIndex((item) => item.id === id);
    const events = [...store.events];
    if (index >= 0) events[index] = eventData;
    else events.push(eventData);
    await api("/api/admin/events", { method: "PUT", body: JSON.stringify({ events }) });
    await refreshStore();
    clearEventForm();
    message(document.querySelector("#event-message"), "Evento salvo.");
  } catch (error) {
    message(document.querySelector("#event-message"), error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

vipPlanForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = vipPlanForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  message(document.querySelector("#vip-plan-message"), "Salvando plano VIP...");
  const values = new FormData(vipPlanForm);
  const name = String(values.get("name") || "").trim();
  const existingId = String(values.get("id") || "");
  let id = existingId;
  if (!id) {
    const baseId = `vip-${slugify(name).replace(/^vip-/, "").slice(0, 56)}`;
    id = baseId;
    let suffix = 2;
    while ((store.vipPlans || []).some((plan) => plan.id === id) || store.products.some((product) => product.id === id)) {
      id = `${baseId.slice(0, 56 - String(suffix).length)}-${suffix++}`;
    }
  }
  if (!id || id === "vip-") {
    message(document.querySelector("#vip-plan-message"), "Informe um nome válido para gerar o ID.", true);
    submitButton.disabled = false;
    return;
  }

  try {
    let image = String(values.get("image") || "").trim();
    const file = values.get("imageFile");
    if (file instanceof File && file.size) image = await uploadImage(file);
    const plan = {
      id,
      name,
      subtitle: values.get("subtitle"),
      price: Number(values.get("price")),
      image,
      buttonText: values.get("buttonText"),
      detailsButtonText: values.get("detailsButtonText"),
      details: values.get("details"),
      benefits: String(values.get("benefits") || "").split(/\r?\n/).map((benefit) => benefit.trim()).filter(Boolean),
      recommended: values.get("recommended") === "on",
      active: values.get("active") === "on",
      sortOrder: Number(values.get("sortOrder")),
    };
    const plans = [...(store.vipPlans || [])];
    const index = plans.findIndex((entry) => entry.id === id);
    if (index >= 0) plans[index] = plan;
    else plans.push(plan);
    store.vipPlans = plans;
    await saveVipPlans();
    await refreshStore();
    clearVipPlanForm();
    message(document.querySelector("#vip-plan-message"), "Plano VIP salvo.");
  } catch (error) {
    message(document.querySelector("#vip-plan-message"), error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

async function initialize() {
  try {
    const session = await api("/api/admin/session");
    if (!session.authenticated) {
      setAuthenticated(false);
      return;
    }
    setAuthenticated(true);
    await refreshStore();
  } catch (error) {
    setAuthenticated(false);
    if (error.status !== 401) message(loginMessage, error.message, true);
  }
}

document.querySelector("#refresh-dashboard").addEventListener("click", async () => {
  const button = document.querySelector("#refresh-dashboard");
  button.disabled = true;
  try {
    await refreshStore();
    toast("Dados atualizados.");
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
});

initialize();
