// 그림 불러오기: assets/<이름>.png 가 있으면 그 그림을, 없으면 임시 도형(이모지)을 그립니다.
(() => {
  const FALLBACK = {
    // 소화기 슈팅
    bg_fire: { bg: '#3B4652' },
    fire_A: { e: '🔥', c: '#8B5A2B', t: 'A' }, fire_B: { e: '🔥', c: '#3D3D3D', t: 'B' },
    fire_C: { e: '🔥', c: '#5A6B7D', t: 'C' }, fire_K: { e: '🔥', c: '#B0B7BD', t: 'K' },
    ext_water: { e: '💧', c: '#2F80ED' }, ext_powder: { e: '🧯', c: '#D62828' },
    ext_co2: { e: '❄️', c: '#4F4F4F' }, ext_halon: { e: '🟡', c: '#E2B93B' }, ext_k: { e: '🍳', c: '#8E44AD' },
    // 보호구 착용 점검
    bg_ppe: { bg: '#46505A' }, worker: { e: '👷', c: '#2F6FD6' },
    ppe_helmet: { e: '⛑️', c: '#F2C94C' }, ppe_goggle: { e: '🥽', c: '#56CCF2' },
    ppe_earplug: { e: '🎧', c: '#F2994A' }, ppe_mask: { e: '😷', c: '#BDBDBD' },
    ppe_gasmask: { e: '🎭', c: '#4F4F4F' }, ppe_airline: { e: '🤿', c: '#2F80ED' },
    ppe_weld: { e: '🛡️', c: '#333333' }, ppe_chemglove: { e: '🧤', c: '#27AE60' },
    ppe_harness: { e: '🪢', c: '#EB5757' },
    hz_falling: { e: '🔩', c: '#828282' }, hz_grinder: { e: '💥', c: '#F2994A' },
    hz_noise: { e: '📢', c: '#F2994A' }, hz_dust: { e: '🌫️', c: '#A0896B' },
    hz_acid: { e: '☣️', c: '#27AE60' }, hz_o2: { e: '🫧', c: '#56CCF2' },
    hz_spark: { e: '✨', c: '#F2C94C' }, hz_valve: { e: '🧪', c: '#9B51E0' },
    hz_height: { e: '🪜', c: '#9B51E0' },
    // 작업허가 RPG
    bg_hot: { bg: '#5B6770' }, bg_confined: { bg: '#4E5D55' }, bg_height: { bg: '#5E6A80' },
    npc_watcher: { e: '🧑‍🏭', c: '#27AE60' },
    obj_permit: { e: '📋', c: '#FFFFFF' }, obj_gasmeter: { e: '📟', c: '#F2C94C' },
    obj_boxes: { e: '📦', c: '#C69C6D' }, obj_blanket: { e: '🟫', c: '#B0855B' },
    obj_blower: { e: '🌀', c: '#56CCF2' },
    obj_valve: { e: '🔴', c: '#D62828' }, obj_loto: { e: '🔒', c: '#F2994A' },
    obj_ladder: { e: '🪜', c: '#C69C6D' }, obj_scba: { e: '🤿', c: '#F2994A' },
    obj_rail: { e: '🚧', c: '#F2C94C' },
    obj_cone: { e: '🔺', c: '#F2994A' },
    // ---- 추가 그림 (GPT 그림 오기 전 임시) ----
    ext_sand: { e: '🏖️', c: '#C69C6D' }, fire_server: { e: '🔥', c: '#2F4F6F', t: 'C' }, fire_D: { e: '🔥', c: '#9E9E9E', t: 'D' },
    ppe_insulglove: { e: '🧤', c: '#F2C94C' }, ppe_heatglove: { e: '🧤', c: '#B0855B' }, ppe_shoes: { e: '🥾', c: '#5A4632' },
    ppe_gown: { e: '🥼', c: '#27AE60' }, ppe_cleanguard: { e: '🥼', c: '#FFFFFF' },
    hz_vehicle: { e: '🚚', c: '#2F80ED' }, hz_lathe: { e: '⚙️', c: '#828282' }, hz_impact: { e: '🔨', c: '#F2994A' },
    hz_baghouse: { e: '🏭', c: '#A0896B' }, hz_ammonia: { e: '☁️', c: '#56CCF2' }, hz_solvent: { e: '🛢️', c: '#9B51E0' },
    hz_manhole: { e: '🕳️', c: '#4F4F4F' }, hz_shock: { e: '⚡', c: '#F2C94C' }, hz_hot: { e: '♨️', c: '#EB5757' },
    hz_heavy: { e: '🏋️', c: '#828282' }, hz_drum: { e: '🛢️', c: '#2F80ED' }, hz_splash: { e: '💦', c: '#27AE60' },
    hz_opening: { e: '⚠️', c: '#F2994A' }, hz_powderbag: { e: '🛍️', c: '#E0E0E0' },
    bg_power: { bg: '#4A5560' }, bg_yard: { bg: '#5A6470' },
    obj_breaker: { e: '🔌', c: '#828282' }, obj_tester: { e: '🪛', c: '#F2C94C' }, obj_plan: { e: '📑', c: '#FFFFFF' },
    obj_crane: { e: '🏗️', c: '#F2C94C' }, obj_hook: { e: '🪝', c: '#828282' }, obj_sling: { e: '⛓️', c: '#F2994A' },
    npc_signal: { e: '🙋', c: '#27AE60' }, obj_pallet: { e: '🪵', c: '#C69C6D' }, obj_forklift: { e: '🚜', c: '#F2C94C' },
    obj_speedsign: { e: '🚸', c: '#EB5757' }, obj_key: { e: '🔑', c: '#F2C94C' }
  };
  const imgs = {};

  window.Assets = {
    names: Object.keys(FALLBACK),
    load() {
      return Promise.all(this.names.map((n) => new Promise((res) => {
        const im = new Image();
        im.onload = () => { imgs[n] = im; res(); };
        im.onerror = () => res(); // 파일이 없으면 임시 도형
        im.src = 'assets/' + n + '.png';
      })));
    },
    has(n) { return !!imgs[n]; },
    loaded() { return Object.keys(imgs); },
    // (cx, cy) 가운데 기준으로 size 크기 정사각형에 그림
    draw(ctx, n, cx, cy, size, opts = {}) {
      const im = imgs[n];
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      if (opts.flip) { ctx.translate(cx, cy); ctx.scale(-1, 1); ctx.translate(-cx, -cy); }
      if (im) {
        const r = Math.min(size / im.width, size / im.height);
        const w = im.width * r, h = im.height * r;
        ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
      } else {
        const f = FALLBACK[n] || { e: '?', c: '#999' };
        ctx.fillStyle = f.c + '33';
        ctx.strokeStyle = f.c;
        ctx.lineWidth = 3;
        roundRect(ctx, cx - size / 2, cy - size / 2, size, size, size * 0.18);
        ctx.fill(); ctx.stroke();
        ctx.font = `${Math.round(size * 0.6)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000';
        ctx.fillText(f.e || '?', cx, cy + size * 0.04);
        if (f.t) {
          ctx.font = `bold ${Math.round(size * 0.26)}px sans-serif`;
          ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
          ctx.strokeText(f.t, cx + size * 0.32, cy + size * 0.32);
          ctx.fillText(f.t, cx + size * 0.32, cy + size * 0.32);
        }
      }
      ctx.restore();
    },
    // 배경: 그림이 있으면 꽉 채우고, 없으면 단색 + 바닥 격자
    drawBg(ctx, n, w, h, dim = 0) {
      const im = imgs[n];
      if (im) {
        const r = Math.max(w / im.width, h / im.height);
        ctx.drawImage(im, (w - im.width * r) / 2, (h - im.height * r) / 2, im.width * r, im.height * r);
        if (dim) { ctx.fillStyle = `rgba(10,15,20,${dim})`; ctx.fillRect(0, 0, w, h); } // 그림 위 글씨·물건이 잘 보이게
        return;
      }
      ctx.fillStyle = (FALLBACK[n] && FALLBACK[n].bg) || '#444';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  window.roundRect = roundRect;
})();
