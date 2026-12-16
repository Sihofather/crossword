// 랭킹: Firebase(Firestore) 'patrol_scores' 컬렉션에 저장·조회
// Firebase에 연결이 안 되는 곳(미리보기 등)에서는 이 기기(브라우저)에만 저장합니다.
(() => {
  // safety-ox-run 프로젝트 설정 — 웹페이지에 원래 공개되는 값이에요. 쓰기 제한은 firestore.rules에서 해요.
  const CONFIG = {
    apiKey: 'AIzaSyCS2Xoygl3mIb2R5WBrd-i7EBcn1bmlqrg',
    authDomain: 'safety-ox-run.firebaseapp.com',
    projectId: 'safety-ox-run',
    storageBucket: 'safety-ox-run.firebasestorage.app',
    messagingSenderId: '243259983782',
    appId: '1:243259983782:web:cb450cd5f7c7e0ef01b167'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const COL = 'patrol_scores';
  const LOCAL = 'patrolScoresLocal';
  let fs = null, db = null, ready = null;

  function start() {
    if (ready) return ready;
    ready = (async () => {
      try {
        const app = await import(SDK + 'firebase-app.js');
        fs = await import(SDK + 'firebase-firestore.js');
        db = fs.getFirestore(app.initializeApp(CONFIG));
      } catch (e) { console.warn('Firebase 연결 실패', e); db = null; }
    })();
    return ready;
  }
  const localList = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch (e) { return []; } };

  // 한 사람(이름+부서) 최고 기록만 남기기 · 부서 점수 = 부서원 최고점 합계
  function summarize(rows) {
    const best = new Map();
    rows.forEach((r) => {
      const key = `${String(r.name).trim()}|${String(r.dept || '').trim()}`;
      const b = best.get(key);
      if (!b || r.score > b.score) best.set(key, r);
    });
    const people = [...best.values()].sort((a, b) => b.score - a.score);
    const depts = new Map();
    people.forEach((p) => {
      const d = String(p.dept || '').trim() || '(부서 없음)';
      const x = depts.get(d) || { dept: d, total: 0, n: 0 };
      x.total += Math.max(0, p.score); x.n++; depts.set(d, x);
    });
    return { people, depts: [...depts.values()].sort((a, b) => b.total - a.total) };
  }

  window.PatrolRank = {
    start,
    get online() { return !!db; },
    async save(rec) {
      await start();
      const data = {
        name: String(rec.name).slice(0, 12), dept: String(rec.dept || '').slice(0, 16),
        score: Math.round(rec.score), level: rec.level, scene: rec.scene,
        found: rec.found, total: rec.total, acc: rec.acc
      };
      if (db) {
        try { await fs.addDoc(fs.collection(db, COL), { ...data, createdAt: fs.serverTimestamp() }); return 'server'; }
        catch (e) { console.warn('랭킹 저장 실패', e); }
      }
      const list = localList(); list.push({ ...data, at: Date.now() });
      try { localStorage.setItem(LOCAL, JSON.stringify(list.slice(-300))); } catch (e) {}
      return 'local';
    },
    async load() {
      await start();
      if (db) {
        try {
          const snap = await fs.getDocs(fs.query(fs.collection(db, COL), fs.orderBy('score', 'desc'), fs.limit(500)));
          return { mode: 'server', ...summarize(snap.docs.map((d) => d.data())) };
        } catch (e) { console.warn('랭킹 조회 실패', e); }
      }
      return { mode: 'local', ...summarize(localList()) };
    }
  };
})();
