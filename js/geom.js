// Petits calculs de géométrie partagés par la simulation et les objets.

// Séparation boîte / bloc du niveau (théorème des axes séparateurs)
export function satBox(axes, x0, y0, x1, y1) {
  let best = Infinity;
  let bx = 0;
  let by = 0;
  for (const { nx, ny, pmin, pmax, sep, up } of axes) {
    const c = ((x0 + x1) / 2) * nx + ((y0 + y1) / 2) * ny;
    const e = ((x1 - x0) / 2) * Math.abs(nx) + ((y1 - y0) / 2) * Math.abs(ny);
    const o1 = c + e - pmin;
    const o2 = pmax - (c - e);
    if (o1 <= 0 || o2 <= 0) return null;
    // Parois du volcan : un joint entre deux morceaux ne pousse jamais (sep), le bord du cratère ne pousse que vers le haut (up)
    if (sep || (up && o1 < o2)) continue;
    if (o2 < o1) {
      if (o2 < best) {
        best = o2;
        bx = nx;
        by = ny;
      }
    } else if (o1 < best) {
      best = o1;
      bx = -nx;
      by = -ny;
    }
  }
  return { d: best, nx: bx, ny: by };
}

export function circleBox(cx, cy, r, b) {
  const px = Math.max(b[0], Math.min(cx, b[2]));
  const py = Math.max(b[1], Math.min(cy, b[3]));
  return (cx - px) ** 2 + (cy - py) ** 2 <= r * r;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
