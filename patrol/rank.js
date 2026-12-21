// 랭킹 (Firebase Firestore, 프로젝트 safety-ox-run)
//  - patrol_scores : 판마다 기록 1건 (기록 보관용, 화면에서는 읽지 않음)
//  - patrol_best   : 사람(이름+부서)마다 최고점 1건  → 개인 랭킹
//  - patrol_dept   : 부서마다 합계 1건 (부서원 최고점 합계) → 부서 랭킹
// 화면은 patrol_best 상위 10건 + patrol_dept 만 읽어서 Firestore 읽기 횟수를 적게 유지해요.
// Firebase에 연결이 안 되는 곳(미리보기 등)에서는 이 기기(브라우저)에만 저장합니다.
(() => {
  // 웹페이지에 원래 공개되는 값이에요. 쓰기 제한은 firestore.rules에서 해요.
  const CONFIG = {
    apiKey: 'AIzaSyCS2Xoygl3mIb2R5WBrd-i7EBcn1bmlqrg',
    authDomain: 'safety-ox-run.firebaseapp.com',
    projectId: 'safety-ox-run',
    storageBucket: 'safety-ox-run.firebasestorage.app',
    messagingSenderId: '243259983782',
    appId: '1:243259983782:web:cb450cd5f7c7e0ef01b167'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const LOCAL = 'patrolScoresLocal';
  const NO_DEPT = '(부서 없음)';
  let fs = null, db = null, ready = null;

  function start() {
    if (ready) return ready;
    ready = (async () => {
      try {
        const app = await import(SDK + 'firebase-app.js');
        fs = await import(SDK + 'firebase-firestore.js');
        db = fs.getFirestore(app.initializeApp(CONFIG));
      } catch (e) { console.warn('Firebase 연결 실패', e); db = null; setTimeout(() => { ready = null; }, 15000); }   // 잠시 뒤 다시 시도
    })();
    return ready;
  }

  // 띄어쓰기 차이("안전환경팀" / "안전환경 팀")는 같은 사람·부서로 봐요
  const norm = (t) => String(t || '').replace(/\s+/g, '');
  const enc = (t) => encodeURIComponent(norm(t)).replace(/\./g, '%2E').slice(0, 400);
  const personId = (name, dept) => `p_${enc(name)}_${enc(dept)}`;
  const deptId = (dept) => `d_${enc(dept || NO_DEPT)}`;

  const localList = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch (e) { return []; } };
  function summarize(rows) {   // 이 기기 기록용
    const best = new Map();
    rows.forEach((r) => { const k = `${norm(r.name)}|${norm(r.dept)}`; const b = best.get(k); if (!b || r.score > b.score) best.set(k, r); });
    const people = [...best.values()].sort((a, b) => b.score - a.score);
    const depts = new Map();
    people.forEach((p) => { const d = String(p.dept || '').trim() || NO_DEPT, k = norm(d); const x = depts.get(k) || { dept: d, total: 0, n: 0 }; x.total += Math.max(0, p.score); x.n++; depts.set(k, x); });
    return { people, depts: [...depts.values()].sort((a, b) => b.total - a.total) };
  }

  const uniqName = (list, n) => { const seen = new Set(); return list.filter((p) => { const k = norm(p.name); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n); };

  window.PatrolRank = {
    start, norm,
    get online() { return !!db; },
    // 저장: 'server' | 'local'
    async save(rec) {
      await start();
      const name = String(rec.name).trim().slice(0, 12), dept = String(rec.dept || '').trim().slice(0, 16);
      const score = Math.max(-300, Math.min(400, Math.round(rec.score)));   // 규칙이 허용하는 범위
      if (db) {
        try {
          const { doc, collection, addDoc, runTransaction, serverTimestamp } = fs;
          await addDoc(collection(db, 'patrol_scores'), { name, dept, score, level: rec.level, scene: rec.scene, found: rec.found, total: rec.total, acc: rec.acc, createdAt: serverTimestamp() });
          const bRef = doc(db, 'patrol_best', personId(name, dept)), dRef = doc(db, 'patrol_dept', deptId(dept));
          await runTransaction(db, async (tx) => {
            const b = await tx.get(bRef), d = await tx.get(dRef);
            const old = b.exists() ? b.data().score : null;
            if (old !== null && score <= old) return;                        // 최고점이 아니면 그대로
            const add = Math.max(0, score) - Math.max(0, old ?? 0);
            if (old === null) tx.set(bRef, { name, dept, score, level: rec.level, scene: rec.scene, updatedAt: serverTimestamp() });
            else tx.update(bRef, { score, level: rec.level, scene: rec.scene, updatedAt: serverTimestamp() });
            if (!d.exists()) tx.set(dRef, { dept: dept || NO_DEPT, total: add, n: 1, updatedAt: serverTimestamp() });
            else tx.update(dRef, { total: d.data().total + add, n: d.data().n + (old === null ? 1 : 0), updatedAt: serverTimestamp() });
          });
          return 'server';
        } catch (e) { console.warn('랭킹 저장 실패', e); }
      }
      const list = localList(); list.push({ name, dept, score, at: Date.now() });
      try { localStorage.setItem(LOCAL, JSON.stringify(list.slice(-300))); } catch (e) {}
      return 'local';
    },
    // 불러오기: { mode, people(상위 10), depts, myRank }
    async load(me) {
      await start();
      if (db) {
        try {
          const { collection, query, orderBy, limit, getDocs, getDoc, doc, where, getCountFromServer } = fs;
          const [ps, ds] = await Promise.all([
            getDocs(query(collection(db, 'patrol_best'), orderBy('score', 'desc'), limit(20))),
            getDocs(query(collection(db, 'patrol_dept'), orderBy('total', 'desc'), limit(30)))
          ]);
          const out = { mode: 'server', people: uniqName(ps.docs.map((x) => x.data()), 10), depts: ds.docs.map((x) => x.data()), myRank: null, mine: null };
          if (me && me.name) {
            const m = await getDoc(doc(db, 'patrol_best', personId(me.name, me.dept)));
            if (m.exists()) {
              out.mine = m.data();
              const c = await getCountFromServer(query(collection(db, 'patrol_best'), where('score', '>', out.mine.score)));
              out.myRank = c.data().count + 1;
            }
          }
          return out;
        } catch (e) { console.warn('랭킹 조회 실패', e); }
      }
      const s = summarize(localList());
      const mi = me ? s.people.findIndex((p) => norm(p.name) === norm(me.name) && norm(p.dept) === norm(me.dept)) : -1;
      return { mode: 'local', people: uniqName(s.people, 10), depts: s.depts, myRank: mi >= 0 ? mi + 1 : null, mine: mi >= 0 ? s.people[mi] : null };
    },
    // 총 참여 횟수(판 수)와 참여자 수 — 개수만 세는 조회라 읽기 비용이 거의 없어요
    async counts() {
      await start();
      if (db) {
        try {
          const { collection, getCountFromServer } = fs;
          const [a, b] = await Promise.all([getCountFromServer(collection(db, 'patrol_scores')), getCountFromServer(collection(db, 'patrol_best'))]);
          return { mode: 'server', plays: a.data().count, players: b.data().count };
        } catch (e) { console.warn('참여 수 조회 실패', e); }
      }
      const l = localList(); return { mode: 'local', plays: l.length, players: summarize(l).people.length };
    },
    // TV용: 바뀐 것만 받아 오기 (읽기 횟수 절약)
    async watch(onData, opt = {}) {
      const nP = opt.people || 10, nD = opt.depts || 10;
      await start();
      if (!db) { const s = summarize(localList()); onData({ mode: 'local', people: uniqName(s.people, nP), depts: s.depts.slice(0, nD) }); return false; }
      const { collection, query, orderBy, limit, onSnapshot } = fs;
      const cur = { mode: 'server', people: [], depts: [] };
      onSnapshot(query(collection(db, 'patrol_best'), orderBy('score', 'desc'), limit(nP * 2)), (s) => { cur.mode = 'server'; cur.people = uniqName(s.docs.map((x) => x.data()), nP); onData(cur); }, (e) => { console.warn(e); cur.mode = 'error'; onData(cur); });
      onSnapshot(query(collection(db, 'patrol_dept'), orderBy('total', 'desc'), limit(nD)), (s) => { cur.mode = 'server'; cur.depts = s.docs.map((x) => x.data()); onData(cur); }, (e) => { console.warn(e); cur.mode = 'error'; onData(cur); });
      return true;
    }
  };
})();
