(() => {
const $ = id => document.getElementById(id);
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const P = name => native ? (Cap.Plugins && Cap.Plugins[name]) || Cap.registerPlugin(name) : null;
const UPDATE_URL = 'https://km20020418.github.io/cleanpromo-web/update/version.json';
const VERSION = window.APP_VERSION || 0;

const CH = [
  {k:'instagram', n:'인스타그램', btn:'인스타에 올리기', how:'글이 복사돼요 → 인스타 고르고 → 문구 칸을 길게 눌러 붙여넣기. 인스타용 디자인 5장이 한 번에 넘어가요.'},
  {k:'blog', n:'네이버 블로그', btn:'블로그에 올리기', how:'사진이 순서대로 넘어가요(안 넘어가면 "갤러리에 저장" 후 블로그 앱에서 사진 추가). 글의 첫 줄은 제목, 나머지는 본문에 붙여넣고 [사진 1] 같은 표시 자리에 같은 번호 사진을 두세요. 사진 1을 대표이미지로 지정하세요.'},
  {k:'daangn', n:'당근', btn:'당근에 올리기', how:'당근은 공유로 사진이 안 넘어갈 수 있어요 → "갤러리에 저장" 후 당근 비즈프로필 소식 쓰기에서 사진 추가, 글은 붙여넣기'},
  {k:'place', n:'플레이스·카카오', btn:'플레이스·카카오에 올리기', how:'"갤러리에 저장" 후 스마트플레이스 소식 / 카카오채널 소식에서 사진 추가, 글은 붙여넣기'}
];
const LABEL = {cover:'인스타 1 표지', before:'인스타 2 청소 전', after:'인스타 3 청소 후', detail:'인스타 4 달라진 점', contact:'인스타 5 문의', blog:'블로그 대표', square:'당근·카카오', story:'스토리'};
const AI_URL = 'https://cleanpromo-ai.km20020418.workers.dev';
const MODELS = ['claude-sonnet-5-5', 'claude-sonnet-4-5', 'claude-haiku-4-5'];
const DEF = {logo1:'청소', logo2:'전문', bTel:'010-7532-4080', bSvc:'입주 · 사무실 · 매장 · 상가 · 학원',
  bPts:'깔끔하고 꼼꼼한 청소\n정기 관리 가능\n합리적인 비용', bBadge:'여성 안심 청소', bArea:'', bInsta:'', aiCode:'', key:''};

let texts = {}, cur = 'instagram', canv = {}, charImg = null, jobs = [];
const pairs = [{B:null, A:null, label:''}];
const imgs = pairs[0];
const MAXP = 3;

/* ---------- 저장소 ---------- */
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d }catch(e){ return d } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }
};
const SF = Object.keys(DEF);
function loadSettings(){ const s = Object.assign({}, DEF, store.get('settings2', {})); SF.forEach(f => $(f).value = s[f]); return s; }
function saveSettings(){ const o = {}; SF.forEach(f => o[f] = $(f).value.trim()); store.set('settings2', o); }
const val = id => $(id).value.trim();
const brand = () => ({logo:[val('logo1') || '청소', val('logo2') || '전문'], tel:val('bTel'), svc:val('bSvc'),
  points:val('bPts').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4), badge:val('bBadge'), area:val('bArea'), insta:val('bInsta')});
function toast(msg, ms = 2600){ const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, ms); }
function headerLogo(){ const b = brand(); $('hLogo').textContent = ''; $('hLogo').append(b.logo[0], document.createElement('br'), b.logo[1]); }

/* ---------- 설정 ---------- */
loadSettings(); headerLogo();
$('ver').textContent = `버전 ${VERSION}`;
$('openSet').onclick = () => { showUsage(); $('setSheet').hidden = false; };
$('closeSet').onclick = () => { saveSettings(); $('setSheet').hidden = true; headerLogo(); renderAll(); toast('저장했어요'); };

