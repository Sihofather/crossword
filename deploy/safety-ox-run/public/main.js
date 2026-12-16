(() => {
  const D = window.GAME_DATA;
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = 540, H = 960;                       // 모바일 세로 기준 좌표
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const $ = (id) => document.getElementById(id);
  const show = (id) => { ['scr-start', 'scr-intro', 'scr-result'].forEach((s) => $(s).classList.toggle('hidden', s !== id)); };

  document.title = D.title; $('gameTitle').textContent = D.title;

  const STAGES = [
    { mod: window.StageFire, no: '1판', title: '소화기 슈팅', how: `
      <ul><li>불이 <b>하나씩</b> 나와요. 불이 나면 순서대로 해요.</li>
      <li>① <b>📢 페이징 방송</b>을 눌러 <b>"○○에서 화재 발생!"</b> — 화재가 난 장소를 골라 방송해요. (+3)</li>
      <li>② 화재 상황을 보고 <b>알맞은 소화기 버튼</b>을 누르면 바로 그 불에 뿌려요.</li>
      <li><b>가장 알맞은 소화기</b>면 +10 (3초 안이면 +2), 꺼지긴 해도 최선이 아니면 +4예요. 정밀기기·주방·금속 화재는 ABC 분말이 정답이 아니에요!</li>
      <li>방송 전에 소화기부터 누르거나, 장소를 틀리게 방송하면 -3. 위험한 소화기(전기·기름·금속에 물 등)는 -5, 효과 없는 소화기는 -3이에요.</li>
      <li>불 종류·장소·상황은 매판 랜덤이에요. 제한시간 ${D.fire.seconds}초</li></ul>` },
    { mod: window.StagePpe, no: '2판', title: '보호구 착용 점검', how: `
      <ul><li>작업 카드가 ${D.ppe.tasksPerGame}장 나와요. 작업 내용과 위험을 <b>잘 읽고</b> 이 작업에 필요한 보호구를 <b>모두</b> 탭해서 골라요.</li>
      <li>다 골랐으면 <b>착용 완료 → 작업 투입</b>. 회사 보호구 지침 [별표2] 기준으로 바로 채점하고 이유를 알려줘요.</li>
      <li>꼭 필요한 보호구가 빠지면 -${D.ppe.missPenalty}점, 필요 없는 보호구를 챙기면 -${D.ppe.extraPenalty}점이에요. (기본보호구 안전모·보안경·안전화는 감점 없음)</li>
      <li>작업은 ${D.ppe.tasks.length}가지 중에서 매판 랜덤이고, 같은 작업도 상황 설명이 바뀌어요. 보호구 버튼 순서도 매번 섞여요. 시간 제한은 없어요.</li></ul>` },
    { mod: window.StagePermit, no: '3판', title: '작업허가 RPG', how: `
      <ul><li>작업 ${D.permit.quests.length}종 중 <b>${D.permit.questsPerGame}개가 랜덤</b>으로 나와요.</li>
      <li>먼저 <b>📋 작업 요청서</b>를 읽고, 📝작업허가서를 회사 양식대로 써서 결재를 받아요.</li>
      <li>바닥을 탭하면 이동, 물건을 탭하면 조사해요. 현장 준비를 마친 뒤 🚩<b>작업 시작</b>!</li>
      <li>유해위험요인을 빠뜨리거나 안전조치를 잘못 고르면, 결재는 나도 작업 중에 <b>사고</b>가 나요.</li>
      <li>시간 제한은 없어요. 서두르지 말고 빠짐없이!</li></ul>` }
  ];

  // ---------- 상태 ----------
  let player = { name: '', dept: '' };
  let results = [];
  let stageIdx = 0;
  let cur = null;          // 진행 중인 판
  let startedAt = 0;       // 전체 플레이 시작 시각
  let last = 0;
  let speed = 1;           // 테스트용 배속

  // ---------- 입력 ----------
  function toCanvas(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  cv.addEventListener('pointerdown', (e) => { if (cur && cur.onClick) { const p = toCanvas(e); cur.onClick(p.x, p.y); } });
  cv.addEventListener('pointermove', (e) => { if (cur && cur.onMove) { const p = toCanvas(e); cur.onMove(p.x, p.y); } });
  const keys = {};
  window.addEventListener('keydown', (e) => {
    if (!cur || !$('scr-dialog').classList.contains('hidden')) return;
    if (!$('scr-form').classList.contains('hidden')) return;
    if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    keys[e.key] = true;
    if (cur.onKey) cur.onKey(e.key);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.key] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- 판 사이 공통 API ----------
  const api = {
    W, H, keys, data: D,
    get player() { return player; },
    finish(res) { results[stageIdx] = res; cur = null; stageIdx++; nextStage(); },
    dialog(title, text, buttons, list) {
      $('dlgTitle').textContent = title; $('dlgText').textContent = text || '';
      $('dlgList').innerHTML = (list || []).map((x) => `<li>${esc(x)}</li>`).join('');
      const box = $('dlgBtns'); box.innerHTML = '';
      buttons.forEach((b) => {
        const el = document.createElement('button');
        el.textContent = b.label; if (b.cancel) el.className = 'cancel';
        el.onclick = () => { $('scr-dialog').classList.add('hidden'); el.blur(); b.onClick && b.onClick(); };
        box.appendChild(el);
      });
      $('scr-dialog').classList.remove('hidden');
    },
    dialogOpen() { return !$('scr-dialog').classList.contains('hidden') || !$('scr-form').classList.contains('hidden'); },
    esc: (s) => esc(s)
  };

  // ---------- 흐름 ----------
  function nextStage() {
    if (stageIdx >= STAGES.length) return finishAll();
    const s = STAGES[stageIdx];
    $('introNo').textContent = `${s.no} / 3`;
    $('introTitle').textContent = s.title;
    $('introBody').innerHTML = s.how;
    show('scr-intro');
    drawIdle();
  }
  $('btnIntroGo').onclick = () => {
    $('btnIntroGo').blur();
    show(null);
    for (const k in keys) keys[k] = false;
    cur = STAGES[stageIdx].mod.create(api);
    cv.focus && cv.focus();
  };

  $('startForm').addEventListener('submit', (e) => {
    e.preventDefault();
    player.name = $('inName').value.trim();
    player.dept = $('inDept').value.trim();
    if (!player.name) return;
    try { localStorage.setItem('safetyGamePlayer', JSON.stringify(player)); } catch (er) {}
    results = []; stageIdx = 0; startedAt = performance.now();
    nextStage();
  });
  try {
    const p = JSON.parse(localStorage.getItem('safetyGamePlayer') || 'null');
    if (p) { $('inName').value = p.name || ''; $('inDept').value = p.dept || ''; }
  } catch (er) {}

  $('btnRankOnly').onclick = async () => {
    show('scr-result');
    $('resGrade').textContent = '🏆'; $('resTotal').textContent = '랭킹'; $('resMsg').textContent = '';
    $('resParts').innerHTML = ''; $('resNotes').innerHTML = '';
    $('resNotes').previousElementSibling.classList.add('hidden');
    $('btnAgain').textContent = '처음으로';
    await renderRanking(null);
  };
  $('btnAgain').onclick = () => { $('resNotes').previousElementSibling.classList.remove('hidden'); $('btnAgain').textContent = '다시 도전'; show('scr-start'); drawIdle(); };

  function gradeOf(total) { return D.grades.find((g) => total >= g.min); }
  function fmtTime(ms) { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function finishAll() {
    const ms = Math.round(performance.now() - startedAt);
    const scores = results.map((r) => Math.max(0, Math.min(100, Math.round(r.score))));
    const total = scores.reduce((a, b) => a + b, 0);
    const g = gradeOf(total);
    show('scr-result');
    $('resGrade').textContent = g.grade;
    $('resTotal').textContent = `${total}점 / 300`;
    $('resMsg').textContent = `${g.msg} (플레이 시간 ${fmtTime(ms)})`;
    $('resParts').innerHTML = STAGES.map((s, i) =>
      `<tr><td>${s.no} ${s.title}</td><td>${esc(results[i].summary || '')}</td><td>${scores[i]}점</td></tr>`).join('');
    const notes = [];
    results.forEach((r, i) => [...new Set(r.mistakes || [])].forEach((m) => notes.push(`<li><b>[${STAGES[i].title}]</b> ${esc(m)}</li>`)));
    $('resNotes').innerHTML = notes.length ? notes.join('') : '<li class="ok">✔ 틀린 것이 없어요. 완벽해요!</li>';
    drawIdle();
    const rec = { name: player.name, dept: player.dept, total, s1: scores[0], s2: scores[1], s3: scores[2], grade: g.grade, ms };
    $('rankState').textContent = '저장하는 중…';
    const saved = await window.Rank.submit(rec);
    await renderRanking(saved);
  }

  async function renderRanking(myId) {
    $('rankState').textContent = '불러오는 중…';
    const { list, mode, error } = await window.Rank.top(100);
    $('rankState').textContent = error ? `(랭킹 서버 연결 실패: ${error})` : mode === 'local' ? '(랭킹 서버 미설정 — 이 PC 기록만 보여요)' : '';
    $('rankBody').innerHTML = list.length ? list.map((r, i) =>
      `<tr class="${r.id === myId ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.dept || '')}</td><td>${r.total}</td><td>${esc(r.grade || '')}</td><td>${fmtTime(r.ms)}</td></tr>`).join('')
      : '<tr><td colspan="6">아직 기록이 없어요</td></tr>';
    const me = $('rankBody').querySelector('tr.me');
    const box = document.querySelector('.rankBox');
    if (me && box) box.scrollTop = Math.max(0, me.offsetTop - box.clientHeight / 2);
  }

  // ---------- 그리기 루프 ----------
  function drawIdle() {
    Assets.drawBg(ctx, 'bg_fire', W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  }
  function loop(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000) * speed;
    last = t;
    if (cur) {
      if (!api.dialogOpen()) cur.update(dt);
      if (cur) cur.draw(ctx);
    }
    requestAnimationFrame(loop);
  }

  Assets.load().then(() => { drawIdle(); requestAnimationFrame(loop); });
  window.Rank.init(window.FIREBASE_CONFIG);

  // 테스트용 훅
  window.__game = {
    get stage() { return cur; }, get results() { return results; }, get stageIdx() { return stageIdx; },
    setSpeed(s) { speed = s; }, api
  };
})();
