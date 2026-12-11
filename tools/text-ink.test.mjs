import test from 'node:test';
import assert from 'node:assert/strict';
import '../overlay-renderer.js';

const {estimateInkColors} = globalThis.MangaFlowOverlay;
const white = [255, 255, 255], inkRed = [166, 22, 41], inkYellow = [250, 231, 55], outlineBlack = [17, 18, 21];

function line(fill, outline, background = white, blends = false) {
  const width = 230, height = 42, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = (x - 8) % 33;
      const letter = x >= 8 && col >= 4 && col < 16 && y >= 10 && y < 28;
      const border = x >= 8 && col >= 1 && col < 19 && y >= 7 && y < 31;
      const blendToFill = blends && x >= 8 && col >= 3 && col < 17 && y >= 9 && y < 29;
      const blendToBg = blends && x >= 8 && col < 20 && y >= 6 && y < 32;
      let rgb = background;
      if (letter) rgb = fill;
      else if (blendToFill) rgb = fill.map((value, i) => Math.round((value + outline[i]) / 2));
      else if (border && outline) rgb = outline;
      else if (blendToBg) rgb = background.map((value, i) => Math.round((value + outline[i]) / 2));
      data.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  return {data, width, height};
}

test('Belirgin dolgu rengini açık ve koyu zeminde ayırır', () => {
  assert.deepEqual(estimateInkColors([line(inkRed)], '#ffffff'), {fill: '#a61629'});
  assert.deepEqual(estimateInkColors([line(inkYellow, null, outlineBlack)], '#111215'), {fill: '#fae737'});
});

test('Sarı dolgu, tek başına kontrastı yetersiz olsa da siyah konturla korunur', () => {
  assert.deepEqual(estimateInkColors([line(inkYellow, outlineBlack)], '#ffffff'),
    {fill: '#fae737', outline: '#111215'});
  assert.equal(estimateInkColors([line(inkYellow)], '#ffffff'), null);
});

test('Çelişkili veya çok küçük örneklerden renk çıkarmaz', () => {
  assert.equal(estimateInkColors([line(inkRed), line(outlineBlack)], '#ffffff'), null);
  assert.equal(estimateInkColors([{width: 2, height: 2, data: new Uint8ClampedArray(16)}], '#ffffff'), null);
});

test('Yumuşatılmış iki kenarın ara tonlarından gerçek kontur ayırt edilir', () => {
  assert.deepEqual(estimateInkColors([line(inkYellow, outlineBlack, white, true)], '#ffffff'),
    {fill: '#fae737', outline: '#111215'});
});