/* ---------- 사진 ---------- */
function loadImg(src){ return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }); }
loadImg(window.CHAR_IMG).then(im => charImg = im).catch(() => {});
function setImg(n, which, im){ pairs[n][which] = im; const el = $(`img${which}${n}`); if(el){ el.src = im.src; el.hidden = false; } const b = $(`bl${which}${n}`); if(b) b.hidden = false; }
async function pick(n, which, file){
  if(!file) return;
  try{ setImg(n, which, await loadImg(URL.createObjectURL(file))); }
  catch(e){ toast('사진을 열 수 없어요. 다른 사진을 골라 주세요.'); }
}
/* 폰 앱에서는 기본 사진 선택 창(앨범·카메라)을 쓴다 */
const hasCam = native && Cap.isPluginAvailable && Cap.isPluginAvailable('Camera');
async function camPick(n, which){
  try{
    const r = await P('Camera').getPhoto({source:'PROMPT', resultType:'dataUrl', quality:90, width:2048, correctOrientation:true,
      promptLabelHeader: which === 'B' ? '청소 전 사진' : '청소 후 사진', promptLabelPhoto:'앨범에서 고르기', promptLabelPicture:'지금 사진 찍기', promptLabelCancel:'취소'});
    setImg(n, which, await loadImg(r.dataUrl));
  }catch(e){ const m = String(e && e.message || e); if(!/cancel/i.test(m)) toast('사진을 불러오지 못했어요: ' + m); }
}
/* 공간(전·후 한 쌍)을 1~3개까지 */
function drawPairs(){
  const box = $('pairs'); box.innerHTML = '';
  pairs.forEach((p, n) => {
    const wrap = document.createElement('div'); wrap.className = 'pair';
    wrap.innerHTML = `<div class="ptop"><input type="text" id="lab${n}" placeholder="${n ? '공간 이름 (예: 주방)' : '공간 이름 (선택, 예: 욕실)'}">${n ? `<button class="ghost x" data-n="${n}">삭제</button>` : ''}</div>
      <div class="pics">${['B','A'].map(w => `<div class="drop ${w === 'A' ? 'after' : 'before'}"><span class="tag">${w === 'B' ? '청소 전' : '청소 후'}</span><div><b>${w === 'B' ? '청소 전' : '청소 후'}</b>눌러서 선택</div><img id="img${w}${n}" alt="" hidden><button class="blurbtn" id="bl${w}${n}" hidden>가리기</button><input type="file" accept="image/*" id="f${w}${n}" aria-label="${w === 'B' ? '청소 전' : '청소 후'} 사진 ${n+1}"></div>`).join('')}</div>`;
    box.append(wrap);
    $(`lab${n}`).value = p.label || '';
    $(`lab${n}`).addEventListener('input', e => { p.label = e.target.value.trim(); });
    ['B','A'].forEach(w => {
      if(p[w]){ const el = $(`img${w}${n}`); el.src = p[w].src; el.hidden = false; $(`bl${w}${n}`).hidden = false; }
      $(`bl${w}${n}`).addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openEditor(n, w); });
      const f = $(`f${w}${n}`);
      f.addEventListener('change', e => pick(n, w, e.target.files[0]));
      if(hasCam) f.addEventListener('click', e => { e.preventDefault(); camPick(n, w); });
    });
  });
  box.querySelectorAll('button.x').forEach(b => b.onclick = () => { pairs.splice(+b.dataset.n, 1); drawPairs(); });
  $('addPair').hidden = pairs.length >= MAXP;
}
$('addPair').onclick = () => { if(pairs.length < MAXP){ pairs.push({B:null, A:null, label:''}); drawPairs(); } };
drawPairs();
const fullPairs = () => pairs.filter(p => p.B && p.A);
/* 블로그용 사진 순서: 대표 → (공간마다) 청소 전·청소 후·전후 비교 → 달라진 점 → 문의 */
function blogLabels(){
  const fp = fullPairs(), L = ['대표 이미지'];
  fp.forEach((p, n) => { const nm = p.label || (fp.length > 1 ? `공간 ${n+1}` : ''), pre = nm ? nm + ' ' : ''; L.push(pre + '청소 전', pre + '청소 후', pre + '전·후 비교'); });
  return L.concat(['달라진 점', '문의 안내']);
}
function blogImages(){
  const d = data(), fp = fullPairs(), r = (kind, extra) => CleanTpl.render(kind, Object.assign({}, d, extra || {})).toDataURL('image/jpeg', .9);
  const out = [r('blog')];
  fp.forEach((p, n) => out.push(scaled(p.B, 2048, .9), scaled(p.A, 2048, .9), fp.length > 1 ? r('pair', {pairIdx:n}) : r('cover')));
  return out.concat([r('detail'), r('contact')]);
}

