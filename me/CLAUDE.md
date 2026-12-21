# 나 확장판 (me 폴더)

떠오른 것을 한 줄로 던져 넣으면 알아서 칸에 나뉘고, 지도로 이어 보는 개인 기록 앱.
주소: https://hajisung.github.io/PygmySquirrel/me/

## 작업 규칙
- 한국어로, 쉬운 말로 설명한다. 화면 글도 짧은 반말이다.
- 이 앱을 고칠 때는 `me/` 안만 바꾼다. `manual/`(공부 매뉴얼)과 나머지는 따로 부탁받았을 때만 고친다.
- 사용자의 기록을 대신 채워 넣지 않는다. 예시 기록도 넣지 않는다.
- 이 저장소는 공개다. 비밀번호, 서비스 계정 키, API 키, 개인 기록을 커밋하지 않는다.
- GitHub Pages는 기본 브랜치 `claude/app-idea-recommendation-dgrziu`에서 나온다. 다른 브랜치에서 작업하면 여기에 합쳐야 사이트가 바뀐다.
- 이미 쓰는 사람의 기록이 있다. 저장 키와 데이터 모양을 바꾸면 예전 기록을 옮기는 코드도 같이 넣는다.

## 파일
- `index.html`: 화면, 스타일, 동작 전부. 빌드 없음.
- `store.js`: 저장. 지금은 localStorage 키 `na-hwakjangpan-v1`. `window.claude.use('db' | 'user')`와 백업용 `Store.dump/load`를 제공한다. 동기화는 이 파일을 바꿔서 붙인다.
- `sw.js`: 인터넷이 없을 때 열기(새 파일 우선). 파일을 추가하면 `FILES`에도 넣는다.
- `manifest.webmanifest`, `icon-*.png`: 홈 화면 앱.

## 데이터
기록 하나: `data/users/<사용자>/<id>`
- `text`, `at`(만든 시각 ms), `type`: spark 인상 깊은 것, plan 일정, todo 해야 할 일, idea 아이디어, mind 생각, me 나 조각, try 해볼 것
- `kind`(me만): like, hate, good, help, self
- `date`, `time`(plan만), `state`(done, now, rest, fit, nofit), `parent`(지도에서 이어진 기록 id)
- `pos`: 지도에서 부모 기준 위치 [x, y], `raw`: 다듬기 전 원문, `q`: 오늘의 질문
- 큰 칸의 위치: `data/users/<사용자>/lists/map/<칸>`의 `pos`
- 다듬기 스위치: `data/users/<사용자>/lists/set/polish`의 `on`

## 주요 동작 (index.html)
- `guess()`: 단어 규칙으로 종류와 날짜를 알아낸다.
- `sort()`: Claude로 분류, 나누기, 다듬기, 연결. `ask`가 null이면 안 돈다. 이 사이트에서는 지금 꺼져 있다.
- `engine()`: 알갱이 7,000개 구(WebGL). `write(글)`로 글자 모양이 된다.
- `sync()`, `step()`, `place()`: 지도. 끌면 자리 저장, 다른 기록 위에 놓으면 연결, 칸 위에 놓으면 이동.
- 외부에서 온 글은 `esc()`를 거쳐 넣는다.

## 디자인에서 정한 것
- 파란 바탕, 흰 알갱이. 움직임은 차분하게 한다. 통통 튀는 효과, 날아가는 공, 알록달록한 덩어리는 싫어해서 뺐다.
- 연속 기록(스트릭)은 넣지 않는다. 며칠 쉬어도 부담 없는 앱이다.
- 동작 줄이기 설정(prefers-reduced-motion)을 지킨다.

## 다음 할 일
1. 로그인과 동기화 (제안: Firebase Authentication + Firestore, 아직 확정 아님)
   - 로그인 화면은 앱 디자인으로 직접 만들고, 비밀번호 확인과 보관은 인증 서비스에 맡긴다. 비밀번호를 직접 저장하지 않는다.
   - 보안 규칙: 로그인한 본인만 자기 기록을 읽고 쓴다. 다른 계정으로 막히는지 시험한다.
   - 처음 로그인할 때 이 기기의 localStorage 기록을 계정으로 옮기고, 성공을 확인하기 전에는 원본을 지우지 않는다.
   - 인터넷이 끊겨도 쓰고, 다시 연결되면 맞춘다.
2. 나만의 도메인 연결
3. 다듬기와 똑똑한 분류 되살리기: Claude API는 쓴 만큼 돈이 든다. 키는 브라우저 코드에 넣지 말고 서버 쪽에 둔다.
4. 일정 알림
