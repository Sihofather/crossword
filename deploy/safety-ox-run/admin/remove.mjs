// remove.json 에 적힌 판 기록(patrol_scores)을 지우고, 그 사람의 최고 기록(patrol_best)과 부서 합계(patrol_dept)를 다시 계산해요.
// 판 기록의 점수가 적힌 값과 다르면 아무것도 지우지 않아요.
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ credential: applicationDefault(), projectId: 'safety-ox-run' });
const db = getFirestore();
const { reason, scores } = JSON.parse(readFileSync(new URL('./remove.json', import.meta.url)));
console.log('사유:', reason);
const norm = (t) => String(t || '').replace(/\s+/g, '');   // patrol/rank.js 와 같은 규칙 (문서 이름이 같아야 해요)
const enc = (t) => encodeURIComponent(norm(t)).replace(/\./g, '%2E').slice(0, 400);
const snaps = await Promise.all(scores.map((s) => db.doc(`patrol_scores/${s.id}`).get()));
const people = new Map();
for (const [i, sn] of snaps.entries()) {
  if (!sn.exists) { console.log('이미 없음:', scores[i].id); continue; }
  const v = sn.data();
  if (Number(v.score) !== Number(scores[i].score)) { console.log('점수가 달라 중단:', scores[i].id); process.exit(1); }
  people.set(`${norm(v.name)}\u0000${norm(v.dept)}`, { name: v.name, dept: v.dept });
}
for (const [i, sn] of snaps.entries()) if (sn.exists) { await sn.ref.delete(); console.log('판 기록 삭제:', scores[i].id); }
for (const { name, dept } of people.values()) {
  // 남은 판 기록으로 최고 기록 다시 계산
  const rest = (await db.collection('patrol_scores').where('name', '==', name).get()).docs.map((d) => d.data()).filter((d) => norm(d.dept) === norm(dept));
  const bRef = db.doc(`patrol_best/p_${enc(name)}_${enc(dept)}`), dRef = db.doc(`patrol_dept/d_${enc(dept || '(부서 없음)')}`);
  await db.runTransaction(async (tx) => {
    const b = await tx.get(bRef), d = await tx.get(dRef);
    const old = b.exists ? Number(b.data().score) : 0;
    const top = rest.sort((x, y) => y.score - x.score)[0];
    if (top) tx.set(bRef, { ...b.data(), score: top.score, level: top.level, scene: top.scene }); else if (b.exists) tx.delete(bRef);
    if (d.exists) {
      const n = Number(d.data().n) - (top || !b.exists ? 0 : 1), total = Number(d.data().total) - old + (top ? top.score : 0);
      if (n <= 0) tx.delete(dRef); else tx.update(dRef, { n, total });
    }
    console.log('최고 기록', old, '→', top ? top.score : '삭제', '/ 부서 합계 반영');
  });
}