/* ---------- 개인정보 가리기 (모자이크 붓) ---------- */
const ED = {n:0, w:'B', src:null, pix:null, strokes:[], cur:null, size:0.06};
function openEditor(n, w){
  const im = pairs[n][w]; if(!im) return;
  const s = Math.min(1, 2048/Math.max(im.width, im.height)), W = Math.round(im.width*s), H = Math.round(im.height*s);
  const src = document.createElement('canvas'); src.width = W; src.height = H; src.getContext('2d').drawImage(im, 0, 0, W, H);
  const blk = Math.max(12, Math.round(Math.max(W, H)/45)), sm = document.createElement('canvas');
  sm.width = Math.ceil(W/blk); sm.height = Math.ceil(H/blk); sm.getContext('2d').drawImage(src, 0, 0, sm.width, sm.height);
  const pix = document.createElement('canvas'); pix.width = W; pix.height = H; const px = pix.getContext('2d'); px.imageSmoothingEnabled = false; px.drawImage(sm, 0, 0, W, H);
  Object.assign(ED, {n, w, src, pix, strokes:[], cur:null});
  const cv = $('edCv'); cv.width = W; cv.height = H; edDraw(); $('ed').hidden = false;
}
function edDraw(){
  const cv = $('edCv'), x = cv.getContext('2d');
  x.drawImage(ED.src, 0, 0);
  const all = ED.cur ? ED.strokes.concat([ED.cur]) : ED.strokes;
  if(!all.length) return;
  x.save(); x.beginPath();
  all.forEach(st => st.pts.forEach(([a, b]) => { x.moveTo(a + st.r, b); x.arc(a, b, st.r, 0, Math.PI*2); }));
  x.clip(); x.drawImage(ED.pix, 0, 0); x.restore();
}
(() => {
  const cv = $('edCv');
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  const add = p => { const q = ED.cur.pts, l = q[q.length-1]; if(l){ const d = Math.hypot(p[0]-l[0], p[1]-l[1]), step = ED.cur.r/2; for(let t = step; t < d; t += step) q.push([l[0] + (p[0]-l[0])*t/d, l[1] + (p[1]-l[1])*t/d]); } q.push(p); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ED.cur = {r: Math.max(cv.width, cv.height)*ED.size/2, pts:[]}; add(pt(e)); edDraw(); });
  cv.addEventListener('pointermove', e => { if(!ED.cur) return; add(pt(e)); edDraw(); });
  const end = () => { if(ED.cur){ ED.strokes.push(ED.cur); ED.cur = null; edDraw(); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  document.querySelectorAll('.ed .sz button').forEach(b => b.onclick = () => { ED.size = +b.dataset.s; document.querySelectorAll('.ed .sz button').forEach(o => o.classList.toggle('on', o === b)); });
  $('edUndo').onclick = () => { ED.strokes.pop(); edDraw(); };
  $('edCancel').onclick = () => { $('ed').hidden = true; };
  $('edDone').onclick = async () => {
    $('ed').hidden = true;
    if(!ED.strokes.length) return;
    setImg(ED.n, ED.w, await loadImg($('edCv').toDataURL('image/jpeg', .92)));
    renderAll(); toast('가렸어요');
  };
})();
function scaled(im, max, q = .85){ const s = Math.min(1, max/Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width*s); c.height = Math.round(im.height*s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }
const b64 = d => d.slice(d.indexOf(',')+1);

/* ---------- 디자인 ---------- */
function data(){
  const b = brand(), kind = $('kind').value, place = val('place');
  return Object.assign({}, b, {title: $('title').value.trim() || defTitle(), place, kind,
    sub: texts.sub || [place, kind].filter(Boolean).join(' · '), changes: Array.isArray(texts.changes) ? texts.changes : null, before: imgs.B, after: imgs.A, char: charImg, pairs: fullPairs()});
}
const defTitle = () => `${$('kind').value},\n새것처럼 깨끗하게`;
/* 공간 수에 따라 인스타 5장 구성: 1곳=표지·전·후·달라진 점·문의 / 2곳=표지·비교1·비교2·달라진 점·문의 / 3곳=표지·비교1~3·문의 */
function plan(){
  const n = fullPairs().length;
  const insta = n <= 1 ? ['cover','before','after','detail','contact'] : n === 2 ? ['cover','pair0','pair1','detail','contact'] : ['cover','pair0','pair1','pair2','contact'];
  const name = k => k[0] === 'p' && k.startsWith('pair') ? '비교 ' + (+k.slice(4) + 1) : ({cover:'표지', before:'청소 전', after:'청소 후', detail:'달라진 점', contact:'문의'})[k];
  return insta.map((k, i) => ({k, label:`인스타 ${i+1} ${name(k)}`, insta:true})).concat([{k:'blog', label:'블로그 대표'}, {k:'square', label:'당근·카카오'}, {k:'story', label:'스토리'}]);
}
async function renderAll(){
  if(!imgs.B || !imgs.A || $('res').hidden) return;
  await CleanTpl.ready();
  const d = data(), pl = plan(), sig = pl.map(j => j.k).join();
  if($('gal').dataset.sig !== sig){
    $('gal').innerHTML = pl.map(j => `<figure><canvas id="cv_${j.k}"></canvas>${j.label}</figure>`).join('');
    $('gal').dataset.sig = sig;
  }
  jobs = pl;
  pl.forEach(j => { const kind = j.k.startsWith('pair') ? 'pair' : j.k; canv[j.k] = CleanTpl.render(kind, Object.assign({}, d, {pairIdx: j.k.startsWith('pair') ? +j.k.slice(4) : 0}), $('cv_' + j.k)); });
}
let tmr; $('title').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(renderAll, 250); });
['kind','place'].forEach(id => $(id).addEventListener('change', renderAll));

