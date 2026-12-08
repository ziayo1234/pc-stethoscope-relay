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
  // 학습한 모델(부품만), 한 번에 한 장씩
  var partsMod = null, modelRun = Promise.resolve(), modelReady = false;
  function partsFind(img) {
    partsMod = partsMod || import("./model/parts.js");
    var r = modelRun.then(function () { return partsMod; }).then(function (m) { return m.find(img, m.MODELS.filter(function (x) { return x.file === "parts.onnx"; })); });
    modelRun = r.then(function () { modelReady = true; }, function () {});
    return r;
  }
  function photoAnalyze(p) {
    // 긴 변 480px로 줄여 분석
    var img = new Image();
    img.onload = function () {
      var k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      var ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, c.width, c.height);
      var px = {w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data};
      p.q = PhotoCheck.quality(px, Math.min(img.naturalWidth, img.naturalHeight));
      if (!p.q.ok) { p.state = "done"; renderPhotos(); return; }
      partsFind(img).then(function (m) { p.m = m; }, function () {}).then(function () { p.state = "done"; renderPhotos(); });
    };
    img.onerror = function () { p.state = "error"; renderPhotos(); };
    img.src = p.url;
  }
  function photoAdd(files) {
    Array.prototype.forEach.call(files, function (f) {
      if (!/^image\//.test(f.type)) return;
      var p = {id: ++photoSeq, name: f.name, url: URL.createObjectURL(f), state: "wait"};
      PHOTOS.push(p); photoSel = p.id; touched = true; photoAnalyze(p);
    });
    renderPhotos();
  }
  function photoBadge(p) {
    if (p.state === "wait") return ["", "분석 중"];
    if (p.state === "error") return ["crit", "열 수 없음"];
    if (!p.q.ok) return ["warn", "판정 안 함"];
    return p.m ? ["ok", p.m.length ? "부품 " + p.m.length + "곳" : "찾은 것 없음"] : ["ok", "확인 가능"];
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
    // 찾은 부품 상자
    var cur = PHOTOS.filter(function (p) { return p.id === photoSel; })[0] || PHOTOS[PHOTOS.length - 1];
    var list = (cur && cur.m || []).filter(function (b) { return b[0] === "p"; }).map(function (b) {
      return {kind: "part" + (b[5] >= 12 ? " in" : "") + (b[2] + b[4] / 2 > 60 ? " rt" : ""), label: b[1], x: b[2] / 100, y: b[3] / 100, w: b[4] / 100, h: b[5] / 100};
    });
    $("pboxes").innerHTML = labelRoom(list).map(function (b) {
      return '<div class="pbox ' + b.kind + '" style="left:' + (b.x * 100).toFixed(2) + "%;top:" + (b.y * 100).toFixed(2) + "%;width:" + (b.w * 100).toFixed(2) + "%;height:" + (b.h * 100).toFixed(2) + '%">' +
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
    if (done.length < PHOTOS.length) out.push('<p class="muted small">부품 찾는 중' + (modelReady ? "" : " · 처음 한 번은 모델(약 13MB)을 받느라 조금 걸립니다.") + "</p>");
    used.forEach(function (p) { (p.m || []).forEach(function (b) { got[b[1]] = true; }); });
    var names = MODEL_PARTS.filter(function (k) { return got[k]; });
    if (names.length) out.push("<p>자동으로 찾은 부품: " + esc(names.join(" · ")) + '</p><p class="muted small">부품은 공개된 PC 사진으로 학습한 모델이 찾았습니다. 틀리거나 놓친 것이 있을 수 있으니 사진과 함께 확인하세요.</p>');
    if (used.length) out.push("<p>사진을 보며 아래에서 해당하는 증상을 체크하세요.</p>");
    $("presult").innerHTML = out.join("");
  }
  function renderChecks() {
    $("checks").innerHTML = CHECKS.board.groups.map(function (g) {
      return "<h3>" + g[0] + "</h3>" + g[1].map(function (it) {
        return '<label><input type="checkbox" data-id="' + it[0] + '"' + (photoUser[it[0]] ? " checked" : "") + "><span>" + esc(it[1]) + "</span></label>";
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
    } else if (card) photoSel = +card.dataset.id;
    renderPhotos();
  });
  $("pviewImg").addEventListener("load", drawBoxes);
  $("pgallery").addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.dataset.id) { e.preventDefault(); photoSel = +e.target.dataset.id; renderPhotos(); } });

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
