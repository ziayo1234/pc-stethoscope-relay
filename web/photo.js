// 사진 품질 검사 (직접 만든 규칙). 캔버스로 읽은 픽셀(RGBA)만 다루고, 사진은 밖으로 나가지 않음
// img = {w, h, data: RGBA 배열}
(function (root) {
  "use strict";
  var SHARP_MIN = 20, DARK = 45, BRIGHT = 235, SMALL = 300;

  function gray(img) {
    var n = img.w * img.h, g = new Float32Array(n), d = img.data;
    for (var i = 0; i < n; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return g;
  }

  // 어둡거나 너무 밝거나 흐리면 판정하지 않음
  function quality(img, srcShort) {
    var g = gray(img), w = img.w, h = img.h, n = w * h, sum = 0, i;
    for (i = 0; i < n; i++) sum += g[i];
    var mean = sum / n, s = 0, s2 = 0, m = 0;
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var k = y * w + x, l = 4 * g[k] - g[k - 1] - g[k + 1] - g[k - w] - g[k + w];
      s += l; s2 += l * l; m++;
    }
    var sharp = m ? s2 / m - (s / m) * (s / m) : 0, why = [];
    if (srcShort < SMALL) why.push("사진이 너무 작습니다");
    if (mean < DARK) why.push("너무 어둡습니다");
    else if (mean > BRIGHT) why.push("너무 밝습니다(빛 반사)");
    if (sharp < SHARP_MIN) why.push("흐립니다");
    return {mean: Math.round(mean), sharp: Math.round(sharp), ok: !why.length, why: why};
  }

  var api = {quality: quality};
  root.PhotoCheck = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(this);