/* ---------- 기본 문구 ---------- */
function fallback(){
  const b = brand(), k = $('kind').value, p = val('place') || b.area, m = [val('size'), val('hours') && val('hours') + ' 작업', val('memo')].filter(Boolean).join(', ');
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const open = pickOne([`${p ? p+' ' : ''}${k} 다녀왔어요 ✨`, `오늘은 ${p ? p+'에서 ' : ''}${k} 했어요 🧽`, `${p ? p+' ' : ''}${k} 현장, 전·후 비교해 보세요 👀`]);
  const tag = s => '#' + s.replace(/[\s·]/g, ''), tel = b.tel ? `☎ ${b.tel}` : '';
  const tags = [...new Set([p && tag(p.split(' ')[0]+k.replace(/\s/g,'')), b.area && tag(b.area.split(' ').pop()+'청소'), tag(k), tag(k.replace(/\s/g,'')+'업체'), '#청소전후', '#청소업체', '#청소전문', '#정기청소', '#사무실청소', '#입주청소'].filter(Boolean))].join(' ');
  return {
    title: defTitle(), sub: [p, k, m.split(/[,.\n]/)[0]].filter(Boolean).join(' · ').slice(0, 40),
    instagram: `${open}\n${m ? m+'\n' : ''}\n청소 전과 후, 사진으로 직접 비교해 보세요.\n${b.points.join(', ')}.\n${b.badge ? b.badge+', 편하게 맡겨 주세요.\n' : ''}\n${tel}\n문의는 DM 또는 전화 주세요!\n\n${tags}`,
    blog: (() => {
      const L = blogLabels(), ph = n => `[사진 ${n+1}: ${L[n]}]`, fp = fullPairs();
      const said = ['오랫동안 쌓인 묵은 때와 먼지가 많았던 현장이었어요.', '구석구석 꼼꼼하게 마무리했습니다.', '전·후를 나란히 놓고 보면 차이가 확실히 보이죠.'];
      let t = `${p ? '['+p+'] ' : ''}${k} 후기 | 청소 전·후 비교\n\n${ph(0)}\n\n안녕하세요, ${b.logo.join('')}입니다.\n오늘은 ${p ? p+'에서 ' : ''}진행한 ${k} 현장을 소개해 드릴게요.${m ? '\n' + m : ''}\n`;
      fp.forEach((q, n) => { const base = 1 + n*3; if(q.label) t += `\n■ ${q.label}\n`; [0,1,2].forEach(x => { t += `\n${ph(base + x)}\n${said[x]}\n`; }); });
      const nd = L.length - 2;
      t += `\n${ph(nd)}\n${b.points.map(x => '✔ '+x).join('\n')}\n\n${ph(nd+1)}\n${b.svc ? b.svc+' 모두 가능합니다.\n' : ''}정기적으로 청소가 필요한 사업장도 편하게 연락 주세요.\n${tel}`;
      return t;
    })(),
    daangn: `${p ? p+' ' : ''}이웃님들 안녕하세요! ${b.logo.join('')}입니다 😊\n오늘 ${k} 현장 전·후 사진 공유드려요.\n${m ? m+'\n' : ''}${b.badge ? b.badge+', ' : ''}동네에서 믿고 맡기실 수 있게 꼼꼼히 하겠습니다.\n${tel}`,
    place: `[${k} 현장 소식]${p ? ' '+p : ''}\n${m || '청소 전·후 사진으로 확인해 보세요.'}\n예약·견적 문의: ${b.tel || '전화 문의'}`
  };
}

