/* =========================================================
   app.js — 화면 그리기와 버튼 동작
   주소 끝(#/...)을 보고 어떤 화면을 보여 줄지 정한다.
     #/            홈 (과목 목록)
     #/s/과목ID     과목 매뉴얼
     #/t/팁ID       팁 자세히
     #/search      검색
     #/starred     ⭐ 중요 팁
     #/settings    설정 · 백업
     #/import      한꺼번에 넣기 (Claude가 정리한 글 붙여 넣기)
   ========================================================= */
(function () {
  const APP_VERSION = "1.3.1";
  const $ = (id) => document.getElementById(id);
  const app = $("app"), sheet = $("sheet"), sheetForm = $("sheetForm");

  // 글자를 화면에 안전하게 넣기 (<, > 같은 기호가 코드로 읽히지 않게)
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmtDate(ms) { const d = new Date(ms); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); }

  // 과목마다 마지막으로 보던 파트(내신/모의고사)와 칸 기억
  const lastPart = {};
  const lastSection = {};
  const secKey = (sid, part) => sid + "|" + (part || "");

  // ---------- 위쪽 막대 / + 버튼 ----------
  function setTop(title, back, action) {
    $("topTitle").textContent = title || "";
    $("backBtn").hidden = !back;
    $("backBtn").onclick = back ? () => go(back) : null;
    const a = $("topAction");
    a.hidden = !action;
    if (action) { a.textContent = action.label; a.onclick = action.run; }
  }
  function setFab(run, label) {
    $("fab").hidden = !run; $("fab").onclick = run || null;
    $("fab").textContent = label || "+ 새 팁";
  }
  function go(hash) { location.hash = hash; }

  // ---------- 팁 카드 한 장 ----------
  function tipCard(t, showSubject) {
    const s = Store.subject(t.subjectId);
    const preview = t.body.split("\n").join(" ");
    const part = Store.partOf(t);
    return '<a class="tip-card" href="#/t/' + esc(t.id) + '">' +
      '<div class="row">' +
        (showSubject && s ? '<span>' + esc(s.name) + '</span><span>·</span>' : "") +
        (part && showSubject ? '<span class="part-tag">' + esc(part) + '</span>' : "") +
        '<span class="sec">' + esc(t.section) + '</span>' +
        (t.star ? '<span class="star">★</span>' : "") +
        (t.example ? '<span class="ex-tag">예시</span>' : "") +
      '</div>' +
      '<p class="title">' + esc(t.title) + '</p>' +
      (preview ? '<p class="preview">' + esc(preview) + '</p>' : "") +
    '</a>';
  }

  // =========================================================
  // 화면 1. 홈
  // =========================================================
  function homeView() {
    setTop("", null, null);
    setFab(() => quickSheet(), "+ 빠른 팁");
    const subs = Store.subjects();
    const starCount = Store.starred().length;
    app.innerHTML =
      '<h1 class="large-title">공부 매뉴얼</h1>' +
      '<p class="subtitle">과목별로 쌓아 가는 나만의 공부 방법 · 팁 ' + Store.tips().length + '개</p>' +
      '<button class="searchbox" id="goSearch">🔍 <span>모든 팁 검색</span></button>' +
      '<div class="group">' +
        '<a class="cell" href="#/starred"><span class="star">★</span><span class="grow">중요 팁 모아 보기</span><span class="badge">' + starCount + '</span><span class="chev">›</span></a>' +
        '<a class="cell" href="#/import"><span>📥</span><span class="grow">한꺼번에 넣기<br><small class="hint">사진·파일을 Claude로 정리해서 넣기</small></span><span class="chev">›</span></a>' +
      '</div>' +
      '<section><p class="section-label">과목</p><div class="subject-grid">' +
        subs.map(s => {
          const meta = s.parts && s.parts.length
            ? s.parts.map(p => p + " " + Store.tipsOf(s.id, p).length).join(" · ")
            : "팁 " + Store.tipsOf(s.id).length + "개";
          return '<a class="subject-card" style="--c:' + esc(s.color) + '" href="#/s/' + esc(s.id) + '">' +
            '<span class="name">' + esc(s.name) + '</span>' +
            '<span class="meta">' + esc(meta) + '</span></a>';
        }).join("") +
        '<button class="subject-card add" id="addSubject">+ 과목 추가</button>' +
      '</div></section>' +
      '<div class="group"><a class="cell" href="#/settings"><span class="grow">설정 · 백업</span><span class="chev">›</span></a></div>';
    $("goSearch").onclick = () => go("#/search");
    $("addSubject").onclick = () => subjectSheet(null);
  }

  // =========================================================
  // 화면 2. 과목 매뉴얼
  // =========================================================
  function subjectView(id) {
    const s = Store.subject(id);
    if (!s) return go("#/");
    setTop(s.name, "#/", { label: "편집", run: () => subjectSheet(s) });
    const hasParts = s.parts && s.parts.length;
    const part = hasParts ? (s.parts.indexOf(lastPart[s.id]) !== -1 ? lastPart[s.id] : s.parts[0]) : "";
    const all = Store.tipsOf(s.id, hasParts ? part : undefined);
    const key = secKey(s.id, part);
    const cur = lastSection[key] && (lastSection[key] === "전체" || s.sections.indexOf(lastSection[key]) !== -1) ? lastSection[key] : "전체";
    const shown = cur === "전체" ? all : all.filter(t => t.section === cur);
    setFab(() => tipSheet({ subjectId: s.id, part, section: cur === "전체" ? s.sections[0] : cur }));

    const count = (sec) => all.filter(t => t.section === sec).length;
    app.innerHTML =
      '<h1 class="large-title" style="color:' + esc(s.color) + '">' + esc(s.name) + '</h1>' +
      '<p class="subtitle">' + (hasParts ? esc(part) + " " : "") + '팁 ' + all.length + '개</p>' +
      (hasParts ? '<div class="segment" role="group" aria-label="내신 / 모의고사">' +
        s.parts.map(p => '<button data-part="' + esc(p) + '" aria-pressed="' + (p === part) + '">' + esc(p) +
          ' <span class="n">' + Store.tipsOf(s.id, p).length + '</span></button>').join("") +
      '</div>' : "") +
      '<div class="tabs" role="group" aria-label="칸 고르기">' +
        ["전체"].concat(s.sections).map(sec =>
          '<button class="tab" data-sec="' + esc(sec) + '" aria-pressed="' + (sec === cur) + '">' + esc(sec) +
          '<span class="n">' + (sec === "전체" ? all.length : count(sec)) + '</span></button>'
        ).join("") +
      '</div>' +
      (shown.length
        ? '<div class="tips">' + shown.map(t => tipCard(t, false)).join("") + '</div>'
        : '<div class="empty"><strong>아직 비어 있어요</strong>오른쪽 아래 <b>+ 새 팁</b>을 눌러 첫 팁을 쌓아 보세요.</div>');

    app.querySelectorAll(".tab").forEach(b => b.onclick = () => { lastSection[key] = b.dataset.sec; subjectView(id); });
    app.querySelectorAll(".segment button").forEach(b => b.onclick = () => { lastPart[s.id] = b.dataset.part; subjectView(id); });
  }

  // =========================================================
  // 화면 3. 팁 자세히
  // =========================================================
  function tipView(id) {
    const t = Store.tip(id);
    if (!t) return go("#/");
    const s = Store.subject(t.subjectId);
    setTop(s ? s.name : "", s ? "#/s/" + s.id : "#/", { label: "수정", run: () => tipSheet({ tip: t }) });
    setFab(null);
    app.innerHTML =
      '<article class="detail">' +
        '<div class="row">' + (Store.partOf(t) ? '<span class="part-tag">' + esc(Store.partOf(t)) + '</span>' : "") +
        '<span class="sec" style="color:var(--accent);font-weight:600">' + esc(t.section) + '</span>' +
        (t.example ? '<span class="ex-tag">예시</span>' : "") + '</div>' +
        '<h1>' + esc(t.title) + '</h1>' +
        '<p class="body">' + esc(t.body) + '</p>' +
        '<p class="from">' + (t.from ? "출처: " + esc(t.from) + " · " : "") + fmtDate(t.updatedAt) + '</p>' +
      '</article>' +
      '<div class="group">' +
        '<button class="cell accent" id="starBtn"><span class="star">' + (t.star ? "★" : "☆") + '</span><span class="grow">' + (t.star ? "중요 표시 빼기" : "중요 팁으로 표시") + '</span></button>' +
        '<button class="cell danger" id="delBtn"><span class="grow">이 팁 삭제</span></button>' +
      '</div>';
    $("starBtn").onclick = () => { const on = Store.toggleStar(t.id); toast(on ? "중요 팁에 넣었어요" : "중요 표시를 뺐어요"); tipView(id); };
    armDelete($("delBtn"), "정말 삭제할까요? 한 번 더 누르세요", () => {
      Store.deleteTip(t.id); toast("팁을 삭제했어요"); go(s ? "#/s/" + s.id : "#/");
    });
  }

  // =========================================================
  // 화면 4. 검색
  // =========================================================
  let lastQuery = "";
  function searchView() {
    setTop("검색", "#/", null);
    setFab(null);
    app.innerHTML =
      '<label class="searchbox">🔍 <input type="search" id="q" placeholder="단어로 찾기 (예: 서술형, 오답)" value="' + esc(lastQuery) + '"></label>' +
      '<div id="results"></div>';
    const q = $("q");
    const draw = () => {
      lastQuery = q.value;
      const r = Store.search(q.value);
      $("results").innerHTML = !q.value.trim()
        ? '<div class="empty">과목, 칸, 제목, 내용, 출처에서 모두 찾아요.</div>'
        : r.length ? '<div class="tips">' + r.map(t => tipCard(t, true)).join("") + '</div>'
        : '<div class="empty"><strong>찾는 팁이 없어요</strong>다른 단어로 찾아보세요.</div>';
    };
    q.addEventListener("input", draw);
    draw();
    setTimeout(() => q.focus(), 50);
  }

  // =========================================================
  // 화면 5. 중요 팁
  // =========================================================
  function starredView() {
    setTop("중요 팁", "#/", null);
    setFab(null);
    const r = Store.starred();
    app.innerHTML =
      '<h1 class="large-title">★ 중요 팁</h1>' +
      '<p class="subtitle">시험 직전에 훑어보기 좋아요 · ' + r.length + '개</p>' +
      (r.length ? '<div class="tips">' + r.map(t => tipCard(t, true)).join("") + '</div>'
                : '<div class="empty"><strong>아직 없어요</strong>팁을 열고 ‘중요 팁으로 표시’를 누르면 여기에 모여요.</div>');
  }

  // =========================================================
  // 화면 6. 설정 · 백업
  // =========================================================
  function settingsView() {
    setTop("설정", "#/", null);
    setFab(null);
    const exN = Store.exampleCount();
    app.innerHTML =
      '<h1 class="large-title">설정 · 백업</h1>' +
      '<section><p class="section-label">백업</p><div class="group">' +
        '<button class="cell accent" id="exportBtn"><span class="grow">백업 파일 저장하기</span></button>' +
        '<button class="cell accent" id="copyBtn"><span class="grow">백업 글 복사하기</span></button>' +
        '<label class="cell accent" for="importFile"><span class="grow">백업 파일 불러오기</span></label>' +
      '</div>' +
      '<input type="file" id="importFile" accept=".json,application/json" hidden>' +
      '<p class="note">팁은 이 휴대폰 브라우저 안에만 저장돼요. 가끔 백업 파일을 저장해 두면 휴대폰을 바꿔도 그대로 옮길 수 있어요.</p></section>' +
      '<section><p class="section-label">AI 정리 (Claude API)</p><div class="group">' +
        '<div class="cell"><span class="grow">상태</span><span class="badge">' + (AI.hasKey() ? "✅ 켜짐" : "꺼짐") + '</span></div>' +
        '<div class="cell key-cell"><input type="password" id="apiKey" autocomplete="off" placeholder="' + (AI.hasKey() ? "새 키로 바꾸려면 여기에 붙여 넣기" : "sk-ant- 로 시작하는 API 키") + '">' +
          '<button class="pill" id="saveKey">저장</button></div>' +
        (AI.hasKey() ? '<button class="cell danger" id="delKey"><span class="grow">API 키 지우기</span></button>' : "") +
      '</div>' +
      '<p class="note">키는 <b>이 기기에만</b> 저장되고 GitHub나 다른 곳에는 올라가지 않아요. 키는 다른 사람에게 보여 주지 마세요.<br>' +
      'API 키는 Claude Console(platform.claude.com)에서 만들고, 쓴 만큼 돈이 나가요. 시험지 PDF 하나(8~12쪽) 정리에 보통 200~500원쯤이에요.</p></section>' +
      (exN ? '<section><p class="section-label">예시</p><div class="group">' +
        '<button class="cell danger" id="clearEx"><span class="grow">예시 팁 ' + exN + '개 지우기</span></button></div></section>' : "") +
      '<section><p class="section-label">앱 정보</p><div class="group">' +
        '<div class="cell"><span class="grow">버전</span><span class="badge">' + APP_VERSION + '</span></div>' +
        '<div class="cell"><span class="grow">과목 / 팁</span><span class="badge">' + Store.subjects().length + ' / ' + Store.tips().length + '</span></div>' +
      '</div>' +
      '<p class="note">아이폰에서는 Safari 공유 버튼 → ‘홈 화면에 추가’를 누르면 앱처럼 쓸 수 있어요.</p></section>';

    $("exportBtn").onclick = () => {
      const blob = new Blob([Store.exportText()], { type: "application/json" });
      const a = document.createElement("a");
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = "공부매뉴얼-백업-" + d.getFullYear() + (d.getMonth() + 1) + d.getDate() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast("백업 파일을 만들었어요");
    };
    $("copyBtn").onclick = () => {
      navigator.clipboard.writeText(Store.exportText())
        .then(() => toast("백업 글을 복사했어요. 메모장에 붙여 넣어 두세요"))
        .catch(() => toast("복사가 안 돼요. ‘백업 파일 저장하기’를 써 주세요"));
    };
    $("importFile").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try { Store.importText(r.result); toast("백업을 불러왔어요"); go("#/"); }
        catch (err) { toast(err.message || "파일을 읽을 수 없어요"); }
      };
      r.readAsText(f);
    };
    $("saveKey").onclick = () => {
      const k = $("apiKey").value.trim();
      if (!/^sk-ant-/.test(k)) { toast("API 키는 sk-ant- 로 시작해요. 다시 확인해 주세요"); return; }
      if (AI.setKey(k)) { toast("API 키를 저장했어요. 이제 AI 정리를 쓸 수 있어요"); settingsView(); }
      else toast("이 브라우저에서는 저장이 안 돼요. 개인정보 보호 모드를 꺼 주세요");
    };
    if ($("delKey")) armDelete($("delKey"), "한 번 더 누르면 지워져요", () => { AI.clearKey(); toast("API 키를 지웠어요"); settingsView(); });
    if (exN) armDelete($("clearEx"), "한 번 더 누르면 지워져요", () => { Store.clearExamples(); toast("예시 팁을 지웠어요"); settingsView(); });
  }

  // =========================================================
  // 입력 창: 팁 쓰기 / 수정
  // =========================================================
  function tipSheet(opts) {
    const t = opts.tip;
    const subjectId = t ? t.subjectId : opts.subjectId;
    const s = Store.subject(subjectId);
    const section = t ? t.section : opts.section;
    const hasParts = s.parts && s.parts.length;
    let part = hasParts ? (t ? Store.partOf(t) : (opts.part || s.parts[0])) : "";
    sheetForm.innerHTML =
      '<div class="sheet-head"><button type="button" data-close>취소</button><h2>' + (t ? "팁 수정" : "새 팁") + '</h2><button type="submit" class="save">저장</button></div>' +
      (hasParts ? '<div class="field"><span class="label">파트</span><div class="segment" id="f-part">' +
        s.parts.map(p => '<button type="button" data-part="' + esc(p) + '" aria-pressed="' + (p === part) + '">' + esc(p) + '</button>').join("") +
      '</div></div>' : "") +
      '<div class="field"><label for="f-title">제목</label><input type="text" id="f-title" maxlength="60" placeholder="예: 서술형은 교과서 문장 그대로 쓰기" value="' + esc(t ? t.title : "") + '"></div>' +
      '<div class="field"><label for="f-sec">칸</label><select id="f-sec">' +
        s.sections.map(x => '<option' + (x === section ? " selected" : "") + '>' + esc(x) + '</option>').join("") +
        '<option value="__new">+ 새 칸 만들기</option></select>' +
        '<input type="text" id="f-newsec" maxlength="12" placeholder="새 칸 이름 (예: 실험 정리)" hidden></div>' +
      '<div class="field"><label for="f-body">내용</label><textarea id="f-body" maxlength="2000" placeholder="자세한 방법이나 이유를 적어 두면 나중에 다시 볼 때 좋아요">' + esc(t ? t.body : "") + '</textarea></div>' +
      '<div class="field"><label for="f-from">출처 (안 써도 돼요)</label><input type="text" id="f-from" maxlength="30" placeholder="예: 담임 선생님, 내 오답, 공부 유튜브" value="' + esc(t ? t.from : "") + '"></div>' +
      '<label class="check"><input type="checkbox" id="f-star"' + (t && t.star ? " checked" : "") + '> ★ 중요 팁으로 표시</label>';

    sheetForm.querySelectorAll("#f-part button").forEach(b => b.onclick = () => {
      part = b.dataset.part;
      sheetForm.querySelectorAll("#f-part button").forEach(x => x.setAttribute("aria-pressed", x === b));
    });
    $("f-sec").onchange = () => { const isNew = $("f-sec").value === "__new"; $("f-newsec").hidden = !isNew; if (isNew) $("f-newsec").focus(); };
    sheetForm.onsubmit = (e) => {
      e.preventDefault();
      const title = $("f-title").value.trim();
      if (!title) { toast("제목을 적어 주세요"); $("f-title").focus(); return; }
      let sec = $("f-sec").value;
      if (sec === "__new") {
        sec = $("f-newsec").value.trim();
        if (!sec) { toast("새 칸 이름을 적어 주세요"); $("f-newsec").focus(); return; }
        Store.addSection(subjectId, sec);
      }
      const fields = { title, part, section: sec, body: $("f-body").value.trim(), from: $("f-from").value.trim(), star: $("f-star").checked };
      if (t) { Store.updateTip(t.id, fields); toast("수정했어요"); closeSheet(); route(); }
      else {
        Store.addTip(Object.assign({ subjectId }, fields));
        if (part) lastPart[subjectId] = part;
        lastSection[secKey(subjectId, part)] = sec;
        toast("팁을 쌓았어요!"); closeSheet(); route();
      }
    };
    openSheet();
    setTimeout(() => $("f-title").focus(), 50);
  }

  // =========================================================
  // 입력 창: 과목 추가 / 편집
  // =========================================================
  function subjectSheet(s) {
    let color = s ? s.color : Store.COLORS[Store.subjects().length % Store.COLORS.length];
    sheetForm.innerHTML =
      '<div class="sheet-head"><button type="button" data-close>취소</button><h2>' + (s ? "과목 편집" : "과목 추가") + '</h2><button type="submit" class="save">저장</button></div>' +
      '<div class="field"><label for="f-name">과목 이름</label><input type="text" id="f-name" maxlength="12" placeholder="예: 물리학, 한국사" value="' + esc(s ? s.name : "") + '"></div>' +
      '<div class="field"><span class="label">색</span><div class="colors" id="f-colors">' +
        Store.COLORS.map(c => '<button type="button" class="color" style="--c:' + c + '" data-c="' + c + '" aria-label="색 ' + c + '" aria-pressed="' + (c === color) + '"></button>').join("") +
      '</div></div>' +
      '<label class="check"><input type="checkbox" id="f-split"' + (s && s.parts && s.parts.length ? " checked" : "") + '> 내신 / 모의고사로 나누기</label>' +
      (s ? '<div class="field"><span class="label">칸</span><p class="note" style="margin:0">' + s.sections.map(esc).join(" · ") + '<br>새 칸은 팁을 쓸 때 ‘+ 새 칸 만들기’로 추가할 수 있어요.</p></div>' +
           '<button type="button" class="btn-danger" id="f-del">이 과목 삭제 (팁도 모두 지워져요)</button>' : "");

    sheetForm.querySelectorAll(".color").forEach(b => b.onclick = () => {
      color = b.dataset.c;
      sheetForm.querySelectorAll(".color").forEach(x => x.setAttribute("aria-pressed", x === b));
    });
    if (s) armDelete($("f-del"), "정말 삭제할까요? 한 번 더 누르세요", () => {
      Store.deleteSubject(s.id); closeSheet(); toast("과목을 삭제했어요"); go("#/");
    });
    sheetForm.onsubmit = (e) => {
      e.preventDefault();
      const name = $("f-name").value.trim();
      if (!name) { toast("과목 이름을 적어 주세요"); $("f-name").focus(); return; }
      const split = $("f-split").checked;
      if (s) { Store.updateSubject(s.id, { name, color, parts: split ? Store.EXAM_PARTS.slice() : [] }); closeSheet(); route(); }
      else { const n = Store.addSubject(name, color, split); closeSheet(); go("#/s/" + n.id); }
    };
    openSheet();
  }

  // =========================================================
  // 넣을 곳 고르기 (과목 / 파트 / 칸) — 빠른 팁과 한꺼번에 넣기에서 같이 쓴다
  // =========================================================
  function placeHTML(p) {
    const s = Store.subject(p.subjectId) || Store.subjects()[0];
    const opt = (v, label, on) => '<option value="' + esc(v) + '"' + (on ? " selected" : "") + '>' + esc(label) + '</option>';
    return '<div class="place">' +
      '<select class="pl-sub" aria-label="과목">' + Store.subjects().map(x => opt(x.id, x.name, x.id === s.id)).join("") + '</select>' +
      (s.parts && s.parts.length ? '<select class="pl-part" aria-label="파트">' + s.parts.map(x => opt(x, x, x === p.part)).join("") + '</select>' : "") +
      '<select class="pl-sec" aria-label="칸">' + s.sections.map(x => opt(x, x, x === p.section)).join("") + '</select>' +
    '</div>';
  }
  function readPlace(el) {
    const s = Store.subject(el.querySelector(".pl-sub").value);
    const pe = el.querySelector(".pl-part"), se = el.querySelector(".pl-sec");
    const part = s.parts && s.parts.length ? (pe && s.parts.indexOf(pe.value) !== -1 ? pe.value : s.parts[0]) : "";
    const section = se && s.sections.indexOf(se.value) !== -1 ? se.value : s.sections[0];
    return { subjectId: s.id, part, section };
  }
  // 과목을 바꾸면 그 과목의 파트·칸으로 다시 그린다
  function wirePlace(wrap, onManual) {
    wrap.addEventListener("change", (e) => {
      const el = e.target.closest(".place"); if (!el) return;
      if (e.target.classList.contains("pl-sub")) el.outerHTML = placeHTML(readPlace(el));
      if (onManual) onManual();
    });
  }
  function placeName(p) {
    const s = Store.subject(p.subjectId);
    return (s ? s.name : "") + (p.part ? " " + p.part : "") + " · " + p.section;
  }

  // =========================================================
  // 입력 창: 빠른 팁 (글을 쓰면 과목이 자동으로 골라짐)
  // =========================================================
  function quickSheet() {
    let manual = false;
    const first = Store.subjects()[0];
    sheetForm.innerHTML =
      '<div class="sheet-head"><button type="button" data-close>취소</button><h2>빠른 팁</h2><button type="submit" class="save">저장</button></div>' +
      '<div class="field"><label for="q-text">팁 내용 (첫 줄은 제목이 돼요)</label>' +
        '<textarea id="q-text" maxlength="2000" placeholder="예: 비문학은 문단마다 핵심 한 줄 적기&#10;지문 옆에 요약을 쓰면서 읽으면 다시 찾는 시간이 줄어든다."></textarea></div>' +
      '<div class="field"><span class="label">넣을 곳 <span class="auto" id="q-auto">글을 쓰면 자동으로 골라요</span></span>' +
        '<div id="q-place">' + placeHTML({ subjectId: first.id, part: (first.parts || [])[0] || "", section: first.sections[0] }) + '</div></div>' +
      '<div class="field"><label for="q-from">출처 (안 써도 돼요)</label><input type="text" id="q-from" maxlength="30" placeholder="예: 담임 선생님, 내 오답"></div>' +
      '<label class="check"><input type="checkbox" id="q-star"> ★ 중요 팁으로 표시</label>';

    wirePlace($("q-place"), () => { manual = true; $("q-auto").textContent = "직접 골랐어요"; $("q-auto").className = "auto"; });
    $("q-text").addEventListener("input", () => {
      if (manual) return;
      const txt = $("q-text").value;
      if (!txt.trim()) return;
      const r = Classifier.classify(txt, Store.subjects());
      $("q-place").innerHTML = placeHTML(r);
      $("q-auto").textContent = r.sure ? "자동으로 골랐어요 ✓" : "과목을 골라 주세요";
      $("q-auto").className = r.sure ? "auto ok" : "auto warn";
    });
    sheetForm.onsubmit = (e) => {
      e.preventDefault();
      const lines = $("q-text").value.trim().split("\n");
      let title = lines[0].trim(), body = lines.slice(1).join("\n").trim();
      if (!title) { toast("팁 내용을 적어 주세요"); $("q-text").focus(); return; }
      if (title.length > 60) { body = title + (body ? "\n" + body : ""); title = title.slice(0, 40) + "…"; }
      const p = readPlace($("q-place").querySelector(".place"));
      Store.addTip(Object.assign({}, p, { title, body, from: $("q-from").value.trim(), star: $("q-star").checked }));
      toast(placeName(p) + "에 넣었어요");
      closeSheet(); route();
    };
    openSheet();
    setTimeout(() => $("q-text").focus(), 50);
  }

  // =========================================================
  // 화면 7. 한꺼번에 넣기 (Claude가 정리한 글 붙여 넣기)
  // =========================================================
  let importDraft = "";
  let importItems = null;   // 정리해 본 결과 (확인 화면에서 씀)

  function buildPrompt() {
    const subs = Store.subjects();
    const parted = subs.filter(s => s.parts && s.parts.length).map(s => s.name);
    const lines = [
      "내가 보낸 사진(또는 파일)에서 공부에 도움이 되는 꿀팁을 뽑아서, 내 공부 매뉴얼 앱에 넣을 수 있게 정리해 줘.",
      "",
      "규칙",
      "- 팁 하나마다 아래 모양 그대로 쓰고, 팁과 팁 사이에는 --- 한 줄을 넣어 줘.",
      "- 과목은 이 중에서 하나: " + subs.map(s => s.name).join(", ")
    ];
    if (parted.length) lines.push("- " + parted.join(", ") + "는 파트도 써 줘: 내신 또는 모의고사");
    lines.push(
      "- 칸은 이 중에서 하나: " + Store.DEFAULT_SECTIONS.join(", "),
      "- 제목은 한 줄로 짧게, 내용은 고등학생이 이해하기 쉬운 말로 2~4줄로 써 줘.",
      "- 시험지라면 문제를 그대로 옮기지 말고, 이 시험에서 배울 수 있는 것(자주 나온 개념, 헷갈리기 쉬운 부분, 다음 시험 대비 방법)을 꿀팁으로 뽑아 줘.",
      "- 사진이나 파일에 있는 내용만 쓰고, 없는 내용은 지어내지 마.",
      "- 앞뒤 인사나 설명 없이 팁만 써 줘.",
      "",
      "모양",
      "과목: 국어",
      "파트: 모의고사",
      "칸: 공부법",
      "제목: 비문학은 문단마다 핵심 한 줄 적기",
      "내용: 지문 옆에 문단 요약을 짧게 쓰면서 읽으면 다시 찾는 시간이 줄어든다.",
      "출처: 국어 선생님 프린트",
      "---"
    );
    return lines.join("\n");
  }

  function importView() {
    setTop("한꺼번에 넣기", "#/", null);
    setFab(null);
    if (importItems) return importPreview();
    const prompt = buildPrompt();
    const aiOn = AI.hasKey();
    app.innerHTML =
      '<h1 class="large-title">한꺼번에 넣기</h1>' +
      '<p class="subtitle">사진이나 시험지 PDF 속 꿀팁을 정리해서 알맞은 과목에 나눠 넣어요</p>' +
      '<section class="ai-card">' +
        '<h2>✨ AI로 바로 정리</h2>' +
        (aiOn
          ? '<p>사진이나 PDF를 고르면 Claude가 꿀팁을 정리해요. 한 과목씩 올리는 게 좋아요.</p>' +
            '<label class="primary-btn" for="aiFiles" id="aiPick">사진 · PDF 고르기</label>' +
            '<input type="file" id="aiFiles" accept="image/*,application/pdf" multiple hidden>' +
            '<p class="ai-status" id="aiStatus" hidden></p>'
          : '<p>설정에서 API 키를 넣으면, 여기서 사진이나 PDF를 고르기만 해도 바로 정리돼요. (유료)</p>' +
            '<a class="pill" href="#/settings">API 키 넣으러 가기</a>') +
      '</section>' +
      '<p class="section-label" style="margin-top:4px">' + (aiOn ? "또는 " : "") + 'Claude 앱으로 정리하기 (무료)</p>' +
      '<ol class="steps">' +
        '<li><b>Claude 열기</b><span>부탁 문장이 복사되고 Claude가 열려요.</span>' +
          '<a class="pill" id="openClaude" target="_blank" rel="noopener" href="https://claude.ai/new?q=' + encodeURIComponent(prompt) + '">Claude 열기</a> ' +
          '<button type="button" class="pill" id="copyPrompt">문장만 복사</button>' +
          '<details id="promptBox"><summary>부탁 문장 보기</summary><textarea readonly id="promptText">' + esc(prompt) + '</textarea></details></li>' +
        '<li><b>시험지 올리고 보내기</b><span>입력창 옆 <b>+</b> → 파일(또는 사진)에서 시험지를 고르고 보내요. 부탁 문장이 안 들어가 있으면 입력창을 길게 눌러 붙여 넣어요.</span></li>' +
        '<li><b>답 복사하고 돌아오기</b><span>Claude 답 아래 복사 버튼을 누르고 여기로 돌아와서 아래 버튼을 눌러요.</span>' +
          '<button type="button" class="primary-btn" id="clipBtn">📋 붙여 넣고 바로 정리</button></li>' +
      '</ol>' +
      '<div class="field"><label for="pasteBox">붙여 넣을 곳</label>' +
        '<textarea id="pasteBox" class="paste" placeholder="여기에 붙여 넣기&#10;&#10;과목: 국어&#10;파트: 모의고사&#10;칸: 공부법&#10;제목: …&#10;내용: …&#10;---">' + esc(importDraft) + '</textarea></div>' +
      '<label class="text-btn" for="txtFile">또는 파일 불러오기</label>' +
      '<input type="file" id="txtFile" accept=".txt,.md,text/plain,application/pdf,image/*" hidden>' +
      '<div class="notice" id="fileNotice" hidden></div>' +
      '<button type="button" class="primary-btn" id="parseBtn">정리해 보기</button>' +
      '<p class="note">모양 없이 쓴 메모를 붙여 넣어도 돼요. 빈 줄로 나뉜 덩어리마다 팁 하나로 만들고, 과목은 단어를 보고 자동으로 골라요.</p>';

    $("copyPrompt").onclick = () => {
      const fallback = () => { $("promptBox").open = true; $("promptText").select(); toast("글을 길게 눌러 복사해 주세요"); };
      try {
        navigator.clipboard.writeText(prompt).then(() => toast("복사했어요! Claude 앱에 붙여 넣으세요"), fallback);
      } catch (e) { fallback(); }
    };
    $("openClaude").onclick = () => {
      try { navigator.clipboard.writeText(prompt).catch(() => {}); } catch (e) {}
    };
    $("clipBtn").onclick = () => {
      const manual = () => { $("pasteBox").focus(); toast("아래 칸을 길게 눌러 붙여 넣고 ‘정리해 보기’를 눌러 주세요"); };
      if (!navigator.clipboard || !navigator.clipboard.readText) return manual();
      navigator.clipboard.readText().then((t) => {
        if (!t || !t.trim()) return toast("복사된 글이 없어요. Claude 답의 복사 버튼을 먼저 눌러 주세요");
        importDraft = t; $("pasteBox").value = t;
        if (!toPreview(t)) toast("팁 모양을 못 찾았어요. Claude 답을 통째로 복사해 주세요");
      }, manual);
    };
    $("pasteBox").addEventListener("input", () => { importDraft = $("pasteBox").value; });
    $("txtFile").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      e.target.value = "";
      const isText = /\.(txt|md)$/i.test(f.name) || f.type === "text/plain" || f.type === "text/markdown";
      if (!isText && AI.hasKey()) { runAI([f]); return; }
      if (!isText) {
        // PDF·사진은 앱이 직접 읽을 수 없어서 Claude 앱으로 보내도록 안내
        const kind = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name) ? "PDF" : "사진";
        $("fileNotice").innerHTML =
          '<b>' + esc(f.name) + '</b> 은(는) ' + kind + ' 파일이라 공부 매뉴얼이 직접 읽을 수 없어요. 이렇게 해 주세요.' +
          '<ol><li>위의 <b>부탁 문장 복사</b>를 누른다.</li>' +
          '<li><b>Claude 앱</b>을 열고 + 버튼으로 이 ' + kind + '을(를) 올린 뒤, 부탁 문장을 붙여 넣어 보낸다.</li>' +
          '<li>Claude 답을 복사해서 이 화면의 <b>붙여 넣을 곳</b>에 붙여 넣는다.</li></ol>';
        $("fileNotice").hidden = false;
        $("fileNotice").scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      $("fileNotice").hidden = true;
      const r = new FileReader();
      r.onload = () => { importDraft = String(r.result); $("pasteBox").value = importDraft; toast("파일을 불러왔어요"); };
      r.readAsText(f);
    };
    const toPreview = (text) => {
      const items = Classifier.parse(text);
      if (!items.length) return false;
      const subs = Store.subjects();
      importItems = items.map(it => Object.assign({}, it, { place: Classifier.place(it, subs) }));
      importView();
      window.scrollTo(0, 0);
      return true;
    };
    $("parseBtn").onclick = () => {
      importDraft = $("pasteBox").value;
      if (!toPreview(importDraft)) toast("넣을 팁을 찾지 못했어요. Claude 답을 그대로 붙여 넣어 주세요");
    };

    // ---------- AI로 바로 정리 ----------
    let busy = false;
    function runAI(files) {
      if (busy || !files.length) return;
      busy = true;
      const status = $("aiStatus"), pick = $("aiPick");
      const show = (msg, err) => { if (!status) return; status.hidden = false; status.textContent = msg; status.classList.toggle("err", !!err); };
      if (pick) pick.classList.add("busy");
      if (status) status.scrollIntoView({ behavior: "smooth", block: "center" });
      show("준비 중…");
      AI.organize(files, buildPrompt(), (m) => show(m))
        .then(({ text, cutOff }) => {
          importDraft = text;
          if (!toPreview(text)) {
            // 모양이 맞지 않으면 붙여 넣을 곳에 넣어 두고 직접 고칠 수 있게
            $("pasteBox").value = text;
            show("정리는 됐는데 팁 모양을 찾지 못했어요. 아래 붙여 넣을 곳에 넣어 두었어요.", true);
            return;
          }
          toast(cutOff ? "글이 길어서 끝부분이 잘렸어요. 파일을 나눠서 올려 보세요" : "정리했어요! 확인하고 넣어 주세요");
        })
        .catch((err) => show(err.message, true))
        .finally(() => { busy = false; if (pick) pick.classList.remove("busy"); });
    }
    if ($("aiFiles")) $("aiFiles").onchange = (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = "";
      runAI(files);
    };
  }

  function importPreview() {
    const n = importItems.length;
    const unsure = importItems.filter(it => !it.place.sure).length;
    app.innerHTML =
      '<h1 class="large-title">확인하고 넣기</h1>' +
      '<p class="subtitle">팁 ' + n + '개' + (unsure ? ' · ' + unsure + '개는 과목을 확인해 주세요' : ' · 넣을 곳을 자동으로 골랐어요') + '</p>' +
      '<div class="tips" id="imp">' + importItems.map((it, i) =>
        '<div class="imp-item" data-i="' + i + '">' +
          '<div class="imp-top">' + (it.place.sure ? '<span class="auto ok">자동 분류 ✓</span>' : '<span class="auto warn">과목 확인 필요</span>') +
            '<button type="button" class="imp-x">빼기</button></div>' +
          placeHTML(it.place) +
          '<p class="title">' + esc(it.title) + '</p>' +
          (it.body ? '<p class="imp-body">' + esc(it.body) + '</p>' : "") +
          (it.from ? '<p class="imp-from">출처: ' + esc(it.from) + '</p>' : "") +
        '</div>').join("") + '</div>' +
      '<button type="button" class="primary-btn" id="saveAll">' + n + '개 모두 넣기</button>' +
      '<button type="button" class="text-btn" id="backEdit">붙여 넣은 글 고치기</button>';

    wirePlace($("imp"));
    const left = () => app.querySelectorAll(".imp-item").length;
    app.querySelectorAll(".imp-x").forEach(b => b.onclick = () => {
      b.closest(".imp-item").remove();
      $("saveAll").textContent = left() + "개 모두 넣기";
      $("saveAll").disabled = !left();
    });
    $("saveAll").onclick = () => {
      let count = 0;
      app.querySelectorAll(".imp-item").forEach(el => {
        const it = importItems[+el.dataset.i];
        const p = readPlace(el.querySelector(".place"));
        Store.addTip(Object.assign({}, p, { title: it.title, body: it.body, from: it.from, star: false }));
        count++;
      });
      importItems = null; importDraft = "";
      toast("팁 " + count + "개를 넣었어요!");
      go("#/");
    };
    $("backEdit").onclick = () => { importItems = null; importView(); };
  }

  // ---------- 입력 창 열고 닫기 ----------
  function openSheet() {
    sheetForm.querySelectorAll("[data-close]").forEach(b => b.onclick = closeSheet);
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
  }
  function closeSheet() { if (sheet.open) sheet.close(); }
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); }); // 바깥 누르면 닫기

  // ---------- 두 번 눌러야 지워지는 버튼 ----------
  function armDelete(btn, armedText, onConfirm) {
    const original = btn.innerHTML;
    let timer = null;
    btn.onclick = () => {
      if (!timer) {
        btn.innerHTML = '<span class="grow">' + esc(armedText) + '</span>';
        btn.classList.add("armed");
        timer = setTimeout(() => { timer = null; btn.innerHTML = original; btn.classList.remove("armed"); }, 3000);
        return;
      }
      clearTimeout(timer); onConfirm();
    };
  }

  // ---------- 알림 ----------
  let toastTimer = null;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2400);
  }

  // ---------- 주소 보고 화면 고르기 ----------
  function route() {
    const h = location.hash.replace(/^#/, "") || "/";
    const parts = h.split("/").filter(Boolean);
    if (parts[0] === "s" && parts[1]) subjectView(decodeURIComponent(parts[1]));
    else if (parts[0] === "t" && parts[1]) tipView(decodeURIComponent(parts[1]));
    else if (parts[0] === "search") searchView();
    else if (parts[0] === "starred") starredView();
    else if (parts[0] === "settings") settingsView();
    else if (parts[0] === "import") importView();
    else homeView();
  }
  window.addEventListener("hashchange", () => { closeSheet(); route(); window.scrollTo(0, 0); });
  route();
})();
