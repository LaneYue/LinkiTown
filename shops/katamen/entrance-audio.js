export const FACADE = 2.19;
export const OUTER_PLANE = FACADE - .006;
export const INNER_PLANE = .79;
const unit = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const smooth = (from, to, n) => {
  const t = unit((n - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const transmission = (distance, linear, square) => 1 / (1 + linear * distance + square * distance * distance);

// Player feet in shop coordinates; call only inside the audio footprint. Each
// leaf's opening is its achieved travel fraction, not the proximity trigger.
// 0 isolation is outside volume; 1 is silence. The four baffle states below
// model rain leaking round the doors, not any kind of filter on the music.
export function doorRainIsolation(position, opening) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return 1;
  const outer = unit(opening?.outer), inner = unit(opening?.inner);
  if (outer === 0 && inner === 0) return 1;
  const { x, z } = position;
  const fromFacade = Math.hypot(1.55 * x, z - OUTER_PLANE);
  const fromInner = Math.hypot(1.55 * x, z - INNER_PLANE);

  // With the inner leaf closed, the vestibule is still part of the rain's
  // acoustic field. Glass flanks it, so there is much less rain off that axis.
  const vestibule = smooth(INNER_PLANE - .38, INNER_PLANE + .38, z) *
    (1 - smooth(.92, 1.68, Math.abs(x)));
  const outerOnly = (.064 + .416 * vestibule) * transmission(fromFacade, .18, .09);
  // Residual rain with the sealed outer door is localized around the inner
  // opening; it does not sound as if it is raining in the rear of the room.
  const innerOnly = .126 * transmission(fromInner, .28, .33);
  const bothOpen = .83 * transmission(fromFacade, .12, .066);

  // Blend the four reachable door configurations. This leaves the closed/closed
  // corner zero amplitude, and sliding either door never causes a sudden cut.
  const leak = outer * (1 - inner) * outerOnly +
    inner * (1 - outer) * innerOnly + outer * inner * bothOpen;
  return 1 - leak;
}
