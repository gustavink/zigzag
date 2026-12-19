const CART_STORAGE_KEY = "zigzag-cart";

const categoryMenu = document.querySelector("#category-menu");
const catalogCategoryList = document.querySelector("#catalog-category-list");
const categoryToggle = document.querySelector("#category-toggle");
const searchInput = document.querySelector("#product-search");
const clearFilterButton = document.querySelector("#clear-filter");
const catalogSections = document.querySelector("#catalog-sections");
const featuredSection = document.querySelector("#featured-products");
const featuredGrid = document.querySelector("#featured-grid");
const emptyState = document.querySelector("#empty-state");
const heroSection = document.querySelector(".hero-banner");
const heroTrack = document.querySelector("#hero-track");
const heroSet = document.querySelector("#hero-set");
const heroDots = document.querySelector("#hero-dots");
const heroSlideTemplate = document.querySelector("#hero-slide-template");
const heroPrevious = document.querySelector("#hero-prev");
const heroNext = document.querySelector("#hero-next");
const donorPeriod = document.querySelector("#donor-period");
const donorPodium = document.querySelector("#donor-podium");
const donorEmpty = document.querySelector("#donor-empty");
const donorDemoNotice = document.querySelector("#donor-demo-notice");
const vipViewport = document.querySelector("#vip-viewport");
const vipTrack = document.querySelector("#vip-track");
const vipPrevious = document.querySelector("#vip-prev");
const vipNext = document.querySelector("#vip-next");
const vipPagination = document.querySelector("#vip-pagination");
const vipEmpty = document.querySelector("#vip-empty");
const vipDetailsDialog = document.querySelector("#vip-details-dialog");
const discordButton = document.querySelector("#discord-button");
const discordLabel = document.querySelector("#discord-label");
const discordAvatar = document.querySelector("#discord-avatar");
const discordLogout = document.querySelector("#discord-logout");
const accountProfileDialog = document.querySelector("#account-profile-dialog");
const accountProfileClose = document.querySelector("#account-profile-close");
const accountProfileAvatar = document.querySelector("#account-profile-avatar");
const accountProfileFallback = document.querySelector("#account-profile-avatar-fallback");
const accountProfileDisplayName = document.querySelector("#account-profile-display-name");
const accountProfileUsername = document.querySelector("#account-profile-username");
const accountProfileId = document.querySelector("#account-profile-id");
const accountProfileEmail = document.querySelector("#account-profile-email");
const accountProfileServer = document.querySelector("#account-profile-server");
const accountProfileRoles = document.querySelector("#account-profile-roles");
const accountProfileLogout = document.querySelector("#account-profile-logout");
const footerDiscordLink = document.querySelector("#footer-discord-link");
const cartCount = document.querySelector(".cart-count");
const cartButton = document.querySelector("#open-cart");
const cartDialog = document.querySelector("#cart-dialog");
const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartSummary = document.querySelector("#cart-summary");
const cartSidebarSubtotal = document.querySelector("#cart-sidebar-subtotal");
const cartSidebarDiscount = document.querySelector("#cart-sidebar-discount");
const cartSubtotal = document.querySelector("#cart-subtotal");
const cartDiscount = document.querySelector("#cart-discount");
const cartProcessingFee = document.querySelector("#cart-processing-fee");
const cartFeePercent = document.querySelector("#cart-fee-percent");
const cartTotal = document.querySelector("#cart-total");
const pixNotice = document.querySelector("#pix-notice");
const copyPixKeyButton = document.querySelector("#copy-pix-key");
const cityUserIdInput = document.querySelector("#city-user-id");
const cityIdNote = document.querySelector("#city-id-note");
const pixPaymentArea = document.querySelector("#pix-payment-area");
const pixPanelNote = document.querySelector("#pix-panel-note");
const pixCopyFeedback = document.querySelector("#pix-copy-feedback");
const checkoutOrderPanel = document.querySelector(".checkout-order-panel");
const pixQrCode = document.querySelector("#pix-qrcode");
const pixPayload = document.querySelector("#pix-payload");
const pixExpiration = document.querySelector("#pix-expiration");
const pixStatusLabel = document.querySelector("#pix-status-label");
const pixPaymentTotal = document.querySelector("#pix-payment-total");
const pixRenewButton = document.querySelector("#pix-renew");
const pixConfirmationMessage = document.querySelector("#pix-confirmation-message");
const pixConfirmationTitle = document.querySelector("#pix-confirmation-title");
const pixConfirmationBody = document.querySelector("#pix-confirmation-body");
const pixConfirmationOrderId = document.querySelector("#pix-confirmation-order-id");
const pixConfirmationPayment = document.querySelector("#pix-confirmation-payment");
const pixConfirmationDelivery = document.querySelector("#pix-confirmation-delivery");
const purchaseTermsDialog = document.querySelector("#purchase-terms-dialog");
const openPurchaseTermsButton = document.querySelector("#open-purchase-terms");
const closePurchaseTermsButton = document.querySelector("#close-purchase-terms");
const acceptPurchaseTermsButton = document.querySelector("#accept-purchase-terms");
const checkoutSubmitButton = document.querySelector("#checkout-submit");
const checkoutTerms = document.querySelector("#checkout-terms");
const checkoutPage = document.querySelector("#checkout-page");
checkoutPage.hidden = true;
document.body.classList.remove("is-checkout");
const checkoutOrderItems = document.querySelector("#checkout-order-items");
const proceedCheckoutButton = document.querySelector("#proceed-checkout");
const checkoutDiscordButton = document.querySelector("#checkout-discord");
const checkoutDiscordLabel = document.querySelector("#checkout-discord-label");
const checkoutAccountNote = document.querySelector("#checkout-account-note");
const productPage = document.querySelector("#product-page");
const storefrontSections = [...document.querySelectorAll("#inicio > section")].filter((section) => section !== productPage);
const similarProductsGrid = document.querySelector("#similar-products-grid");
const loginDialog = document.querySelector("#login-dialog");
const loginDiscordAction = document.querySelector("#discord-login-action");
const loginProviderNote = document.querySelector("#login-provider-note");
let selectedProductId = "";
const toast = document.querySelector("#toast");

let store = { categories: [], products: [], vipPlans: [], events: [], discordEnabled: false, pixConfigured: false, mercadoPagoConfigured: false, mercadoPagoMode: "test", cityDeliveryConfigured: false, paymentProcessingFeePercent: 3 };
let cart = loadCart();
let activeFilter = "todos";
let currentUser = null;
let currentRoles = [];
let currentRoleNames = [];
let isGuildMember = false;
let discordGuildConfigured = false;
let toastTimeout;
let eventRotationTimer;
let currentEventIndex = 0;
let eventSlideDuration = 0;
let isHeroManuallyPaused = false;
let lastOrder = null;
let pixPayloadValue = "";
let pixStatusTimer = null;
let isGeneratingPix = false;
let vipPage = 0;
let vipDragStartX = null;
let productRevealIndex = 0;
const productRevealObserver = "IntersectionObserver" in window &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-visible", entry.isIntersecting);
    });
  }, { threshold: .12 })
  : null;
const donorDemo = [
  { position: 1, userId: "", username: "palermo154", avatar: "/assets/palermo154-avatar.png", total: 2450 },
  { position: 2, userId: "", username: "pszera", avatar: "/assets/pszera-avatar.png", total: 550 },
  { position: 3, userId: "", username: "sheik", avatar: "/assets/sheik-avatar.png", total: 350 },
];

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function isPaymentCheckoutAvailable() {
  return store.mercadoPagoConfigured;
}