/* ---------- AI 무료 사용량 (구글 기준: 미국 서부 자정 = 한국 오후 4~5시에 초기화) ---------- */
function ptNow(){
  const f = new Intl.DateTimeFormat('en-US', {timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});
  const o = {}; f.formatToParts(new Date()).forEach(p => o[p.type] = p.value);
  return {day:`${o.year}-${o.month}-${o.day}`, sec:(+o.hour)*3600 + (+o.minute)*60 + (+o.second)};
}
function resetAt(){ const n = ptNow(); return new Date(Date.now() + (86400 - n.sec)*1000); }
function fmtTime(d){
  const today = new Date().toDateString() === d.toDateString();
  return `${today ? '오늘' : '내일'} ${d.toLocaleTimeString('ko-KR', {hour:'numeric', minute:'2-digit'})}`;
}
function usage(){ const u = store.get('aiUse', {}), day = ptNow().day; return u.day === day ? u : {day, n:0, blocked:false, limit:u.limit || 0}; }
function bumpUsage(){ const u = usage(); u.n++; store.set('aiUse', u); showUsage(); }
function markBlocked(){ const u = usage(); u.blocked = true; u.limit = u.n; store.set('aiUse', u); showUsage(); }
function showUsage(){
  const u = usage(), el = $('aiUse'); if(!el) return;
  const lim = u.limit ? ` (지난번엔 하루 ${u.limit}회쯤에서 막혔어요)` : '';
  el.textContent = u.blocked
    ? `오늘 무료 사용량을 다 썼어요. ${fmtTime(resetAt())}부터 다시 쓸 수 있어요.`
    : `오늘 AI 사용 ${u.n}회${lim} · ${fmtTime(resetAt())}에 초기화돼요`;
}
showUsage();
$('aiShow').onclick = () => { const i = $('aiCode'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('aiShow').textContent = show ? '숨기기' : '보기'; };
$('aiTest').onclick = async () => {
  const code = val('aiCode'), st = $('aiTestSt');
  if(!code){ st.textContent = '먼저 연결 코드를 넣어 주세요.'; return; }
  st.textContent = '확인 중…';
  try{
    const r = await fetch(AI_URL, {method:'POST', headers:{'content-type':'application/json', 'x-app-token':code}, body:'{}'});
    st.textContent = r.status === 401 ? '❌ 코드가 맞지 않아요. 띄어쓰기·대소문자를 확인해 주세요.'
      : r.status === 400 ? '✅ 연결됐어요! 저장하고 닫기를 눌러 주세요.'
      : `서버 응답이 이상해요 (${r.status}). kimin님께 알려 주세요.`;
  }catch(e){ st.textContent = '인터넷 연결을 확인해 주세요.'; }
};

/* ---------- AI 문구 (Claude API) ---------- */
async function aiTexts(){
  const code = val('aiCode'), key = val('key');
  const b = brand();
  const prompt = `당신은 동네 청소업체의 SNS 홍보 담당입니다. 첨부된 사진은 공간별 [청소 전], [청소 후] 사진 쌍입니다(1~3곳). 여러 곳이면 공간마다 달라진 점을 골고루 다뤄 주세요. 사진에서 실제로 보이는 변화(물때, 기름때, 먼지, 얼룩, 바닥 광택 등)를 구체적으로 짚어 주세요. 사진에 보이지 않는 것은 지어내지 마세요. 고객 후기·별점·고객 발언을 지어내지 마세요.
업체 로고 이름: ${b.logo.join('')} / 전화: ${b.tel || '없음'} / 서비스: ${b.svc} / 강점: ${b.points.join(', ')} / 강조: ${b.badge} / 활동지역: ${b.area || '미입력'} / 인스타: ${b.insta || '없음'}
이번 현장: ${$('kind').value}, 장소: ${val('place') || '미입력'}, 규모: ${val('size') || '미입력'}, 작업 시간: ${val('hours') || '미입력'}, 메모: ${val('memo') || '없음'}\n최근에 쓴 제목들(이것과 겹치지 않는 새 표현으로): ${store.get('hist2', []).slice(0, 4).map(h => (h.title || '').replace(/\n/g, ' ')).filter(Boolean).join(' / ') || '없음'}\n블로그 글은 이번 현장만의 구체적인 내용(공간, 규모, 작업 시간, 메모 속 사연)을 중심으로, 매번 다른 구성과 표현으로 써 주세요.
따뜻하고 친근한 사장님 말투로, 과장 광고 표현("최고","1위","100%") 없이 쓰세요.
아래 JSON 하나만 출력하세요. 다른 말은 쓰지 마세요.
{"title":"디자인 카드 제목. 사진 속 변화를 담은 짧은 문구 2줄, 각 줄 11자 이내, 줄 사이는 \\n","sub":"제목 아래 작은 설명 한 줄, 30자 이내(장소 · 청소 종류 · 특징)","changes":["사진에서 실제로 보이는 달라진 점 3개. 각 14자 이내 짧은 문구(예: 욕실 물때 제거)"],"instagram":"인스타 캡션 5~8줄, 빈 줄 후 지역·청소종류 해시태그 12~18개","blog":"첫 줄은 검색에 잘 걸리는 블로그 제목(지역+청소종류+후기). 다음 줄부터 본문 800~1200자. 사진 ${blogLabels().length}장이 이 순서로 들어가니 본문 곳곳에 '[사진 1: 대표 이미지]'처럼 번호와 이름을 그대로 써서 자리 표시하고 각 사진 아래 1~3문장 설명: ${blogLabels().map((l, i) => `[사진 ${i+1}: ${l}]`).join(' ')}. 마지막에 문의 안내","daangn":"당근 비즈프로필 소식 4~6줄, 이웃에게 말하듯","place":"네이버 플레이스/카카오채널 소식 3~4줄"}`;
  const content = [
    ...fullPairs().flatMap((p, n, all) => [
      {type:'text', text:`[공간 ${n+1}${p.label ? ' · ' + p.label : ''} · 청소 전]`}, {type:'image', source:{type:'base64', media_type:'image/jpeg', data:b64(scaled(p.B, all.length > 1 ? 800 : 1024, .8))}},
      {type:'text', text:`[공간 ${n+1}${p.label ? ' · ' + p.label : ''} · 청소 후]`}, {type:'image', source:{type:'base64', media_type:'image/jpeg', data:b64(scaled(p.A, all.length > 1 ? 800 : 1024, .8))}}]),
    {type:'text', text:prompt}
  ];
  let lastErr;
  for(const model of [store.get('model', null), ...MODELS].filter(Boolean)){
    const r = await fetch(code ? AI_URL : 'https://api.anthropic.com/v1/messages', {
      method:'POST',
      headers: code ? {'content-type':'application/json', 'x-app-token':code}
        : {'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true'},
      body: JSON.stringify({model, max_tokens:3000, messages:[{role:'user', content}]})
    });
    const j = await r.json().catch(() => ({}));
    if(r.ok){
      store.set('model', model); if(code) bumpUsage();
      const t = (j.content || []).map(c => c.text || '').join('');
      const o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}')+1));
      CH.forEach(c => { if(typeof o[c.k] !== 'string') throw new Error('형식 오류'); });
      return o;
    }
    lastErr = {status:r.status, msg:(j.error && j.error.message) || '', daily:!!(j.error && j.error.daily), retry:(j.error && j.error.retryAfterSec) || 0};
    if(r.status === 404 || (r.status === 400 && /model/i.test(lastErr.msg))) { if(store.get('model', null) === model) store.set('model', null); continue; }
    break;
  }
  throw lastErr || new Error('AI 오류');
}

