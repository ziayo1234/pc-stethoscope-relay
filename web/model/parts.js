// 부품 찾기
const SIZE = 640;
export const MODELS = [
  {file: "parts.onnx", conf: 0.25, keep: {1: ["p", "CPU 쿨러"], 2: ["p", "저장장치"], 4: ["p", "그래픽카드"], 7: ["p", "광학 드라이브"], 8: ["p", "파워"], 10: ["p", "램"]}},
  {file: "plugs.onnx", conf: 0.5, keep: {15: ["p", "램 걸쇠"], 22: ["c", "선"]}}
];
let ready = null;

function load(use){
  // 처음 한 번
  if (!ready) ready = import("./ort.wasm.min.mjs").then(async (ort) => {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = new URL("./", import.meta.url).href;
    const runs = [];
    for (const m of use) runs.push({s: await ort.InferenceSession.create(new URL(m.file, import.meta.url).href), m});
    return {ort, runs};
  });
  return ready;
}

function letterbox(img){
  // 640 정사각형
  const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(SIZE / w, SIZE / h);
  const nw = Math.round(w * k), nh = Math.round(h * k), left = Math.round((SIZE - nw) / 2 - 0.1), top = Math.round((SIZE - nh) / 2 - 0.1);
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgb(114,114,114)";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(img, left, top, nw, nh);
  const d = ctx.getImageData(0, 0, SIZE, SIZE).data, n = SIZE * SIZE, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { x[i] = d[i * 4] / 255; x[n + i] = d[i * 4 + 1] / 255; x[2 * n + i] = d[i * 4 + 2] / 255; }
  return {x, k, left, top, w, h};
}

function iou(a, b){
  const x = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)), y = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)), i = x * y;
  return i / ((a.x1 - a.x0) * (a.y1 - a.y0) + (b.x1 - b.x0) * (b.y1 - b.y0) - i);
}

export function decode(out, anchors, model, g){
  // 상자 고르기
  const nc = out.length / anchors - 4, cand = [], pick = [];
  for (let a = 0; a < anchors; a++) {
    let best = 0, cls = -1;
    for (let c = 0; c < nc; c++) { const s = out[(4 + c) * anchors + a]; if (s > best) { best = s; cls = c; } }
    if (best < model.conf || !model.keep[cls]) continue;
    const cx = out[a], cy = out[anchors + a], bw = out[2 * anchors + a], bh = out[3 * anchors + a];
    const fx = (v) => Math.min(g.w, Math.max(0, (v - g.left) / g.k)), fy = (v) => Math.min(g.h, Math.max(0, (v - g.top) / g.k));
    const b = {cls, s: best, x0: fx(cx - bw / 2), y0: fy(cy - bh / 2), x1: fx(cx + bw / 2), y1: fy(cy + bh / 2)};
    if (b.x1 > b.x0 && b.y1 > b.y0) cand.push(b);
  }
  cand.sort((p, q) => q.s - p.s);
  for (const b of cand) if (!pick.some((p) => p.cls === b.cls && iou(p, b) > 0.5)) pick.push(b);
  const r = (v) => Math.round(v * 10) / 10;
  return pick.map((b) => [...model.keep[b.cls], r(b.x0 / g.w * 100), r(b.y0 / g.h * 100), r((b.x1 - b.x0) / g.w * 100), r((b.y1 - b.y0) / g.h * 100)]);
}

export async function find(img, use = MODELS){
  const {ort, runs} = await load(use);
  const g = letterbox(img), t = new ort.Tensor("float32", g.x, [1, 3, SIZE, SIZE]), boxes = [];
  for (const {s, m} of runs) {
    const o = (await s.run({[s.inputNames[0]]: t}))[s.outputNames[0]];
    boxes.push(...decode(o.data, o.dims[2], m, g));
  }
  return boxes;
}
