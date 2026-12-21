/* =========================================================
   app.js — 화면 그리기와 버튼 동작
   주소 끝(#/...)을 보고 어떤 화면을 보여 줄지 정한다.
     #/            홈 (과목 목록)
     #/s/과목ID     과목 매뉴얼
     #/t/팁ID       팁 자세히
     #/search      검색
     #/starred     ⭐ 중요 팁
     #/settings    설정 · 백업
   ========================================================= */
(function () {
  const APP_VERSION = "1.1.0";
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
  function setFab(run) { $("fab").hidden = !run; $("fab").onclick = run || null; }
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
    setFab(null);
    const subs = Store.subjects();
    const starCount = Store.starred().length;
    app.innerHTML =
      '<h1 class="large-title">공부 매뉴얼</h1>' +
      '<p class="subtitle">과목별로 쌓아 가는 나만의 공부 방법 · 팁 ' + Store.tips().length + '개</p>' +
      '<button class="searchbox" id="goSearch">🔍 <span>모든 팁 검색</span></button>' +
      '<div class="group">' +
        '<a class="cell" href="#/starred"><span class="star">★</span><span class="grow">중요 팁 모아 보기</span><span class="badge">' + starCount + '</span><span class="chev">›</span></a>' +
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
    else homeView();
  }
  window.addEventListener("hashchange", () => { closeSheet(); route(); window.scrollTo(0, 0); });
  route();
})();