function loadCart() {
  try {
    const savedCart = localStorage.getItem(CART_STORAGE_KEY);
    if (!savedCart) return [];
    const parsedCart = JSON.parse(savedCart);
    if (!Array.isArray(parsedCart)) throw new TypeError("Formato de carrinho inválido.");
    return parsedCart.filter((item) =>
      item &&
      typeof item.id === "string" &&
      /^[a-z0-9][a-z0-9-]{0,59}$/.test(item.id) &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0 &&
      item.quantity <= 50,
    );
  } catch (error) {
    console.error("Não foi possível carregar o carrinho salvo.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (error) {
    console.error("Não foi possível salvar o carrinho neste navegador.", error);
    showToast("Não foi possível salvar o carrinho neste navegador.");
  }
}

async function requestJson(url, options = {}) {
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
  if (!response.ok) throw new Error(result.error || "Não foi possível concluir a operação.");
  return result;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
}

function productById(id) {
  return store.products.find((product) => product.id === id) ||
    (store.vipPlans || []).find((plan) => plan.id === id);
}

function observeProductCard(card) {
  const revealOrder = productRevealIndex % 4;
  productRevealIndex += 1;
  card.style.setProperty("--reveal-delay", `${revealOrder * 65}ms`);
  card.classList.add("product-card-reveal");
  if (productRevealObserver) productRevealObserver.observe(card);
  else card.classList.add("is-visible");
}

function buildProductCard(product, featured = false) {
  const card = document.createElement("article");
  card.className = `product-card${featured ? " is-featured" : ""}`;
  observeProductCard(card);
  if (!featured) card.id = `product-${product.id}`;
  card.dataset.productId = product.id;
  card.dataset.category = product.category;
  card.dataset.name = normalizeText(`${product.name} ${product.description} ${product.category}`);
  card.dataset.requiredRoles = JSON.stringify(product.requiredDiscordRoleIds || []);
  const discountPercent = window.ZigzagProductPricing.discountPercentFromTag(product.tag);
  const finalPrice = window.ZigzagProductPricing.discountedPrice(product.price, discountPercent);
  card.tabIndex = 0;
  const priceDescription = discountPercent
    ? `${formatCurrency(finalPrice)} com ${discountPercent}% de desconto, antes ${formatCurrency(product.price)}`
    : formatCurrency(finalPrice);
  card.setAttribute("aria-label", `${product.name}, ${priceDescription}. Abrir detalhes do produto`);

  const art = document.createElement("div");
  art.className = `product-art ${product.artClass || "art-vip"}`;
  if (product.image) {
    const image = document.createElement("img");
    image.className = "product-image";
    image.src = product.image;
    image.alt = product.name;
    image.loading = "lazy";
    art.append(image);
  }

  if (!product.image) {
    const symbol = document.createElement("span");
    symbol.className = "art-symbol";
    symbol.textContent = product.artSymbol || "✦";
    const artTitle = document.createElement("strong");
    artTitle.textContent = product.artTitle || product.name;
    const artCaption = document.createElement("small");
    artCaption.textContent = product.artCaption || "";
    art.append(symbol, artTitle, artCaption);
  }

  const info = document.createElement("div");
  info.className = "product-info";
  const textInfo = document.createElement("div");
  const name = document.createElement("h4");
  name.textContent = product.name;
  const description = document.createElement("p");
  description.textContent = product.description;
  textInfo.append(name, description);
  const purchaseInfo = document.createElement("div");
  purchaseInfo.className = "product-purchase-info";
  const price = document.createElement("strong");
  price.className = "product-price";
  price.textContent = formatCurrency(finalPrice);
  if (discountPercent) {
    const originalPrice = document.createElement("s");
    originalPrice.className = "product-original-price";
    originalPrice.textContent = formatCurrency(product.price);
    purchaseInfo.append(originalPrice);
  }
  const paymentNote = document.createElement("span");
  paymentNote.className = "product-payment-note";
  const pixIcon = document.createElement("img");
  pixIcon.src = "/assets/payment-icons/pix.svg";
  pixIcon.alt = "";
  paymentNote.append(pixIcon, document.createTextNode("À vista no Pix"));
  purchaseInfo.append(price, paymentNote);
  info.append(textInfo, purchaseInfo);

  if (discountPercent) {
    const discountBadge = document.createElement("span");
    discountBadge.className = "discount";
    discountBadge.textContent = `${discountPercent}% OFF`;
    art.append(discountBadge);
  }

  if (product.tag && !discountPercent) {
    const tag = document.createElement("span");
    tag.className = "product-tag";
    tag.textContent = product.tag;
    info.append(tag);
  }

  const button = document.createElement("button");
  button.className = "buy-button";
  button.type = "button";
  button.dataset.buyNow = "";
  button.textContent = "COMPRAR AGORA";
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";
  button.append(arrow);
  card.append(art, info, button);
  return card;
}

function renderCategories() {
  const populateCategoryList = (container) => {
    container.replaceChildren();
    const categories = [
      { id: "todos", name: "Todos os produtos", count: store.products.length },
      ...store.categories.map((category) => ({
        id: category.id,
        name: category.name,
        count: store.products.filter((product) => product.category === category.id).length,
      })),
    ];

    categories.forEach((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.filter = category.id;
      button.setAttribute("aria-pressed", String(activeFilter === category.id));
      if (activeFilter === category.id) button.classList.add("is-active");
      button.append(document.createTextNode(category.name));
      const count = document.createElement("span");
      count.textContent = String(category.count).padStart(2, "0");
      button.append(count);
      container.append(button);
    });
  };

  populateCategoryList(categoryMenu);
  populateCategoryList(catalogCategoryList);
}

function renderDonorRanking(ranking) {
  if (!Array.isArray(ranking.donors) || typeof ranking.period !== "string" ||
      typeof ranking.periodLabel !== "string") {
    throw new TypeError("O servidor retornou um ranking de doadores inválido.");
  }

  donorPeriod.textContent = ranking.periodLabel;
  donorPeriod.dateTime = `${ranking.period}-01`;
  donorPodium.replaceChildren();

  const isDemo = ranking.donors.length === 0;
  const donors = isDemo ? donorDemo : ranking.donors;
  donorDemoNotice.hidden = !isDemo;
  const displayOrder = [
    donors.find((donor) => donor.position === 2),
    donors.find((donor) => donor.position === 1),
    donors.find((donor) => donor.position === 3),
  ].filter(Boolean);

  displayOrder.forEach((donor) => {
    const card = document.createElement("article");
    card.className = `donor-card donor-place-${donor.position}`;
    card.setAttribute("aria-label", `${donor.position}º lugar: ${donor.username}, ${formatCurrency(donor.total)}`);

    const profile = document.createElement("div");
    profile.className = "donor-profile";
    if (donor.position === 1) {
      const crown = document.createElement("span");
      crown.className = "donor-crown";
      crown.setAttribute("aria-hidden", "true");
      crown.textContent = "♛";
      profile.append(crown);
    }

    const avatar = document.createElement("span");
    avatar.className = "donor-avatar";
    avatar.textContent = donor.username.trim().charAt(0).toLocaleUpperCase("pt-BR");
    if (donor.avatar) {
      const image = document.createElement("img");
      image.src = donor.avatar;
      image.alt = "";
      image.addEventListener("error", () => image.remove(), { once: true });
      avatar.append(image);
    }

    const name = document.createElement("strong");
    name.className = "donor-name";
    name.textContent = donor.username;
    const total = document.createElement("span");
    total.className = "donor-total";
    total.textContent = formatCurrency(donor.total);
    profile.append(avatar, name);
    if (donor.userId) {
      const userId = document.createElement("span");
      userId.className = "donor-id";
      userId.textContent = `#${donor.userId}`;
      profile.append(userId);
    }
    profile.append(total);

    const step = document.createElement("div");
    step.className = "donor-step";
    step.setAttribute("aria-hidden", "true");
    step.textContent = `${donor.position}º`;
    card.append(profile, step);
    donorPodium.append(card);
  });

  const hasDonors = displayOrder.length > 0;
  donorPodium.hidden = !hasDonors;
  donorEmpty.hidden = hasDonors;
  donorEmpty.textContent = isDemo
    ? "Exemplos visuais — os valores não representam compras reais."
    : "Ainda não há contribuições confirmadas neste mês.";
}

async function loadDonorRanking() {
  try {
    const ranking = await requestJson("/api/leaderboard");
    renderDonorRanking(ranking);
  } catch (error) {
    console.error("Não foi possível carregar o ranking de doadores.", error);
    donorPodium.hidden = true;
    donorEmpty.hidden = false;
    donorEmpty.textContent = "Não foi possível carregar o ranking agora. Tente novamente em instantes.";
  }
}

function buildVipPlaceholder(name) {
  const placeholder = document.createElement("div");
  placeholder.className = "vip-art-placeholder";
  placeholder.setAttribute("aria-label", `Ilustração do plano ${name}`);
  const bag = document.createElement("span");
  bag.className = "vip-bag-icon";
  bag.setAttribute("aria-hidden", "true");
  bag.textContent = "VIP";
  const label = document.createElement("strong");
  label.textContent = "ZZG";
  placeholder.append(bag, label);
  return placeholder;
}

function buildVipArtwork(imageUrl, name) {
  const artwork = document.createElement("div");
  artwork.className = "vip-artwork";
  if (!imageUrl) {
    artwork.append(buildVipPlaceholder(name));
    return artwork;
  }
  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = `Pacote do plano ${name}`;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => {
    artwork.replaceChildren(buildVipPlaceholder(name));
  }, { once: true });
  artwork.append(image);
  return artwork;
}

