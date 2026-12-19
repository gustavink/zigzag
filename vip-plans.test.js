const test = require("node:test");
const assert = require("node:assert/strict");
const { validateVipPlan, validateVipPlans } = require("./vip-plans");

const validPlan = {
  id: "vip-basico",
  name: "VIP BÁSICO",
  subtitle: "BENEFÍCIOS EXCLUSIVOS",
  price: 49.9,
  image: "",
  buttonText: "ADICIONAR AO CARRINHO",
  detailsButtonText: "VER MAIS",
  details: "Plano de benefícios para a cidade.",
  benefits: ["Saldo inicial", "Prioridade na fila"],
  recommended: false,
  active: true,
  sortOrder: 0,
};

test("validates and normalizes VIP plans while preserving HTTPS image URLs", () => {
  const plan = validateVipPlan({ ...validPlan, image: "https://images.example.test/vip.webp", price: "49.9" });

  assert.equal(plan.price, 49.9);
  assert.equal(plan.image, "https://images.example.test/vip.webp");
  assert.deepEqual(plan.benefits, ["Saldo inicial", "Prioridade na fila"]);
});

test("rejects unsafe images, duplicate IDs, and IDs used by products", () => {
  assert.throws(() => validateVipPlan({ ...validPlan, image: "http://images.example.test/vip.webp" }), /HTTPS/);
  assert.throws(() => validateVipPlans([validPlan, { ...validPlan, sortOrder: 1 }]), /não podem se repetir/);
  assert.throws(() => validateVipPlans([validPlan], ["vip-basico"]), /ID de um plano VIP/);
});

test("sorts VIP plans by their configured display order", () => {
  const plans = validateVipPlans([
    { ...validPlan, id: "vip-diamante", sortOrder: 2 },
    { ...validPlan, id: "vip-basico", sortOrder: 0 },
  ]);

  assert.deepEqual(plans.map((plan) => plan.id), ["vip-basico", "vip-diamante"]);
});
