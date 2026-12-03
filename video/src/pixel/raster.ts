/**
 * A tiny pixel canvas for authoring sprites on a fixed grid. Shapes are drawn
 * with one-character colour keys and outlined afterwards, which keeps line
 * weight and silhouette consistent across the frames of a loop.
 */
export class PixelGrid {
  readonly width: number;
  readonly height: number;
  private cells: string[][];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => "."),
    );
  }

  get(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return ".";
    }
    return this.cells[y][x];
  }

  set(x: number, y: number, key: string): this {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi >= 0 && yi >= 0 && xi < this.width && yi < this.height) {
      this.cells[yi][xi] = key;
    }
    return this;
  }

  rect(x: number, y: number, w: number, h: number, key: string): this {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        this.set(xx, yy, key);
      }
    }
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, key: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.set(x, y, key);
        }
      }
    }
    return this;
  }

  /** A line of round dots of the given radius (0 = one pixel wide). */
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    key: string,
    radius = 0,
  ): this {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      if (radius <= 0) {
        this.set(x, y, key);
      } else {
        this.ellipse(x, y, radius, radius, key);
      }
    }
    return this;
  }

  /** Paints `key` on every empty pixel that touches a filled one (4-neighbourhood). */
  outline(key: string, ignore: ReadonlyArray<string> = []): this {
    const marks: Array<[number, number]> = [];
    const solid = (x: number, y: number) => {
      const c = this.get(x, y);
      return c !== "." && c !== key && !ignore.includes(c);
    };
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== ".") {
          continue;
        }
        if (
          solid(x - 1, y) ||
          solid(x + 1, y) ||
          solid(x, y - 1) ||
          solid(x, y + 1)
        ) {
          marks.push([x, y]);
        }
      }
    }
    for (const [x, y] of marks) {
      this.cells[y][x] = key;
    }
    return this;
  }

  /** Replaces `from` with `to` wherever the predicate holds. */
  recolor(
    from: string,
    to: string,
    where: (x: number, y: number) => boolean,
  ): this {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.cells[y][x] === from && where(x, y)) {
          this.cells[y][x] = to;
        }
      }
    }
    return this;
  }

  rows(): string[] {
    return this.cells.map((r) => r.join(""));
  }
}
