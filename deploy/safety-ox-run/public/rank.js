// 랭킹: Firebase(Firestore) 'scores' 컬렉션에 저장·조회.
// config.js 에 설정이 없으면 이 PC(브라우저)에만 저장합니다.
(() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const LOCAL_KEY = 'safetyGameScores';
  let fb = null;         // { db, fs }
  let initPromise = null;

  const sortRank = (a, b) => (b.total - a.total) || (a.ms - b.ms);
  const localList = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } };

  window.Rank = {
    init(config) {
      if (!config || !config.projectId) { initPromise = Promise.resolve(null); return; }
      initPromise = (async () => {
        try {
          const app = await import(SDK + 'firebase-app.js');
          const fs = await import(SDK + 'firebase-firestore.js');
          const a = app.initializeApp(config);
          fb = { db: fs.getFirestore(a), fs };
        } catch (e) { console.warn('Firebase 연결 실패', e); fb = { error: String(e.message || e) }; }
        return fb;
      })();
    },
    async submit(rec) {
      await initPromise;
      const data = {
        name: String(rec.name).slice(0, 12), dept: String(rec.dept || '').slice(0, 16),
        total: rec.total, s1: rec.s1, s2: rec.s2, s3: rec.s3, grade: rec.grade, ms: rec.ms
      };
      if (fb && fb.db) {
        try {
          const ref = await fb.fs.addDoc(fb.fs.collection(fb.db, 'scores'), { ...data, createdAt: fb.fs.serverTimestamp() });
          return ref.id;
        } catch (e) { console.warn('랭킹 저장 실패', e); fb.saveError = String(e.code || e.message || e); }
      }
      const list = localList();
      const id = 'L' + Date.now();
      list.push({ id, ...data, at: Date.now() });
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list.sort(sortRank).slice(0, 200))); } catch (e) {}
      return id;
    },
    async top(n) {
      await initPromise;
      if (fb && fb.db) {
        try {
          const { collection, query, orderBy, limit, getDocs } = fb.fs;
          const snap = await getDocs(query(collection(fb.db, 'scores'), orderBy('total', 'desc'), limit(n)));
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(sortRank);
          return { list, mode: 'server', error: fb.saveError ? `저장 실패(${fb.saveError}), 이 PC에만 저장됨` : null };
        } catch (e) {
          return { list: localList().sort(sortRank).slice(0, n), mode: 'local', error: String(e.code || e.message || e) };
        }
      }
      return { list: localList().sort(sortRank).slice(0, n), mode: 'local', error: fb && fb.error ? fb.error : null };
    }
  };
})();