/* ---------- 실행 ---------- */
async function run(){
  if(!imgs.B || !imgs.A){ $('st').textContent = '첫 번째 공간의 청소 전·후 사진을 먼저 넣어 주세요.'; return; }
  if(pairs.some(p => !!p.B !== !!p.A)) toast('전·후 사진이 둘 다 있는 공간만 쓸게요', 3000);
  if(!val('bTel')){ $('setSheet').hidden = false; toast('전화번호를 먼저 적어 주세요'); return; }
  let key = val('aiCode') || val('key');
  if(val('aiCode') && usage().blocked){ key = ''; toast(`오늘 무료 AI는 다 썼어요. ${fmtTime(resetAt())}부터 다시 돼요`, 4000); }
  $('go').disabled = $('regen').disabled = true;
  $('st').textContent = key ? '사진을 보고 글을 쓰는 중이에요… (20~40초)' : '만드는 중…'; $('st').classList.add('pulse');
  if(key){
    try{ texts = await aiTexts(); $('st').textContent = '완성! 디자인을 확인하고 올려 보세요.'; }
    catch(e){
      texts = fallback();
      const s = e && e.status;
      $('st').textContent = s === 401 ? 'AI 연결 코드가 맞지 않아요(설정 확인). 기본 문구로 만들었어요.'
        : s === 429 && e.daily ? (markBlocked(), `오늘 무료 사용량을 다 썼어요. ${fmtTime(resetAt())}부터 다시 쓸 수 있어요. 우선 기본 문구로 만들었어요.`)
        : s === 429 ? `잠깐 사용량이 많아요. ${e.retry ? e.retry + '초' : '1분쯤'} 뒤에 '다른 문구로'를 눌러 주세요. 우선 기본 문구로 만들었어요.`
        : s === 529 ? 'AI가 바빠요. 잠시 후 다시 해 주세요. 우선 기본 문구로 만들었어요.'
        : s === 400 && /credit|balance/i.test(e.msg) ? 'AI 키 잔액이 부족해요. 기본 문구로 만들었어요.'
        : navigator.onLine === false ? '인터넷 연결이 없어 기본 문구로 만들었어요.'
        : 'AI 문구를 못 받아 기본 문구로 만들었어요.';
    }
  } else { texts = fallback(); $('st').textContent = '완성! (설정에 AI 연결 코드를 넣으면 사진을 보고 더 자연스럽게 써 줘요)'; }
  $('title').value = texts.title || defTitle();
  $('st').classList.remove('pulse'); $('go').disabled = $('regen').disabled = false;
  $('res').hidden = false; await renderAll(); show('instagram');
  saveHistory();
  $('res').scrollIntoView({behavior:'smooth'});
}

function show(k){
  cur = k;
  $('tabs').innerHTML = CH.map(c => `<button role="tab" aria-selected="${c.k === k}" data-k="${c.k}">${c.n}</button>`).join('');
  $('out').textContent = texts[k] || '';
  const c = CH.find(c => c.k === k); $('share').textContent = c.btn; $('howTo').textContent = c.how;
  $('story').hidden = k !== 'instagram';
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if(b) show(b.dataset.k); });
$('go').onclick = run; $('regen').onclick = run;

async function copyText(t){
  try{ if(native){ await P('Clipboard').write({string:t}); } else { await navigator.clipboard.writeText(t); } return true; }catch(e){ return false; }
}
$('copy').onclick = async () => { toast(await copyText(texts[cur] || '') ? '글이 복사됐어요' : '복사가 안 됐어요. 글을 길게 눌러 복사하세요'); };

