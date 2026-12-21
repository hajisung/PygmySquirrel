/* =========================================================
   classify.js — 자동 분류와 붙여넣기 읽기
   1) classify(글)  : 글에 들어 있는 단어를 보고 과목 / 파트 / 칸을 고른다.
   2) parse(글)     : Claude가 정리해 준 글을 팁 여러 개로 나눈다.
   AI 없이 단어 목록으로만 동작해서 무료이고 인터넷이 없어도 된다.
   ========================================================= */
(function () {
  // 과목별 단어 목록 (과목 이름은 아래 classify에서 따로 크게 점수를 준다)
  // 한 글자 단어(시, 힘, 산 …)는 '시험' 같은 다른 단어 안에 숨어 있어서 넣지 않는다.
  const SUBJECT_WORDS = {
    "국어": ["문학", "비문학", "독서", "화작", "화법", "작문", "언매", "언어와 매체", "문법", "현대시", "고전시가", "소설", "고전", "수필", "갈래", "화자", "시어", "지문", "작품", "운율", "품사", "음운", "음절", "형태소", "서술자", "주제 의식", "표현법"],
    "영어": ["영어", "영단어", "듣기", "독해", "빈칸", "순서 배열", "문장 삽입", "어법", "구문", "해석", "지칭", "요지", "주장", "voca", "english", "단어장", "관계대명사", "to부정사", "분사"],
    "수학": ["함수", "미분", "적분", "방정식", "부등식", "수열", "확률", "통계", "도형", "공식", "킬러", "준킬러", "극한", "로그", "지수", "삼각함수", "집합", "명제", "계산 실수", "경우의 수", "좌표", "벡터", "행렬"],
    "물리": ["물리", "가속도", "속력", "속도", "뉴턴", "운동량", "충격량", "역학", "전류", "전압", "저항", "자기장", "전자기", "파동", "굴절", "렌즈", "열역학", "중력", "마찰", "등가속도", "포물선"],
    "생명과학": ["생명", "생물", "세포", "dna", "유전", "염색체", "효소", "호르몬", "신경", "뉴런", "항상성", "면역", "항체", "항원", "광합성", "세포 호흡", "감수 분열", "감수분열", "체세포", "유전자", "가계도", "혈당", "흥분 전도", "근수축", "질병"],
    "화학": ["화학", "원소", "원자", "분자", "이온", "공유 결합", "이온 결합", "산화", "환원", "몰 농도", "주기율표", "전자 배치", "오비탈", "염기", "중화", "반응식", "화학 반응", "농도", "루이스", "전기 음성도", "양성자", "질량수"],
    "통합과학": ["통합과학", "통과", "판 구조", "빅뱅", "우주", "지구 시스템", "생태계", "기후 변화", "에너지 전환", "발전기", "신소재", "지권", "기권", "수권", "생물 다양성", "스펙트럼"],
    "통합사회": ["통합사회", "통사", "인권", "헌법", "시장 경제", "경제", "정치", "행복", "정의", "문화", "세계화", "자본주의", "민주주의", "윤리", "사회 불평등", "인구", "자연환경", "생활 공간", "기본권"]
  };
  // 이 과목 이름을 다른 말로 부르는 경우
  const SUBJECT_ALIASES = { "국어": ["국어"], "영어": ["영어"], "수학": ["수학", "수1", "수2", "수학1", "수학2"], "물리": ["물리학", "물리"], "생명과학": ["생명과학", "생과", "생명"], "화학": ["화학"], "통합과학": ["통합과학", "통과"], "통합사회": ["통합사회", "통사"] };

  const PART_WORDS = {
    "모의고사": ["모의고사", "모고", "수능", "모평", "학평", "평가원", "ebs", "등급컷", "비문학", "화작", "언매", "듣기", "선지", "킬러", "45문항", "omr", "시간 배분"],
    "내신": ["내신", "중간고사", "기말고사", "중간", "기말", "서술형", "수행평가", "수행", "교과서", "본문", "학교 시험", "프린트", "필기", "선생님", "학습지"]
  };

  const SECTION_WORDS = {
    "자주 틀리는 것": ["틀리", "틀렸", "실수", "헷갈", "오답", "주의", "함정", "착각", "조심", "놓치"],
    "시험 대비": ["시험 전", "시험 전날", "전날", "직전", "시험 범위", "기출", "시험장", "시간 배분", "시간 분배", "시험 때", "시험 기간", "시험 보기"],
    "공부법": ["공부법", "공부 방법", "복습", "예습", "정리", "암기", "외우", "외워", "회독", "요약", "계획", "읽으면서", "읽기", "노트"]
  };

  function count(text, words) {
    let n = 0;
    words.forEach(w => { if (text.indexOf(w) !== -1) n += 1; });
    return n;
  }

  // 글 → { subjectId, part, section, sure }
  //   sure: 과목을 확실히 골랐으면 true (점수가 0이거나 비기면 false)
  function classify(text, subjects) {
    const t = " " + String(text || "").toLowerCase() + " ";
    let best = null, bestScore = 0, tie = false;
    subjects.forEach(s => {
      let score = 0;
      const aliases = SUBJECT_ALIASES[s.name] || [s.name];
      aliases.forEach(a => { if (t.indexOf(a.toLowerCase()) !== -1) score += 5; });
      if (!SUBJECT_ALIASES[s.name] && t.indexOf(s.name.toLowerCase()) !== -1) score += 5; // 내가 만든 과목
      score += count(t, SUBJECT_WORDS[s.name] || []);
      if (score > bestScore) { best = s; bestScore = score; tie = false; }
      else if (score > 0 && score === bestScore) tie = true;
    });
    // 영어 글자가 많으면 영어 쪽으로
    const letters = (t.match(/[a-z]/g) || []).length;
    if (letters > 40) {
      const eng = subjects.find(s => s.name === "영어");
      if (eng && (!best || bestScore < 3)) { best = eng; bestScore = 3; tie = false; }
    }
    const sure = !!best && !tie;
    const subject = best || subjects[0];
    return { subjectId: subject.id, part: guessPart(t, subject), section: guessSection(t, subject), sure };
  }

  function guessPart(t, subject) {
    if (!subject.parts || !subject.parts.length) return "";
    let best = subject.parts[0], bestScore = 0;
    subject.parts.forEach(p => {
      const sc = count(t, PART_WORDS[p] || [p.toLowerCase()]);
      if (sc > bestScore) { best = p; bestScore = sc; }
    });
    return best;
  }

  function guessSection(t, subject) {
    let best = null, bestScore = 0;
    subject.sections.forEach(sec => {
      const sc = count(t, SECTION_WORDS[sec] || [sec.toLowerCase()]);
      if (sc > bestScore) { best = sec; bestScore = sc; }
    });
    if (best) return best;
    return subject.sections.indexOf("꿀팁") !== -1 ? "꿀팁" : subject.sections[0];
  }

  // ---------- 붙여넣은 글 읽기 ----------
  const FIELD = /^\s*(?:[-*•]\s*)?\**\s*(과목|파트|칸|제목|내용|출처)\s*\**\s*[:：]\s*(.*)$/;

  // 글 → [{ subjectName, part, section, title, body, from }]  (빈 값은 "")
  function parse(text) {
    const clean = String(text || "").replace(/\r/g, "").replace(/^```.*$/gm, "");
    const blocks = clean.split(/^\s*(?:-{3,}|={3,}|_{3,})\s*$/m).map(b => b.trim()).filter(Boolean);
    const out = [];
    blocks.forEach(block => {
      const lines = block.split("\n");
      const hasFields = lines.some(l => FIELD.test(l));
      if (!hasFields) {
        // 모양 없이 쓴 메모: 빈 줄로 나뉜 덩어리마다 팁 하나
        block.split(/\n\s*\n/).forEach(chunk => {
          const ls = chunk.split("\n").map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
          if (!ls.length) return;
          out.push({ subjectName: "", part: "", section: "", title: ls[0].slice(0, 60), body: ls.slice(1).join("\n"), from: "" });
        });
        return;
      }
      const item = { subjectName: "", part: "", section: "", title: "", body: "", from: "" };
      let last = null;
      lines.forEach(line => {
        const m = line.match(FIELD);
        if (m) {
          const v = m[2].replace(/\*\*/g, "").trim();
          last = m[1];
          if (last === "과목") item.subjectName = v;
          else if (last === "파트") item.part = v;
          else if (last === "칸") item.section = v;
          else if (last === "제목") item.title = v;
          else if (last === "내용") item.body = v;
          else if (last === "출처") item.from = v;
        } else if (last === "내용") {
          item.body += (item.body ? "\n" : "") + line.trim();
        }
      });
      item.body = item.body.trim();
      if (!item.title && item.body) { const ls = item.body.split("\n"); item.title = ls[0].slice(0, 60); item.body = ls.slice(1).join("\n"); }
      if (item.title) out.push(item);
    });
    return out;
  }

  // 파싱한 팁 하나를 실제로 넣을 위치로 정한다 (적힌 값이 맞으면 그대로, 아니면 자동 분류)
  function place(item, subjects) {
    const auto = classify(item.title + " " + item.body + " " + item.subjectName, subjects);
    let subject = subjects.find(s => s.name === item.subjectName) ||
      subjects.find(s => item.subjectName && (item.subjectName.indexOf(s.name) !== -1 || (SUBJECT_ALIASES[s.name] || []).indexOf(item.subjectName) !== -1));
    const fromText = !!subject;
    if (!subject) subject = subjects.find(s => s.id === auto.subjectId);
    const t = (item.title + " " + item.body).toLowerCase();
    const part = subject.parts && subject.parts.length
      ? (subject.parts.indexOf(item.part) !== -1 ? item.part : guessPart(" " + t + " " + item.part.toLowerCase() + " ", subject))
      : "";
    const section = subject.sections.indexOf(item.section) !== -1 ? item.section : guessSection(" " + t + " ", subject);
    return { subjectId: subject.id, part, section, sure: fromText || auto.sure };
  }

  const Classifier = { classify, parse, place };
  if (typeof module !== "undefined") module.exports = Classifier; else window.Classifier = Classifier;
})();
