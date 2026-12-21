/* =========================================================
   store.js — 데이터 저장소
   과목, 칸, 팁을 아이폰 브라우저(localStorage)에 저장하고 불러온다.
   ========================================================= */
(function () {
  const KEY = "study-manual-data";
  const VERSION = 1;

  const DEFAULT_SECTIONS = ["시험 대비", "공부법", "꿀팁", "자주 틀리는 것"];
  const COLORS = ["#3157d5", "#1f9d6b", "#e0662c", "#c43c8a", "#7a4fd6", "#0f8fa8", "#c99a00", "#5b6475"];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // 처음 열었을 때 들어 있는 과목과 예시 팁
  function starterData() {
    const now = Date.now(), day = 86400000;
    const names = ["생명과학", "화학", "수학", "영어", "국어"];
    const subjects = names.map((name, i) => ({
      id: "s" + i, name, color: COLORS[i], sections: DEFAULT_SECTIONS.slice(), createdAt: now
    }));
    const ex = (subjectId, section, title, body, from, star, ago) => ({
      id: uid(), subjectId, section, title, body, from, star, example: true,
      createdAt: now - ago * day, updatedAt: now - ago * day
    });
    const tips = [
      ex("s0", "시험 대비", "교과서 그림·그래프는 꼭 설명할 수 있게", "시험 문제가 교과서 그림에서 많이 나온다.\n그림을 보고 '무엇을 보여 주는 그림인지' 한 문장으로 말해 보기.", "생명과학 선생님", true, 6),
      ex("s0", "자주 틀리는 것", "DNA 복제 방향 헷갈림", "새 가닥은 항상 5'→3' 방향으로만 만들어진다.", "내 오답", false, 4),
      ex("s0", "공부법", "개념을 친구한테 설명하듯 말하기", "설명하다가 막히는 부분이 내가 모르는 부분이다.", "내가 해 보니", false, 3),
      ex("s2", "꿀팁", "틀린 문제는 '왜 틀렸는지' 한 줄 쓰기", "계산 실수인지, 개념을 모르는 건지 나눠서 적으면 다음에 같은 실수를 덜 한다.", "담임 선생님", true, 2),
      ex("s3", "시험 대비", "본문은 소리 내서 3번 읽기", "서술형은 본문 문장이 그대로 나오는 경우가 많다.", "영어 학원", false, 1)
    ];
    return { version: VERSION, subjects, tips };
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.subjects) && Array.isArray(d.tips)) return d;
      }
    } catch (e) {}
    return starterData();
  }

  let data = read();

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }

  const Store = {
    COLORS, DEFAULT_SECTIONS,

    // ----- 과목 -----
    subjects() { return data.subjects; },
    subject(id) { return data.subjects.find(s => s.id === id); },
    addSubject(name, color) {
      const s = { id: uid(), name, color, sections: DEFAULT_SECTIONS.slice(), createdAt: Date.now() };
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
    tipsOf(subjectId) {
      return data.tips.filter(t => t.subjectId === subjectId).sort((a, b) => b.updatedAt - a.updatedAt);
    },
    addTip(fields) {
      const now = Date.now();
      const t = Object.assign({ id: uid(), star: false, example: false, from: "", createdAt: now, updatedAt: now }, fields);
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
        return (t.title + " " + t.body + " " + t.section + " " + (t.from || "") + " " + (s ? s.name : "")).toLowerCase().includes(q);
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
      data = d; write();
    }
  };

  window.Store = Store;
})();