/* ---------- 공유 ---------- */
async function writeCache(name, dataUrl){ const r = await P('Filesystem').writeFile({path:name, data:b64(dataUrl), directory:'CACHE'}); return r.uri; }
async function shareFiles(list, text, withText){
  const copied = text ? await copyText(text) : false;
  if(!native){ toast(copied ? '글이 복사됐어요 (휴대폰 앱에서는 바로 공유돼요)' : '휴대폰 앱에서 공유돼요'); return; }
  try{
    const ts = Date.now(), files = [];
    for(let i = 0; i < list.length; i++) files.push(await writeCache(`p_${ts}_${i}.jpg`, list[i]));
    toast(copied ? '글이 복사됐어요. 올릴 앱을 고르고 붙여넣기 하세요' : '올릴 앱을 고르세요', 3500);
    await P('Share').share({title:'청소 홍보', text: withText ? text : undefined, files, dialogTitle:'어디에 올릴까요?'});
  }catch(e){ if(!/cancel/i.test(String(e && e.message))) toast('공유를 열 수 없어요: ' + (e && e.message || '')); }
}
const jpg = k => canv[k].toDataURL('image/jpeg', .92);
function logPost(){ const a = store.get('posts', []); a.unshift(Date.now()); store.set('posts', a.slice(0, 100)); nudge(); }
function nudge(){
  const a = store.get('posts', []), now = Date.now(), wk = a.filter(t => now - t < 7*864e5).length, el = $('nudge');
  if(!a.length){ el.hidden = true; return; }
  const days = Math.floor((now - a[0]) / 864e5);
  el.textContent = ''; const b = document.createElement('b');
  if(days >= 3){ b.textContent = `마지막 홍보가 ${days}일 전이에요.`; el.append(b, ' 오늘 현장 사진으로 하나 올려 볼까요?'); }
  else { b.textContent = `이번 주 ${wk}번 올렸어요.`; el.append(b, wk >= 3 ? ' 목표(주 3회) 달성! 👍' : ` 주 3회가 목표예요 (${3 - wk}번 남음)`); }
  el.hidden = false;
}
nudge();
$('share').onclick = async () => {
  await renderAll();
  const t = texts[cur] || '';
  const photos = () => fullPairs().flatMap(p => [scaled(p.B, 2048, .9), scaled(p.A, 2048, .9)]);
  const set = cur === 'instagram' ? jobs.filter(j => j.insta).map(j => jpg(j.k)) : cur === 'blog' ? blogImages() : [jpg('square')];
  shareFiles(set, t, false); logPost();
};
/* 갤러리에 저장: 당근·블로그처럼 공유로 사진이 안 넘어가는 앱은 앱 안에서 사진을 고르면 된다 */
const hasMedia = native && Cap.isPluginAvailable && Cap.isPluginAvailable('Media');
$('saveImg').hidden = !hasMedia;
async function albumId(M){
  const base = (await M.getAlbumsPath()).path, dir = base + '/청소홍보';
  try{ await M.createAlbum({name:'청소홍보'}); }catch(e){ /* 이미 있으면 그대로 사용 */ }
  return dir;
}
$('saveImg').onclick = async () => {
  await renderAll();
  const t = texts[cur] || ''; await copyText(t);
  const photos = () => fullPairs().flatMap(p => [scaled(p.B, 2048, .9), scaled(p.A, 2048, .9)]);
  const set = cur === 'instagram' ? jobs.filter(j => j.insta).map(j => jpg(j.k)).concat([jpg('story')]) : cur === 'blog' ? blogImages() : [jpg('square')];
  try{
    const M = P('Media'), alb = await albumId(M), ts = Date.now();
    for(let i = 0; i < set.length; i++){
      await M.savePhoto({path: set[i], albumIdentifier: alb, fileName: `cleanpromo_${ts}_${i+1}`});
    }
    toast(`갤러리 '청소홍보' 앨범에 ${set.length}장 저장했어요. 글도 복사됐어요`, 4000);
  }catch(e){ toast('저장하지 못했어요: ' + ((e && e.message) || e), 4000); }
};
$('story').onclick = async () => { await renderAll(); shareFiles([jpg('story')], '', false); };

