function text(value, maximum) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function isValidImage(value) {
  if (!value) return true;
  if (/^\/assets\/uploads\/[a-f0-9-]+\.(png|jpe?g|webp)$/i.test(value)) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validateVipPlan(plan) {
  if (!plan || typeof plan.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(plan.id)) {
    throw new Error("O identificador do plano VIP é inválido.");
  }

  const name = text(plan.name, 80);
  const price = Number(plan.price);
  const image = text(plan.image, 800);
  const details = text(plan.details, 2000);
  const sortOrder = Number(plan.sortOrder);
  if (!name) throw new Error("Informe o nome do plano VIP.");
  if (!Number.isFinite(price) || price < 0 || price > 10000000) {
    throw new Error("Informe um preço válido para o plano VIP.");
  }
  if (!isValidImage(image)) {
    throw new Error("Use uma imagem do servidor ou uma URL HTTPS válida.");
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) {
    throw new Error("A ordem do plano VIP precisa ser um número inteiro válido.");
  }
  if (!Array.isArray(plan.benefits) || plan.benefits.length > 30) {
    throw new Error("Informe até 30 benefícios para o plano VIP.");
  }
  const benefits = plan.benefits.map((benefit) => text(benefit, 180)).filter(Boolean);

  return {
    id: plan.id,
    name,
    subtitle: text(plan.subtitle, 60),
    price: Math.round(price * 100) / 100,
    image,
    buttonText: text(plan.buttonText, 40) || "ADICIONAR AO CARRINHO",
    detailsButtonText: text(plan.detailsButtonText, 40) || "VER MAIS",
    details,
    benefits,
    recommended: plan.recommended === true,
    active: plan.active !== false,
    sortOrder,
  };
}

function validateVipPlans(plans, productIds = []) {
  if (!Array.isArray(plans)) throw new Error("A lista de planos VIP precisa ser um array.");

  const validated = plans.map(validateVipPlan);
  const productIdSet = new Set(productIds);
  const planIdSet = new Set();
  for (const plan of validated) {
    if (productIdSet.has(plan.id)) throw new Error("O ID de um plano VIP não pode repetir o ID de um produto.");
    if (planIdSet.has(plan.id)) throw new Error("Os IDs dos planos VIP não podem se repetir.");
    planIdSet.add(plan.id);
  }

  return validated.sort((left, right) => left.sortOrder - right.sortOrder);
}

module.exports = { validateVipPlan, validateVipPlans };
