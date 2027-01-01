/** The geometry of the study cycle drawn as a circle. Angles are in degrees, clockwise from the top. */

/** The sizes the circle is drawn for. Outside them it still draws, with a note. */
export const CYCLE_MIN = 3;
export const CYCLE_MAX = 20;

export function pointAt(angle: number, radius: number, centre = 500): [number, number] {
  const rad = (angle * Math.PI) / 180;
  const round = (v: number) => Math.round(v * 100) / 100;
  return [round(centre + radius * Math.sin(rad)), round(centre - radius * Math.cos(rad))];
}

export const angleOf = (index: number, count: number) => (index * 360) / count;

/** The position whose node is closest to the direction of a point, measured from the centre. */
export function indexAt(dx: number, dy: number, count: number) {
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return ((Math.round((angle * count) / 360) % count) + count) % count;
}

export function arcPath(radius: number, from: number, to: number) {
  const [x1, y1] = pointAt(from, radius);
  const [x2, y2] = pointAt(to, radius);
  return `M${x1} ${y1} A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

/** Each weight's slice of the circle, in order, from the top. */
export function slices(weights: number[]) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let at = 0;
  return weights.map((weight) => {
    const share = total > 0 ? weight / total : 0;
    const from = at;
    at += share * 360;
    return { from, to: at, share };
  });
}

/** A branch from the centre ring out to a node, leaving and arriving along the radius. */
export function branchPath(from: number, fromRadius: number, to: number, toRadius: number) {
  const middle = (fromRadius + toRadius) / 2;
  return `M${pointAt(from, fromRadius).join()} C${pointAt(from, middle).join()} ${pointAt(to, middle).join()} ${pointAt(to, toRadius).join()}`;
}
