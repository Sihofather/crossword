// 2판: 보호구 착용 점검 (모바일 세로)
// 작업 카드를 읽고 → 필요한 보호구를 모두 골라 → 작업 투입 → 지침 근거와 함께 채점
window.StagePpe = {
  create(api) {
    const C = api.data.ppe;
    const W = api.W, H = api.H;
    const BAR = 752, COLS = 7;
    const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    // 작업 12종 중 5개 + 작업마다 상황 설명 3가지 중 1개 + 보호구 버튼 순서도 매판 섞기
    const tasks = shuffle(C.tasks).slice(0, C.tasksPerGame).map((t) => { const v = [t.desc, ...(t.alt || [])]; return { ...t, desc: v[Math.floor(Math.random() * v.length)] }; });
    const ITEMS = shuffle(C.items);
    const itemById = (id) => C.items.find((p) => p.id === id);
    const nameOf = (id) => itemById(id).name;

    let idx = 0, score = 0, perfect = 0, ended = false, busy = false, time = 0, pulse = 0;
    let picked = new Set();
    const mistakes = [], log = [];

    const bw = (W - 8) / COLS;
    const btnRect = (k) => ({ x: 4 + (k % COLS) * bw, y: BAR + 8 + Math.floor(k / COLS) * 98, w: bw - 4, h: 92 });
    const GO = { x: W / 2 - 170, y: 672, w: 340, h: 62 };
    const WX = W / 2, WY = 520;

    function wrap(ctx, text, maxW) {
      const out = []; let line = '';
      for (const ch of text) {
        if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; }
        else line += ch;
      }
      if (line) out.push(line);
      return out;
    }

    function judge() {
      const t = tasks[idx];
      const need = new Set(t.need);
      const missing = t.need.filter((id) => !picked.has(id));
      const extra = [...picked].filter((id) => !need.has(id) && !C.basic.includes(id));
      const got = C.perTask - missing.length * C.missPenalty - extra.length * C.extraPenalty;
      const pts = Math.max(0, got);
      score += pts; if (!missing.length && !extra.length) perfect++;
      log.push({ task: t.name, pts });
      const list = [];
      t.need.forEach((id) => list.push(`${picked.has(id) ? '✅' : '❌ 빠짐:'} ${nameOf(id)} — ${C.why[id]}`));
      extra.forEach((id) => list.push(`➖ 필요 없음: ${nameOf(id)} (-${C.extraPenalty})`));
      if (missing.length) mistakes.push(`[${t.team}] ${t.name}: ${missing.map(nameOf).join(', ')} 빠짐 → 필요한 보호구는 ${t.need.map(nameOf).join(', ')}. (${t.src})`);
      else if (extra.length) mistakes.push(`[${t.team}] ${t.name}: ${extra.map(nameOf).join(', ')}은(는) 필요 없어요. (${t.src})`);
      const title = !missing.length && !extra.length ? `✅ 완벽해요! +${pts}` : missing.length ? `⚠️ 보호구가 빠졌어요 +${pts}` : `🙂 착용은 OK, 불필요한 보호구 +${pts}`;
      busy = true;
      api.dialog(title, `근거: ${t.src}`, [{ label: idx + 1 < tasks.length ? '다음 작업' : '결과 보기', onClick: next }], list);
    }
    function next() {
      busy = false; idx++; picked = new Set();
      if (idx >= tasks.length) end();
    }
    function end() {
      if (ended) return; ended = true;
      api.finish({ score: Math.round(score), mistakes, summary: `완벽 ${perfect}/${tasks.length}건` });
    }

    return {
      update(dt) { time += dt; pulse = Math.max(0, pulse - dt); },
      draw(ctx) {
        Assets.drawBg(ctx, 'bg_ppe', W, H, 0.45);
        if (ended || idx >= tasks.length) return;
        const t = tasks[idx];
        // --- 작업 카드
        const cx = 16, cy = 72, cw = W - 32, ch = 300;
        ctx.fillStyle = 'rgba(250,248,242,.97)'; roundRect(ctx, cx, cy, cw, ch, 14); ctx.fill();
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = 'bold 14px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
        const tag = `${t.team} · ${t.place}`;
        const tw = ctx.measureText(tag).width + 20;
        ctx.fillStyle = '#BA2241'; roundRect(ctx, cx + 16, cy + 16, Math.min(tw, cw - 150), 28, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(tag, cx + 26, cy + 22);
        ctx.fillStyle = '#1D2329'; ctx.font = 'bold 24px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
        wrap(ctx, t.name, cw - 150).forEach((l, i) => ctx.fillText(l, cx + 18, cy + 58 + i * 30));
        Assets.draw(ctx, t.asset, cx + cw - 66, cy + 70, 104);
        ctx.font = '17px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; ctx.fillStyle = '#333';
        let y = cy + 134;
        t.desc.forEach((d) => { wrap(ctx, '• ' + d, cw - 36).forEach((l) => { ctx.fillText(l, cx + 18, y); y += 25; }); y += 4; });
        ctx.fillStyle = '#7A6A50'; ctx.font = 'bold 14px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
        ctx.fillText('작업복은 입고 있어요. 이 작업에 필요한 보호구를 모두 고르세요.', cx + 18, cy + ch - 28);
        // --- 작업자 + 고른 보호구
        Assets.draw(ctx, 'worker', WX, WY, 150);
        const ids = [...picked];
        ids.forEach((id, k) => {
          const n = Math.max(ids.length, 6);
          const ang = -Math.PI / 2 + (k - (Math.min(ids.length, n) - 1) / 2) * (2 * Math.PI / n);
          const px = WX + Math.cos(ang) * 175, py = WY + 5 + Math.sin(ang) * 105;
          ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.beginPath(); ctx.arc(px, py, 31, 0, Math.PI * 2); ctx.fill();
          Assets.draw(ctx, itemById(id).asset, px, py, 50);
        });
        label(ctx, ids.length ? `고른 보호구 ${ids.length}개` : '아래에서 보호구를 탭해 고르세요', WX, WY + 100, ids.length ? '#FFD166' : '#ddd', 16);
        // --- 작업 투입 버튼
        const on = ids.length > 0;
        ctx.fillStyle = on ? (pulse > 0 ? '#E0365C' : '#BA2241') : '#4A535C'; roundRect(ctx, GO.x, GO.y, GO.w, GO.h, 31); ctx.fill();
        label(ctx, '착용 완료 → 작업 투입', W / 2, GO.y + GO.h / 2, '#fff', 21);
        hud(ctx, W, '보호구 착용 점검', `작업 ${idx + 1} / ${tasks.length}`, `${score}점`);
        // --- 보호구 버튼
        ctx.fillStyle = '#1B2127'; ctx.fillRect(0, BAR, W, H - BAR);
        ITEMS.forEach((p, k) => {
          const r = btnRect(k); const sel = picked.has(p.id);
          ctx.fillStyle = sel ? '#BA2241' : '#2E3740'; roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
          if (sel) { ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.stroke(); }
          Assets.draw(ctx, p.asset, r.x + r.w / 2, r.y + 36, 50);
          if (sel) label(ctx, '✔', r.x + r.w - 12, r.y + 12, '#FFD166', 15);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          let fs = 12; ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`;
          while (fs > 8 && ctx.measureText(p.name).width > r.w - 4) { fs--; ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`; }
          ctx.fillText(p.name, r.x + r.w / 2, r.y + 78);
        });
      },
      onClick(x, y) {
        if (ended || busy || api.dialogOpen()) return;
        if (x >= GO.x && x <= GO.x + GO.w && y >= GO.y && y <= GO.y + GO.h) {
          if (!picked.size) { pulse = 0.3; return; }
          judge(); return;
        }
        if (y < BAR) return;
        ITEMS.forEach((p, k) => {
          const r = btnRect(k);
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { if (picked.has(p.id)) picked.delete(p.id); else picked.add(p.id); }
        });
      },
      _debug: { items: ITEMS.map((p) => p.id), get task() { return tasks[idx]; }, get idx() { return idx; }, tasks, set(ids) { picked = new Set(ids); }, judge, get score() { return score; } }
    };
  }
};
