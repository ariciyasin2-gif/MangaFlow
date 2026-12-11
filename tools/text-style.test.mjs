import test from 'node:test';
import assert from 'node:assert/strict';
import '../overlay-renderer.js';

const {estimateTextStyle} = globalThis.MangaFlowOverlay;

// Farklı işletim sistemlerinin kurulu fontlarına bağlı olmayan bir satır kırpıntısı.
function line({weight = 2, slant = 0, light = false, contrast = 225} = {}) {
  const width = 172, height = 36;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x - 8 - Math.round((24 - y) * slant);
      const column = u % 22;
      const stem = column >= 0 && (column < weight || column >= 12 - weight && column < 12);
      const crossbar = column >= 0 && column < 12 && y >= 17 && y < 17 + weight;
      const ink = y >= 6 && y < 30 && u >= 0 && u < 154 && (stem || crossbar);
      const value = light ? (ink ? contrast + 15 : 15) : (ink ? 240 - contrast : 240);
      data.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  return {data, width, height};
}

test('Düz, ince satır ile koyu zeminli kalın ve eğik satır ayrılır', () => {
  assert.deepEqual(estimateTextStyle([line()]), {weight: 400, italic: false});
  assert.deepEqual(estimateTextStyle([line({weight: 4, slant: 0.25, light: true})]), {weight: 700, italic: true});
});

test('Belirsiz, yetersiz kontrastlı veya küçük örnekler standart stile döner', () => {
  assert.equal(estimateTextStyle([line({contrast: 30})]), null);
  assert.equal(estimateTextStyle([{data: new Uint8ClampedArray(320), width: 10, height: 8}]), null);
  assert.equal(estimateTextStyle([]), null);
});
