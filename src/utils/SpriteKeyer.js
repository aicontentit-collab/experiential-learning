/**
 * Converts a solid-white-background character bust image into a crisp,
 * edge-feathered transparent PNG Data URL using a border-connected BFS flood-fill.
 * Interior whites (eyes, teeth, shirt collars) remain 100% intact.
 */
const spriteCache = new Map();

export async function getTransparentCharacterSprite(src) {
  if (spriteCache.has(src)) {
    return spriteCache.get(src);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetSize = 560;
      const scale = Math.min(1, targetSize / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const isBg = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isNearWhite = (idx) => {
        const p = idx * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const lum = (r + g + b) / 3;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        return lum >= 232 && spread <= 24;
      };

      const enqueue = (x, y) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const idx = y * w + x;
        if (visited[idx]) return;
        visited[idx] = 1;
        if (isNearWhite(idx)) {
          isBg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      // Seed flood-fill from all 4 borders
      for (let x = 0; x < w; x++) {
        enqueue(x, 0);
        enqueue(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        enqueue(0, y);
        enqueue(w - 1, y);
      }

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        enqueue(cx + 1, cy);
        enqueue(cx - 1, cy);
        enqueue(cx, cy + 1);
        enqueue(cx, cy - 1);
      }

      // Clear background pixels & softly feather 1px edge border
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        if (isBg[i]) {
          d[p + 3] = 0;
        } else {
          const x = i % w;
          const y = (i / w) | 0;
          const touchesBg =
            (x > 0 && isBg[i - 1]) ||
            (x < w - 1 && isBg[i + 1]) ||
            (y > 0 && isBg[i - w]) ||
            (y < h - 1 && isBg[i + w]);
          if (touchesBg) {
            const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
            if (lum > 205) {
              d[p + 3] = Math.round(d[p + 3] * 0.45);
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  spriteCache.set(src, promise);
  return promise;
}
