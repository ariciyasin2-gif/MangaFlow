import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCharacterDict, ctcDecode, dbBoxes, mergeLines } from '../ocr-paddle.js';

test('PP-OCR sözlüğü inference.yml içinden okunur (tek tırnak kaçışı dahil)', () => {
  const yml = "PostProcess:\n  name: CTCLabelDecode\n  character_dict:\n" + ['a', 'b', "''''", "'!'", ':', 'c', 'd', 'e', 'f', 'g', 'h'].map(v => '  - ' + v).join('\n') + '\nPreProcess:\n';
  assert.deepEqual(parseCharacterDict(yml), ['a', 'b', "'", '!', ':', 'c', 'd', 'e', 'f', 'g', 'h']);
  assert.throws(() => parseCharacterDict('x: 1'));
});

test('CTC açgözlü çözüm tekrarları birleştirir, boşluğu atar, son sınıfı boşluk sayar', () => {
  const dict = ['H', 'I'], C = 4, steps = [1, 1, 0, 2, 3, 2, 2, 0];
  const data = new Float32Array(steps.length * C); steps.forEach((c, t) => { data[t * C + c] = 0.9; });
  const r = ctcDecode(data, steps.length, C, dict);
  assert.equal(r.text, 'HI I'); assert.ok(Math.abs(r.confidence - 90) < 1e-3);
});

test('DB son işleme ayrı metin bölgelerini kutulara çevirir ve zayıfları eler', () => {
  const w = 40, h = 20, prob = new Float32Array(w * h);
  for (let y = 4; y < 8; y++) for (let x = 2; x < 20; x++) prob[y * w + x] = 0.9;
  for (let y = 12; y < 16; y++) for (let x = 2; x < 20; x++) prob[y * w + x] = 0.35; // düşük ortalama: elenir
  const boxes = dbBoxes(prob, w, h);
  assert.equal(boxes.length, 1); assert.ok(boxes[0].x < 2 && boxes[0].w > 18 && boxes[0].y < 4);
});

test('Aynı satırdaki kelime kutuları birleşir, alt satır ayrı kalır', () => {
  const l = (text, x, y, w) => ({ text, confidence: 90, box: { x, y, w, h: 30 } });
  const r = mergeLines([l('YES,', 120, 0, 60), l('OH,', 40, 2, 50), l('SIR!', 50, 40, 60)]);
  assert.deepEqual(r.map(x => x.text), ['OH, YES,', 'SIR!']);
});
