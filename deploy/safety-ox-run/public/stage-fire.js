// 1판: 소화기 슈팅 (모바일 세로)
// 불이 한 번에 하나씩 나와요. ① 📢 페이징 방송으로 화재 장소를 알리고 ② 소화기 버튼을 누르면 바로 그 불에 뿌려요.
window.StageFire = {
  create(api) {
    const C = api.data.fire;
    const W = api.W, H = api.H;
    const BAR = 744;
    const FX = W / 2, FY = 470;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const bag = [];
    C.fires.forEach((f) => { for (let i = 0; i < (f.weight || 1); i++) bag.push(f.id); });
    const typeOf = (id) => C.fires.find((f) => f.id === id);

    let time = 0, raw = 0, best = 0, okCount = 0, wrong = 0, shown = 0, paged = 0, ended = false;
    let cur = null, gap = 0.6, prevType = null, shake = 0, pageOpts = null;
    const fx = [], floats = [], mistakes = [];
    const BW = 132, BH = 92;
    const btnRect = (i) => ({ x: 8 + (i % 3) * (BW + 6), y: BAR + 10 + Math.floor(i / 3) * (BH + 8), w: BW, h: BH });
    const optRect = (k) => ({ x: 40, y: 300 + k * 96, w: W - 80, h: 80 });
    const pageRect = { x: 8 + 3 * (BW + 6), y: BAR + 10, w: W - 16 - 3 * (BW + 6), h: BH * 2 + 8 };

    function spawn() {
      let type; do { type = pick(bag); } while (type === prevType && Math.random() < 0.7);
      prevType = type;
      const ft = typeOf(type); const [place, text] = pick(ft.sit);
      cur = { type, place, text, born: time, step: 'page', pageTries: 0, tries: 0 };
      shown++;
    }
    function float(text, color) { floats.push({ x: FX, y: FY - 150, text, color, life: 1.3 }); }
    function note(tip) { if (!mistakes.includes(tip)) mistakes.push(tip); }
    function clear() { cur = null; gap = 0.7; pageOpts = null; }

    function use(i) {
      if (!cur || ended || pageOpts) return;
      if (cur.step === 'page') {
        raw -= 3; wrong++; shake = 0.3; note(C.pageTip);
        float('먼저 📢 페이징 방송! -3', '#FFD166'); return;
      }
      const ext = C.extinguishers[i]; const ft = typeOf(cur.type);
      fx.push({ ext: ext.id, life: 0.35 });
      cur.tries++;
      const quick = time - cur.extAt < 3 && cur.tries === 1;
      if (ft.best.includes(ext.id)) {
        const pts = cur.tries === 1 ? 10 + (quick ? 2 : 0) : 3; raw += pts; if (cur.tries === 1) best++;
        float(`딱 맞아요 +${pts}`, '#7CFC9A'); clear();
      } else if ((ft.ok || []).includes(ext.id)) {
        const pts = cur.tries === 1 ? 4 : 2; raw += pts; okCount++; note(ft.tip);
        float(`꺼졌지만 최선은 아님 +${pts}`, '#FFD166'); clear();
      } else if (ft.bad.includes(ext.id)) {
        raw -= 5; wrong++; shake = 0.4; note(ft.tip);
        float(ext.id === 'water' && (cur.type === 'C' || cur.type === 'S') ? '감전 위험! -5' : ext.id === 'water' && cur.type === 'D' ? '폭발 반응! -5' : ext.id === 'water' && cur.type === 'K' ? '기름이 튀어요! -5' : '불이 번져요! -5', '#FF6B6B');
      } else {
        raw -= 3; wrong++; note(ft.tip);
        float('효과 없음 -3', '#FFD166');
      }
    }
    function openPage() {
      if (!cur || ended || pageOpts) return;
      if (cur.step !== 'page') { float('방송은 이미 했어요. 소화기를 고르세요', '#FFD166'); return; }
      const others = C.places.filter((p) => p !== cur.place).sort(() => Math.random() - 0.5).slice(0, 2);
      pageOpts = [cur.place, ...others].sort(() => Math.random() - 0.5);
    }
    function choosePlace(k) {
      if (!pageOpts) return;
      const p = pageOpts[k]; cur.pageTries++;
      if (p === cur.place) {
        pageOpts = null; cur.step = 'ext'; cur.extAt = time;
        const pts = cur.pageTries === 1 ? 3 : 1; raw += pts; if (cur.pageTries === 1) paged++;
        float(`📢 "${p}에서 화재 발생!" +${pts}`, '#7CFC9A');
      } else {
        raw -= 3; wrong++; shake = 0.3; note(C.placeTip);
        float(`장소가 달라요! -3`, '#FF6B6B');
      }
    }
    function end() {
      if (ended) return; ended = true;
      const denom = shown * 15;
      const score = denom ? Math.max(0, Math.min(100, Math.round(raw / denom * 100))) : 0;
      api.finish({ score, mistakes, summary: `화재 ${shown} · 방송 ${paged} · 최적 ${best} · 차선 ${okCount} · 실수 ${wrong}` });
    }

    return {
      update(dt) {
        if (ended) return;
        time += dt; shake = Math.max(0, shake - dt);
        if (!cur) { gap -= dt; if (gap <= 0 && time < C.seconds - 1) spawn(); }
        fx.forEach((p) => { p.life -= dt; }); for (let i = fx.length - 1; i >= 0; i--) if (fx[i].life <= 0) fx.splice(i, 1);
        floats.forEach((p) => { p.life -= dt; p.y -= 30 * dt; }); for (let i = floats.length - 1; i >= 0; i--) if (floats[i].life <= 0) floats.splice(i, 1);
        if (time >= C.seconds) {
          if (cur && cur.step === 'page' && cur.pageTries === 0) shown--;   // 시간 끝에 막 나온 불은 계산에서 빼요
          end();
        }
      },
      draw(ctx) {
        Assets.drawBg(ctx, 'bg_fire', W, H, 0.35);
        if (cur) {
          const ft = typeOf(cur.type);
          const sx = shake > 0 ? Math.sin(time * 80) * 8 : 0;
          Assets.draw(ctx, ft.asset, FX + sx, FY + 20, 230 + Math.sin(time * 8) * 5);
          // 상황 카드
          const cx = 16, cy = 74, cw = W - 32, ch = 112;
          ctx.fillStyle = 'rgba(250,248,242,.97)'; roundRect(ctx, cx, cy, cw, ch, 14); ctx.fill();
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.font = 'bold 14px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
          const tag = `📍 ${cur.place}`;
          const tw = ctx.measureText(tag).width + 20;
          ctx.fillStyle = '#BA2241'; roundRect(ctx, cx + 16, cy + 14, tw, 28, 14); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText(tag, cx + 26, cy + 20);
          ctx.fillStyle = '#1D2329'; ctx.font = 'bold 19px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
          let line = '', yy = cy + 54;
          for (const chh of cur.text) { if (ctx.measureText(line + chh).width > cw - 36 && line) { ctx.fillText(line, cx + 18, yy); yy += 26; line = chh.trim() ? chh : ''; } else line += chh; }
          if (line) ctx.fillText(line, cx + 18, yy);
          label(ctx, cur.step === 'page' ? '① 📢 페이징 방송으로 화재 장소를 알리세요' : '② 알맞은 소화기를 누르세요', FX, BAR - 26, '#FFD166', 17);
          if (pageOpts) {
            ctx.fillStyle = 'rgba(10,15,20,.72)'; ctx.fillRect(0, 64, W, BAR - 64);
            label(ctx, '📢 어디에서 화재가 났다고 방송할까요?', W / 2, 250, '#fff', 20);
            pageOpts.forEach((p, k) => { const r = optRect(k); ctx.fillStyle = '#FAF8F2'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.fillStyle = '#1D2329'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 21px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; ctx.fillText(`"${p}에서 화재 발생!"`, r.x + r.w / 2, r.y + r.h / 2); });
          }
        }
        for (const p of fx) {
          const col = { water: '#6EC6FF', powder: '#F5F5F5', co2: '#E0F7FA', halon: '#FFF3B0', k: '#D1B3FF', sand: '#D9B27C' }[p.ext];
          ctx.strokeStyle = col; ctx.globalAlpha = Math.max(0, p.life / 0.35); ctx.lineWidth = 18; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(W / 2, BAR); ctx.lineTo(FX, FY); ctx.stroke(); ctx.globalAlpha = 1;
        }
        for (const p of floats) label(ctx, p.text, p.x, p.y, p.color, 20, Math.min(1, p.life * 2));
        hud(ctx, W, '소화기 슈팅', `점수 ${raw} · 화재 ${shown}건`, `${Math.max(0, Math.ceil(C.seconds - time))}초`);
        ctx.fillStyle = '#1B2127'; ctx.fillRect(0, BAR, W, H - BAR);
        C.extinguishers.forEach((e, i) => {
          const r = btnRect(i);
          ctx.fillStyle = '#2E3740'; roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
          Assets.draw(ctx, e.asset, r.x + 30, r.y + 38, 48);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          let fs = 18; ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`;
          while (fs > 11 && ctx.measureText(e.tag).width > r.w - 62) { fs--; ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`; }
          ctx.fillText(e.tag, r.x + 58, r.y + 38);
          ctx.fillStyle = '#C9D1D9'; ctx.textAlign = 'center';
          fs = 11; ctx.font = `${fs}px "Malgun Gothic", sans-serif`;
          while (fs > 8 && ctx.measureText(e.name).width > r.w - 8) { fs--; ctx.font = `${fs}px "Malgun Gothic", sans-serif`; }
          ctx.fillText(e.name, r.x + r.w / 2, r.y + 78);
        });
        const needPage = cur && cur.step === 'page';
        ctx.fillStyle = needPage ? (Math.sin(time * 8) > 0 ? '#E0365C' : '#BA2241') : '#3A434C';
        roundRect(ctx, pageRect.x, pageRect.y, pageRect.w, pageRect.h, 10); ctx.fill();
        label(ctx, '📢', pageRect.x + pageRect.w / 2, pageRect.y + pageRect.h / 2 - 22, '#fff', 30);
        label(ctx, '페이징', pageRect.x + pageRect.w / 2, pageRect.y + pageRect.h / 2 + 16, '#fff', 15);
        label(ctx, '방송', pageRect.x + pageRect.w / 2, pageRect.y + pageRect.h / 2 + 36, '#fff', 15);
      },
      onClick(x, y) {
        if (ended) return;
        if (pageOpts) { pageOpts.forEach((p, k) => { const r = optRect(k); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) choosePlace(k); }); return; }
        if (y < BAR) return;
        C.extinguishers.forEach((e, i) => { const r = btnRect(i); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) use(i); });
        if (x >= pageRect.x && x <= pageRect.x + pageRect.w && y >= pageRect.y && y <= pageRect.y + pageRect.h) openPage();
      },
      onKey(k) {
        const i = Number(k) - 1;
        if (i >= 0 && i < C.extinguishers.length) use(i);
        if (k === 'p' || k === 'P') openPage();
      },
      _debug: { get cur() { return cur; }, get time() { return time; }, get raw() { return raw; }, get pageOpts() { return pageOpts; }, use, openPage, choosePlace, end }
    };
  }
};

// ----- 공통 그리기 도우미 -----
function label(ctx, text, x, y, color = '#fff', size = 15, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `bold ${size}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}
// 상단 2줄 HUD (모바일 세로용)
function hud(ctx, W, title, mid, right) {
  ctx.fillStyle = 'rgba(15,20,25,.88)'; ctx.fillRect(0, 0, W, 60);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFD166'; ctx.font = 'bold 17px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(title, 14, 19);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  ctx.fillText(mid, 14, 44);
  ctx.textAlign = 'right'; ctx.font = 'bold 17px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; ctx.fillText(right, W - 14, 30);
}
