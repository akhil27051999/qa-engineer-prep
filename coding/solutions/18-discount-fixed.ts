/** ShopLite checkout: applyDiscount, fixed to match the spec in coding/18-write-tests-discount.md. */
export function applyDiscount(subtotal: number, code: string | null, isMember: boolean): number {
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new RangeError(`subtotal must be a finite number >= 0, got ${subtotal}`); // fixes bug 4
  }
  const normalised = code?.trim().toUpperCase() ?? ''; // fixes bug 1 (case and spaces)
  let total = subtotal;
  if (normalised === 'SAVE10') {
    total = subtotal * 0.9;
  } else if (normalised === 'FLAT20') {
    if (subtotal >= 100) total = subtotal - 20; // fixes bug 2 (boundary is inclusive)
  } else if (normalised !== '') {
    throw new Error(`Unknown discount code: ${code}`);
  }
  if (isMember) total = total * 0.95; // fixes bug 3 (5% of the already-discounted price)
  return Math.round(total * 100) / 100;
}
