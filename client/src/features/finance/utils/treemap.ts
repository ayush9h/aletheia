export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Sized<T> = { item: T; area: number };

function worstRatio<T>(row: Sized<T>[], side: number) {
  const total = row.reduce((sum, cell) => sum + cell.area, 0);
  const areas = row.map((cell) => cell.area);
  const largest = Math.max(...areas);
  const smallest = Math.min(...areas);
  return Math.max(
    (side * side * largest) / (total * total),
    (total * total) / (side * side * smallest)
  );
}

// Squarified treemap (Bruls et al.): rows along the shorter side keep tiles close to square
export function squarify<T>(
  items: T[],
  weight: (item: T) => number,
  bounds: Rect
): (Rect & { item: T })[] {
  const weighted = items.filter((item) => weight(item) > 0);
  const total = weighted.reduce((sum, item) => sum + weight(item), 0);
  if (!total) return [];

  const scale = (bounds.width * bounds.height) / total;
  const queue = weighted
    .map((item) => ({ item, area: weight(item) * scale }))
    .sort((a, b) => b.area - a.area);
  const placed: (Rect & { item: T })[] = [];
  let free = { ...bounds };

  while (queue.length) {
    const side = Math.min(free.width, free.height);
    const row = [queue.shift()!];
    while (
      queue.length &&
      worstRatio([...row, queue[0]], side) <= worstRatio(row, side)
    ) {
      row.push(queue.shift()!);
    }

    const thickness = row.reduce((sum, cell) => sum + cell.area, 0) / side;
    const column = free.width >= free.height;
    let offset = 0;
    for (const { item, area } of row) {
      const length = area / thickness;
      placed.push(
        column
          ? {
              item,
              x: free.x,
              y: free.y + offset,
              width: thickness,
              height: length,
            }
          : {
              item,
              x: free.x + offset,
              y: free.y,
              width: length,
              height: thickness,
            }
      );
      offset += length;
    }

    free = column
      ? { ...free, x: free.x + thickness, width: free.width - thickness }
      : { ...free, y: free.y + thickness, height: free.height - thickness };
  }

  return placed;
}
