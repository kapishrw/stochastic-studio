// Clip before projection. Rotating the camera cannot change which samples are visible.
function hClipSegment(a, b) {
  let start = 0,
    end = 1
  for (let k = 0; k < a.length; k++) {
    const x = a[k],
      y = b[k]
    if ((x < 0 && y < 0) || (x > 1 && y > 1)) return null
    if (x < 0 || x > 1) start = Math.max(start, ((x < 0 ? 0 : 1) - x) / (y - x))
    if (y < 0 || y > 1) end = Math.min(end, ((y < 0 ? 0 : 1) - x) / (y - x))
    if (start > end) return null
  }
  const at = t => a.map((x, i) => x + (b[i] - x) * t)
  return [start === 0 ? a : at(start), end === 1 ? b : at(end)]
}
function hClipFace(points) {
  for (let axis = 0; axis < 3; axis++)
    for (const side of [0, 1]) {
      let a = points.at(-1),
        inside = side ? a[axis] <= 1 : a[axis] >= 0
      const result = []
      for (const b of points) {
        const keep = side ? b[axis] <= 1 : b[axis] >= 0
        if (keep !== inside) {
          const u = (side - a[axis]) / (b[axis] - a[axis])
          result.push(a.map((x, k) => (k === axis ? side : x + (b[k] - x) * u)))
        }
        if (keep) result.push(b)
        a = b
        inside = keep
      }
      if (result.length < 3) return []
      points = result
    }
  return points
}
function hClippedLine(c, points, P, ink, width) {
  c.beginPath()
  for (let i = 1; i < points.length; i++) {
    const seg = hClipSegment(points[i - 1], points[i])
    if (seg) {
      c.moveTo(...P(...seg[0]))
      c.lineTo(...P(...seg[1]))
    }
  }
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke()
}
function hGridPosition(f, x, y) {
  return [
    (f.gridS0 + x * (f.gridS1 - f.gridS0) - f.sMin) / (f.sMax - f.sMin),
    (y * f.gridV - f.vMin) / (f.vMax - f.vMin)
  ]
}
