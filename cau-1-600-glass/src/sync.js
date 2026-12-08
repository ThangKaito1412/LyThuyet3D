/* Đồng bộ tiến độ với hệ thống của trung tâm.
   Chỉ bật khi app được máy chủ trung tâm phục vụ ở đường dẫn /ly-thuyet/ - bản GitHub Pages / offline không đổi gì. */
const ON = location.pathname.startsWith('/ly-thuyet/');
const KEY = 'gplx3d_tk';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
const write = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) { } };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* gộp tiến độ trên máy với tiến độ trên máy chủ: không mất câu đã làm ở bên nào */
function merge(a, b) {
  const o = { ans: {}, wrong: {}, saved: {}, hist: [], exams: {}, days: {}, rounds: {}, theory: {}, cleared: {}, last: a.last || b.last || 0, owner: a.owner || b.owner };
  /* cleared = các câu đã bấm "Làm lại": trạng thái sai có trước mốc đó không được sống lại */
  for (const src of [b, a]) for (const [k, v] of Object.entries(src.cleared || {})) o.cleared[k] = Math.max(o.cleared[k] || 0, v);
  for (const src of [b, a]) {
    for (const [k, v] of Object.entries(src.ans || {})) {
      if (!v.ok && o.cleared[k] && (v.t || 0) <= o.cleared[k]) continue;
      if (!o.ans[k] || (v.t || 0) > (o.ans[k].t || 0)) o.ans[k] = v;
    }
    for (const [k, v] of Object.entries(src.wrong || {})) {
      const moc = o.cleared[k] || 0;
      if (moc > ((src.cleared || {})[k] || 0) && !(((src.ans || {})[k]?.t || 0) > moc)) continue;
      o.wrong[k] = Math.max(o.wrong[k] || 0, v);
    }
    Object.assign(o.saved, src.saved || {});
    for (const [k, v] of Object.entries(src.exams || {})) if (!o.exams[k] || v.score >= o.exams[k].score) o.exams[k] = v;
    for (const [k, v] of Object.entries(src.days || {})) o.days[k] = Math.max(o.days[k] || 0, v);
    for (const [k, v] of Object.entries(src.rounds || {})) o.rounds[k] = Math.max(o.rounds[k] || 0, v);
    for (const h of src.hist || []) if (!o.hist.some(x => x.ts === h.ts)) o.hist.push(h);
    for (const [k, v] of Object.entries(src.theory || {})) { const c = o.theory[k] || {}; o.theory[k] = Object.assign({}, c, v, { quiz: Object.assign({}, c.quiz, v && v.quiz) }); }
  }
  o.hist.sort((x, y) => y.ts - x.ts); o.hist = o.hist.slice(0, 40);
  return o;
}
const EMPTY = () => ({ ans: {}, wrong: {}, saved: {}, hist: [], exams: {}, days: {}, rounds: {}, theory: {}, cleared: {}, last: 0 });

export function initSync({ db, persist, rerender, toast }) {
  let tk = ON ? read() : null, timer = 0, dirty = false, state = '';
  const call = async (path, opt = {}) => {
    const r = await fetch(path, { ...opt, headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk.token } : {}) } });
    if (r.status === 401 && tk) { tk = null; write(null); rerender(); }
    if (!r.ok) { let m = 'Không kết nối được máy chủ'; try { m = (await r.json()).loi || m; } catch (e) { } throw new Error(m); }
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const snapshot = () => { const { set, ...rest } = db(); return JSON.stringify({ ...rest, cls: set.cls, reg: set.reg }); };
  const apply = o => { const d = db(), set = d.set; for (const k of Object.keys(d)) delete d[k]; Object.assign(d, EMPTY(), o, { set }); delete d.cls; delete d.reg; };

  async function push(keepalive) {
    if (!tk || !dirty) return;
    dirty = false; clearTimeout(timer);
    try { await call('/api/hv/tien-do', { method: 'PUT', body: JSON.stringify({ data: snapshot() }), keepalive }); state = 'Đã đồng bộ'; }
    catch (e) { dirty = true; state = 'Chưa đồng bộ - sẽ thử lại'; }
  }
  async function pull() {
    if (!tk) return;
    try {
      const r = await call('/api/hv/tien-do');
      const server = r && r.data ? JSON.parse(r.data) : EMPTY();
      const local = db().owner && db().owner !== tk.ma ? EMPTY() : db(); /* máy dùng chung: không trộn bài của người khác */
      const o = merge(local, server); o.owner = tk.ma;
      if (!db().set.cls && server.cls) db().set.cls = server.cls;
      apply(o); persist(); dirty = true; await push(); rerender();
    } catch (e) { state = e.message; }
  }
  async function login(u, p) {
    const r = await call('/api/dang-nhap', { method: 'POST', body: JSON.stringify({ taiKhoan: u, matKhau: p }) });
    if (!r.toi.hocVienId) throw new Error('Đây không phải tài khoản học viên');
    tk = { token: r.token, ten: r.toi.ten, ma: r.toi.taiKhoan }; write(tk);
    await pull();
    toast('Xin chào ' + tk.ten);
  }
  async function changePass(cu, moi) {
    if (!tk) throw new Error('Chưa đăng nhập');
    const r = await call('/api/doi-mat-khau', { method: 'POST', body: JSON.stringify({ cu, moi }) });
    tk = { ...tk, token: r.token }; write(tk);
    toast('Đã đổi mật khẩu');
  }
  async function logout() {
    dirty = true; await push();
    if (dirty) { toast('Chưa gửi được tiến độ lên máy chủ, hãy thử lại khi có mạng'); return; }
    tk = null; write(null); apply(EMPTY()); persist(); rerender(); toast('Đã đăng xuất');
  }

  if (ON) {
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(true); });
    addEventListener('online', () => push());
    if (tk) setTimeout(pull, 600);
  }
  return {
    changed() { if (!tk) return; dirty = true; clearTimeout(timer); timer = setTimeout(push, 2500); },
    login, logout, changePass,
    tk: () => tk,
    /* thẻ tài khoản hiện ở mục Cá nhân (và Trang chủ khi chưa đăng nhập) */
    card() {
      if (!ON) return '';
      if (tk) {
        const chu = (String(tk.ten).trim().split(/\s+/).pop() || '?').charAt(0).toUpperCase();
        return `<div class="g hoso"><div class="hs-anh">${esc(chu)}</div><div class="sp"><b>${esc(tk.ten)}</b><small>Tài khoản ${esc(tk.ma)}</small><small class="hs-tt">${esc(state || 'Tiến độ được gửi về trung tâm')}</small></div></div>`;
      }
      return `<form class="g hoso dn" id="hvform" autocomplete="on"><div class="hs-dau"><b>Đăng nhập học viên</b><small>Dùng tài khoản trung tâm cấp để thầy theo dõi tiến độ</small></div>
        <label><span>Tên đăng nhập</span><input name="username" autocapitalize="none" spellcheck="false" autocomplete="username" required></label>
        <label><span>Mật khẩu</span><input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn pri" type="submit">Đăng nhập</button></form>`;
    }
  };
}
