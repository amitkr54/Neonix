// Centralized pricing logic for Neonix catalog pages
// Uses the area-based pricing from config.js: sqFtRate: 1200
// Formula: signPrice = halfFt(width) × halfFt(height) × 1200 + 300

/**
 * Calculate sign price using area-based pricing + ₹300 base
 * @param {number} widthIn - Width in inches
 * @param {number} heightIn - Height in inches
 * @returns {number} Price in INR
 */
function calculateSignPrice(widthIn, heightIn) {
  // Round each side UP to the next half foot (minimum 1 ft): 1, 1.5, 2, 2.5 ...
  const halfFt = (inches) => Math.max(1, Math.ceil((inches / 12) * 2 - 1e-9) / 2);
  
  const area = halfFt(widthIn) * halfFt(heightIn);
  const areaPrice = Math.round(area * 1200); // ₹1,200 per sq ft from config.js
  const basePrice = 300; // Base / delivery charge
  
  return areaPrice + basePrice;
}

// Export for use in HTML pages
window.NEONIX_PRICING = {
  calculateSignPrice
};