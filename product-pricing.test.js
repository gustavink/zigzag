const test = require("node:test");
const assert = require("node:assert/strict");
const { discountPercentFromTag, discountedPrice, calculateTotals } = require("./product-pricing");

test("reads discount percentages from promotion tags", () => {
  assert.equal(discountPercentFromTag("30%"), 30);
  assert.equal(discountPercentFromTag("-30% OFF"), 30);
  assert.equal(discountPercentFromTag("NOVO"), 0);
  assert.equal(discountPercentFromTag("100%"), 0);
});

test("applies percentage discounts using rounded cents", () => {
  assert.equal(discountedPrice(250, 30), 175);
  assert.equal(discountedPrice(0.1, 30), 0.07);
  assert.equal(discountedPrice(250, 0), 250);
});

test("calculates the checkout total and processing fee after discounts", () => {
  assert.deepEqual(calculateTotals([
    { originalUnitPrice: 250, discountPercent: 30, quantity: 1 },
  ], 3), {
    subtotal: 250,
    discountedSubtotal: 175,
    discount: 75,
    processingFee: 5.25,
    total: 180.25,
  });
});
