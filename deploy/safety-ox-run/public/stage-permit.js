// 3판: 작업허가 RPG (모바일 세로) — 작업 요청서 → 작업허가서 작성 → 현장 준비 → 작업 시작
function josa(word, withB, withoutB) {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? withB : withoutB;
}

window.StagePermit = {
  create(api) {
    const P = api.data.permit;
    const G = P.formGuide;
    const W = api.W, H = api.H;
    const T = 60, OY = 64, COLS = 9, ROWS = 14;          // 지도: 9×14칸 (64~904px)
    const SPEED = 4.2;
    const START = { x: 4, y: 7 }, FLAG = { x: 7, y: 12 };
    const SLOTS = [[1, 1], [4, 1], [7, 1], [1, 4], [4, 4], [7, 4], [1, 9], [4, 10], [7, 9], [1, 12], [4, 12.5]];
    const BTN = { x: 12, y: 912, w: 200, h: 40 };          // '작업 요청서' 다시 보기
    const $ = (id) => document.getElementById(id);
    const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const catOf = (h) => h.name.split(' — ')[0];
    const subOf = (h) => h.name.split(' — ')[1] || h.name;

    // 이번 판에 할 작업 3개 (랜덤)
    const quests = shuffle(P.quests).slice(0, P.questsPerGame || 3).map(prepare);
    function shuffleWithAnswer(options, answer) {
      const idx = shuffle(options.map((_, i) => i));
      return { options: idx.map((i) => options[i]), answer: idx.indexOf(answer) };
    }
    // 보기 순서·물건 위치·가스 측정값을 판마다 섞은 사본
    function prepare(src) {
      const q = JSON.parse(JSON.stringify(src));
      q.form.place = shuffleWithAnswer(q.form.place.options, q.form.place.answer);
      q.form.content = shuffleWithAnswer(q.form.content.options, q.form.content.answer);
      q.form.hazards.forEach((h) => { const r = shuffleWithAnswer(h.measures, h.answer); h.measures = r.options; h.answer = r.answer; });
      const slots = shuffle(SLOTS);
      q.steps.forEach((s, i) => { s.x = slots[i][0]; s.y = slots[i][1]; });
      q.steps.forEach((s) => { if (s.gas) s.reading = pick(P.gasCases[s.gas]); });
      return q;
    }

    let qi = 0, q = null, pl = null, target = null, pending = null, state = null;
    let time = 0, accidentFx = 0, busy = false, finished = false, facing = 1;
    const questScores = [], mistakes = [];
    const note = (m) => { if (!mistakes.includes(m)) mistakes.push(m); };
    const permitNo = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-0${qi + 1}`; };

    function showBrief(first) {
      api.dialog(`📋 작업 요청서 — ${q.name}`, first ? `${q.goal}. 요청서를 잘 읽고, 필요한 허가와 준비를 직접 판단하세요.` : q.goal,
        [{ label: first ? '확인했어요' : '닫기' }], q.brief);
    }
    function startQuest() {
      q = quests[qi];
      pl = { ...START }; target = null; pending = null; busy = false;
      state = {
        steps: Object.fromEntries(q.steps.map((s) => [s.id, null])),
        permit: { approved: false, rejections: 0, risk: null, values: null, extraGear: 0, extraCats: 0 },
        gasShown: false
      };
      showBrief(true);
    }

    const tileC = (tx, ty) => ({ x: tx * T + T / 2, y: OY + ty * T + T / 2 });
    const things = () => [...q.steps.map((s) => ({ kind: 'step', s, x: s.x, y: s.y })), { kind: 'start', x: FLAG.x, y: FLAG.y }];
    const near = (o) => Math.hypot(pl.x - o.x, pl.y - o.y) <= 1.3;

    // ---------- 조사하기 ----------
    function interact(o) {
      if (o.kind === 'start') return askStart();
      const s = o.s, cur = state.steps[s.id];
      if (s.form) {
        if (state.permit.approved) return api.dialog('작업허가서', '이미 결재를 받았어요. 내용을 다시 볼까요?', [{ label: '허가서 보기', onClick: openForm }, { label: '닫기', cancel: true }]);
        if (cur === 'bad') return api.dialog('작업허가서', '허가 없이 진행하기로 했어요.', [{ label: '닫기', cancel: true }]);
        return api.dialog('작업허가서', '어떻게 할까요?', [
          { label: '📝 ' + s.good, onClick: openForm },
          { label: s.bad, onClick: () => { state.steps[s.id] = 'bad'; } },
          { label: '취소', cancel: true }]);
      }
      if (cur) return api.dialog(s.obj, cur === 'good' ? '이미 준비했어요.' : '이미 다르게 하기로 정했어요.', [{ label: '닫기', cancel: true }]);
      if (s.gas) return gasDialog(s);
      const opts = shuffle([{ label: s.good, onClick: () => { state.steps[s.id] = 'good'; } }, { label: s.bad, onClick: () => { state.steps[s.id] = 'bad'; } }]);
      api.dialog(s.obj, '어떻게 할까요?', [...opts, { label: '취소', cancel: true }]);
    }
    // 가스 측정: 판마다 다른 값 → 기준을 보고 판정
    function gasDialog(s) {
      const g = s.reading;
      state.gasShown = true;
      const good = g.ok ? '적합 — 작업을 시작하고, 2시간 간격·휴식 후 다시 측정한다' : '부적합 — 원인을 없애고(환기·차단) 다시 측정해 적합할 때 시작한다';
      const bads = g.ok ? ['적합 — 오늘은 더 측정하지 않아도 된다', '부적합 — 작업을 취소한다']
        : ['적합 — 이 정도면 괜찮으니 시작한다', '부적합이지만 방진마스크를 쓰고 시작한다'];
      const opts = shuffle([{ label: good, onClick: () => { state.steps[s.id] = 'good'; } },
        ...bads.map((b) => ({ label: b, onClick: () => { state.steps[s.id] = 'bad'; } }))]);
      api.dialog(`${s.obj} — 측정 결과`, '측정값을 보고 판정하세요.', [...opts, { label: '취소', cancel: true }],
        [`HC(VOC) ${g.HC} · 산소 ${g.O2} · 일산화탄소 ${g.CO} · 황화수소 ${g.H2S}`, ...P.gasRule.split('\n')]);
    }

    // ---------- 작업허가서 (회사 양식 칸 구성) ----------
    function openForm() {
      const f = q.form, v = state.permit.values || {}, ro = state.permit.approved;
      const dis = ro ? 'disabled' : '';
      const esc = api.esc;
      const guide = (t) => t ? `<div class="guide">${esc(t)}</div>` : '';
      const sel = (name, options, val) => `<select data-f="${name}" ${dis}><option value="">— 선택 —</option>${options.map((o, i) =>
        `<option value="${i}" ${String(val) === String(i) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      const checks = (name, options, vals) => `<div class="checks">${options.map((o) =>
        `<label><input type="checkbox" data-c="${name}" value="${esc(o)}" ${(vals || []).includes(o) ? 'checked' : ''} ${dis}><span>${esc(o)}</span></label>`).join('')}</div>`;
      const radios = (name, options, val) => `<div class="checks">${options.map((o, i) =>
        `<label><input type="radio" name="fm-${name}" data-r="${name}" value="${i}" ${String(val) === String(i) ? 'checked' : ''} ${dis}><span>${esc(o)}</span></label>`).join('')}</div>`;
      const row = (label, body, g) => `<tr><th>${label}</th><td>${body}${guide(g)}</td></tr>`;
      const gs = q.steps.find((s) => s.gas);
      const gasRow = gs ? (state.gasShown ? `1차 측정: HC ${gs.reading.HC} · O2 ${gs.reading.O2} · CO ${gs.reading.CO} · H2S ${gs.reading.H2S}` : '현장 가스측정기로 측정 후 기록')
        : '해당 없음';
      $('fmQuest').textContent = `허가번호 ${permitNo()}`;
      $('fmBody').innerHTML =
        `<div class="brief"><b>📋 작업 요청서 — ${esc(q.name)}</b><ul>${q.brief.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>` +
        `<table class="pt"><tbody>` +
        row(G.kind.label, radios('kind', G.kind.options, v.kind), G.kind.guide) +
        row('신청인', `<span class="fixed">부서 ${esc(api.player.dept || '-')} · 성명 ${esc(api.player.name)}</span>`) +
        row(G.period.label, sel('period', G.period.options, v.period), G.period.guide) +
        row(G.place.label, sel('place', f.place.options, v.place), G.place.guide) +
        row(G.content.label, sel('content', f.content.options, v.content), G.content.guide) +
        row(G.attach.label, checks('attach', G.attach.options, v.attach), G.attach.guide) +
        row(G.hazardGrid.label, checks('cat', G.hazardGrid.options, v.cats), G.hazardGrid.guide) +
        row(G.gear.label, checks('gear', G.gear.options, v.gear), G.gear.guide) +
        row(G.supp.label, checks('supp', G.supp.options, v.supp), G.supp.guide) +
        row('가스농도측정', `<span class="fixed">${esc(gasRow)}</span>`) +
        `</tbody></table>` +
        `<div class="pSub">${G.risk.label}</div>${guide(G.risk.guide)}<div id="raBox"></div>` +
        `<table class="sign"><tr><th>의뢰부서 팀장</th><th>안전관리자</th><th>공장장</th></tr>
          <tr><td>${ro ? '<span class="stamp">승인</span>' : ''}</td><td>${ro ? '<span class="stamp">승인</span>' : ''}</td><td>${ro ? '<span class="stamp">승인</span>' : ''}</td></tr></table>`;
      renderRA(v);
      $('fmBody').querySelectorAll('input[data-c="cat"]').forEach((cb) => cb.addEventListener('change', () => renderRA(readForm())));
      $('fmBody').addEventListener('change', () => $('fmReject').classList.add('hidden'));
      $('fmReject').classList.add('hidden');
      $('fmSubmit').classList.toggle('hidden', ro);
      $('scr-form').classList.remove('hidden');
      $('scr-form').querySelector('.card').scrollTop = 0;
    }
    // 체크한 유해위험요인의 잠재 위험요소만 위험성평가 표에 나타남
    function renderRA(v) {
      const f = q.form, ro = state.permit.approved, esc = api.esc;
      const cats = v.cats || [];
      const prev = v.risk || {};
      const rows = [];
      cats.forEach((c) => {
        const hs = f.hazards.map((h, i) => ({ h, i })).filter((x) => catOf(x.h) === c);
        if (!hs.length) { rows.push(`<tr class="raHead"><td class="cat">${esc(c)}</td><td class="none">이 작업 요청서에서 해당하는 잠재 위험요소를 찾지 못했어요.</td></tr>`); return; }
        // 휴대폰에서 안전조치 문장이 잘리지 않게: 위험요소 한 줄 + 선택칸 한 줄
        hs.forEach(({ h, i }) => rows.push(`<tr class="raHead"><td class="cat">${esc(c)}</td><td>${esc(subOf(h))}</td></tr>
          <tr class="raSel"><td colspan="2"><select data-m="${i}" ${ro ? 'disabled' : ''}><option value="">— 안전 조치 사항 선택 —</option>${h.measures.map((m, k) =>
          `<option value="${k}" ${String((prev[i] || {}).m) === String(k) ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></td></tr>`));
      });
      $('raBox').innerHTML = rows.length
        ? `<table class="pt ra"><thead><tr><th>유해위험요인</th><th>잠재 위험요소 → 안전 조치 사항</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
        : '<div class="none">위 유해위험요인을 체크하면 여기에 평가 항목이 나타나요.</div>';
    }
    function readForm() {
      const B = $('fmBody');
      const get = (n) => { const e = B.querySelector(`select[data-f="${n}"]`); return e && e.value !== '' ? Number(e.value) : null; };
      const checked = (n) => [...B.querySelectorAll(`input[data-c="${n}"]:checked`)].map((e) => e.value);
      const r = B.querySelector('input[data-r="kind"]:checked');
      const risk = {};
      B.querySelectorAll('select[data-m]').forEach((m) => { risk[m.dataset.m] = { m: m.value === '' ? null : Number(m.value) }; });
      return { kind: r ? Number(r.value) : null, supp: checked('supp'), attach: checked('attach'), cats: checked('cat'),
        period: get('period'), place: get('place'), content: get('content'), risk, gear: checked('gear') };
    }
    const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
    function closeForm() { $('scr-form').classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); }
    $('fmClose').onclick = () => { if (!state.permit.approved) state.permit.values = readForm(); closeForm(); };
    $('fmSubmit').onclick = () => {
      const v = readForm(); state.permit.values = v;
      const f = q.form, why = [];
      if (v.kind !== f.kind) why.push(`허가 구분: ${G.kind.guide}`);
      if (v.period !== G.period.answer) why.push(`작업허가기간: ${G.period.guide}`);
      if (v.place !== f.place.answer) why.push(`작업장소 및 설비: ${G.place.guide}`);
      if (v.content !== f.content.answer) why.push(`작업내용: ${G.content.guide}`);
      if (!sameSet(v.attach, f.attach)) why.push(`첨부서류: ${f.attach.length ? `이 작업은 '${f.attach.join(', ')}'${josa(f.attach[f.attach.length - 1], '을', '를')} 첨부해야 해요.` : '이 작업에 첨부할 서류는 없어요.'} ${G.attach.guide}`);
      const missGear = f.gear.filter((g) => !v.gear.includes(g));
      if (missGear.length) why.push(`안전장구: ${missGear.join(', ')} 빠짐. ${f.gearWhy}`);
      if (!sameSet(v.supp, f.supp)) why.push(`보충작업허가: ${f.supp.length ? `이 작업은 '${f.supp.join(', ')}' 보충작업이 필요해요.` : '이 작업에 해당하는 보충작업은 없어요.'} ${G.supp.guide}`);
      if (!v.cats.length) why.push('유해위험요인: 체크한 항목이 하나도 없어요.');
      else if (Object.values(v.risk).some((r) => r.m == null)) why.push('작업 위험성 평가: 모든 잠재 위험요소에 안전 조치 사항을 골라야 해요.');
      if (why.length) {
        state.permit.rejections++;
        why.forEach((w) => note(`${q.name} 작업허가서 반려 — ${w}`));
        $('fmReject').innerHTML = `<b>안전관리자가 반려했어요.</b> 고쳐서 다시 요청하세요.<ul>${why.map((w) => `<li>${api.esc(w)}</li>`).join('')}</ul>`;
        $('fmReject').classList.remove('hidden');
        $('fmReject').scrollIntoView({ block: 'nearest' });
        return;
      }
      // 결재는 양식만 확인 — 유해위험요인·위험성평가의 빈틈은 작업할 때 사고로 드러남
      const extraGear = v.gear.filter((g) => !f.gear.includes(g));
      if (extraGear.length) { state.permit.extraGear = extraGear.length; note(`${q.name} 작업허가서 — 필요 없는 안전장구(${extraGear.join(', ')})까지 체크했어요.`); }
      const relCats = [...new Set(f.hazards.map(catOf))];
      const extraCats = v.cats.filter((c) => !relCats.includes(c));
      if (extraCats.length) { state.permit.extraCats = extraCats.length; note(`${q.name} 유해위험요인 — 해당 없는 항목(${extraCats.join(', ')})까지 체크했어요. 작업 요청서의 조건에 맞는 위험만 골라요.`); }
      state.permit.approved = true;
      state.steps[q.steps.find((s) => s.form).id] = 'good';
      state.permit.risk = f.hazards.map((h, hi) => {
        const on = v.cats.includes(catOf(h));
        return { h, on, ok: on && v.risk[hi] && v.risk[hi].m === h.answer };
      });
      closeForm();
      api.dialog('결재 완료', '작업허가서가 결재됐어요. 위험성 평가에 적은 안전조치대로 현장을 준비하고 🚩작업 시작으로 가세요.', [{ label: '확인' }]);
    };

    // ---------- 작업 시작 / 판정 ----------
    function askStart() {
      const done = Object.values(state.steps).filter((v) => v).length;
      api.dialog('🚩 작업 시작', `준비한 항목 ${done}/${q.steps.length}. 지금 작업을 시작할까요?`, [
        { label: '작업을 시작한다', onClick: judge }, { label: '아직, 더 준비할게요', cancel: true }]);
    }
    function stepAccident(s) {
      if (s.gas) return s.reading.ok ? s.accident : s.reading.accident;
      return s.accident;
    }
    function stepTip(s) { return s.gas && !s.reading.ok ? `${s.reading.why} ${s.tip}` : s.tip; }
    function judge() {
      const failSteps = q.steps.filter((s) => state.steps[s.id] !== 'good');
      const risk = state.permit.risk || q.form.hazards.map((h) => ({ h, on: false, ok: false }));
      const failRisk = risk.filter((r) => !r.ok);
      const total = q.steps.length + risk.length;
      const good = total - failSteps.length - failRisk.length;
      let score = 100 * good / total - 5 * state.permit.rejections - 3 * (state.permit.extraGear || 0) - 3 * (state.permit.extraCats || 0);
      score = Math.max(0, Math.min(100, Math.round(score)));
      questScores.push(score);
      failSteps.forEach((s) => note(`${q.name} — ${stepTip(s)}`));
      failRisk.forEach((r) => note(`${q.name} 위험성평가 — ${r.h.tip}`));
      const lines = [
        ...failSteps.map((s) => `준비 빠짐: ${s.obj} — ${stepTip(s)}`),
        ...failRisk.map((r) => `위험성평가 ${r.on ? '안전조치 잘못' : '유해위험요인 누락'}: ${subOf(r.h)} — ${r.h.tip}`)
      ];
      const next = () => { qi++; if (qi < quests.length) startQuest(); else finish(); };
      if (!failSteps.length && !failRisk.length) {
        api.dialog('✅ 무사고 작업 완료!', `${q.name}${josa(q.name, '을', '를')} 안전하게 마쳤어요. (${score}점)`, [{ label: '다음으로', onClick: next }],
          (state.permit.extraCats || state.permit.extraGear) ? ['해당 없는 항목까지 체크해서 조금 감점됐어요.'] : []);
        return;
      }
      // 사고: 위험성평가에서 빠지거나 조치가 틀린 위험 → 그 위험이 사고로, 없으면 빠뜨린 현장 준비
      const missStep = failSteps.find((s) => !s.form);
      let accident;
      if (failRisk.length) {
        const r = failRisk[0];
        const why = !state.permit.approved ? '허가 없이 시작해 위험성 평가도 없었어요.'
          : r.on ? `위험성 평가에서 '${subOf(r.h)}' 안전조치가 잘못됐어요.` : `유해위험요인 '${catOf(r.h)}'${josa(catOf(r.h), '이', '가')} 빠져 '${subOf(r.h)}' 위험이 작업자에게 전달되지 않았어요.`;
        accident = `${why} ${r.h.accident}`;
      } else accident = missStep ? stepAccident(missStep) : P.noPermitStop;
      accidentFx = 1.4; busy = true;
      setTimeout(() => { busy = false; api.dialog('⚠️ 사고 발생!', `${accident} (${score}점)`, [{ label: '다음으로', onClick: next }], lines); }, 1400);
    }
    function finish() {
      finished = true;
      const avg = Math.round(questScores.reduce((a, b) => a + b, 0) / questScores.length);
      api.finish({ score: avg, mistakes, summary: quests.map((x, i) => `${x.name} ${questScores[i]}`).join(' · ') });
    }

    function clampPos() { pl.x = Math.max(0.2, Math.min(COLS - 1.2, pl.x)); pl.y = Math.max(0.2, Math.min(ROWS - 1.2, pl.y)); }

    startQuest();

    return {
      update(dt) {
        accidentFx = Math.max(0, accidentFx - dt);
        if (finished || busy) return;
        time += dt;
        const k = api.keys;
        const dx = (k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0);
        const dy = (k.ArrowDown || k.s ? 1 : 0) - (k.ArrowUp || k.w ? 1 : 0);
        if (dx || dy) { target = null; pending = null; const l = Math.hypot(dx, dy); pl.x += dx / l * SPEED * dt; pl.y += dy / l * SPEED * dt; if (dx) facing = dx; clampPos(); }
        else if (target) {
          const vx = target.x - pl.x, vy = target.y - pl.y, d = Math.hypot(vx, vy);
          const stopAt = pending ? 1.0 : 0.02;
          if (d <= stopAt + 0.01) { target = null; if (pending) { const o = pending; pending = null; interact(o); } }
          else { const st = Math.min(SPEED * dt, d - stopAt); pl.x += vx / d * st; pl.y += vy / d * st; if (Math.abs(vx) > 0.05) facing = Math.sign(vx); clampPos(); }
        }
      },
      draw(ctx) {
        Assets.drawBg(ctx, q.bg, W, H, 0.3);
        ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
        for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * T, OY); ctx.lineTo(x * T, OY + ROWS * T); ctx.stroke(); }
        for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, OY + y * T); ctx.lineTo(W, OY + y * T); ctx.stroke(); }
        for (const o of things()) {
          const c = tileC(o.x, o.y);
          const isNear = near(o);
          if (isNear) { ctx.fillStyle = 'rgba(255,209,102,.28)'; ctx.beginPath(); ctx.arc(c.x, c.y, 40, 0, Math.PI * 2); ctx.fill(); }
          if (o.kind === 'start') {
            label(ctx, '🚩', c.x, c.y - 4, '#fff', 38); label(ctx, '작업 시작', c.x, c.y + 36, '#FFD166', 14);
          } else {
            Assets.draw(ctx, o.s.asset, c.x, c.y - 4, 56);
            label(ctx, o.s.obj, c.x, c.y + 36, '#fff', 13);
            if (state.steps[o.s.id]) label(ctx, '✔', c.x + 26, c.y - 28, '#BFE6C9', 18);
          }
          if (isNear && !api.dialogOpen()) label(ctx, '탭해서 조사', c.x, c.y - 44, '#FFD166', 12);
        }
        const p = tileC(pl.x, pl.y);
        const moving = target || Object.values(api.keys).some(Boolean);
        Assets.draw(ctx, 'worker', p.x, p.y - 6 + (moving ? Math.sin(time * 14) * 2 : 0), 64, { flip: facing < 0 });
        const done = Object.values(state.steps).filter((v) => v).length;
        hud(ctx, W, `작업허가 RPG · ${qi + 1}/${quests.length} ${q.name}`, `준비 ${done}/${q.steps.length}`, state.permit.approved ? '허가서 ✔ 결재' : '허가서 미결재');
        // 아래: 작업 요청서 버튼 + 안내
        ctx.fillStyle = 'rgba(15,20,25,.85)'; ctx.fillRect(0, 904, W, H - 904);
        ctx.fillStyle = '#BA2241'; roundRect(ctx, BTN.x, BTN.y, BTN.w, BTN.h, 8); ctx.fill();
        label(ctx, '📋 작업 요청서 보기', BTN.x + BTN.w / 2, BTN.y + BTN.h / 2, '#fff', 15);
        label(ctx, '바닥을 탭하면 이동, 물건을 탭하면 조사', 380, 932, '#AAB4BE', 12);
        if (accidentFx > 0) {
          const a = Math.min(1, accidentFx);
          ctx.fillStyle = `rgba(200,0,0,${0.35 * a + 0.1 * Math.sin(accidentFx * 30)})`; ctx.fillRect(0, 0, W, H);
          label(ctx, '⚠️ 사고 발생!', W / 2, H / 2, '#fff', 44, a);
        }
      },
      onClick(x, y) {
        if (finished || busy) return;
        if (y >= 904) { if (x >= BTN.x && x <= BTN.x + BTN.w && y >= BTN.y && y <= BTN.y + BTN.h) showBrief(false); return; }
        if (y < OY) return;
        const tx = x / T - 0.5, ty = (y - OY) / T - 0.5;
        const hit = things().find((o) => Math.hypot(o.x - tx, o.y - ty) < 0.7);
        if (hit) { if (near(hit)) interact(hit); else { target = { x: hit.x, y: hit.y }; pending = hit; } }
        else { target = { x: Math.max(0.2, Math.min(COLS - 1.2, tx)), y: Math.max(0.2, Math.min(ROWS - 1.2, ty)) }; pending = null; }
      },
      onKey(k) {
        if (finished || busy) return;
        if (k === ' ' || k === 'Enter') {
          const cand = things().filter(near).sort((a, b) => Math.hypot(pl.x - a.x, pl.y - a.y) - Math.hypot(pl.x - b.x, pl.y - b.y));
          if (cand.length) interact(cand[0]);
        }
      },
      _debug: { get state() { return state; }, get q() { return q; }, get quests() { return quests; }, get pl() { return pl; }, interact, things, openForm, judge, get scores() { return questScores; }, catOf }
    };
  }
};