function buildVipPlanCard(plan) {
  const card = document.createElement("article");
  card.className = `vip-card${plan.recommended ? " is-recommended" : ""}`;
  card.setAttribute("aria-label", `${plan.name}, ${formatCurrency(plan.price)}`);

  if (plan.recommended) {
    const badge = document.createElement("span");
    badge.className = "vip-recommended-badge";
    badge.textContent = "RECOMENDADO";
    card.append(badge);
  }

  const art = buildVipArtwork(plan.image, plan.name);
  const content = document.createElement("div");
  content.className = "vip-card-content";
  const subtitle = document.createElement("p");
  subtitle.className = "vip-card-subtitle";
  subtitle.textContent = plan.subtitle || "VANTAGENS EXCLUSIVAS";
  const title = document.createElement("h3");
  title.textContent = plan.name;
  const price = document.createElement("strong");
  price.className = "vip-card-price";
  price.textContent = formatCurrency(plan.price);
  const benefits = document.createElement("ul");
  benefits.className = "vip-card-benefits";
  (plan.benefits || []).forEach((benefit) => {
    const item = document.createElement("li");
    item.textContent = benefit;
    benefits.append(item);
  });
  const actions = document.createElement("div");
  actions.className = "vip-card-actions";
  const addButton = document.createElement("button");
  addButton.className = "button button-hot vip-add-button";
  addButton.type = "button";
  addButton.dataset.vipAdd = plan.id;
  addButton.textContent = plan.buttonText || "ADICIONAR AO CARRINHO";
  const detailsButton = document.createElement("button");
  detailsButton.className = "vip-details-button";
  detailsButton.type = "button";
  detailsButton.dataset.vipDetails = plan.id;
  detailsButton.textContent = plan.detailsButtonText || "VER MAIS";
  actions.append(addButton, detailsButton);
  content.append(subtitle, title, price, benefits, actions);
  card.append(art, content);
  return card;
}

function vipPlansPerPage() {
  return window.matchMedia("(max-width: 700px)").matches ? 1 : 3;
}

function updateVipCarousel() {
  const cards = [...vipTrack.children];
  const pages = Math.ceil(cards.length / vipPlansPerPage());
  const isCentered = cards.length <= vipPlansPerPage();
  vipPage = Math.max(0, Math.min(vipPage, pages - 1));
  vipTrack.classList.toggle("is-centered", isCentered);
  vipPagination.replaceChildren();
  vipViewport.hidden = cards.length === 0;
  vipPrevious.hidden = cards.length === 0;
  vipNext.hidden = cards.length === 0;
  vipEmpty.hidden = cards.length > 0;
  if (!cards.length) return;

  const cardWidth = cards[0].getBoundingClientRect().width;
  const gap = Number.parseFloat(getComputedStyle(vipTrack).columnGap) || 0;
  const offset = isCentered ? 0 : vipPage * vipPlansPerPage() * (cardWidth + gap);
  vipTrack.style.transform = `translate3d(-${offset}px, 0, 0)`;
  vipPrevious.disabled = vipPage === 0;
  vipNext.disabled = vipPage >= pages - 1;
  for (let page = 0; page < pages; page += 1) {
    const button = document.createElement("button");
    button.className = "vip-page-dot";
    button.type = "button";
    button.setAttribute("aria-label", `Ir para a página ${page + 1} de ${pages}`);
    button.setAttribute("aria-current", String(page === vipPage));
    button.classList.toggle("is-active", page === vipPage);
    button.addEventListener("click", () => {
      vipPage = page;
      updateVipCarousel();
    });
    vipPagination.append(button);
  }
}

function renderVipPlans() {
  vipTrack.replaceChildren();
  const plans = [...(store.vipPlans || [])].filter((plan) => plan.active !== false)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  plans.forEach((plan) => vipTrack.append(buildVipPlanCard(plan)));
  vipPage = 0;
  updateVipCarousel();
}

function openVipDetails(id) {
  const plan = productById(id);
  if (!plan || !(store.vipPlans || []).some((entry) => entry.id === id)) return;
  document.querySelector("#vip-details-subtitle").textContent = plan.subtitle || "PLANO VIP";
  document.querySelector("#vip-details-title").textContent = plan.name;
  document.querySelector("#vip-details-description").textContent = plan.details || "";
  document.querySelector("#vip-details-price").textContent = formatCurrency(plan.price);
  document.querySelector("#vip-details-art").replaceChildren(buildVipArtwork(plan.image, plan.name));
  const benefits = document.querySelector("#vip-details-benefits");
  benefits.replaceChildren();
  (plan.benefits || []).forEach((benefit) => {
    const item = document.createElement("li");
    item.textContent = benefit;
    benefits.append(item);
  });
  const addButton = document.querySelector("#vip-details-add");
  addButton.dataset.vipAdd = plan.id;
  addButton.textContent = plan.buttonText || "ADICIONAR AO CARRINHO";
  vipDetailsDialog.showModal();
}

function renderCatalog() {
  productRevealObserver?.disconnect();
  productRevealIndex = 0;
  catalogSections.replaceChildren();
  featuredGrid.replaceChildren();
  const featuredProducts = store.products.filter((product) => product.featured);
  featuredSection.hidden = featuredProducts.length === 0;
  featuredProducts.forEach((product) => featuredGrid.append(buildProductCard(product, true)));

  store.categories.forEach((category) => {
    const products = store.products.filter((product) => product.category === category.id);
    if (!products.length) return;

    const section = document.createElement("section");
    section.className = "product-section";
    section.dataset.section = category.id;
    section.id = category.id;
    const title = document.createElement("h3");
    title.className = "category-title";
    title.append(document.createTextNode(category.name.toLocaleUpperCase("pt-BR")));
    const count = document.createElement("span");
    count.textContent = `${products.length} ${products.length === 1 ? "ITEM" : "ITENS"}`;
    title.append(count);
    const grid = document.createElement("div");
    grid.className = "product-grid";
    products.forEach((product) => grid.append(buildProductCard(product)));
    section.append(title, grid);
    catalogSections.append(section);
  });
  updateProducts();
}

function buildEventSlide(event) {
  const slide = heroSlideTemplate.content.firstElementChild.cloneNode(true);
  slide.querySelector("[data-event-eyebrow]").textContent = event.eyebrow || "EVENTO ESPECIAL";
  const title = slide.querySelector("[data-event-title]");
  const words = String(event.title || "EVENTO ESPECIAL").trim().split(/\s+/);
  const emphasis = document.createElement("em");
  emphasis.textContent = words.slice(1).join(" ");
  title.append(document.createTextNode(`${words[0] || ""} `), emphasis);
  const description = slide.querySelector("[data-event-description]");
  const descriptionText = String(event.description || "");
  const emphasisPattern = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  for (const match of descriptionText.matchAll(emphasisPattern)) {
    description.append(document.createTextNode(descriptionText.slice(lastIndex, match.index)));
    const strong = document.createElement("strong");
    strong.textContent = match[1];
    description.append(strong);
    lastIndex = match.index + match[0].length;
  }
  description.append(document.createTextNode(descriptionText.slice(lastIndex)));

  const product = productById(event.productId);
  const cta = slide.querySelector("[data-event-cta]");
  const arrow = cta.querySelector("span");
  cta.replaceChildren(document.createTextNode(event.buttonText || "VER OFERTA"), arrow);
  cta.href = product ? `#product-${product.id}` : "#produtos";

  const image = event.image || product?.image || "";
  if (image) {
    slide.classList.add("has-background-image");
    slide.style.backgroundImage = `linear-gradient(90deg, rgba(7,7,8,.95), rgba(7,7,8,.66) 55%, rgba(7,7,8,.55)), url("${image}")`;
    const art = slide.querySelector(".hero-art");
    art.classList.add("has-background-image");
  }
  return slide;
}

function renderEvents() {
  const slides = store.events.map(buildEventSlide);
  heroSection.hidden = slides.length === 0;
  heroSet.replaceChildren(...slides);
  heroTrack.querySelector(".hero-set-copy")?.remove();
  if (slides.length) {
    const copy = heroSet.cloneNode(true);
    copy.removeAttribute("id");
    copy.classList.add("hero-set-copy");
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("a, button, input, [tabindex]").forEach((element) => {
      element.tabIndex = -1;
    });
    heroTrack.append(copy);
  }
  currentEventIndex = 0;
  heroTrack.style.animationDelay = "0ms";
  heroDots.replaceChildren(...slides.map((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "hero-dot";
    dot.setAttribute("aria-label", `Mostrar anúncio ${index + 1}`);
    dot.addEventListener("click", () => showEvent(index, true));
    return dot;
  }));
  setHeroMarqueeGeometry();
  showEvent(0, true);
  startEventRotation();
}

