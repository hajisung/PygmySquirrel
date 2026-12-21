/* =========================================================
   store.js — 데이터 저장소
   과목, 파트(내신/모의고사), 칸, 팁을 아이폰 브라우저(localStorage)에 저장하고 불러온다.
   ========================================================= */
(function () {
  const KEY = "study-manual-data";
  const VERSION = 2;

  const DEFAULT_SECTIONS = ["시험 대비", "공부법", "꿀팁", "자주 틀리는 것"];
  const EXAM_PARTS = ["내신", "모의고사"];
  const COLORS = ["#d4493a", "#c43c8a", "#e0662c", "#3157d5", "#1f9d6b", "#0f8fa8", "#7a4fd6", "#8a6a12", "#5b6475"];

  // 기본 과목 (순서 = 홈 화면 순서). parts가 있으면 그 과목은 내신/모의고사로 나뉜다.
  const DEFAULT_SUBJECTS = [
    { id: "kor",  name: "국어",     parts: EXAM_PARTS },
    { id: "eng",  name: "영어",     parts: EXAM_PARTS },
    { id: "math", name: "수학",     parts: [] },
    { id: "phys", name: "물리",     parts: [] },
    { id: "bio",  name: "생명과학", parts: [] },
    { id: "chem", name: "화학",     parts: [] },
    { id: "isci", name: "통합과학", parts: [] },
    { id: "isoc", name: "통합사회", parts: [] }
  ];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function makeSubject(def, i) {
    return { id: def.id, name: def.name, color: COLORS[i % COLORS.length], parts: def.parts.slice(), sections: DEFAULT_SECTIONS.slice(), createdAt: Date.now() };
  }

  // 처음 열었을 때 들어 있는 과목과 예시 팁
  function starterData() {
    const now = Date.now(), day = 86400000;
    const subjects = DEFAULT_SUBJECTS.map(makeSubject);
    const ex = (subjectId, part, section, title, body, from, star, ago) => ({
      id: uid(), subjectId, part, section, title, body, from, star, example: true,
      createdAt: now - ago * day, updatedAt: now - ago * day
    });
    const tips = [
      ex("kor", "내신", "시험 대비", "수업 시간 필기가 곧 시험 범위", "선생님이 칠판에 쓴 해석과 강조한 표현이 그대로 서술형으로 나온다.\n작품별로 필기를 한 장에 모아 두기.", "국어 선생님", true, 7),
      ex("kor", "모의고사", "공부법", "비문학은 문단마다 핵심 한 줄 적기", "지문 옆에 문단 요약을 짧게 쓰면서 읽으면 다시 돌아가서 찾는 시간이 줄어든다.", "내가 해 보니", false, 6),
      ex("eng", "내신", "시험 대비", "본문은 소리 내서 3번 읽기", "서술형은 본문 문장이 그대로 나오는 경우가 많다.", "영어 학원", false, 5),
      ex("eng", "모의고사", "꿀팁", "듣기 시간에 뒤쪽 독해 문제 미리 보기", "듣기 문제를 풀면서 남는 시간에 빈칸 문제 선지를 먼저 읽어 두면 시간이 남는다.", "모의고사 해설 강의", true, 4),
      ex("math", "", "자주 틀리는 것", "틀린 문제는 '왜 틀렸는지' 한 줄 쓰기", "계산 실수인지, 개념을 모르는 건지 나눠서 적으면 다음에 같은 실수를 덜 한다.", "담임 선생님", true, 3),
      ex("bio", "", "시험 대비", "교과서 그림·그래프는 꼭 설명할 수 있게", "시험 문제가 교과서 그림에서 많이 나온다.\n그림을 보고 '무엇을 보여 주는 그림인지' 한 문장으로 말해 보기.", "생명과학 선생님", false, 2)
    ];
    return { version: VERSION, subjects, tips };
  }

  // 예전 버전(1)으로 저장된 데이터를 새 구조로 옮긴다. 내가 쓴 팁은 그대로 남는다.
  function migrate(d) {
    if (d.version >= VERSION) return d;
    const old = d.subjects;
    const used = new Set();
    const next = DEFAULT_SUBJECTS.map((def, i) => {
      const found = old.find(s => s.name === def.name || (def.name === "물리" && s.name === "물리학"));
      if (found) {
        used.add(found);
        if (!Array.isArray(found.parts) || !found.parts.length) found.parts = def.parts.slice();
        return found;
      }
      return makeSubject(def, i);
    });
    old.forEach(s => { if (!used.has(s)) { if (!Array.isArray(s.parts)) s.parts = []; next.push(s); } });
    d.subjects = next;
    // 나뉜 과목의 예전 팁은 '내신'으로 넣는다
    d.tips.forEach(t => {
      const s = next.find(x => x.id === t.subjectId);
      if (t.part == null) t.part = s && s.parts.length ? s.parts[0] : "";
    });
    d.version = VERSION;
    return d;
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.subjects) && Array.isArray(d.tips)) {
          const v = d.version || 1;
          // 예시만 있고 내가 쓴 팁이 없으면 새 기본 과목으로 깔끔하게 새로 시작
          if (v < VERSION && d.tips.every(t => t.example)) return starterData();
          return migrate(d);
        }
      }
    } catch (e) {}
    return starterData();
  }

  let data = read();

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }
  write();

  // 파트가 있는 과목에서, 파트가 비어 있는 팁은 첫 파트로 본다
  function partOf(t, s) {
    if (!s || !s.parts || !s.parts.length) return "";
    return s.parts.indexOf(t.part) !== -1 ? t.part : s.parts[0];
  }

  const Store = {
    COLORS, DEFAULT_SECTIONS, EXAM_PARTS,
    partOf(t) { return partOf(t, this.subject(t.subjectId)); },

    // ----- 과목 -----
    subjects() { return data.subjects; },
    subject(id) { return data.subjects.find(s => s.id === id); },
    addSubject(name, color, split) {
      const s = { id: uid(), name, color, parts: split ? EXAM_PARTS.slice() : [], sections: DEFAULT_SECTIONS.slice(), createdAt: Date.now() };
      data.subjects.push(s); write(); return s;
    },
    updateSubject(id, patch) {
      const s = this.subject(id); if (!s) return;
      Object.assign(s, patch); write();
    },
    deleteSubject(id) {
      data.subjects = data.subjects.filter(s => s.id !== id);
      data.tips = data.tips.filter(t => t.subjectId !== id);
      write();
    },
    addSection(subjectId, name) {
      const s = this.subject(subjectId); if (!s || !name) return;
      if (s.sections.indexOf(name) === -1) { s.sections.push(name); write(); }
    },

    // ----- 팁 -----
    tips() { return data.tips; },
    tip(id) { return data.tips.find(t => t.id === id); },
    // part를 주면 그 파트(내신/모의고사)의 팁만
    tipsOf(subjectId, part) {
      const s = this.subject(subjectId);
      return data.tips
        .filter(t => t.subjectId === subjectId && (part == null || partOf(t, s) === part))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    },
    addTip(fields) {
      const now = Date.now();
      const t = Object.assign({ id: uid(), part: "", star: false, example: false, from: "", createdAt: now, updatedAt: now }, fields);
      data.tips.push(t); write(); return t;
    },
    updateTip(id, patch) {
      const t = this.tip(id); if (!t) return;
      Object.assign(t, patch, { updatedAt: Date.now(), example: false }); write();
    },
    toggleStar(id) {
      const t = this.tip(id); if (!t) return;
      t.star = !t.star; write(); return t.star;
    },
    deleteTip(id) { data.tips = data.tips.filter(t => t.id !== id); write(); },
    search(q) {
      q = q.trim().toLowerCase(); if (!q) return [];
      return data.tips.filter(t => {
        const s = this.subject(t.subjectId);
        return [t.title, t.body, t.section, t.from, partOf(t, s), s ? s.name : ""].join(" ").toLowerCase().includes(q);
      }).sort((a, b) => b.updatedAt - a.updatedAt);
    },
    starred() { return data.tips.filter(t => t.star).sort((a, b) => b.updatedAt - a.updatedAt); },
    exampleCount() { return data.tips.filter(t => t.example).length; },
    clearExamples() { data.tips = data.tips.filter(t => !t.example); write(); },

    // ----- 백업 -----
    exportText() { return JSON.stringify(data, null, 2); },
    importText(text) {
      const d = JSON.parse(text);
      if (!d || !Array.isArray(d.subjects) || !Array.isArray(d.tips)) throw new Error("공부 매뉴얼 백업 파일이 아니에요.");
      data = migrate(d); write();
    }
  };

  window.Store = Store;
})();
