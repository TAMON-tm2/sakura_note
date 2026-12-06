// 指の軌跡が「丸」を描いたかどうかを判定する
// 進む向きの変化を合計して、ほぼ1周（250度以上）していれば丸とみなす
export function isCircleGesture(points) {
  if (points.length < 8) return false;
  let total = 0;
  let prev = null;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const a = Math.atan2(dy, dx);
    if (prev !== null) {
      let d = a - prev;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      total += d;
    }
    prev = a;
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  return Math.abs(total) > (Math.PI * 25) / 18 && w > 40 && h > 40;
}