function setHeroMarqueeGeometry() {
  const count = heroSet.children.length;
  if (!count) return;

  const slideWidth = Math.max(heroSection.clientWidth, 1);
  const setWidth = slideWidth * count;
  const duration = (setWidth / 24) * 1000;
  const copy = heroTrack.querySelector(".hero-set-copy");
  heroSet.style.width = `${setWidth}px`;
  heroSet.style.setProperty("--hero-slide-width", `${slideWidth}px`);
  if (copy) {
    copy.style.width = `${setWidth}px`;
    copy.style.setProperty("--hero-slide-width", `${slideWidth}px`);
  }
  heroTrack.style.setProperty("--marquee-duration", `${duration}ms`);
  eventSlideDuration = duration / count;
  showEvent(currentEventIndex, true);
}

function showEvent(index, seekMarquee = false) {
  const count = heroSet.children.length;
  if (!count) return;
  currentEventIndex = (index + count) % count;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    heroSet.style.transform = `translateX(-${currentEventIndex * heroSection.clientWidth}px)`;
  } else {
    heroSet.style.transform = "";
    if (seekMarquee) {
      heroTrack.style.animationDelay = `${-(currentEventIndex * eventSlideDuration)}ms`;
    }
  }
  [...heroDots.children].forEach((dot, dotIndex) => {
    dot.classList.toggle("is-active", dotIndex === currentEventIndex);
    dot.setAttribute("aria-current", dotIndex === currentEventIndex ? "true" : "false");
  });
}

function startEventRotation(force = false) {
  window.clearInterval(eventRotationTimer);
  if (
    isHeroManuallyPaused ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (!force && (heroSection.matches(":hover") || heroSection.contains(document.activeElement)))
  ) return;
  heroTrack.classList.remove("is-paused");
  if (heroSet.children.length > 1) {
    eventRotationTimer = window.setInterval(() => showEvent(currentEventIndex + 1), eventSlideDuration);
  }
}

function pauseEventRotation() {
  window.clearInterval(eventRotationTimer);
  heroTrack.classList.add("is-paused");
}

function toggleHeroPause() {
  isHeroManuallyPaused = !isHeroManuallyPaused;
  heroSection.setAttribute("aria-label", `Anúncios e eventos. Animação ${isHeroManuallyPaused ? "pausada" : "em movimento"}. Clique para ${isHeroManuallyPaused ? "retomar" : "pausar"}.`);
  if (isHeroManuallyPaused) pauseEventRotation();
  else startEventRotation(true);
}