/* ---------- 최근 기록 (사진까지 저장해 다시 열면 그대로) ---------- */
async function saveHistory(){
  const h = store.get('hist2', []);
  const id = Date.now();
  const item = {id, when:new Date().toLocaleDateString('ko-KR'), kind:$('kind').value, place:val('place'), memo:val('memo'), size:val('size'), hours:val('hours'), title:$('title').value, texts, thumb:canv.cover ? scaled(canv.cover, 160, .7) : ''};
  if(native){
    try{
      const fp = fullPairs();
      for(let n = 0; n < fp.length; n++){
        await P('Filesystem').writeFile({path:`hist/${id}_${n}b.jpg`, data:b64(scaled(fp[n].B, 1600, .85)), directory:'DATA', recursive:true});
        await P('Filesystem').writeFile({path:`hist/${id}_${n}a.jpg`, data:b64(scaled(fp[n].A, 1600, .85)), directory:'DATA', recursive:true});
      }
      item.saved = 2; item.labels = fp.map(p => p.label || '');
    }catch(e){}
  }
  h.unshift(item);
  const removed = h.splice(15);
  if(native) removed.forEach(r => (r.saved === 2 ? (r.labels || ['']).flatMap((_, n) => [n+'b', n+'a']) : ['b','a']).forEach(s => P('Filesystem').deleteFile({path:`hist/${r.id}_${s}.jpg`, directory:'DATA'}).catch(() => {})));
  if(!store.set('hist2', h)){ h.splice(5); store.set('hist2', h); }
  renderHistory();
}
function renderHistory(){
  const h = store.get('hist2', []);
  $('histBox').hidden = !h.length; $('hist').innerHTML = '';
  h.forEach(it => {
    const b = document.createElement('button'), im = document.createElement('img'), sp = document.createElement('span');
    im.src = it.thumb; im.alt = ''; sp.textContent = `${it.when} · ${it.place ? it.place+' ' : ''}${it.kind}`;
    b.append(im, sp); b.onclick = () => openHistory(it); $('hist').append(b);
  });
}
async function openHistory(it){
  if(!it.saved || !native){ toast('이 기록은 사진이 저장되지 않았어요'); return; }
  try{
    const rd = s => P('Filesystem').readFile({path:`hist/${it.id}_${s}.jpg`, directory:'DATA'}).then(r => loadImg('data:image/jpeg;base64,' + r.data));
    const labels = it.saved === 2 ? (it.labels || ['']) : [''];
    const loaded = [];
    for(let n = 0; n < labels.length; n++){
      const pre = it.saved === 2 ? n : '';
      loaded.push({B: await rd(pre + 'b'), A: await rd(pre + 'a'), label: labels[n]});
    }
    pairs.length = 1; Object.assign(pairs[0], loaded[0]); loaded.slice(1).forEach(p => pairs.push(p));
    drawPairs();
    $('kind').value = it.kind; $('place').value = it.place || ''; $('memo').value = it.memo || ''; $('size').value = it.size || ''; $('hours').value = it.hours || '';
    texts = it.texts; $('title').value = it.title || texts.title || defTitle();
    $('res').hidden = false; await renderAll(); show('instagram');
    $('res').scrollIntoView({behavior:'smooth'});
  }catch(e){ toast('기록을 열 수 없어요'); }
}
renderHistory();

/* ---------- 자동 업데이트 (APK 재설치 없이 화면·기능 갱신) ---------- */
function setUpd(t){ $('updSt').textContent = t; }
let lastCheck = 0, checking = false;
async function checkUpdate(manual){
  if(!native){ if(manual) setUpd('휴대폰 앱에서만 업데이트돼요'); return; }
  if(checking) return; checking = true; lastCheck = Date.now();
  try{
    setUpd('새 버전 확인 중…');
    const r = await fetch(UPDATE_URL + '?t=' + Date.now());
    if(!r.ok){ setUpd(`확인 실패 (${r.status})`); return; }
    const v = await r.json();
    if(!(Number(v.version) > Number(VERSION))){ setUpd('최신 버전이에요'); return; }
    if(!v.html){ setUpd('새 버전은 설치 파일로 받아 주세요'); return; }
    if(!manual && Number(v.version) <= Number(localStorage.getItem('bad_ver') || 0)){ setUpd(`버전 ${v.version}에 문제가 있어 건너뛰었어요`); return; }
    setUpd(`버전 ${v.version} 받는 중…`);
    if(manual) toast(`버전 ${v.version} 받는 중이에요…`, 4000);
    const res = await fetch(v.html + '?t=' + Date.now());
    if(!res.ok) throw new Error(`파일을 받지 못했어요 (${res.status})`);
    const h = await res.text();
    if(!h.includes('CleanTpl') || !h.includes('APP_VERSION')) throw new Error('받은 파일이 이상해요');
    localStorage.setItem('app_html', h); localStorage.setItem('app_ver', String(v.version)); localStorage.removeItem('boot_pending');
    const busy = pairs.some(p => p.B || p.A) || !$('setSheet').hidden;
    if(busy && !manual) setUpd(`버전 ${v.version} 준비됨 · 앱을 다시 켜면 적용돼요`);
    else { setUpd('적용 중…'); location.replace('index.html'); }
  }catch(e){ setUpd('업데이트 오류: ' + ((e && e.message) || e)); }
  finally{ checking = false; }
}
$('updBtn').onclick = () => checkUpdate(true);
document.addEventListener('visibilitychange', () => { if(!document.hidden && Date.now() - lastCheck > 5*60*1000) checkUpdate(false); });
setTimeout(() => checkUpdate(false), 800);
/* 여기까지 왔으면 정상 시작 — 시작 실패 표시를 지운다 */
try{ localStorage.removeItem('boot_pending'); }catch(e){}
})();
