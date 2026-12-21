/* =========================================================
   ai.js — 앱 안에서 바로 AI 정리 (Claude API)
   사진·PDF를 Claude에게 보내서 꿀팁을 정리받는다.

   - API 키는 이 기기 브라우저(localStorage)에만 저장한다. 사이트 코드나 GitHub에는 들어가지 않는다.
   - 사진은 보내기 전에 작게 줄여서(긴 쪽 1568px) 비용과 시간을 줄인다.
   - PDF는 20MB 이하면 그대로 보내고, 더 크면 쪽마다 그림으로 바꿔서 보낸다.
   ========================================================= */
(function () {
  const KEY_STORE = "study-manual-api-key";
  const SDK_URL = "https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.17.0/+esm";
  const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PDFJS_WORKER_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const MODEL = "claude-opus-5-5";
  const MAX_PDF_BYTES = 20 * 1024 * 1024; // API 한 번에 보낼 수 있는 크기(32MB)를 넘지 않게
  const MAX_IMAGES = 60;
  const MAX_SIDE = 1568;

  // ---------- API 키 (이 기기에만 저장) ----------
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ""; } catch (e) { return ""; } }
  function setKey(k) { try { localStorage.setItem(KEY_STORE, k.trim()); return true; } catch (e) { return false; } }
  function clearKey() { try { localStorage.removeItem(KEY_STORE); } catch (e) {} }
  function hasKey() { return /^sk-ant-/.test(getKey()); }

  // ---------- 파일 → base64 ----------
  function readDataURL(blob) {
    return new Promise((ok, fail) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => fail(new Error("파일을 읽을 수 없어요"));
      r.readAsDataURL(blob);
    });
  }
  const b64 = (dataUrl) => dataUrl.slice(dataUrl.indexOf(",") + 1);

  // 사진을 작게 줄여서 JPEG로
  function imageToJpeg(file) {
    return new Promise((ok, fail) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(b64(c.toDataURL("image/jpeg", 0.85)));
      };
      img.onerror = () => { URL.revokeObjectURL(url); fail(new Error(file.name + " 사진을 열 수 없어요")); };
      img.src = url;
    });
  }

  // 큰 PDF는 쪽마다 그림으로 (pdf.js는 필요할 때만 불러온다)
  let pdfjsReady = null;
  function loadPdfjs() {
    if (pdfjsReady) return pdfjsReady;
    pdfjsReady = new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = PDFJS_URL;
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; ok(window.pdfjsLib); };
      s.onerror = () => { pdfjsReady = null; fail(new Error("PDF 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요")); };
      document.head.appendChild(s);
    });
    return pdfjsReady;
  }
  async function pdfToImages(file, onStep) {
    const pdfjsLib = await loadPdfjs();
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const out = [];
    const n = Math.min(pdf.numPages, MAX_IMAGES);
    for (let i = 1; i <= n; i++) {
      if (onStep) onStep(file.name + " " + i + "/" + n + "쪽 준비 중");
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
      const c = document.createElement("canvas");
      c.width = Math.round(viewport.width); c.height = Math.round(viewport.height);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport }).promise;
      out.push(b64(c.toDataURL("image/jpeg", 0.8)));
    }
    return { images: out, skipped: pdf.numPages - n };
  }

  const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  const isImage = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name);

  // 파일들 → Claude에게 보낼 내용 블록
  async function buildContent(files, onStep) {
    const content = [];
    let images = 0;
    for (const f of files) {
      content.push({ type: "text", text: "파일: " + f.name });
      if (isPdf(f)) {
        if (f.size <= MAX_PDF_BYTES) {
          if (onStep) onStep(f.name + " 읽는 중");
          content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(await readDataURL(f)) } });
        } else {
          const r = await pdfToImages(f, onStep);
          r.images.forEach(data => { if (images < MAX_IMAGES) { content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } }); images++; } });
          if (r.skipped > 0) content.push({ type: "text", text: "(뒤쪽 " + r.skipped + "쪽은 너무 많아서 빠졌어요)" });
        }
      } else if (isImage(f)) {
        if (images >= MAX_IMAGES) continue;
        if (onStep) onStep(f.name + " 줄이는 중");
        content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await imageToJpeg(f) } });
        images++;
      } else {
        throw new Error(f.name + " 은(는) 사진이나 PDF가 아니에요");
      }
    }
    return content;
  }

  // 오류를 알아듣기 쉬운 말로
  function friendly(err) {
    const status = err && err.status;
    const msg = String((err && err.message) || "");
    if (status === 401) return "API 키가 맞지 않아요. 설정에서 키를 다시 넣어 주세요.";
    if (status === 403) return "이 API 키로는 쓸 수 없어요. 키 권한을 확인해 주세요.";
    if (/credit balance|billing/i.test(msg)) return "크레딧(충전 금액)이 부족해요. Claude Console에서 충전해 주세요.";
    if (status === 413 || /too large|exceeds/i.test(msg)) return "파일이 너무 커요. 몇 쪽씩 나눠서 올려 주세요.";
    if (status === 429) return "요청이 너무 많아요. 1분쯤 뒤에 다시 해 주세요.";
    if (status === 529 || status >= 500) return "Claude 서버가 바빠요. 잠시 뒤에 다시 해 주세요.";
    if (!status && /fetch|network|load/i.test(msg)) return "인터넷 연결을 확인해 주세요.";
    return msg || "알 수 없는 문제가 생겼어요.";
  }

  // 사진·PDF → 정리된 글 (공부 매뉴얼 붙여넣기 모양)
  async function organize(files, promptText, onStep) {
    if (!hasKey()) throw new Error("설정에서 API 키를 먼저 넣어 주세요.");
    try {
      const content = await buildContent(files, onStep);
      content.push({ type: "text", text: promptText });
      if (onStep) onStep("Claude가 꿀팁을 정리하는 중… (보통 30초~2분)");
      const { default: Anthropic } = await import(SDK_URL);
      const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        messages: [{ role: "user", content }]
      });
      let chars = 0;
      stream.on("text", (t) => { chars += t.length; if (onStep) onStep("Claude가 쓰는 중… " + chars + "자"); });
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal") throw new Error("Claude가 이 파일은 정리할 수 없다고 했어요. 다른 파일로 해 보세요.");
      const text = msg.content.filter(b => b.type === "text").map(b => b.text).join("\n").trim();
      if (!text) throw new Error("정리된 내용이 비어 있어요. 다시 해 보세요.");
      return { text, cutOff: msg.stop_reason === "max_tokens" };
    } catch (err) {
      throw new Error(friendly(err));
    }
  }

  window.AI = { getKey, setKey, clearKey, hasKey, organize, isPdf, isImage, MODEL, _pdfToImages: pdfToImages };
})();