function updateProducts() {
  const searchTerm = normalizeText(searchInput.value.trim());
  document.querySelectorAll("[data-filter]").forEach((button) => {
    const selected = button.dataset.filter === activeFilter;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  let visibleCount = 0;
  document.querySelectorAll(".product-card").forEach((card) => {
    const matchesFilter = activeFilter === "todos" || card.dataset.category === activeFilter;
    const matchesSearch = normalizeText(card.dataset.name).includes(searchTerm);
    card.hidden = !(matchesFilter && matchesSearch);
    if (!card.hidden) visibleCount += 1;
  });
  document.querySelectorAll(".product-section").forEach((section) => {
    section.hidden = !section.querySelector(".product-card:not([hidden])");
  });
  const visibleFeatured = [...featuredGrid.children].some((card) => !card.hidden);
  featuredSection.hidden = !visibleFeatured;
  emptyState.hidden = visibleCount > 0;
  clearFilterButton.hidden = activeFilter === "todos" && !searchTerm;
}

function syncAuth() {
  if (currentUser) {
    discordLabel.textContent = `@${currentUser.username}`;
    discordAvatar.hidden = !currentUser.avatar;
    if (currentUser.avatar) discordAvatar.src = currentUser.avatar;
    else discordAvatar.removeAttribute("src");
    discordButton.classList.toggle("has-avatar", Boolean(currentUser.avatar));
    checkoutDiscordLabel.textContent = `Conectado como @${currentUser.username}`;
    checkoutAccountNote.textContent = "Seu pedido ficará vinculado a esta conta Discord.";
    discordButton.classList.add("is-connected");
    discordButton.href = "#discord-profile";
    discordButton.setAttribute("aria-label", `Abrir perfil Discord de ${currentUser.displayName || currentUser.username}`);
    discordLogout.hidden = false;
    footerDiscordLink.href = "#inicio";
    footerDiscordLink.textContent = `Conta Discord: ${currentUser.username}`;
    const roleText = currentRoleNames.length
      ? `Cargos: ${currentRoleNames.join(", ")}`
      : currentRoles.length
        ? `Cargos detectados (${currentRoles.length}); configure o bot para exibir nomes.`
        : "Sem cargos encontrados no servidor";
    discordButton.title = roleText;
    accountProfileAvatar.hidden = !currentUser.avatar;
    accountProfileFallback.hidden = Boolean(currentUser.avatar);
    if (currentUser.avatar) accountProfileAvatar.src = currentUser.avatar;
    else accountProfileAvatar.removeAttribute("src");
    accountProfileDisplayName.textContent = currentUser.displayName || currentUser.username;
    accountProfileUsername.textContent = `@${currentUser.username}`;
    accountProfileId.textContent = currentUser.id;
    accountProfileEmail.textContent = currentUser.email || "E-mail não compartilhado com esta aplicação";
    accountProfileServer.textContent = !discordGuildConfigured
      ? "Servidor Discord não configurado"
      : isGuildMember
        ? "Membro confirmado"
        : "Participação no servidor não confirmada";
    accountProfileRoles.replaceChildren();
    if (currentRoleNames.length) {
      currentRoleNames.forEach((roleName) => {
        const role = document.createElement("span");
        role.className = "account-profile-role";
        role.textContent = roleName;
        accountProfileRoles.append(role);
      });
    } else {
      const emptyRoles = document.createElement("span");
      emptyRoles.className = "account-profile-empty";
      emptyRoles.textContent = currentRoles.length
        ? `${currentRoles.length} cargo(s) detectado(s); os nomes não estão disponíveis.`
        : "Nenhum cargo detectado.";
      accountProfileRoles.append(emptyRoles);
    }
  } else {
    discordLabel.textContent = "ENTRAR COM DISCORD";
    discordAvatar.hidden = true;
    discordAvatar.removeAttribute("src");
    discordButton.classList.remove("has-avatar");
    checkoutDiscordLabel.textContent = "Entrar com Discord";
    checkoutAccountNote.textContent = "Conecte sua conta para criar e acompanhar o pedido.";
    discordButton.classList.remove("is-connected");
    discordButton.href = "/auth/discord";
    discordButton.setAttribute("aria-label", "Conectar com Discord");
    discordButton.title = store.discordEnabled ? "Conecte-se para verificar seus cargos Discord" : "Login Discord será ativado após a configuração do servidor";
    discordLogout.hidden = true;
    footerDiscordLink.href = store.discordEnabled ? "/auth/discord" : "#inicio";
    footerDiscordLink.textContent = "Conectar com Discord";
    loginDiscordAction.href = store.discordEnabled ? "/auth/discord" : "#login-dialog";
    loginDiscordAction.setAttribute("aria-disabled", String(!store.discordEnabled));
    loginProviderNote.textContent = store.discordEnabled
      ? "Voce sera direcionado ao Discord para autorizar o acesso."
      : "O login pelo Discord ainda nao foi configurado nesta loja.";
  }
  if (!store.discordEnabled && !currentUser) discordButton.classList.add("is-unavailable");
  else discordButton.classList.remove("is-unavailable");
}

function openAccountProfile() {
  if (!currentUser) return;
  accountProfileDialog.showModal();
}

async function logoutDiscordAccount() {
  try {
    await requestJson("/api/auth/logout", { method: "POST" });
    currentUser = null;
    currentRoles = [];
    currentRoleNames = [];
    isGuildMember = false;
    if (accountProfileDialog.open) accountProfileDialog.close();
    syncAuth();
    showToast("Conta Discord desconectada.");
  } catch (error) {
    showToast(error.message);
  }
}

function updateCart() {
  cityIdNote.textContent = store.cityDeliveryConfigured
    ? "Informe seu ID persistente. Após a confirmação do Pix, o pedido será enviado automaticamente para a cidade."
    : "Informe seu ID persistente. O Pix pode ser pago, mas a entrega na cidade ainda não está conectada e precisará ser feita manualmente.";
  cart = cart.filter((item) => productById(item.id));
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const pricingItems = cart.map((item) => {
    const product = productById(item.id);
    return {
      originalUnitPrice: product.price,
      discountPercent: window.ZigzagProductPricing.discountPercentFromTag(product.tag),
      quantity: item.quantity,
    };
  });
  const cartTotals = window.ZigzagProductPricing.calculateTotals(pricingItems, store.paymentProcessingFeePercent);
  const subtotal = cartTotals.subtotal;
  const discount = cartTotals.discount;
  const orderSubtotal = lastOrder?.subtotal ?? subtotal;
  const orderDiscount = lastOrder?.discount ?? discount;
  const discountedSubtotal = orderSubtotal - orderDiscount;
  const processingFeePercent = lastOrder?.processingFeePercent ?? store.paymentProcessingFeePercent;
  const processingFee = lastOrder?.processingFee ?? cartTotals.processingFee;
  const total = lastOrder?.total ?? cartTotals.total;
  cartCount.textContent = itemCount;
  cartButton.setAttribute("aria-label", `Abrir carrinho, ${itemCount} ${itemCount === 1 ? "item" : "itens"}`);
  cartItems.replaceChildren();
  cartEmpty.hidden = cart.length > 0;
  cartSummary.hidden = cart.length === 0;

  cart.forEach((item) => {
    const product = productById(item.id);
    const row = document.createElement("article");
    row.className = "cart-item";
    if (product.image) {
      const image = document.createElement("img");
      image.className = "cart-item-image";
      image.src = product.image;
      image.alt = "";
      row.append(image);
    } else {
      const thumbnail = document.createElement("div");
      thumbnail.className = `cart-item-image cart-item-placeholder ${product.artClass || "art-vip"}`;
      thumbnail.textContent = product.artSymbol || "✦";
      row.append(thumbnail);
    }
    const details = document.createElement("div");
    details.className = "cart-item-details";
    const name = document.createElement("strong");
    name.textContent = product.name;
    const unitPrice = document.createElement("span");
    const discountPercent = window.ZigzagProductPricing.discountPercentFromTag(product.tag);
    const discountedUnitPrice = window.ZigzagProductPricing.discountedPrice(product.price, discountPercent);
    unitPrice.textContent = `${formatCurrency(discountedUnitPrice)} cada`;
    if (discountPercent) {
      const originalUnitPrice = document.createElement("s");
      originalUnitPrice.className = "cart-original-price";
      originalUnitPrice.textContent = `${formatCurrency(product.price)} cada`;
      details.append(name, originalUnitPrice, unitPrice);
    } else {
      details.append(name, unitPrice);
    }

    const controls = document.createElement("div");
    controls.className = "quantity-controls";
    controls.setAttribute("aria-label", `Quantidade de ${product.name}`);
    for (const [action, symbol, label] of [
      ["decrease", "−", `Diminuir ${product.name}`],
      ["increase", "+", `Aumentar ${product.name}`],
    ]) {
      if (action === "increase") {
        const quantity = document.createElement("span");
        quantity.textContent = item.quantity;
        quantity.setAttribute("aria-live", "polite");
        controls.append(quantity);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.cartAction = action;
      button.dataset.productId = product.id;
      button.setAttribute("aria-label", label);
      button.textContent = symbol;
      controls.append(button);
    }

    const lineTotal = document.createElement("strong");
    lineTotal.className = "cart-line-total";
    lineTotal.textContent = formatCurrency(discountedUnitPrice * item.quantity);
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-item";
    removeButton.dataset.cartAction = "remove";
    removeButton.dataset.productId = product.id;
    removeButton.setAttribute("aria-label", `Remover ${product.name} do carrinho`);
    removeButton.textContent = "REMOVER";
    row.append(details, controls, lineTotal, removeButton);
    cartItems.append(row);
  });

  cartSidebarSubtotal.textContent = formatCurrency(discountedSubtotal);
  cartSidebarDiscount.textContent = formatCurrency(orderDiscount);
  proceedCheckoutButton.disabled = cart.length === 0;
  checkoutOrderItems.replaceChildren();
  const summaryItems = lastOrder?.items || cart.map((item) => {
    const product = productById(item.id);
    if (!product) return null;
    const discountPercent = window.ZigzagProductPricing.discountPercentFromTag(product.tag);
    return {
      ...item,
      productId: product.id,
      name: product.name,
      unitPrice: window.ZigzagProductPricing.discountedPrice(product.price, discountPercent),
      originalUnitPrice: product.price,
      discountPercent,
      image: product.image,
    };
  }).filter(Boolean);
  summaryItems.forEach((item) => {
    const product = productById(item.productId);
    const row = document.createElement("article");
    row.className = "checkout-order-item";
    if (item.image || product?.image) {
      const image = document.createElement("img");
      image.src = item.image || product.image;
      image.alt = "";
      row.append(image);
    } else {
      const image = document.createElement("span");
      image.className = "checkout-order-placeholder";
      image.textContent = product?.artSymbol || "✦";
      row.append(image);
    }
    const details = document.createElement("div");
    details.className = "checkout-order-item-info";
    const name = document.createElement("strong");
    name.textContent = item.name || product?.name || "Produto";
    const quantity = document.createElement("small");
    quantity.textContent = `${item.quantity} ${item.quantity === 1 ? "unidade" : "unidades"}`;
    details.append(name, quantity);
    const price = document.createElement("div");
    price.className = "checkout-order-item-price";
    if (item.discountPercent) {
      const originalPrice = document.createElement("s");
      originalPrice.textContent = formatCurrency((item.originalUnitPrice ?? product?.price ?? 0) * item.quantity);
      price.append(originalPrice);
    }
    const discountedPrice = document.createElement("strong");
    discountedPrice.textContent = formatCurrency((item.unitPrice ?? product?.price ?? 0) * item.quantity);
    price.append(discountedPrice);
    row.append(details, price);
    checkoutOrderItems.append(row);
  });

  cartSubtotal.textContent = formatCurrency(orderSubtotal);
  cartDiscount.textContent = formatCurrency(orderDiscount);
  cartProcessingFee.textContent = formatCurrency(processingFee);
  cartFeePercent.textContent = `${processingFeePercent.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  cartTotal.textContent = formatCurrency(total);
  pixNotice.hidden = cart.length === 0 && !lastOrder;
  const paymentTestMode = store.mercadoPagoMode === "test";
  const paymentConfigured = isPaymentCheckoutAvailable();
  const cityUserIdValid = /^\d{1,12}$/.test(cityUserIdInput.value.trim());
  const submitDisabled = isGeneratingPix || !paymentConfigured || (!cart.length && !lastOrder) || Boolean(lastOrder) || !checkoutTerms.checked || !cityUserIdValid;
  checkoutSubmitButton.setAttribute("aria-disabled", submitDisabled ? "true" : "false");
  checkoutSubmitButton.classList.toggle("is-disabled", submitDisabled);
  checkoutSubmitButton.textContent = isGeneratingPix
    ? "GERANDO PIX..."
    : lastOrder
      ? lastOrder.status === "paid" ? "PEDIDO CONFIRMADO" : "PEDIDO CRIADO"
      : paymentConfigured
        ? paymentTestMode ? "GERAR PIX DE TESTE →" : "GERAR PIX PARA PAGAMENTO →"
        : "PAGAMENTO AUTOMÁTICO INDISPONÍVEL";
  pixNotice.textContent = lastOrder
    ? lastOrder.status === "paid"
      ? `Pagamento confirmado para o pedido #${lastOrder.id.slice(0, 8)}.`
      : `Pedido #${lastOrder.id.slice(0, 8)} criado. Aguarde a confirmação automática do Pix.`
    : paymentConfigured
      ? paymentTestMode && !store.cityDeliveryConfigured
        ? "Ambiente de testes: o Mercado Pago confirmará o pagamento. A entrega automática ficará pendente até conectar a cidade."
        : paymentTestMode
          ? "Gere seu Pix de teste. A confirmação será consultada automaticamente pelo Mercado Pago."
          : store.cityDeliveryConfigured
            ? "Gere seu Pix para confirmar o pagamento e enviar o produto automaticamente."
            : "Pix ativo. A cidade ainda não está conectada; pedidos pagos precisarão de entrega manual."
      : !store.mercadoPagoConfigured
        ? "Pagamento automático indisponível. A loja precisa configurar o Mercado Pago."
        : "Pagamento temporariamente indisponível.";
  saveCart();
}

function changeQuantity(productId, amount) {
  const item = cart.find((entry) => entry.id === productId);
  if (!item) return;
  item.quantity += amount;
  if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== productId);
  if (item.quantity > 50) item.quantity = 50;
  saveCart();
  updateCart();
}

async function loadStore() {
  try {
    store = await requestJson("/api/storefront");
    renderCategories();
    renderCatalog();
    renderVipPlans();
    renderEvents();
    syncAuth();
    const auth = await requestJson("/api/auth/me");
    currentUser = auth.user;
    currentRoles = auth.roles || [];
    currentRoleNames = auth.roleNames || [];
    isGuildMember = auth.isMember === true;
    discordGuildConfigured = auth.guildConfigured === true;
    syncAuth();
    updateCart();
    if (location.hash === "#checkout") history.replaceState({}, "", `${location.pathname}${location.search}`);
    const query = new URLSearchParams(location.search);
    const authStatus = query.get("discord");
    if (authStatus) {
      const message = {
        denied: "A conexão com o Discord foi cancelada.",
        "state-error": "A conexão expirou. Tente conectar novamente.",
        "login-error": "Não foi possível conectar ao Discord.",
      }[authStatus];
      if (message) showToast(message);
      history.replaceState(null, "", location.pathname + location.hash);
    }
    const mpStatus = query.get("mp_status");
    if (mpStatus) {
      const message = {
        success: "Pagamento recebido. Aguarde a confirmação automática.",
        pending: "Pagamento pendente. Aguarde a confirmação.",
        failure: "Pagamento não concluído. Você pode tentar novamente.",
      }[mpStatus];
      if (message) showToast(message);
      history.replaceState(null, "", location.pathname + location.hash);
    }
  } catch (error) {
    console.error("Não foi possível carregar os dados da loja.", error);
    showToast("Não foi possível conectar ao servidor da loja. Atualize a página.");
  }
}

categoryMenu.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activeFilter = button.dataset.filter;
  categoryMenu.hidden = true;
  categoryToggle.setAttribute("aria-expanded", "false");
  updateProducts();
  document.querySelector("#produtos").scrollIntoView({ behavior: "smooth" });
});

