/* Hiệu ứng tương tác: kính nghiêng và bắt sáng theo chuột, chạm, vuốt chuyển màn hình, thẻ hiện dần khi cuộn. */

const HOT = '.g,.btn,.ib,.opt,.gc,.nv,.seg button,#tabs button,.chips button,.thmodes button,.thsub button,.tharr,.sb,.mid,.pill.cls';
const TILT = 'button.g,.tile,.hero,.clc,.sc,.li';
const EASE = 'cubic-bezier(.2,.85,.25,1)', SPRING = 'cubic-bezier(.3,1.5,.5,1)';

export function initFx({ motion, swipe }) {
  const canHover = matchMedia('(hover:hover) and (pointer:fine)');

  /* ===== chuột: vệt sáng + nghiêng 3D ===== */
  let hot = [], ev = null, queued = false;
  const clear = el => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); el.classList.remove('hv'); };
  function track() {
    queued = false; const now = [];
    for (let el = ev.target && ev.target.closest ? ev.target.closest(HOT) : null; el; el = el.parentElement && el.parentElement.closest(HOT)) now.push(el);
    hot.forEach(el => { if (!now.includes(el)) clear(el); });
    now.forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      if (motion() && el.matches(TILT)) {
        /* khung càng rộng thì nghiêng càng ít để chữ vẫn dễ đọc */
        const kx = Math.min(8, 1500 / r.width), ky = Math.min(8, 900 / r.height);
        el.style.setProperty('--ry', ((x - .5) * kx).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((.5 - y) * ky).toFixed(2) + 'deg');
      }
      el.classList.add('hv');
    });
    hot = now;
  }
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !canHover.matches) return;
    ev = e;
    if (!queued) { queued = true; requestAnimationFrame(track); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { hot.forEach(clear); hot = []; });

  /* ===== chạm/nhấn: chớp sáng trên kính ===== */
  document.addEventListener('pointerdown', e => {
    if (e.target.closest('#stage,#zoom')) return;
    const el = e.target.closest(HOT); if (!el || !motion()) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%'); el.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%');
    el.classList.remove('tap'); void el.offsetWidth; el.classList.add('tap'); setTimeout(() => el.classList.remove('tap'), 650);
  }, { passive: true });

  /* ===== thẻ hiện dần; không ẩn sẵn nên nếu trình duyệt không hỗ trợ thì nội dung vẫn hiện đủ ===== */
  let dir = 0, batch = 0, bt = 0;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    es.filter(x => x.isIntersecting).forEach(x => {
      io.unobserve(x.target); if (!motion()) return;
      clearTimeout(bt); bt = setTimeout(() => { batch = 0; dir = 0; }, 120);
      x.target.animate([
        { opacity: 0, translate: `${dir * 64}px ${dir ? 12 : 38}px`, scale: '.93', rotate: `${dir * 1.4}deg` },
        { opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' }
      ], { duration: 620, delay: Math.min(batch++, 12) * 38, easing: EASE, fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -12px 0px' }) : null;

  /* gọi sau khi đổi màn hình; d = 1 đi tới, -1 quay lại */
  function enter(host, d) {
    if (!io || !motion() || !canHover.matches) return;
    io.disconnect(); dir = d; batch = 0;
    host.querySelectorAll('.g,.ph,.sec,.rules,.gridq').forEach(el => {
      if (el.matches('.qbar,#stage') || el.parentElement.closest('.g,.ph,.sec')) return;
      io.observe(el);
    });
  }
  /* đổi câu hỏi: đồng bộ cả khung ảnh/3D (#stageHost) và khung câu hỏi (#qcol) */
  function question(d) {
    if (!motion()) return;
    const c = document.querySelector('#qcol>.qbox');
    const st = document.querySelector('#stage');
    const sh = document.querySelector('#stageHost');
    const stageTarget = sh && st && !st.classList.contains('max') ? sh : null;
    if (!canHover.matches) {
      const dx = (d || 0) * 56;
      if (c) c.animate([
        { opacity: 0, transform: `translate3d(${dx}px,0,0) scale(.98)` },
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      ], { duration: 260, easing: EASE });
      if (stageTarget && d) stageTarget.animate([
        { opacity: 0.25, transform: `translate3d(${dx}px,0,0) scale(.97)` },
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      ], { duration: 260, easing: EASE });
      return;
    }
    if (c) c.animate([
      { opacity: 0, transform: `perspective(1100px) translateX(${d * 86}px) rotateY(${d * -7}deg) scale(.96)` },
      { opacity: 1, transform: 'perspective(1100px) translateX(0px) rotateY(0deg) scale(1)' }
    ], { duration: 460, easing: EASE });
    if (stageTarget && d) stageTarget.animate([
      { opacity: 0.28, transform: `translate3d(${d * 76}px,0,0) scale(.965)` },
      { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
    ], { duration: 460, easing: EASE });
    document.querySelectorAll('#qcol .opt').forEach((o, i) => o.animate(
      [{ opacity: 0, translate: `${d * 32}px 12px` }, { opacity: 1, translate: '0px 0px' }], { duration: 390, delay: 70 + i * 48, easing: EASE, fill: 'backwards' }));
  }

  /* ===== vuốt ngang trên màn cảm ứng (đồng bộ khung 3D/ảnh đề và khung câu hỏi) ===== */
  let g = null, flying = false;
  const NO = '#stage:not(.im),.stT,.hs,.seg,.thmodes,.thmodes-bar,.thsub,.thsub-bar,.thtbl-sc,input,textarea,select,#drawer,#modal,#zoom,#tabs,.qbar,#rail';
  const swipeEls = s => (s && s.els && s.els.length ? s.els : (s && s.el ? [s.el] : [])).filter(Boolean);
  const place = (els, dx) => {
    const op = Math.max(0.68, 1 - Math.abs(dx) / (innerWidth * 1.45));
    els.forEach(el => {
      el.style.transform = `translate3d(${dx}px,0,0)`;
      el.style.opacity = op.toFixed(3);
    });
  };
  const reset = els => {
    els.forEach(el => { el.style.transform = el.style.transformOrigin = el.style.opacity = ''; });
  };
  function back() {
    const els = swipeEls(g.s);
    const snaps = els.map(el => ({ el, t: el.style.transform || 'translate3d(0,0,0)', o: el.style.opacity || '1' }));
    g = null; reset(els);
    snaps.forEach(({ el, t, o }) => {
      el.animate([{ transform: t, opacity: o }, { transform: 'translate3d(0,0,0)', opacity: 1 }], { duration: 240, easing: EASE });
    });
  }
  addEventListener('touchstart', e => {
    if (g && g.lock) { back(); return; }
    g = null; if (flying || e.touches.length !== 1 || !motion() || e.target.closest(NO)) return;
    const t = e.touches[0]; if (t.clientX < 22 || t.clientX > innerWidth - 22) return; /* chừa mép cho cử chỉ của hệ điều hành */
    g = { x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0, lock: false };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.lock) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const s = swipe(); const els = swipeEls(s); if (!s || !els.length) { g = null; return; }
      g.lock = true; g.s = s; g.els = els; g.x0 = t.clientX;
      els.forEach(el => { el.style.transformOrigin = `50% ${innerHeight / 2 - el.getBoundingClientRect().top}px`; });
    }
    if (e.cancelable) e.preventDefault();
    const m = t.clientX - g.x0, go = m < 0 ? g.s.next : g.s.prev;
    g.dx = go ? m : m * .22; /* hết câu/hết mục thì kéo nặng tay rồi bật lại */
    place(g.els, g.dx);
  }, { passive: false });
  addEventListener('touchcancel', () => { if (g && g.lock) back(); else g = null; });
  addEventListener('touchend', e => {
    if (!g) return;
    if (!g.lock) { g = null; return; }
    const { s, els, dx } = g, v = dx / Math.max(1, e.timeStamp - g.t), go = dx < 0 ? s.next : s.prev;
    if (!go || !(Math.abs(dx) > innerWidth * .22 || (Math.abs(v) > .42 && Math.abs(dx) > 34))) return back();
    const sign = Math.sign(dx);
    const snaps = els.map(el => ({ el, t: el.style.transform || 'translate3d(0,0,0)', o: el.style.opacity || '1' }));
    g = null; flying = true;
    const primary = els[els.length - 1];
    const done = () => { if (!flying) return; flying = false; reset(els); if (primary && primary.isConnected) go(); };
    const anims = snaps.map(({ el, t, o }) => el.animate(
      [{ transform: t, opacity: o }, { transform: `translate3d(${sign * innerWidth * 1.04}px,0,0)`, opacity: 0.2 }],
      { duration: 155, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }
    ));
    /* đưa nội dung về chỗ cũ TRƯỚC khi vẽ màn hình mới: màn mới đo vị trí nút để đặt giọt nước */
    const finishAll = () => { anims.forEach(a => { try { a.cancel(); } catch (err) {} }); done(); };
    if (anims[0]) anims[0].onfinish = finishAll;
    setTimeout(finishAll, 260);
  });

  /* ===== giọt nước lỏng (Liquid Glass Droplet) biến dạng như giọt nước thật khi trượt & phình tròn khi đáp ===== */
  const LIQ_SEL = '#tabs,#rail,.seg,.thmodes,.thsub,.stT .sg';
  const prevRects = new Map();
  const boundLiq = new WeakSet();
  const liqKey = el => el.id || el.dataset.lkey || el.className.replace(/\bliq-(?:ready|drag|cuon)\b/g, '').trim();
  const liqBtns = el => [...el.querySelectorAll(el.id === 'rail' ? 'button.nv' : ':scope > button')].filter(b => b.offsetWidth > 0 && b.offsetHeight > 0);
  const btnRect = b => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight });

  /* Tính hình dạng bo góc bất đối xứng kiểu giọt nước (đầu tròn mập, đuôi thon nhọn theo chiều chuyển động) */
  function dropRadius(isVert, dir, intensity, isTabs) {
    const rest = isTabs ? '24px' : '999px';
    const k = Math.min(1, Math.max(0, intensity));
    if (k < 0.04 || !dir) return rest;
    if (!isVert) {
      /* Ngang: đầu dẫn phình tròn (54%), đuôi kéo thon (22% / 74%) */
      const headH = Math.round(48 + k * 8);
      const tailH = Math.round(48 - k * 24);
      const headV = Math.round(50 + k * 6);
      const tailV = Math.round(50 + k * 24);
      return dir > 0
        ? `${tailH}% ${headH}% ${headH}% ${tailH}% / ${tailV}% ${headV}% ${headV}% ${tailV}%`
        : `${headH}% ${tailH}% ${tailH}% ${headH}% / ${headV}% ${tailV}% ${tailV}% ${headV}%`;
    }
    /* Dọc (#rail): đầu dẫn phình tròn, đuôi kéo thon về phía sau */
    const headX = Math.round(46 + k * 10);
    const tailX = Math.round(46 - k * 22);
    const headY = Math.round(50 + k * 6);
    const tailY = Math.round(50 + k * 24);
    return dir > 0
      ? `${tailX}% ${tailX}% ${headX}% ${headX}% / ${tailY}% ${tailY}% ${headY}% ${headY}%`
      : `${headX}% ${headX}% ${tailX}% ${tailX}% / ${headY}% ${headY}% ${tailY}% ${tailY}%`;
  }

  function ensureDrop(el) {
    let d = el.querySelector(':scope > .liq-drop');
    if (!d) {
      d = document.createElement('span');
      d.className = 'liq-drop';
      d.setAttribute('aria-hidden', 'true');
      el.insertBefore(d, el.firstChild);
    }
    return d;
  }

  function snapDrop(drop, r) {
    if (drop._an) { try { drop._an.cancel(); } catch (e) { } drop._an = null; }
    drop.style.width = r.w + 'px';
    drop.style.height = r.h + 'px';
    drop.style.borderRadius = '';
    drop.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
  }

  function animateDrop(drop, from, to, isVert) {
    snapDrop(drop, to);
    if (!from || !motion()) return;
    const dx = to.x - from.x, dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.5 && Math.abs(to.w - from.w) < 1.5 && Math.abs(to.h - from.h) < 1.5) return;
    const isTabs = drop.parentElement && drop.parentElement.id === 'tabs';
    const restR = isTabs ? '24px' : '999px';
    const dir = isVert ? Math.sign(dy) : Math.sign(dx);
    const sx0 = from.w / Math.max(1, to.w), sy0 = from.h / Math.max(1, to.h);
    const ox0 = from.x + (from.w - to.w) / 2, oy0 = from.y + (from.h - to.h) / 2;
    const p1x = ox0 + (to.x - ox0) * 0.24, p1y = oy0 + (to.y - oy0) * 0.24;
    const mx = ox0 + (to.x - ox0) * 0.56, my = oy0 + (to.y - oy0) * 0.56;
    const stretch = isVert
      ? Math.min(0.46, 0.16 + Math.abs(dy) / Math.max(to.h, 36) * 0.18)
      : Math.min(0.56, 0.20 + Math.abs(dx) / Math.max(to.w, 42) * 0.24);
    const launchX = isVert ? (1 / Math.sqrt(1 + stretch * 0.85)) : (1 + stretch * 0.85);
    const launchY = isVert ? (1 + stretch * 0.85) : (1 / Math.sqrt(1 + stretch * 0.85));
    const midX = isVert ? (1 / Math.sqrt(1 + stretch * 1.15)) : (1 + stretch);
    const midY = isVert ? (1 + stretch) : (1 / Math.sqrt(1 + stretch * 1.15));
    /* Khi tới tab mới: giọt nước thu đuôi rồi PHÌNH TRÒN nảy nhẹ (bloom) trước khi ổn định */
    const bloomX = isVert ? 1.095 : 0.915;
    const bloomY = isVert ? 0.905 : 1.145;
    const settleX = isVert ? 0.985 : 1.032;
    const settleY = isVert ? 1.028 : 0.974;
    const tearR1 = dropRadius(isVert, dir, 0.82, isTabs);
    const tearR2 = dropRadius(isVert, dir, 1.0, isTabs);
    const plumpR = isTabs ? '26px' : '999px';
    const dur = Math.min(540, Math.max(360, 320 + dist * 0.45));
    drop._an = drop.animate([
      { transform: `translate3d(${ox0.toFixed(1)}px,${oy0.toFixed(1)}px,0) scale(${sx0.toFixed(3)},${sy0.toFixed(3)})`, borderRadius: restR, offset: 0 },
      { transform: `translate3d(${p1x.toFixed(1)}px,${p1y.toFixed(1)}px,0) scale(${launchX.toFixed(3)},${launchY.toFixed(3)})`, borderRadius: tearR1, offset: 0.22 },
      { transform: `translate3d(${mx.toFixed(1)}px,${my.toFixed(1)}px,0) scale(${midX.toFixed(3)},${midY.toFixed(3)})`, borderRadius: tearR2, offset: 0.48 },
      { transform: `translate3d(${to.x.toFixed(1)}px,${to.y.toFixed(1)}px,0) scale(${bloomX},${bloomY})`, borderRadius: plumpR, offset: 0.74 },
      { transform: `translate3d(${to.x.toFixed(1)}px,${to.y.toFixed(1)}px,0) scale(${settleX},${settleY})`, borderRadius: restR, offset: 0.89 },
      { transform: `translate3d(${to.x.toFixed(1)}px,${to.y.toFixed(1)}px,0) scale(1,1)`, borderRadius: restR, offset: 1 }
    ], { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)' });
    drop._an.onfinish = () => { drop._an = null; drop.style.borderRadius = ''; };
    drop._an.oncancel = () => { drop._an = null; drop.style.borderRadius = ''; };
  }

  function bindLiquidDrag(el) {
    if (boundLiq.has(el)) return;
    boundLiq.add(el);
    const isVert = el.id === 'rail';
    const isTabs = el.id === 'tabs';
    const isScrollStrip = el.classList.contains('thmodes') || el.classList.contains('thsub');
    let st = null;

    const clearOver = () => el.querySelectorAll('.liq-over').forEach(b => b.classList.remove('liq-over'));

    const stepDrag = () => {
      if (!st || !st.dragging) return;
      st.raf = requestAnimationFrame(stepDrag);
      /* thanh dài hơn khung: kéo giọt tới mép thì thanh tự cuộn theo để chọn được mục đang khuất */
      if (!isVert && el.scrollWidth > el.clientWidth + 2) {
        const box = el.getBoundingClientRect(), buoc = st.cx > box.right - 36 ? 7 : st.cx < box.left + 36 ? -7 : 0;
        if (buoc) { el.style.scrollBehavior = 'auto'; el.scrollLeft += buoc; aim(); }
      }
      const { cur, targetPos, bestRect } = st;
      const follow = 0.30;
      const prevX = cur.x, prevY = cur.y;
      cur.w += (bestRect.w - cur.w) * 0.26;
      cur.h += (bestRect.h - cur.h) * 0.26;
      const first = st.btns[0], last = st.btns[st.btns.length - 1];
      let tx = isVert ? bestRect.x : targetPos - cur.w / 2;
      let ty = isVert ? targetPos - cur.h / 2 : bestRect.y;
      if (isVert) {
        const minY = first.offsetTop, maxY = last.offsetTop + last.offsetHeight - cur.h;
        if (ty < minY) ty = minY + (ty - minY) * 0.22;
        if (ty > maxY) ty = maxY + (ty - maxY) * 0.22;
      } else {
        const minX = first.offsetLeft, maxX = last.offsetLeft + last.offsetWidth - cur.w;
        if (tx < minX) tx = minX + (tx - minX) * 0.22;
        if (tx > maxX) tx = maxX + (tx - maxX) * 0.22;
      }
      cur.x += (tx - cur.x) * follow;
      cur.y += (ty - cur.y) * follow;
      const delta = isVert ? (cur.y - prevY) : (cur.x - prevX);
      st.svel = (st.svel || 0) * 0.65 + delta * 0.35;
      const speed = Math.abs(st.svel);
      const stretch = Math.min(0.42, speed * 0.036);
      const sx = isVert ? (1.06 / Math.sqrt(1 + stretch * 1.1)) : (1.08 + stretch);
      const sy = isVert ? (1.08 + stretch) : (1.06 / Math.sqrt(1 + stretch * 1.1));
      st.drop.style.width = cur.w.toFixed(1) + 'px';
      st.drop.style.height = cur.h.toFixed(1) + 'px';
      st.drop.style.borderRadius = dropRadius(isVert, Math.sign(st.svel), Math.min(1, speed / 8.5), isTabs);
      st.drop.style.transform = `translate3d(${cur.x.toFixed(1)}px,${cur.y.toFixed(1)}px,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    };

    const updatePointer = e => { st.cx = e.clientX; st.cy = e.clientY; aim(); };
    const aim = () => {
      const box = el.getBoundingClientRect();
      const pos = isVert ? (st.cy - box.top + el.scrollTop) : (st.cx - box.left + el.scrollLeft);
      st.targetPos = pos;
      let best = st.btns[0], bestD = Infinity;
      st.btns.forEach(b => {
        const c = isVert ? (b.offsetTop + b.offsetHeight / 2) : (b.offsetLeft + b.offsetWidth / 2);
        const d = Math.abs(pos - c);
        if (d < bestD) { bestD = d; best = b; }
      });
      if (best !== st.hoverBtn) {
        clearOver(); best.classList.add('liq-over'); st.hoverBtn = best;
      }
      st.bestRect = btnRect(best);
    };

    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const btn = e.target.closest(isVert ? 'button.nv' : 'button');
      if (!btn || !el.contains(btn)) return;
      /* thanh cuộn được: ngón đặt lên mục đang chọn thì kéo giọt, đặt chỗ khác thì cuộn thanh */
      if ((isScrollStrip || el.classList.contains('liq-cuon')) && !btn.classList.contains('on')) return;
      const btns = liqBtns(el);
      if (btns.length < 2) return;
      const onBtn = btns.find(b => b.classList.contains('on')) || btn;
      const drop = ensureDrop(el);
      const r0 = btnRect(onBtn);
      const box = el.getBoundingClientRect();
      const pos0 = isVert ? (e.clientY - box.top + el.scrollTop) : (e.clientX - box.left + el.scrollLeft);
      st = {
        pid: e.pointerId, x0: e.clientX, y0: e.clientY, svel: 0, raf: 0,
        dragging: false, held: false, drop, btns, startBtn: btn,
        onBtn, hoverBtn: onBtn, cur: { ...r0 }, bestRect: { ...r0 }, targetPos: pos0,
        holdTimer: setTimeout(() => {
          if (!st || st.dragging) return;
          st.held = true;
          if (st.drop._an) { try { st.drop._an.cancel(); } catch (err) { } st.drop._an = null; }
          el.classList.add('liq-drag');
          st.drop.classList.add('drag');
          const r = btnRect(st.startBtn);
          st.cur = { ...r }; st.bestRect = { ...r };
          st.drop.style.width = r.w + 'px';
          st.drop.style.height = r.h + 'px';
          st.drop.style.transform = `translate3d(${r.x}px,${r.y}px,0) scale(1.07,1.09)`;
          clearOver(); st.startBtn.classList.add('liq-over'); st.hoverBtn = st.startBtn;
        }, 120)
      };
    });

    el.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.pid) return;
      const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
      const primary = isVert ? dy : dx, cross = isVert ? dx : dy;
      if (!st.dragging) {
        if (!st.held && Math.abs(cross) > 12 && Math.abs(cross) > Math.abs(primary) * 1.25) {
          clearTimeout(st.holdTimer); st = null; return;
        }
        if (Math.abs(primary) < 6 && !st.held) return;
        st.dragging = true;
        clearTimeout(st.holdTimer);
        if (st.drop._an) { try { st.drop._an.cancel(); } catch (err) { } st.drop._an = null; }
        el.classList.add('liq-drag');
        st.drop.classList.add('drag');
        try { el.setPointerCapture(e.pointerId); } catch (err) { }
        updatePointer(e);
        if (!st.raf) st.raf = requestAnimationFrame(stepDrag);
      } else {
        updatePointer(e);
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    const finish = (e, cancel) => {
      if (!st || e.pointerId !== st.pid) return;
      clearTimeout(st.holdTimer);
      if (st.raf) cancelAnimationFrame(st.raf);
      const { dragging, held, drop, hoverBtn, onBtn, cur } = st;
      st = null;
      el.style.scrollBehavior = '';
      el.classList.remove('liq-drag');
      drop.classList.remove('drag');
      clearOver();
      try { if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) { }
      if (!dragging && !held) return;
      const key = liqKey(el);
      if (dragging) {
        el._liqSuppress = Date.now() + 260;
        const target = (!cancel && hoverBtn) ? hoverBtn : onBtn;
        prevRects.set(key, { ...cur });
        if (target && !target.classList.contains('on')) {
          el._liqBypass = true;
          try { target.click(); } finally { el._liqBypass = false; }
          /* Đảm bảo giọt nước luôn đáp mượt & phình tròn về nút đang chọn */
          requestAnimationFrame(() => {
            const curOn = liqBtns(el).find(b => b.classList.contains('on')) || onBtn;
            if (curOn && !drop._an) {
              const to = btnRect(curOn);
              animateDrop(drop, cur, to, isVert);
              prevRects.set(key, to);
            }
          });
        } else if (target) {
          const to = btnRect(target);
          animateDrop(drop, cur, to, isVert);
          prevRects.set(key, to);
        }
      } else if (held) {
        const to = btnRect(onBtn);
        animateDrop(drop, cur, to, isVert);
        prevRects.set(key, to);
      }
    };
    el.addEventListener('pointerup', e => finish(e, false));
    el.addEventListener('pointercancel', e => finish(e, true));
    el.addEventListener('click', e => {
      if (el._liqBypass) return;
      if (el._liqSuppress && Date.now() < el._liqSuppress) {
        el._liqSuppress = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function syncLiquid(root = document, animate = true) {
    const els = root && root.matches && root.matches(LIQ_SEL) ? [root] : [...(root || document).querySelectorAll(LIQ_SEL)];
    els.forEach(el => {
      bindLiquidDrag(el);
      const btns = liqBtns(el);
      const on = btns.find(b => b.classList.contains('on'));
      const drop = ensureDrop(el);
      if (!on) {
        drop.style.opacity = '0';
        el.classList.remove('liq-ready');
        return;
      }
      el.classList.add('liq-ready');
      drop.style.opacity = '1';
      if (el.classList.contains('seg')) el.classList.toggle('liq-cuon', el.scrollWidth > el.clientWidth + 2);
      const to = btnRect(on);
      const key = liqKey(el);
      const prev = animate ? prevRects.get(key) : null;
      animateDrop(drop, prev, to, el.id === 'rail');
      prevRects.set(key, to);
    });
  }
  addEventListener('resize', () => syncLiquid(document, false));

  return { enter, question, syncLiquid };
}
