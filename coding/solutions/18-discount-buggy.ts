/**
 * ShopLite checkout: applyDiscount, as handed to the candidate.
 * This version has bugs on purpose. Your job is to find them with tests.
 */
export function applyDiscount(subtotal: number, code: string | null, isMember: boolean): number {
  let total = subtotal;
  if (code === 'SAVE10') {
    total = subtotal * 0.9;
  } else if (code === 'FLAT20') {
    if (subtotal > 100) total = subtotal - 20;
  } else if (code) {
    throw new Error(`Unknown discount code: ${code}`);
  }
  if (isMember) total = total - subtotal * 0.05;
  return Math.round(total * 100) / 100;
}
