(function (root) {
  function discountPercentFromTag(tag) {
    const match = String(tag || "").match(/(\d{1,2})\s*%/);
    if (!match) return 0;
    const percent = Number(match[1]);
    return percent > 0 && percent < 100 ? percent : 0;
  }

  function discountedPrice(price, discountPercent) {
    const cents = Math.round(Number(price) * 100);
    const percent = Number.isInteger(discountPercent) && discountPercent > 0 && discountPercent < 100
      ? discountPercent
      : 0;
    return Math.round(cents * (100 - percent) / 100) / 100;
  }

  function calculateTotals(items, feePercent) {
    const subtotal = Math.round(items.reduce((sum, item) => {
      return sum + Number(item.originalUnitPrice) * item.quantity;
    }, 0) * 100) / 100;
    const discountedSubtotal = Math.round(items.reduce((sum, item) => {
      const unitPrice = discountedPrice(item.originalUnitPrice, item.discountPercent);
      return sum + unitPrice * item.quantity;
    }, 0) * 100) / 100;
    const discount = Math.round((subtotal - discountedSubtotal) * 100) / 100;
    const processingFee = Math.round(discountedSubtotal * feePercent) / 100;
    const total = Math.round((discountedSubtotal + processingFee) * 100) / 100;
    return { subtotal, discountedSubtotal, discount, processingFee, total };
  }

  const pricing = { discountPercentFromTag, discountedPrice, calculateTotals };
  root.ZigzagProductPricing = pricing;
  if (typeof module !== "undefined" && module.exports) module.exports = pricing;
})(typeof globalThis !== "undefined" ? globalThis : window);