catalogCategoryList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activeFilter = button.dataset.filter;
  categoryMenu.hidden = true;
  categoryToggle.setAttribute("aria-expanded", "false");
  updateProducts();
});

categoryToggle.addEventListener("click", async () => {
  const expanded = categoryToggle.getAttribute("aria-expanded") === "true";
  categoryToggle.setAttribute("aria-expanded", String(!expanded));
  categoryMenu.hidden = expanded;
  if (expanded) return;
  try {
    const latestStore = await requestJson("/api/storefront");
    store.categories = latestStore.categories || [];
    store.products = latestStore.products || [];
    if (activeFilter !== "todos" && !store.categories.some((category) => category.id === activeFilter)) {
      activeFilter = "todos";
    }
    renderCategories();
    renderCatalog();
  } catch (error) {
    console.error("Não foi possível atualizar as categorias.", error);
    showToast("Não foi possível atualizar as categorias. Tente novamente.");
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".category-nav")) {
    categoryMenu.hidden = true;
    categoryToggle.setAttribute("aria-expanded", "false");
  }
});

searchInput.addEventListener("input", updateProducts);
clearFilterButton.addEventListener("click", () => {
  activeFilter = "todos";
  searchInput.value = "";
  updateProducts();
});

document.querySelector("#inicio").addEventListener("click", (event) => {
  const card = event.target.closest(".product-card");
  if (!card) return;
  if (event.target.closest("[data-buy-now]")) {
    if (addProductToCart(card.dataset.productId)) cartDialog.showModal();
    return;
  }
  openProductDetails(card.dataset.productId);
});
document.querySelector("#inicio").addEventListener("keydown", (event) => {
  if (event.target.closest("button, a, input")) return;
  const card = event.target.closest(".product-card");
  if (!card || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  openProductDetails(card.dataset.productId);
});

function openProductDetails(id, updateHistory = true) {
  const product = productById(id);
  if (!product) return;
  selectedProductId = id;
  const imageArea = document.querySelector("#product-page-image");
  imageArea.className = `product-showcase-image ${product.image ? "" : product.artClass || "art-vip"}`.trim();
  imageArea.replaceChildren();
  if (product.image) {
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.name;
    imageArea.append(image);
  } else {
    const symbol = document.createElement("span");
    symbol.textContent = product.artSymbol || "✦";
    const title = document.createElement("strong");
    title.textContent = product.artTitle || product.name;
    imageArea.append(symbol, title);
  }
  const category = store.categories.find((entry) => entry.id === product.category);
  document.querySelector("#product-category-label").textContent = category?.name || "Produtos";
  document.querySelector("#product-breadcrumb-name").textContent = product.name;
  document.querySelector("#product-page-title").textContent = product.name;
  document.querySelector("#product-page-description").textContent = product.description || "Confira os detalhes deste produto digital.";
  document.querySelector("#product-long-description").textContent = product.description || "Produto digital. As instruções de entrega serão enviadas após a confirmação do pagamento.";
  const discountPercent = window.ZigzagProductPricing.discountPercentFromTag(product.tag);
  const originalPrice = document.querySelector("#product-page-original-price");
  originalPrice.hidden = !discountPercent;
  originalPrice.textContent = discountPercent ? formatCurrency(product.price) : "";
  document.querySelector("#product-page-price").textContent = formatCurrency(
    window.ZigzagProductPricing.discountedPrice(product.price, discountPercent),
  );

  const relatedProducts = store.products.filter((entry) => entry.category === product.category);
  similarProductsGrid.replaceChildren(...relatedProducts.map((entry) => buildProductCard(entry)));
  document.querySelector("#similar-products-count").textContent = `${relatedProducts.length} ${relatedProducts.length === 1 ? "produto" : "produtos"} nesta categoria`;
  storefrontSections.forEach((section) => { section.hidden = true; });
  checkoutPage.hidden = true;
  document.body.classList.remove("is-checkout");
  productPage.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (updateHistory) {
    history.pushState({ productId: id }, "", `${location.pathname}${location.search}#produto/${encodeURIComponent(id)}`);
  }
}

function addProductToCart(productId) {
  const product = productById(productId);
  if (!product) return false;
  const requiredRoles = product.requiredDiscordRoleIds || [];
  if (requiredRoles.length && (!currentUser || !requiredRoles.some((roleId) => currentRoles.includes(roleId)))) {
    showToast(currentUser ? "Sua conta não possui o cargo Discord exigido." : "Conecte sua conta Discord para verificar os cargos exigidos.");
    if (!currentUser && store.discordEnabled) openLogin();
    return false;
  }
  const item = cart.find((entry) => entry.id === product.id);
  if (item) item.quantity = Math.min(item.quantity + 1, 50);
  else cart.push({ id: product.id, quantity: 1 });
  saveCart();
  updateCart();
  showToast("Produto adicionado ao carrinho.");
  return true;
}

function openCheckout(updateHistory = true) {
  if (!cart.length && !lastOrder) {
    showToast("Adicione um produto ao carrinho antes de continuar.");
    return;
  }
  if (cartDialog.open) cartDialog.close();
  storefrontSections.forEach((section) => { section.hidden = true; });
  productPage.hidden = true;
  checkoutPage.hidden = false;
  document.body.classList.add("is-checkout");
  updateCart();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (updateHistory) history.pushState({ checkout: true }, "", `${location.pathname}${location.search}#checkout`);
}

function closeCheckout(openCart = false, clearRoute = true) {
  checkoutPage.hidden = true;
  document.body.classList.remove("is-checkout");
  productPage.hidden = true;
  storefrontSections.forEach((section) => { section.hidden = false; });
  updateVipCarousel();
  if (clearRoute) history.replaceState({}, "", `${location.pathname}${location.search}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (openCart) {
    updateCart();
    cartDialog.showModal();
  }
}

function openLogin() {
  loginDialog.showModal();
}

document.querySelector("#product-page-add").addEventListener("click", () => {
  if (!addProductToCart(selectedProductId)) return;
  cartDialog.showModal();
});
document.querySelector(".login-close").addEventListener("click", () => loginDialog.close());
loginDialog.addEventListener("click", (event) => { if (event.target === loginDialog) loginDialog.close(); });
loginDiscordAction.addEventListener("click", (event) => {
  if (!store.discordEnabled) {
    event.preventDefault();
    showToast("O login Discord precisa ser configurado pelo administrador do site.");
  }
});

function closeProductPage(clearRoute = true) {
  productPage.hidden = true;
  checkoutPage.hidden = true;
  document.body.classList.remove("is-checkout");
  storefrontSections.forEach((section) => { section.hidden = false; });
  if (clearRoute) history.replaceState({}, "", `${location.pathname}${location.search}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelector("#product-back").addEventListener("click", () => {
  if (history.state?.productId) history.back();
  else closeProductPage();
});
window.addEventListener("popstate", () => {
  if (location.hash === "#checkout") {
    closeCheckout(false, false);
    return;
  }
  const match = location.hash.match(/^#produto\/([a-z0-9-]+)$/);
  if (match) {
    closeCheckout(false, false);
    openProductDetails(decodeURIComponent(match[1]), false);
  } else {
    if (!checkoutPage.hidden) closeCheckout(false, false);
    if (!productPage.hidden) closeProductPage(false);
  }
});
window.addEventListener("hashchange", () => {
  if (location.hash !== "#checkout" && !checkoutPage.hidden) closeCheckout(false, false);
});
window.addEventListener("pageshow", () => {
  if (location.hash !== "#checkout" && !checkoutPage.hidden) closeCheckout(false, false);
});
document.addEventListener("click", (event) => {
  const homeLink = event.target.closest('a[href="#inicio"], a[href="#produtos"]');
  if (homeLink && !checkoutPage.hidden) closeCheckout(false);
  else if (homeLink && !productPage.hidden) closeProductPage(false);
});

document.querySelector(".site-footer").addEventListener("click", (event) => {
  const filterLink = event.target.closest("[data-footer-filter]");
  if (filterLink) {
    activeFilter = filterLink.dataset.footerFilter;
    updateProducts();
  }
  if (event.target.closest("#footer-discord-link") && !store.discordEnabled && !currentUser) {
    event.preventDefault();
    showToast("O login Discord precisa ser configurado pelo administrador do site.");
  }
  if (event.target.closest("#footer-discord-link") && store.discordEnabled && !currentUser) {
    event.preventDefault();
    openLogin();
  }
  if (event.target.closest("#footer-discord-link") && currentUser) {
    event.preventDefault();
    openAccountProfile();
  }
});

heroPrevious.addEventListener("click", () => {
  showEvent(currentEventIndex - 1, true);
  startEventRotation(true);
});
heroNext.addEventListener("click", () => {
  showEvent(currentEventIndex + 1, true);
  startEventRotation(true);
});
heroSection.addEventListener("pointerenter", pauseEventRotation);
heroSection.addEventListener("pointerleave", () => startEventRotation());
heroSection.addEventListener("focusin", pauseEventRotation);
heroSection.addEventListener("focusout", (event) => {
  if (heroSection.contains(event.relatedTarget)) return;
  startEventRotation();
});
heroSection.addEventListener("click", (event) => {
  if (event.target.closest(".hero-arrow, .hero-dot, a, button")) return;
  toggleHeroPause();
});
heroSection.addEventListener("keydown", (event) => {
  if (event.target !== heroSection || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  toggleHeroPause();
});
window.addEventListener("resize", () => {
  setHeroMarqueeGeometry();
  startEventRotation();
  updateVipCarousel();
});

discordButton.addEventListener("click", (event) => {
  if (!currentUser) {
    event.preventDefault();
    openLogin();
  } else if (currentUser) {
    event.preventDefault();
    openAccountProfile();
  }
});

discordLogout.addEventListener("click", logoutDiscordAccount);
accountProfileLogout.addEventListener("click", logoutDiscordAccount);
accountProfileClose.addEventListener("click", () => accountProfileDialog.close());
accountProfileDialog.addEventListener("click", (event) => {
  if (event.target === accountProfileDialog) accountProfileDialog.close();
});

cartButton.addEventListener("click", () => {
  updateCart();
  cartDialog.showModal();
});
document.querySelector("#close-cart").addEventListener("click", () => cartDialog.close());
proceedCheckoutButton.addEventListener("click", () => openCheckout());
document.querySelector("#checkout-back-to-cart").addEventListener("click", () => closeCheckout(true));
checkoutTerms.addEventListener("change", updateCart);
cityUserIdInput.addEventListener("input", () => {
  cityUserIdInput.value = cityUserIdInput.value.replace(/\D/g, "").slice(0, 12);
  updateCart();
});
openPurchaseTermsButton.addEventListener("click", () => purchaseTermsDialog.showModal());
closePurchaseTermsButton.addEventListener("click", () => purchaseTermsDialog.close());
acceptPurchaseTermsButton.addEventListener("click", () => {
  checkoutTerms.checked = true;
  purchaseTermsDialog.close();
  updateCart();
});
pixRenewButton.addEventListener("click", () => {
  stopPixStatusPolling();
  lastOrder = null;
  pixPaymentArea.hidden = true;
  checkoutOrderPanel.classList.remove("has-pix");
  pixRenewButton.hidden = true;
  pixPanelNote.hidden = false;
  pixPanelNote.classList.remove("is-error");
  pixPanelNote.textContent = "Gerando um novo Pix para este pedido...";
  updateCart();
  checkoutSubmitButton.click();
});
checkoutDiscordButton.addEventListener("click", () => {
  if (currentUser) openAccountProfile();
  else openLogin();
});
document.querySelector("#continue-shopping").addEventListener("click", () => {
  lastOrder = null;
  updateCart();
  cartDialog.close();
  document.querySelector("#produtos").scrollIntoView({ behavior: "smooth" });
});
vipPrevious.addEventListener("click", () => {
  vipPage -= 1;
  updateVipCarousel();
});
vipNext.addEventListener("click", () => {
  vipPage += 1;
  updateVipCarousel();
});
vipViewport.addEventListener("pointerdown", (event) => {
  if (event.isPrimary) vipDragStartX = event.clientX;
});
vipViewport.addEventListener("pointerup", (event) => {
  if (vipDragStartX === null) return;
  const delta = event.clientX - vipDragStartX;
  vipDragStartX = null;
  if (Math.abs(delta) < 48) return;
  vipPage += delta < 0 ? 1 : -1;
  updateVipCarousel();
});
vipViewport.addEventListener("pointercancel", () => { vipDragStartX = null; });
vipTrack.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-vip-add]");
  if (addButton) {
    if (addProductToCart(addButton.dataset.vipAdd)) cartDialog.showModal();
    return;
  }
  const detailsButton = event.target.closest("[data-vip-details]");
  if (detailsButton) openVipDetails(detailsButton.dataset.vipDetails);
});
document.querySelector("#vip-details-add").addEventListener("click", (event) => {
  if (addProductToCart(event.currentTarget.dataset.vipAdd)) {
    vipDetailsDialog.close();
    cartDialog.showModal();
  }
});
document.querySelector("#close-vip-details").addEventListener("click", () => vipDetailsDialog.close());
vipDetailsDialog.addEventListener("click", (event) => {
  if (event.target === vipDetailsDialog) vipDetailsDialog.close();
});
cartDialog.addEventListener("click", (event) => {
  if (event.target === cartDialog) cartDialog.close();
});
cartItems.addEventListener("click", (event) => {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;
  const { cartAction, productId } = button.dataset;
  if (cartAction === "increase") changeQuantity(productId, 1);
  if (cartAction === "decrease") changeQuantity(productId, -1);
  if (cartAction === "remove") {
    cart = cart.filter((item) => item.id !== productId);
    saveCart();
    updateCart();
    const productRoute = location.hash.match(/^#produto\/([a-z0-9-]+)$/);
    if (productRoute) openProductDetails(decodeURIComponent(productRoute[1]), false);
  }
});

copyPixKeyButton.addEventListener("click", async () => {
  if (!pixPayloadValue) {
    pixCopyFeedback.textContent = "Gere o Pix para copiar o código.";
    return;
  }

  const useSelectionFallback = () => {
    pixPayload.focus();
    pixPayload.select();
    pixPayload.setSelectionRange(0, pixPayload.value.length);
    return document.execCommand("copy");
  };

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(pixPayloadValue);
    } else if (!useSelectionFallback()) {
      throw new Error("A cópia automática não está disponível neste navegador.");
    }
    pixCopyFeedback.textContent = "Código copiado. Abra o app do banco e cole no Pix.";
    copyPixKeyButton.textContent = "CÓDIGO COPIADO";
    showToast("Código Pix copiado. Abra o app do banco e cole para pagar.");
    window.setTimeout(() => { copyPixKeyButton.textContent = "COPIAR CÓDIGO PIX"; }, 2400);
  } catch (error) {
    try {
      if (useSelectionFallback()) {
        pixCopyFeedback.textContent = "Código copiado. Abra o app do banco e cole no Pix.";
        copyPixKeyButton.textContent = "CÓDIGO COPIADO";
        showToast("Código Pix copiado. Abra o app do banco e cole para pagar.");
        window.setTimeout(() => { copyPixKeyButton.textContent = "COPIAR CÓDIGO PIX"; }, 2400);
        return;
      }
    } catch (fallbackError) {
      console.error("Não foi possível copiar o código Pix.", fallbackError);
    }
    pixCopyFeedback.textContent = "Selecione o código acima, mantenha pressionado e toque em Copiar.";
    showToast("Selecione o código Pix e use Copiar no menu do celular.");
  }
});

function stopPixStatusPolling() {
  if (pixStatusTimer) {
    clearInterval(pixStatusTimer);
    pixStatusTimer = null;
  }
}

function startPixStatusPolling(orderId) {
  stopPixStatusPolling();
  let isCheckingStatus = false;
  const checkPaymentStatus = async () => {
    if (isCheckingStatus) return;
    isCheckingStatus = true;
    try {
      const result = await requestJson(`/api/mercadopago/pix/${orderId}/status`);
      const status = result.status;
      if (status === "approved") {
        const order = result.order;
        const deliveryStatus = order?.deliveryStatus;
        pixStatusLabel.textContent = "Pagamento confirmado";
        pixStatusLabel.className = "pix-status-label is-approved";
        pixConfirmationMessage.hidden = false;
        pixConfirmationMessage.classList.remove("is-error");
        pixConfirmationOrderId.textContent = order?.id ? `#${order.id.slice(0, 8).toUpperCase()}` : "Confirmado";
        pixConfirmationPayment.textContent = `Aprovado · ${formatCurrency(order?.total || 0)}`;
        if (deliveryStatus === "delivered") {
          pixConfirmationTitle.textContent = "Pedido realizado com sucesso!";
          pixConfirmationBody.textContent = `Pagamento confirmado e produto enviado para o ID ${order.cityUserId} da cidade.`;
          pixConfirmationDelivery.textContent = "Entregue";
        } else if (deliveryStatus === "failed") {
          pixConfirmationTitle.textContent = "Pagamento aprovado; entrega em processamento";
          pixConfirmationBody.textContent = `O pagamento está confirmado. A entrega para o ID ${order.cityUserId} será tentada novamente automaticamente.`;
          pixConfirmationDelivery.textContent = "Nova tentativa automática";
        } else if (deliveryStatus === "not_configured") {
          pixConfirmationTitle.textContent = store.mercadoPagoMode === "test"
            ? "Pagamento de teste confirmado!"
            : "Pagamento confirmado; entrega manual pendente";
          pixConfirmationBody.textContent = store.mercadoPagoMode === "test"
            ? "Seu pedido de teste foi registrado. A entrega na cidade ainda não está conectada."
            : "O Pix foi aprovado, mas a cidade ainda não está conectada. Entre em contato com o suporte para receber seu produto manualmente.";
          pixConfirmationDelivery.textContent = "Entrega manual";
        } else {
          pixConfirmationTitle.textContent = "Pagamento confirmado!";
          pixConfirmationBody.textContent = "Seu pedido foi aprovado. A entrega para a cidade está em processamento.";
          pixConfirmationDelivery.textContent = "Em processamento";
        }
        pixRenewButton.hidden = true;
        lastOrder = order;
        cart = [];
        saveCart();
        updateCart();
        if (deliveryStatus === "delivered") stopPixStatusPolling();
      } else if (status === "cancelled" || status === "rejected" || status === "expired") {
        stopPixStatusPolling();
        pixStatusLabel.textContent = status === "expired" ? "Pix expirado" : "Pagamento não aprovado";
        pixStatusLabel.className = "pix-status-label is-expired";
        pixConfirmationMessage.hidden = false;
        pixConfirmationMessage.classList.add("is-error");
        pixConfirmationTitle.textContent = "Pagamento não confirmado";
        pixConfirmationBody.textContent = "O Mercado Pago não confirmou este pagamento. Nenhum produto foi enviado. Você pode gerar um novo Pix.";
        pixConfirmationOrderId.textContent = result.order?.id ? `#${result.order.id.slice(0, 8).toUpperCase()}` : "—";
        pixConfirmationPayment.textContent = status === "expired" ? "Expirado" : "Não aprovado";
        pixConfirmationDelivery.textContent = "Não iniciada";
        lastOrder = result.order;
        updateCart();
        pixRenewButton.hidden = false;
      } else {
        pixStatusLabel.textContent = "Aguardando confirmação do pagamento";
      }
    } catch (error) {
      console.error("Não foi possível consultar o Pix.", error);
    } finally {
      isCheckingStatus = false;
    }
  };
  checkPaymentStatus();
  pixStatusTimer = setInterval(checkPaymentStatus, 5000);
}

checkoutSubmitButton.addEventListener("click", async (event) => {
  event.preventDefault();
  if (checkoutSubmitButton.getAttribute("aria-disabled") === "true") return;
  if (!isPaymentCheckoutAvailable() || !cart.length || lastOrder || !checkoutTerms.checked) return;
  if (!currentUser) {
    openLogin();
    return;
  }
  const cityUserId = cityUserIdInput.value.trim();
  if (!/^\d{1,12}$/.test(cityUserId)) {
    showToast("Informe seu ID da cidade.");
    cityUserIdInput.focus();
    return;
  }
  isGeneratingPix = true;
  pixPanelNote.hidden = false;
  pixPanelNote.classList.remove("is-error");
  pixPanelNote.textContent = "Gerando seu Pix com segurança... aguarde alguns segundos.";
  pixCopyFeedback.textContent = "";
  updateCart();
  try {
    if (store.mercadoPagoConfigured) {
      const result = await requestJson("/api/mercadopago/pix", {
        method: "POST",
        body: JSON.stringify({
          items: cart,
          cityUserId,
          termsAccepted: true,
        }),
      });
      if (!result.qrCode || !result.qrCodeBase64 || !result.order?.id) {
        throw new Error("O Mercado Pago não retornou o QR code e o código Pix. Tente gerar novamente.");
      }
      lastOrder = result.order;
      pixPayloadValue = result.qrCode;
      pixPayload.value = result.qrCode;
      pixQrCode.src = `data:image/png;base64,${result.qrCodeBase64}`;
      pixPaymentArea.hidden = false;
      pixPanelNote.hidden = true;
      checkoutOrderPanel.classList.add("has-pix");
      pixPaymentTotal.textContent = formatCurrency(result.order.total);
      pixStatusLabel.textContent = "Aguardando pagamento";
      pixStatusLabel.className = "pix-status-label";
      pixRenewButton.hidden = false;
      pixConfirmationMessage.hidden = true;
      pixConfirmationMessage.classList.remove("is-error");
      pixConfirmationTitle.textContent = "Pedido confirmado";
      pixConfirmationBody.textContent = "";
      pixConfirmationOrderId.textContent = "";
      pixConfirmationPayment.textContent = "";
      pixConfirmationDelivery.textContent = "";
      copyPixKeyButton.textContent = "COPIAR CÓDIGO PIX";
      pixCopyFeedback.textContent = "";
      pixExpiration.textContent = `Expira às ${new Date(result.expiresAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
      updateCart();
      startPixStatusPolling(result.order.id);
      showToast("Pix gerado. Escaneie o QR Code ou copie o código.");
      pixPaymentArea.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

  } catch (error) {
    pixPanelNote.hidden = false;
    pixPanelNote.classList.add("is-error");
    pixPanelNote.textContent = error.message;
    showToast(error.message);
  } finally {
    isGeneratingPix = false;
    updateCart();
  }
});

loadStore();
loadDonorRanking();
window.setInterval(() => {
  if (!document.hidden) loadDonorRanking();
}, 15_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadDonorRanking();
});

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element
    ? event.target.closest("button, a, [role='button'], .product-card")
    : null;
  if (!target) return;
  target.classList.remove("animate__pulse");
  void target.offsetWidth;
  target.classList.add("animate__pulse");
}, true);

document.addEventListener("animationend", (event) => {
  if (event.animationName === "pulse") event.target.classList.remove("animate__pulse");
});
