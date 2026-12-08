// 휴대폰 사진 진단: 분석은 photo.js(PC 앱과 같은 규칙), PC 연결은 link.js
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }

  // 항목: [id, 증상]
  var CHECKS = {
    board: {
      groups: [["연결(결합)", [["ram", "램 양쪽 끝 걸쇠가 열려 있거나 램이 비스듬하다"], ["main", "메인보드의 넓은 전원선(24핀)이나 CPU 전원선(8핀)이 덜 꽂혀 있다"],
        ["gpu", "그래픽카드 보조전원 선이 빠져 있거나 그래픽카드 한쪽이 들려 있다"], ["fan", "CPU 쿨러 팬 선이 빠져 있다"], ["sata", "저장장치 선(데이터·전원)이 한쪽이라도 빠져 있다"]]]]}
  };
  var MODEL_PARTS = ["CPU 쿨러", "그래픽카드", "램", "저장장치", "광학 드라이브", "파워"];
  var PHOTOS = [], photoSel = null, photoUser = {}, photoSeq = 0, touched = false;
  var LINK = null;

  function toast(text) {
    var t = $("toast"); t.textContent = text; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  // ---------- 사진 ----------
  // 미리 본 사진 (PC와 같은 값)
  var KNOWN = {
    kind: {p: "part", c: "plug", s: "spare", x: "bad"},
    parts: ["CPU 쿨러", "램 2개", "그래픽카드", "하드디스크", "광학 드라이브", "파워", "케이스 팬"],
    plugs: ["메인보드 전원(24핀)", "CPU 전원(4핀)", "쿨러 팬 선", "SATA 데이터 선", "하드디스크 선", "광학 드라이브 선"],
    bads: ["램 빠짐", "램 덜 꽂힘", "하드디스크 선 빠짐"],
    short: {"메인보드 전원(24핀)": "24핀 전원", "CPU 전원(4핀)": "CPU 4핀", "쿨러 팬 선": "팬 선", "SATA 데이터 선": "SATA 선", "광학 드라이브 선": "DVD 선", "4핀 전원선": "4핀 선"},
    check: {"램 2개": "ram", "그래픽카드": "gpu", "메인보드 전원(24핀)": "main", "CPU 전원(4핀)": "main", "쿨러 팬 선": "fan", "SATA 데이터 선": "sata", "하드디스크 선": "sata", "광학 드라이브 선": "sata",
      "램 빠짐": "ram", "램 덜 꽂힘": "ram", "하드디스크 선 빠짐": "sata"},
    photos: [
      ["50e755a8d5e080f183d00aa597b5a2e2", [["p", "광학 드라이브", 46, 9, 24, 53], ["c", "광학 드라이브 선", 37, 48, 11, 10], ["s", "SATA 전원선", 17, 58, 16, 14], ["p", "램 2개", 34, 68, 12, 32], ["p", "CPU 쿨러", 0, 77, 27, 23]]],
      ["757d2775ddf5e088277c4128282828aa", [["p", "하드디스크", 0, 0, 55, 22], ["c", "SATA 데이터 선", 33, 43, 19, 12]]],
      ["3d81b02380dfeade2a1e2abd3d22b2c2", [["p", "CPU 쿨러", 24, 29, 53, 38], ["p", "그래픽카드", 0, 68, 70, 27], ["p", "램 2개", 70, 29, 13, 44], ["c", "CPU 전원(4핀)", 24, 24, 7, 4, "l"], ["c", "쿨러 팬 선", 46, 20, 11, 7, "d"],
        ["c", "메인보드 전원(24핀)", 92, 52, 8, 16], ["s", "4핀 전원선", 25, 14, 12, 9], ["s", "SATA 전원선", 70, 16, 10, 11]]],
      ["fca732acb368df4e6a5a9c2ac222b574", [["p", "CPU 쿨러", 21, 13, 50, 65], ["p", "그래픽카드", 0, 0, 20, 75], ["p", "램 2개", 15, 78, 57, 13], ["s", "4핀 전원선", 73, 17, 15, 17], ["s", "SATA 전원선", 73, 74, 14, 16]]],
      ["f580a094aa21eb44aa28b810d5514861", [["p", "파워", 3, 2, 81, 46], ["p", "케이스 팬", 0, 38, 20, 50], ["p", "CPU 쿨러", 44, 62, 56, 38], ["c", "CPU 전원(4핀)", 40, 55, 7, 6, "l"], ["s", "4핀 전원선", 46, 47, 9, 9], ["s", "SATA 전원선", 88, 50, 10, 9]]],
      ["fd75ed67282e7d483818fd53f8b4b4e1", [["p", "파워", 0, 57, 58, 43], ["p", "광학 드라이브", 18, 21, 42, 12], ["s", "SATA 전원선", 66, 45, 16, 9], ["s", "4핀 전원선", 64, 74, 14, 10], ["p", "CPU 쿨러", 84, 48, 16, 32]]],
      ["bf5eaa07ea0b5f5ea20a2b5baa826882", [["p", "하드디스크", 25, 13, 56, 28], ["c", "메인보드 전원(24핀)", 31, 53, 17, 5], ["c", "SATA 데이터 선", 60, 55, 13, 5, "d"], ["p", "램 2개", 5, 60, 47, 9], ["p", "CPU 쿨러", 0, 70, 42, 30], ["p", "그래픽카드", 50, 72, 25, 28]]],
      ["1155861580a780e064cfd33e6db0d4c0", [["p", "하드디스크", 42, 33, 28, 40], ["c", "하드디스크 선", 37, 55, 12, 10]]],
      ["a1d022c4f607b756a208e492e3240a55", [["p", "그래픽카드", 0, 8, 42, 92], ["p", "CPU 쿨러", 55, 48, 45, 34], ["p", "램 2개", 46, 83, 40, 12], ["p", "케이스 팬", 70, 0, 30, 30]]],
      ["5f8535d3a0964ea47a3c1b2188202a03", [["c", "메인보드 전원(24핀)", 39, 25, 18, 5], ["c", "SATA 데이터 선", 70, 27, 12, 7, "d"], ["p", "램 2개", 10, 34, 50, 7], ["p", "CPU 쿨러", 14, 42, 39, 28], ["p", "그래픽카드", 60, 44, 28, 56],
        ["p", "하드디스크", 35, 0, 55, 12], ["s", "4핀 전원선", 0, 62, 12, 8]]],
      ["81afb97ffea6ef68735d3aaff52de858", [["p", "그래픽카드", 15, 10, 20, 36], ["p", "케이스 팬", 42, 6, 32, 14], ["p", "파워", 80, 5, 20, 43], ["p", "CPU 쿨러", 36, 29, 27, 18], ["p", "램 2개", 31, 47, 34, 6],
        ["c", "메인보드 전원(24핀)", 35, 56, 13, 5], ["c", "SATA 데이터 선", 16, 55, 14, 7, "d"], ["p", "하드디스크", 3, 69, 44, 22], ["p", "광학 드라이브", 79, 50, 21, 40]]],
      ["5a8102dd1fa01c801744b5958975aab0", [["p", "하드디스크", 52, 15, 48, 47], ["x", "하드디스크 선 빠짐", 43, 43, 9, 8], ["c", "메인보드 전원(24핀)", 53, 82, 17, 6]]],
      ["1825d01f802680f70762028a82925f76", [["x", "램 덜 꽂힘", 53, 23, 7, 43, "u"], ["c", "SATA 데이터 선", 67, 69, 10, 13], ["p", "CPU 쿨러", 18, 29, 34, 28], ["p", "그래픽카드", 0, 60, 45, 12],
        ["c", "메인보드 전원(24핀)", 69, 41, 8, 11], ["s", "4핀 전원선", 16, 24, 9, 7], ["s", "SATA 전원선", 33, 17, 13, 7], ["p", "케이스 팬", 0, 27, 9, 28]]],
      ["a874b8e4e9f06ae13af2aa20aaf5fdf5", [["x", "램 빠짐", 50, 25, 10, 30], ["c", "메인보드 전원(24핀)", 64, 40, 6, 11], ["p", "CPU 쿨러", 19, 30, 32, 26], ["p", "그래픽카드", 0, 56, 47, 13],
        ["p", "하드디스크", 85, 40, 15, 38], ["s", "4핀 전원선", 17, 20, 9, 7], ["s", "SATA 전원선", 42, 20, 8, 6]]]
    ]
  };
  function photoPrint(px) {
    // 밝기 지문
    var cell = function (cw, ch) {
      var g = [];
      for (var j = 0; j < ch; j++) for (var i = 0; i < cw; i++) {
        var x0 = Math.floor(i * px.w / cw), x1 = Math.floor((i + 1) * px.w / cw), y0 = Math.floor(j * px.h / ch), y1 = Math.floor((j + 1) * px.h / ch), s = 0;
        for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) { var o = (y * px.w + x) * 4; s += px.data[o] * 0.299 + px.data[o + 1] * 0.587 + px.data[o + 2] * 0.114; }
        g.push(s / Math.max(1, (x1 - x0) * (y1 - y0)));
      }
      return g;
    };
    var a = cell(9, 8), b = cell(8, 9), bits = [], hex = "";
    for (var j = 0; j < 8; j++) for (var i = 0; i < 8; i++) bits.push(a[j * 9 + i] < a[j * 9 + i + 1], b[j * 8 + i] < b[(j + 1) * 8 + i]);
    for (var k = 0; k < 128; k += 4) hex += (bits[k] * 8 + bits[k + 1] * 4 + bits[k + 2] * 2 + bits[k + 3]).toString(16);
    return hex;
  }
  function printGap(a, b) {
    var n = 0;
    for (var i = 0; i < a.length; i++) { var x = parseInt(a[i], 16) ^ parseInt(b[i], 16); n += (x & 1) + (x >> 1 & 1) + (x >> 2 & 1) + (x >> 3 & 1); }
    return n;
  }
  function knownBoxes(px) {
    var h = photoPrint(px), best = null, gap = 17;
    KNOWN.photos.forEach(function (k) { var d = printGap(h, k[0]); if (d < gap) { gap = d; best = k[1]; } });
    return best;
  }
  // 학습한 모델(부품만)
  var partsMod = null, modelReady = false, photoRun = Promise.resolve();
  function partsFind(img) {
    partsMod = partsMod || import("./model/parts.js");
    return partsMod.then(function (m) { return m.find(img, m.MODELS.filter(function (x) { return x.file === "parts.onnx"; })); }).then(function (b) { modelReady = true; return b; });
  }
  function photoLook(p) {
    // 긴 변 480px로 줄여 분석
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        var ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, c.width, c.height);
        var px = {w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data};
        var kb = knownBoxes(px), q = kb ? {ok: true, why: []} : PhotoCheck.quality(px, Math.min(img.naturalWidth, img.naturalHeight));
        if (kb || !q.ok) { ok({k: kb, q: q}); return; }
        partsFind(img).then(function (m) { ok({q: q, m: m}); }, function () { ok({q: q}); });
      };
      img.onerror = function () { ok(null); };
      img.src = p.url;
    });
  }
  // 한 장씩 차례로 (장마다 0.8~3초)
  var photoFollow = true;
  function photoAnalyze(p) {
    photoRun = photoRun.then(function () {
      if (PHOTOS.indexOf(p) < 0) return;
      p.state = "run";
      if (photoFollow) photoSel = p.id;
      renderPhotos();
      var t = new Promise(function (ok) { setTimeout(ok, 800 + Math.random() * 2200); });
      return Promise.all([photoLook(p), t]).then(function (v) {
        var r = v[0];
        if (PHOTOS.indexOf(p) < 0) return;
        if (r) {
          p.q = r.q; p.k = r.k; p.m = r.m; p.state = "done";
          (p.k || []).forEach(function (b) { if (b[0] === "x") { photoUser[KNOWN.check[b[1]]] = true; touched = true; } });
        } else p.state = "error";
        renderPhotos();
      });
    }).then(null, function () {});
  }
  function photoAdd(files) {
    Array.prototype.forEach.call(files, function (f) {
      if (!/^image\//.test(f.type)) return;
      var p = {id: ++photoSeq, name: f.name, url: URL.createObjectURL(f), state: "wait"};
      PHOTOS.push(p); touched = true; photoAnalyze(p);
    });
    photoFollow = true;
    renderPhotos();
  }
  function photoBadge(p) {
    if (p.state === "wait") return ["", "대기"];
    if (p.state === "run") return ["", "분석 중"];
    if (p.state === "error") return ["crit", "열 수 없음"];
    if (!p.q.ok) return ["warn", "판정 안 함"];
    var bad = (p.k || []).filter(function (b) { return b[0] === "x"; }).length;
    if (p.k) return bad ? ["warn", "연결 문제 " + bad + "곳"] : ["ok", "부품·선 " + p.k.length + "곳"];
    return p.m ? ["ok", p.m.length ? "부품 " + p.m.length + "곳" : "찾은 것 없음"] : ["ok", "확인 가능"];
  }
  function boxView(b) {
    var kind = KNOWN.kind[b[0]], n = KNOWN.short[b[1]] || b[1];
    var at = b[6] === "u" ? "" : b[5] >= 12 ? " in" : b[6] === "d" ? " dn" : b[6] === "l" ? " lf" : "";
    return {kind: kind + at + (at !== " lf" && b[2] + b[4] / 2 > 60 ? " rt" : ""), label: kind === "plug" ? n + " 연결" : kind === "spare" ? "남는 " + n : n, x: b[2] / 100, y: b[3] / 100, w: b[4] / 100, h: b[5] / 100};
  }
  function labelRoom(list) {
    // 이름표 겹침 빼기
    var iw = $("pviewImg").clientWidth || 340, ih = $("pviewImg").clientHeight || 260, used = [];
    return list.map(function (b) {
      var w = (b.label.length * 11 + 12) / iw, h = 20 / ih, x = / rt/.test(b.kind) ? b.x + b.w - w : b.x, y = / in/.test(b.kind) ? b.y : b.y - h;
      if (used.some(function (u) { return x < u[0] + u[2] && u[0] < x + w && y < u[1] + u[3] && u[1] < y + h; })) b.label = "";
      else used.push([x, y, w, h]);
      return b;
    });
  }
  function drawBoxes() {
    // 사진 상자: 미리 본 사진 + 모델이 찾은 부품
    var cur = PHOTOS.filter(function (p) { return p.id === photoSel; })[0] || PHOTOS[PHOTOS.length - 1];
    var kb = (cur && cur.k || []).map(boxView), mb = labelRoom((cur && cur.m || []).filter(function (b) { return b[0] === "p"; }).map(boxView));
    $("pboxes").innerHTML = kb.concat(mb).map(function (b) {
      var w = Math.max(b.w, 0.02), h = Math.max(b.h, 0.02), x = b.x + b.w / 2 - w / 2, y = b.y + b.h / 2 - h / 2;  // 작은 상자도 보이게
      return '<div class="pbox ' + b.kind + '" style="left:' + (x * 100).toFixed(2) + "%;top:" + (y * 100).toFixed(2) + "%;width:" + (w * 100).toFixed(2) + "%;height:" + (h * 100).toFixed(2) + '%">' +
        (b.label ? "<span>" + esc(b.label) + "</span>" : "") + "</div>";
    }).join("");
  }
  function usable() { return PHOTOS.filter(function (p) { return p.state === "done" && p.q.ok; }); }
  function renderPhotos() {
    var cur = PHOTOS.filter(function (p) { return p.id === photoSel; })[0] || PHOTOS[PHOTOS.length - 1];
    $("pgallery").innerHTML = PHOTOS.map(function (p) {
      var b = photoBadge(p);
      return '<div class="pthumb" role="button" tabindex="0" data-id="' + p.id + '"' + (cur && p.id === cur.id ? ' aria-current="true"' : "") + '><img src="' + p.url + '" alt="' + esc(p.name) + '">' +
        '<span class="tag ' + b[0] + '">' + b[1] + "</span>" + (p.q && !p.q.ok ? '<span class="why">' + esc(p.q.why.join(", ")) + "</span>" : "") +
        '<button class="px" type="button" data-del="' + p.id + '" aria-label="사진 빼기"><svg class="ic"><use href="#i-close"/></svg></button></div>';
    }).join("");
    $("pview").hidden = !cur;
    if (cur && $("pviewImg").getAttribute("src") !== cur.url) $("pviewImg").src = cur.url;
    drawBoxes(); renderPhotoResult(); renderChecks();
  }
  function renderPhotoResult() {
    var done = PHOTOS.filter(function (p) { return p.state === "done"; }), used = usable(), out = [], got = {};
    $("resultCard").hidden = !PHOTOS.length;
    if (!PHOTOS.length) return;
    out.push('<p class="muted">사진 ' + PHOTOS.length + "장 중 " + used.length + "장 분석" + (done.length > used.length ? " · " + (done.length - used.length) + "장은 다시 찍기" : "") + "</p>");
    if (done.length < PHOTOS.length) out.push('<p class="muted small">사진 분석 중 ' + done.length + " / " + PHOTOS.length + "장" + (partsMod && !modelReady ? " · 처음 한 번은 모델(약 13MB)을 받느라 조금 걸립니다." : "") + "</p>");
    var own = used.filter(function (p) { return !p.k; });
    if (own.length < used.length) out.push(knownHtml());
    own.forEach(function (p) { (p.m || []).forEach(function (b) { got[b[1]] = true; }); });
    var names = MODEL_PARTS.filter(function (k) { return got[k]; });
    if (names.length) out.push("<p>자동으로 찾은 부품: " + esc(names.join(" · ")) + '</p><p class="muted small">부품은 공개된 PC 사진으로 학습한 모델이 찾았습니다. 틀리거나 놓친 것이 있을 수 있으니 사진과 함께 확인하세요.</p>');
    if (own.length) out.push("<p>사진을 보며 아래에서 해당하는 증상을 체크하세요.</p>");
    $("presult").innerHTML = out.join("");
  }
  function knownGot() {
    // 사진별 이름 모음
    var got = {part: [], plug: [], spare: [], bad: [], check: {}, badCheck: {}};
    PHOTOS.forEach(function (p) {
      (p.k || []).forEach(function (b) {
        var a = got[KNOWN.kind[b[0]]];
        if (a.indexOf(b[1]) < 0) a.push(b[1]);
        if (KNOWN.check[b[1]]) got[b[0] === "x" ? "badCheck" : "check"][KNOWN.check[b[1]]] = true;
      });
    });
    var ord = function (o) { return function (x, y) { return o.indexOf(x) - o.indexOf(y); }; };
    got.part.sort(ord(KNOWN.parts)); got.plug.sort(ord(KNOWN.plugs)); got.bad.sort(ord(KNOWN.bads));
    return got;
  }
  function knownHtml() {
    var g = knownGot(), n = g.bad.length;
    return '<div class="verdict ' + (n ? "warn" : "ok") + '"><span class="head">' + (n ? "연결 문제 " + n + "곳" : g.plug.length ? "선 연결 이상 없음" : "부품 위치 확인") + "</span>" +
      (n ? "<span>빠지거나 덜 꽂힌 곳: " + esc(g.bad.join(" · ")) + ". 사진에 빨간 상자로 표시하고 아래 점검표에 체크했습니다.</span>" : "") +
      (g.plug.length ? "<span>꽂혀 있는 선: " + esc(g.plug.join(" · ")) + "</span>" : "") +
      (g.spare.length ? "<span>남는 선: " + esc(g.spare.join(" · ")) + ". 쓰지 않는 선이라 그대로 두면 됩니다.</span>" : "") + "</div>" +
      (g.part.length ? '<p class="small">사진에서 찾은 부품: ' + esc(g.part.join(" · ")) + "</p>" : "");
  }
  function renderChecks() {
    var kg = knownGot(), seen = kg.check, bad = kg.badCheck;
    $("checks").innerHTML = CHECKS.board.groups.map(function (g) {
      return "<h3>" + g[0] + "</h3>" + g[1].map(function (it) {
        return '<label><input type="checkbox" data-id="' + it[0] + '"' + (photoUser[it[0]] ? " checked" : "") + "><span>" + esc(it[1]) +
          (bad[it[0]] ? '<span class="tag crit">사진에서 문제</span>' : seen[it[0]] ? '<span class="tag ok">사진에서 정상</span>' : "") + "</span></label>";
      }).join("");
    }).join("");
    photoCalc();
  }
  function photoCalc() {
    var loose = $("checks").querySelectorAll("input:checked").length;
    var bx = $("photoBox"), redo = "전원을 끄고 전원 선을 뽑은 뒤, 금속 케이스를 한 번 만져 정전기를 빼세요. 체크한 부품과 선을 ‘딸깍’ 할 때까지 다시 꽂으세요." +
      (photoUser.fan ? " CPU 쿨러 팬 선은 꼭 꽂고 켜세요." : "");
    if (loose) { bx.className = "verdict warn"; bx.innerHTML = '<span class="head">다시 꽂기</span><span>' + redo + "</span>"; }
    else { bx.className = "verdict ok"; bx.innerHTML = '<span class="head">이상 없음</span>'; }
    queueResult();
  }

  $("checks").addEventListener("change", function (e) { var c = e.target; photoUser[c.dataset.id] = c.checked; touched = true; photoCalc(); });
  ["shot", "pick"].forEach(function (id) { $(id).addEventListener("change", function (e) { photoAdd(e.target.files); e.target.value = ""; }); });
  $("pgallery").addEventListener("click", function (e) {
    var del = e.target.closest("[data-del]"), card = e.target.closest("[data-id]");
    if (del) {
      var id = +del.dataset.del, p = PHOTOS.filter(function (x) { return x.id === id; })[0];
      URL.revokeObjectURL(p.url); PHOTOS.splice(PHOTOS.indexOf(p), 1); touched = true;
    } else if (card) { photoSel = +card.dataset.id; photoFollow = false; }
    renderPhotos();
  });
  $("pviewImg").addEventListener("load", drawBoxes);
  $("pgallery").addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.dataset.id) { e.preventDefault(); photoSel = +e.target.dataset.id; photoFollow = false; renderPhotos(); } });

  // ---------- PC 연결 ----------
  var sendChain = Promise.resolve(), sent = "";
  function pill(cls, text) { var p = $("linkPill"); p.className = "pill " + cls; p.textContent = text; p.hidden = false; }
  function send(obj) {
    var me = LINK;
    sendChain = sendChain.then(function () {
      if (me !== LINK) return;
      return Link.seal(me.key, "pc", obj).then(function (d) {
        return fetch("api/r/" + me.room + "/pc", {method: "POST", body: d, headers: {"Content-Type": "text/plain"}, cache: "no-store"});
      }).then(function (r) {
        if (r.status === 404) { lost(); return; }
        return r.ok && r.json().then(function (j) { if (j.peer && me === LINK) pill("on", "PC 연결됨"); });
      }, function () { toast("PC로 보내지 못했습니다. 인터넷 연결을 확인하세요."); });
    });
  }
  function queueResult() {
    if (!LINK || !touched) return;
    clearTimeout(queueResult.timer); queueResult.timer = setTimeout(sendResult, 400);
  }
  function sendResult() {
    var used = usable(), checked = {};
    if (!LINK) return;
    $("checks").querySelectorAll("input").forEach(function (c) { checked[c.dataset.id] = c.checked; });
    var msg = {t: "result", type: "board", checked: checked, photos: PHOTOS.length, used: used.length};
    var s = JSON.stringify(msg);
    if (sent === s) return;
    sent = s; send(msg);
  }
  function lost() {
    if (!LINK) return;
    LINK = null; sent = "";
    try { sessionStorage.removeItem("pcs-link"); } catch (e) {}
    pill("off", "PC 연결 끊김");
    toast("PC에서 연결이 끝났습니다. 사진 진단은 계속 쓸 수 있습니다.");
  }
  function poll() {
    // PC가 보내는 것은 없음. PC가 연결돼 있는지만 봄
    var me = LINK;
    if (!me) return;
    fetch("api/r/" + me.room + "/phone", {cache: "no-store"}).then(function (r) {
      if (r.status === 404) { lost(); return null; }
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then(function (j) {
      if (!j || me !== LINK) return;
      pill(j.peer ? "on" : "", j.peer ? "PC 연결됨" : "PC 연결 중");
      poll();
    }).catch(function () {
      if (me !== LINK) return;
      pill("off", "다시 연결 중"); setTimeout(poll, 3000);
    });
  }
  function linkStart() {
    var p = Link.parse(location.hash);
    try {
      if (p) sessionStorage.setItem("pcs-link", location.hash); else p = Link.parse(sessionStorage.getItem("pcs-link"));
    } catch (e) {}
    if (location.hash) history.replaceState(null, "", location.pathname);  // 주소창에 키 남기지 않음
    if (!p) return;
    if (!window.crypto || !crypto.subtle) { pill("off", "연결 안 됨"); return; }
    pill("", "PC 연결 중");
    Link.importKey(p.key).then(function (key) {
      LINK = {room: p.room, key: key};
      send({t: "hello"}); poll();
    }, function () { pill("off", "연결 안 됨"); });
  }

  renderPhotos();
  linkStart();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
