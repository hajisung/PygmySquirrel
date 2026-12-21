// 기록을 이 브라우저(localStorage)에 저장한다. 나중에 로그인 저장으로 바꿀 때는 이 파일만 고치면 된다.
{
  const KEY = 'na-hwakjangpan-v1', HOME = 'data/users/me';
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const subs = [];
  const parent = p => p.split('/').slice(0, -1).join('/');
  const tell = () => { const all = read(); subs.forEach(([path, cb]) => cb({
    docs: Object.entries(all).filter(([k]) => parent(k) === path).map(([k, v]) => ({ id: k.split('/').pop(), data: () => v }))
  })); };
  const write = all => { localStorage.setItem(KEY, JSON.stringify(all)); tell(); };
  const db = {
    collection: path => ({ onSnapshot(cb, err) { subs.push([path, cb]); setTimeout(() => { try { tell(); } catch (e) { err && err(e); } }, 0); } }),
    doc: path => ({
      async set(data) { const all = read(); all[path] = JSON.parse(JSON.stringify(data)); write(all); },
      async delete() { const all = read(); delete all[path]; write(all); }
    })
  };
  addEventListener('storage', e => { if (e.key === KEY) tell(); });
  navigator.storage?.persist?.().catch(() => {});
  // sample(Claude 분류, 다듬기)은 여기서는 없다. 앱은 null이면 단어 규칙으로만 분류한다.
  window.claude = { use: async name => name === 'db' ? db : name === 'user' ? { id: async () => 'me' } : null };
  window.Store = {
    dump: () => JSON.stringify({ app: KEY, docs: read() }, null, 1),
    load(text, types) {
      const f = JSON.parse(text); if (f.app !== KEY || !f.docs) throw Error('not a backup');
      const all = read(); let n = 0;
      for (const [k, v] of Object.entries(f.docs)) {
        if (!k.startsWith(HOME + '/') || !v || typeof v !== 'object') continue;
        if (parent(k) === HOME) { if (!types.includes(v.type) || typeof v.text !== 'string' || !Number.isFinite(v.at)) continue; n++; }
        all[k] = v;
      }
      write(all); return n;
    }
  };
}
