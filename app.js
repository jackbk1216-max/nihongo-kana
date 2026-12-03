"use strict";
/* ===== 상태 저장 ===== */
const KEY = "jk_v1";
const INTERVALS = [0, 1, 3, 7, 14, 30, 60];   // 박스별 복습 간격(일)
const MASTER_BOX = 4;
const SESSION_MAX = 20;
const $ = s => document.querySelector(s);

function ymd(d = new Date()){
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function addDays(s, n){ const [y, m, d] = s.split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); }
function defaults(){
  return { items:{}, days:{}, newToday:{ date:"", count:0 }, numStats:{}, sess:null,
    settings:{ newPerDay:5, hira:true, kata:true, sound:true, remind:"21:00", remindOn:"pm",
      theme:"auto", size:"normal", slowSpeech:false, slowStroke:false, motion:"on", autoNext:true } };
}
function load(){
  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    const d = defaults();
    return Object.assign(d, o, { settings: Object.assign(d.settings, o.settings || {}) });
  } catch (e) { return defaults(); }
}
let S = load();
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function applySettings(){
  const r = document.documentElement, s = S.settings;
  r.dataset.theme = s.theme; r.dataset.size = s.size; r.dataset.motion = s.motion;
  r.style.setProperty("--dur", s.slowStroke ? "1.5s" : ".8s");
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = s.theme === "contrast" ? "#000000" : s.theme === "dark" ? "#12111c" : "#4338ca";
}
function setOpt(k, v){ S.settings[k] = v; save(); applySettings(); render(); }
applySettings();
const enabled = it => S.settings[it.script];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function record(ok){
  const t = ymd(); const d = S.days[t] || (S.days[t] = { a:0, c:0 });
  d.a++; if (ok) d.c++;
}
function streak(){
  let t = ymd(); let n = 0;
  if (!(S.days[t] && S.days[t].a >= 10)) t = addDays(t, -1);
  while (S.days[t] && S.days[t].a >= 10){ n++; t = addDays(t, -1); }
  return n;
}
const todayCount = () => (S.days[ymd()] || { a:0 }).a;

/* ===== 소리 ===== */
let voices = [];
try { speechSynthesis.onvoiceschanged = () => { voices = speechSynthesis.getVoices(); }; voices = speechSynthesis.getVoices(); } catch (e) {}
function speak(t, force){
  if (!force && !S.settings.sound) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = "ja-JP"; u.rate = S.settings.slowSpeech ? 0.55 : 0.85;
    const v = voices.find(v => v.lang.replace("_", "-").toLowerCase().startsWith("ja"));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}
let actx;
function beep(ok){
  if (!S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = ok ? 880 : 220; o.type = "sine"; g.gain.value = 0.08;
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? 0.12 : 0.25));
  } catch (e) {}
}

/* ===== 화면 전환 ===== */
let tab = "home";
function go(t){
  if (sess) clearTimeout(sess.timer);      /* 자동 넘김 타이머가 다른 화면을 덮지 않도록 */
  tab = t; numSess = null; render(); window.scrollTo(0, 0);
  try { $("#view").focus({ preventScroll: true }); } catch (e) {}
}
function navUpdate(){
  document.querySelectorAll("nav button").forEach(b => {
    const on = b.dataset.t === tab; b.classList.toggle("on", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
}
function render(){
  navUpdate();
  const v = $("#view");
  ({ home:viewHome, chart:viewChart, write:viewWrite, num:viewNum, set:viewSet })[tab](v);
}

/* ===== 획순 애니메이션 (KanjiVG) ===== */
function strokeSvg(ch){
  const parts = [...ch]; let t = 0;
  let s = `<svg class="stk" role="img" aria-label="${ch} 획순: ${parts.reduce((n, c) => n + ((STROKES[c] || []).length), 0)}획" viewBox="0 0 ${109 * parts.length} 109" xmlns="http://www.w3.org/2000/svg">`;
  parts.forEach((c, ci) => {
    const ds = (typeof STROKES !== "undefined" && STROKES[c]) || [];
    s += `<g transform="translate(${ci * 109},0)">` + ds.map(d => `<path d="${d}" class="gh"/>`).join("");
    ds.forEach((d, i) => {
      const m = d.match(/M\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/);
      const delay = (t * (S.settings.slowStroke ? 1.7 : 0.9)).toFixed(2) + "s";
      s += `<path d="${d}" pathLength="1" class="sp" style="animation-delay:${delay}"/>`;
      if (m) s += `<circle cx="${m[1]}" cy="${m[2]}" r="5.5" class="sn" style="animation-delay:${delay}"/><text x="${m[1]}" y="${+m[2] + 2.6}" class="st" style="animation-delay:${delay}">${i + 1}</text>`;
      t++;
    });
    s += "</g>";
  });
  return s + "</svg>";
}
const strokeBox = ch => `<button type="button" class="stkbox" aria-label="획순 다시 재생" onclick="this.innerHTML=strokeSvg('${ch}')">${strokeSvg(ch)}</button><div class="k">획순 · 누르면 다시 재생</div>`;

/* ===== 홈 ===== */
function dueIds(){
  const t = ymd();
  return Object.keys(S.items).filter(id => ITEM_BY_ID[id] && enabled(ITEM_BY_ID[id]) && S.items[id].due <= t)
    .sort((a, b) => S.items[a].due.localeCompare(S.items[b].due));
}
function newCandidates(){
  const used = S.newToday.date === ymd() ? S.newToday.count : 0;
  const n = Math.max(0, S.settings.newPerDay - used);
  return ITEMS.filter(it => !it.nosrs && enabled(it) && !S.items[it.id]).slice(0, n);
}
function badges(){
  const mastered = g => ITEMS.filter(i => i.group === g && !i.nosrs).every(i => S.items[i.id] && S.items[i.id].box >= MASTER_BOX);
  const st = streak();
  const numAns = Object.values(S.numStats).reduce((a, x) => a + x.a, 0);
  return [
    ["🔥", "3일 연속", st >= 3], ["🌟", "7일 연속", st >= 7], ["👑", "30일 연속", st >= 30],
    ["あ", "히라가나 기본 마스터", mastered("hb")], ["ア", "가타카나 기본 마스터", mastered("kb")],
    ["゛", "탁음 마스터", mastered("hd") && mastered("kd")], ["ゃ", "요음 마스터", mastered("hy") && mastered("ky")],
    ["💴", "숫자 100문제", numAns >= 100],
  ];
}
function viewHome(v){
  const due = dueIds().length, nw = newCandidates().length, st = streak(), tc = todayCount();
  const bars = GROUPS.filter(g => S.settings[g.script]).map(g => {
    /* 막대는 색만으로 구분하지 않도록 숫자도 함께 표기 */
    const its = ITEMS.filter(i => i.group === g.key && !i.nosrs);
    const learned = its.filter(i => S.items[i.id]).length;
    const mast = its.filter(i => S.items[i.id] && S.items[i.id].box >= MASTER_BOX).length;
    return `<div class="bar"><div class="bl"><span>${g.name}</span><span>${mast}/${its.length} 마스터 · ${learned} 학습</span></div>
      <div class="track"><i class="l" style="width:${learned / its.length * 100}%"></i><i class="m" style="width:${mast / its.length * 100}%"></i></div></div>`;
  }).join("");
  const weak = Object.keys(S.items).filter(id => S.items[id].w > 0 && ITEM_BY_ID[id])
    .sort((a, b) => S.items[b].w - S.items[a].w).slice(0, 6)
    .map(id => `<button type="button" class="chip" aria-label="${ITEM_BY_ID[id].ro}, ${S.items[id].w}번 틀림. 누르면 발음 재생" onclick="speak('${ITEM_BY_ID[id].ch}',true)"><span lang="ja">${ITEM_BY_ID[id].ch}</span> <small>${ITEM_BY_ID[id].ro} ×${S.items[id].w}</small></button>`).join("");
  v.innerHTML = `
  <div class="card hero">
    <div class="row"><div><div class="k">연속 학습</div><div class="n">🔥 ${st}일</div></div>
      <div><div class="k">오늘 푼 문제</div><div class="n">${tc}<small>/10</small></div></div></div>
    <div class="goal"><div class="bl"><span>오늘 목표</span><span>${Math.min(tc, 10)}/10문제 ${tc >= 10 ? "✓ 달성!" : ""}</span></div>
      <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${Math.min(tc, 10)}" aria-label="오늘 목표 진행"><i style="width:${Math.min(tc, 10) * 10}%"></i></div></div>
    <div class="k" style="margin-top:.5rem">하루 10문제 이상 풀면 연속 학습일로 인정돼요.</div>
  </div>
  <div class="card">
    <h2>오늘의 학습</h2>
    ${sess ? `<p>진행 중인 학습이 있어요. 남은 문제 <b>${sessLeft()}</b>개</p>
      <button class="btn big" onclick="resumeSession()">▶ 이어서 하기</button>
      <button class="btn link" onclick="restartSession()">처음부터 다시</button>`
    : `<p>복습 <b>${due}</b>개 · 새 글자 <b>${nw}</b>개</p>
      <p class="k">새 글자는 한 글자씩 소개하고, 연속 2번 맞히면 다음으로 넘어가요.</p>
      <button class="btn big" onclick="startSession()">${due + nw ? "학습 시작" : "오늘 할 일 완료 🎉"}</button>
      ${nw && due ? `<button class="btn ghost" onclick="startSession(false)">복습만 하기 (새 글자 건너뛰기)</button>` : ""}`}
    <p class="k">끝났어도 '숫자' 탭에서 더 연습할 수 있어요.</p>
  </div>
  <div class="card"><h2>진행 상황</h2>${bars || "<p>설정에서 히라가나/가타카나를 켜 주세요.</p>"}</div>
  ${weak ? `<div class="card"><h2>자주 틀리는 글자</h2><div class="chips">${weak}</div></div>` : ""}
  <div class="card"><h2>배지</h2><div class="badges">${badges().map(b => `<div class="bd ${b[2] ? "on" : ""}"><span>${b[0]}</span><small>${b[1]}</small></div>`).join("")}</div></div>`;
}

/* ===== SRS 세션 =====
   흐름: [새 글자 하나씩: 소개 → 연속 2번 정답] → 새 글자 섞어서 복습 → 오늘의 복습 → 끝
   · 한 글자를 확실히 익히기 전에는 다음 새 글자로 넘어가지 않아요.
   · 나갔다가 와도 '이어서 하기'로 그 자리에서 계속할 수 있어요. */
let sess = null;
const LEARN_GOAL = 2;   // 새 글자: 연속 정답 횟수
function sessSave(){
  S.sess = sess ? { date: ymd(), queue: sess.queue, learnQ: sess.learnQ, newIds: sess.newIds, mixed: !!sess.mixed,
    total: sess.total, done: sess.done, ok: sess.ok, first: sess.first, intro: [...sess.intro],
    newDone: sess.newDone, ls: sess.ls, lw: sess.lw } : null;
  save();
}
function sessLoad(){
  const o = S.sess;
  if (!o || o.date !== ymd() || !Array.isArray(o.queue) || !(o.queue.length || o.learnQ.length || (!o.mixed && o.newIds.length))){ S.sess = null; return; }
  sess = Object.assign({}, o, { intro: new Set(o.intro) });
}
function sessLeft(){ return sess ? sess.learnQ.length + sess.queue.length + (sess.mixed ? 0 : sess.newIds.length) : 0; }
function startSession(withNew = true){
  const news = withNew ? newCandidates().map(i => i.id) : [];
  const ns = new Set(news);
  const due = shuffle(dueIds().filter(id => !ns.has(id)).slice(0, SESSION_MAX));
  if (!news.length && !due.length){ toast("오늘 할 학습이 없어요!"); return; }
  sess = { queue: due, learnQ: news.slice(), newIds: news, mixed: false, total: news.length * 2 + due.length,
    done: 0, ok: 0, first: {}, intro: new Set(), newDone: 0, ls: {}, lw: {} };
  sessSave(); resumeSession();
}
function restartSession(){
  if (!confirm("진행 중인 학습을 버리고 처음부터 다시 시작할까요?")) return;
  sess = null; sessSave(); startSession();
}
function resumeSession(){ if (!sess) return; tab = "home"; navUpdate(); nextQ(); window.scrollTo(0, 0); }
function leaveSession(){ go("home"); }
function toast(t){ const e = $("#toast"); e.textContent = t; e.classList.add("show"); setTimeout(() => e.classList.remove("show"), 2200); }

function nextQ(){
  if (!sess || tab !== "home") return;
  clearTimeout(sess.timer);
  const v = $("#view");
  if (sess.learnQ.length){
    const id = sess.learnQ[0], it = ITEM_BY_ID[id];
    return sess.intro.has(id) ? showQ(v, it, true) : showIntro(v, it);
  }
  if (!sess.mixed && sess.newIds.length){
    sess.mixed = true; sess.queue = shuffle(sess.newIds).concat(sess.queue); sessSave();
    v.innerHTML = `<div class="card center"><div class="giant">🎯</div><h2>새 글자 익히기 끝!</h2>
      <p>방금 배운 글자 ${sess.newIds.length}개를 섞어서 한 번 더 확인해요.</p>
      <button class="btn big" id="nextBtn" onclick="nextQ()">확인 퀴즈 시작</button></div>`;
    const nb = $("#nextBtn"); if (nb) nb.focus();
    return;
  }
  if (!sess.queue.length) return finishSession(v);
  showQ(v, ITEM_BY_ID[sess.queue[0]], false);
}
function showIntro(v, it){
  const n = sess.newIds.indexOf(it.id) + 1;
  v.innerHTML = `<div class="card center">
    <button class="btn link" onclick="leaveSession()">← 나가기 (나중에 이어서 하기)</button>
    <div class="k">새 글자 ${n}/${sess.newIds.length}</div>
    <div class="giant" lang="ja">${it.ch}</div><div class="rom">${it.ro}</div><div class="kor">한글 발음: ${it.ko}</div>
    ${strokeBox(it.ch)}
    <button class="btn ghost" onclick="speak('${it.ch}',true)">🔊 듣기</button>
    <button class="btn ghost" onclick="learnWrite('${it.id}')">✍️ 써 보기</button>
    <button class="btn big" id="nextBtn" onclick="introDone('${it.id}')">외웠어요 → 연습하기</button>
    <p class="k">연속 ${LEARN_GOAL}번 맞히면 다음 글자로 넘어가요.</p></div>`;
  speak(it.ch);
}
function introDone(id){
  if (!sess) return;
  sess.intro.add(id);
  const t = ymd();
  if (!S.items[id]){
    S.items[id] = { box:0, due:t, c:0, w:0 };
    if (S.newToday.date !== t) S.newToday = { date:t, count:0 };
    S.newToday.count++;
  }
  sessSave(); nextQ();
}
function learnWrite(id){
  W.pool = "all"; W.it = ITEM_BY_ID[id]; W.strokes = []; W.reveal = false; W.order = false; W.mode = "trace";
  go("write");
}
function showQ(v, it, learn){
  const k = sess.ls[it.id] || 0;
  const mode = learn ? ["c2r", "r2c", "listen"][k % 3] : ["c2r", "r2c", "listen"][rnd(0, 2)];
  const opts = makeOptions(it, mode);
  sess.cur = { id: it.id, mode, opts, answered: false, learn };
  const head = mode === "c2r" ? `<div class="giant" lang="ja">${it.ch}</div><h2 class="k" style="font-weight:600">이 글자의 소리는?</h2>`
    : mode === "r2c" ? `<div class="rom big2">${it.ro}</div><div class="kor">${it.ko}</div><h2 class="k" style="font-weight:600">알맞은 글자를 고르세요</h2>`
    : `<button class="speaker" aria-label="소리 다시 듣기" onclick="speak('${it.ch}',true)">🔊</button><h2 class="k" style="font-weight:600">들리는 글자를 고르세요</h2>`;
  const label = learn
    ? `새 글자 ${sess.newIds.indexOf(it.id) + 1}/${sess.newIds.length} · 연속 정답 ${k}/${LEARN_GOAL}`
    : `${sess.done}/${sess.total}`;
  v.innerHTML = `<div class="card center">
    <button class="btn link" onclick="leaveSession()">← 나가기 (나중에 이어서 하기)</button>
    <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${sess.total}" aria-valuenow="${sess.done}" aria-label="세션 진행"><i style="width:${Math.min(100, sess.done / sess.total * 100)}%"></i></div>
    <div class="k">${label} · 키보드 1~4</div>${head}
    <div class="opts">${opts.map((o, i) => `<button class="opt ${mode === "c2r" ? "" : "ch"}" ${mode === "c2r" ? "" : 'lang="ja"'} onclick="answer(${i})"><span class="key" aria-hidden="true">${i + 1}</span>${o.label}${o.sub ? `<small>${o.sub}</small>` : ""}</button>`).join("")}</div>
    <div id="fb" role="status" aria-live="polite"></div></div>`;
  if (mode === "listen") speak(it.ch);
}
function makeOptions(it, mode){
  const kind = it.group[1];
  const pool = ITEMS.filter(x => !x.nosrs && x.script === it.script && x.group[1] === kind && x.ro !== it.ro);
  const picked = []; const seen = new Set([it.ro]);
  for (const x of shuffle(pool)){ if (!seen.has(x.ro)){ seen.add(x.ro); picked.push(x); } if (picked.length === 3) break; }
  const all = shuffle([it, ...picked]);
  return all.map(x => mode === "c2r" ? { label:x.ro, sub:x.ko, ok:x === it } : { label:x.ch, sub:"", ok:x === it });
}
function showFb(ok, msg, it){
  $("#fb").innerHTML = `<div class="${ok ? "right" : "wrong"}">${msg}</div>
    <button class="btn" aria-label="소리 듣기" onclick="speak('${it.ch}',true)">🔊 듣기</button>
    <button class="btn big" id="nextBtn" onclick="nextQ()">다음 (Enter)</button>`;
  const nb = $("#nextBtn");
  if (nb){ nb.focus({ preventScroll: true }); try { nb.scrollIntoView({ block: "center" }); } catch (e) {} }
  if (ok && S.settings.autoNext) sess.timer = setTimeout(nextQ, 1500);
}
function answer(i){
  if (!sess || !sess.cur) return;
  const c = sess.cur; if (c.answered) return; c.answered = true;
  const it = ITEM_BY_ID[c.id], st = S.items[c.id], ok = c.opts[i].ok;
  document.querySelectorAll(".opt").forEach((b, k) => { b.disabled = true; if (c.opts[k].ok) b.classList.add("good"); else if (k === i) b.classList.add("bad"); });
  record(ok); beep(ok);
  const ans = `<b lang="ja">${it.ch}</b> = ${it.ro} (${it.ko})`;
  if (c.learn){
    if (ok){
      st.c++; sess.ok++; sess.ls[c.id] = (sess.ls[c.id] || 0) + 1;
      if (sess.ls[c.id] >= LEARN_GOAL){
        sess.learnQ.shift(); sess.done++; sess.newDone++;
        sess.first[c.id] = !(sess.lw[c.id] > 0);
        st.box = 1; st.due = addDays(ymd(), INTERVALS[1]);
        sessSave(); speak(it.ch);
        return showFb(true, `✓ 정답! ${ans}<br>🎉 이 글자는 익혔어요!`, it);
      }
      sessSave(); speak(it.ch);
      return showFb(true, `✓ 정답! ${ans}<br>연속 ${sess.ls[c.id]}/${LEARN_GOAL} — 한 번 더!`, it);
    }
    sess.ls[c.id] = 0; sess.lw[c.id] = (sess.lw[c.id] || 0) + 1; st.w = (st.w || 0) + 1;
    sessSave(); speak(it.ch);
    return showFb(false, `✗ 아쉬워요. 정답: ${ans}<br>다시 연습해 봐요.`, it);
  }
  sess.queue.shift();
  if (ok){
    st.c++; sess.ok++;
    if (sess.first[c.id] === undefined){ sess.first[c.id] = true; st.box = Math.min(6, st.box + 1); st.due = addDays(ymd(), INTERVALS[st.box]); }
    sess.done++; sessSave(); speak(it.ch);
    showFb(true, `✓ 정답! ${ans}`, it);
  } else {
    st.w = (st.w || 0) + 1;
    if (sess.first[c.id] === undefined){ sess.first[c.id] = false; st.box = 0; st.due = ymd(); }
    sess.queue.splice(Math.min(3, sess.queue.length), 0, c.id);
    sessSave(); speak(it.ch);
    showFb(false, `✗ 아쉬워요. 정답: ${ans}`, it);
  }
}
function finishSession(v){
  const total = Object.keys(sess.first).length;
  const firstOk = Object.values(sess.first).filter(x => x).length;
  v.innerHTML = `<div class="card center"><div class="giant">🎉</div><h2>오늘 학습 끝!</h2>
    <p>첫 시도 정답 <b>${firstOk}/${total}</b> · 새로 익힌 글자 ${sess.newDone}개</p>
    <p>🔥 연속 ${streak()}일 ${todayCount() < 10 ? "<br><small>(10문제를 채우면 연속 기록이 올라가요 — 숫자 탭에서 더 풀어 보세요)</small>" : ""}</p>
    <button class="btn big" onclick="go('home')">홈으로</button>
    <button class="btn ghost" onclick="go('num')">숫자 연습하기</button></div>`;
  sess = null; sessSave();
}

/* ===== 글자표 ===== */
let chartGroup = "hb", chartSel = null;
function selCell(id){ chartSel = id; speak(ITEM_BY_ID[id].ch, true); viewChart($("#view")); }
function viewChart(v){
  const g = GROUPS.find(x => x.key === chartGroup);
  const its = ITEMS.filter(i => i.group === chartGroup);
  const cols = chartGroup[1] === "y" ? 3 : 5;
  const cells = its.map(i => {
    const st = S.items[i.id]; const cls = st ? (st.box >= MASTER_BOX ? "m" : "l") : "";
    return `<button class="cell ${cls}" aria-pressed="${chartSel === i.id}" aria-label="${i.ro}, 한글 ${i.ko}${cls === "m" ? ", 마스터" : cls === "l" ? ", 학습 중" : ""}" onclick="selCell('${i.id}')"><b lang="ja">${i.ch}</b><small>${i.ro}</small><small>${i.ko}</small></button>`;
  }).join("");
  v.innerHTML = `<div class="card"><h2>글자표</h2><div class="tabs">${GROUPS.map(x => `<button class="${x.key === chartGroup ? "on" : ""}" aria-pressed="${x.key === chartGroup}" onclick="chartGroup='${x.key}';render()">${x.name.replace("히라가나", "히라").replace("가타카나", "가타")}</button>`).join("")}</div>
    ${chartSel && ITEM_BY_ID[chartSel] && ITEM_BY_ID[chartSel].group === chartGroup ? `<div class="center sel"><div class="rom">${ITEM_BY_ID[chartSel].ch} <small>${ITEM_BY_ID[chartSel].ro} · ${ITEM_BY_ID[chartSel].ko}</small></div>${strokeBox(ITEM_BY_ID[chartSel].ch)}</div>` : ""}
    <p class="k">글자를 누르면 소리와 획순이 나와요. 초록=마스터, 파랑=학습 중.</p>
    <div class="grid" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div>
    ${chartGroup[1] === "d" ? "<p class='k'>ぢ/づ는 じ/ず와 발음이 같고 거의 쓰지 않아 퀴즈에서 제외돼요.</p>" : ""}
    ${chartGroup[1] === "y" ? "<p class='k'>요음: き+ゃ처럼 작은 ゃゅょ를 붙여 한 소리로 읽어요.</p>" : ""}</div>`;
}

/* ===== 쓰기 연습 ===== */
let W = { pool:"hb", mode:"trace", it:null, strokes:[], reveal:false, order:false, rand:false };
function writePool(){
  if (W.pool === "learned") { const l = ITEMS.filter(i => S.items[i.id]); if (l.length) return l; }
  if (W.pool === "all" || W.pool === "learned") return ITEMS.filter(i => !i.nosrs);
  return ITEMS.filter(i => i.group === W.pool);
}
/* d=+1 다음, -1 이전 (순서대로). 무작위를 켜면 아무 글자나 */
function writeNext(d = 1){
  const p = writePool(); const i = W.it ? p.findIndex(x => x.id === W.it.id) : -1;
  W.it = W.rand ? p[rnd(0, p.length - 1)] : p[((i + d) % p.length + p.length) % p.length];
  W.strokes = []; W.reveal = false; W.order = false;
  if (tab === "write") viewWrite($("#view"));
}
function viewWrite(v){
  if (!W.it) W.it = writePool()[0];
  const it = W.it;
  v.innerHTML = `<div class="card center">
    <select onchange="W.pool=this.value;writeNext()">
      <option value="all" ${W.pool === "all" ? "selected" : ""}>전체</option>
      <option value="learned" ${W.pool === "learned" ? "selected" : ""}>학습한 글자</option>
      ${GROUPS.map(g => `<option value="${g.key}" ${W.pool === g.key ? "selected" : ""}>${g.name}</option>`).join("")}
    </select>
    <div class="tabs"><button class="${W.mode === "trace" ? "on" : ""}" onclick="W.mode='trace';W.strokes=[];W.reveal=false;viewWrite($('#view'))">따라 쓰기</button>
    <button class="${W.mode === "memory" ? "on" : ""}" onclick="W.mode='memory';W.strokes=[];W.reveal=false;viewWrite($('#view'))">외워서 쓰기</button></div>
    <div class="rom">${it.ro} <small>${it.ko}</small></div>
    <canvas id="cv" width="320" height="320" role="img" aria-label="손글씨 연습 칸. 손가락이나 마우스로 글자를 써 보세요"></canvas>
    <div class="row2"><button class="btn ghost" onclick="W.strokes=[];drawCv()">지우기</button>
    <button class="btn ghost" onclick="W.reveal=!W.reveal;viewWrite($('#view'))">정답 ${W.reveal ? "숨기기" : "보기"}</button>
    <button class="btn ghost" onclick="W.order=!W.order;viewWrite($('#view'))">획순 ${W.order ? "숨기기" : "보기"}</button>
    <button class="btn ghost" onclick="speak('${it.ch}',true)">🔊</button>
    </div>
    <div class="row2"><button class="btn ghost" aria-label="이전 글자" onclick="writeNext(-1)">◀ 이전</button>
    <button class="btn" aria-label="다음 글자" onclick="writeNext(1)">다음 ▶</button></div>
    <label><input type="checkbox" ${W.rand ? "checked" : ""} onchange="W.rand=this.checked"> 무작위로 넘기기</label>
    ${sess ? `<button class="btn big" onclick="resumeSession()">▶ 학습으로 돌아가기</button>` : ""}
    ${W.order ? strokeBox(it.ch) : ""}
    <p class="k">손가락이나 마우스로 써 보세요. 막히면 '획순 보기'를 눌러 보세요.</p></div>`;
  setupCanvas(); drawCv();
}
function drawCv(){
  const cv = $("#cv"); if (!cv) return; const c = cv.getContext("2d");
  c.clearRect(0, 0, 320, 320);
  c.strokeStyle = getComputedStyle(document.body).getPropertyValue("--line"); c.lineWidth = 1; c.setLineDash([4, 4]);
  c.strokeRect(0, 0, 320, 320); c.beginPath(); c.moveTo(160, 0); c.lineTo(160, 320); c.moveTo(0, 160); c.lineTo(320, 160); c.stroke(); c.setLineDash([]);
  const font = size => `${size}px "Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif`;
  const guide = (col) => { c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; c.font = font(W.it.ch.length > 1 ? 150 : 230); c.fillText(W.it.ch, 160, 170); };
  if (W.mode === "trace" || W.reveal) guide(W.reveal && W.mode === "memory" ? "rgba(230,70,70,.25)" : "rgba(128,128,128,.25)");
  c.strokeStyle = getComputedStyle(document.body).getPropertyValue("--ink"); c.lineWidth = 9; c.lineCap = "round"; c.lineJoin = "round";
  W.strokes.forEach(s => { c.beginPath(); s.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (s.length === 1) c.lineTo(s[0][0] + .1, s[0][1]); c.stroke(); });
}
function setupCanvas(){
  const cv = $("#cv"); let cur = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 320 / r.width, (e.clientY - r.top) * 320 / r.height]; };
  cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pos(e)]; W.strokes.push(cur); drawCv(); });
  cv.addEventListener("pointermove", e => { if (!cur) return; cur.push(pos(e)); drawCv(); });
  const end = () => { cur = null; };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
}

/* ===== 숫자 ===== */
let numCat = "num", numSess = null;
function viewNum(v){
  if (numSess) return numQ(v);
  const ns = S.numStats[numCat] || { a:0, c:0 };
  v.innerHTML = `<div class="card"><h2>숫자·날짜·시간 읽기</h2>
    <div class="tabs wrap">${Object.entries(NUM_CATS).map(([k, c]) => `<button class="${k === numCat ? "on" : ""}" onclick="numCat='${k}';render()">${c.name}</button>`).join("")}</div>
    <p class="k">${NUM_CATS[numCat].name}: 지금까지 ${ns.a}문제 중 ${ns.c}문제 정답</p>
    <button class="btn big" onclick="startNum()">10문제 시작</button></div>
    <div class="card"><h2>읽기 참고표</h2>${numRef()}</div>`;
}
function numRef(){
  const r = n => `${n} ${kanjiNumber(n)} ${readNumber(n)}`;
  return `<table class="ref">
  <tr><th>1~10</th><td>${[1,2,3,4,5,6,7,8,9,10].map(n => DIG[n % 10] === "れい" ? "じゅう" : DIG[n]).join(" · ")}</td></tr>
  <tr><th>0</th><td>れい / ぜろ</td></tr>
  <tr><th>4·7·9</th><td>よん(し) · なな(しち) · きゅう(く)</td></tr>
  <tr><th>10단위</th><td>じゅう, にじゅう, さんじゅう, よんじゅう …</td></tr>
  <tr><th>100</th><td>ひゃく, にひゃく, <b>さんびゃく</b>, よんひゃく, ごひゃく, <b>ろっぴゃく</b>, ななひゃく, <b>はっぴゃく</b>, きゅうひゃく</td></tr>
  <tr><th>1000</th><td>せん, にせん, <b>さんぜん</b>, よんせん, … <b>はっせん</b></td></tr>
  <tr><th>10000</th><td>いちまん, にまん …<br><small>(万 앞의 1은 생략하지 않아요)</small></td></tr>
  <tr><th>월</th><td>4월 しがつ · 7월 しちがつ · 9월 くがつ</td></tr>
  <tr><th>일</th><td>1일 ついたち, 2 ふつか, 3 みっか, 4 よっか, 5 いつか, 6 むいか, 7 なのか, 8 ようか, 9 ここのか, 10 とおか, 14 じゅうよっか, 20 はつか, 24 にじゅうよっか</td></tr>
  <tr><th>시</th><td>4시 よじ · 7시 しちじ · 9시 くじ</td></tr>
  <tr><th>분</th><td>いっぷん, にふん, さんぷん, よんぷん, ごふん, ろっぷん, ななふん, はっぷん, きゅうふん, じゅっぷん</td></tr>
  <tr><th>엔</th><td>4엔 よえん, 그 외는 숫자+えん</td></tr></table>`;
}
function startNum(){ numSess = { n:0, total:10, ok:0 }; numNext(); }
function numNext(){
  const cat = NUM_CATS[numCat]; const q = cat.gen();
  const set = new Set([q.r]); const ds = []; let guard = 0;
  while (ds.length < 3 && guard++ < 200){ const d = cat.gen(); if (!set.has(d.r)){ set.add(d.r); ds.push(d.r); } }
  numSess.cur = { q, opts: shuffle([q.r, ...ds]), done:false };
  viewNum($("#view"));
}
function numQ(v){
  const c = numSess.cur;
  v.innerHTML = `<div class="card center"><div class="prog"><i style="width:${numSess.n / numSess.total * 100}%"></i></div>
    <div class="k">${numSess.n + 1}/${numSess.total} · ${NUM_CATS[numCat].name}</div>
    <div class="giant s" lang="ja">${c.q.q}</div>${c.q.sub ? `<div class="k" lang="ja">${c.q.sub}</div>` : ""}
    <h2 class="k" style="font-weight:600">알맞은 읽기를 고르세요 · 키보드 1~4</h2>
    <div class="opts one">${c.opts.map((o, i) => `<button class="opt ch" lang="ja" onclick="numAnswer(${i})"><span class="key" aria-hidden="true">${i + 1}</span>${o}</button>`).join("")}</div>
    <div id="fb" role="status" aria-live="polite"></div></div>`;
}
function numAnswer(i){
  const c = numSess.cur; if (c.done) return; c.done = true;
  const ok = c.opts[i] === c.q.r;
  document.querySelectorAll(".opt").forEach((b, k) => { b.disabled = true; if (c.opts[k] === c.q.r) b.classList.add("good"); else if (k === i) b.classList.add("bad"); });
  const ns = S.numStats[numCat] || (S.numStats[numCat] = { a:0, c:0 });
  ns.a++; if (ok){ ns.c++; numSess.ok++; } record(ok); save(); beep(ok); speak(c.q.r);
  numSess.n++;
  const last = numSess.n >= numSess.total;
  $("#fb").innerHTML = `${ok ? `<div class="right">✓ 정답!</div>` : `<div class="wrong">✗ 정답: <b lang="ja">${c.q.r}</b></div>`}
    <button class="btn" aria-label="소리 듣기" onclick="speak('${c.q.r}',true)">🔊 듣기</button>
    <button class="btn big" id="nextBtn" onclick="${last ? "numDone()" : "numNext()"}">${last ? "결과 보기" : "다음 (Enter)"}</button>`;
  const nb = $("#nextBtn"); if (nb) nb.focus();
}
function numDone(){
  const ok = numSess.ok; numSess = null;
  $("#view").innerHTML = `<div class="card center"><div class="giant">${ok >= 8 ? "🎉" : "💪"}</div><h2>${ok}/10 정답</h2>
    <button class="btn big" onclick="startNum()">한 번 더</button><button class="btn ghost" onclick="go('home')">홈으로</button></div>`;
}

/* ===== 설정 ===== */
function viewSet(v){
  const s = S.settings;
  const seg = (k, opts) => `<div class="tabs wrap" role="group">${opts.map(([val, lab]) => `<button type="button" aria-pressed="${s[k] === val}" onclick="setOpt('${k}',${JSON.stringify(val).replace(/"/g, "&quot;")})">${lab}</button>`).join("")}</div>`;
  v.innerHTML = `<div class="card"><h2>보기 편하게</h2>
    <div class="field"><b>글자 크기</b>${seg("size", [["normal", "보통"], ["large", "크게"], ["xlarge", "아주 크게"]])}</div>
    <div class="field"><b>화면 색상</b>${seg("theme", [["auto", "자동"], ["light", "밝게"], ["dark", "어둡게"], ["contrast", "고대비"]])}</div>
    <div class="field"><b>획순 애니메이션</b>${seg("motion", [["on", "움직이기"], ["off", "정지(전체 표시)"]])}
      <label><input type="checkbox" ${s.slowStroke ? "checked" : ""} onchange="setOpt('slowStroke',this.checked)"> 획순을 천천히 그리기</label></div>
    <div class="field"><b>발음 속도</b>${seg("slowSpeech", [[false, "보통"], [true, "천천히"]])}</div></div>
  <div class="card"><h2>학습 설정</h2>
    <label>하루 새 글자 수 <select onchange="S.settings.newPerDay=+this.value;save()">${[3, 5, 8, 10, 15].map(n => `<option ${s.newPerDay === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label><input type="checkbox" ${s.hira ? "checked" : ""} onchange="S.settings.hira=this.checked;save()"> 히라가나 학습</label>
    <label><input type="checkbox" ${s.kata ? "checked" : ""} onchange="S.settings.kata=this.checked;save()"> 가타카나 학습</label>
    <label><input type="checkbox" ${s.sound ? "checked" : ""} onchange="S.settings.sound=this.checked;save()"> 소리(발음·효과음)</label>
    <label><input type="checkbox" ${s.autoNext ? "checked" : ""} onchange="S.settings.autoNext=this.checked;save()"> 정답이면 1.5초 뒤 자동으로 다음 문제 (끄면 직접 누르기)</label></div>
  <div class="card"><h2>매일 복습 알림</h2>
    <p class="k">캘린더에 반복 알림을 추가해요. 알림을 열면 앱 링크로 바로 이동합니다.</p>
    <label>시간 <input type="time" value="${s.remind}" onchange="S.settings.remind=this.value;save()"></label>
    <button class="btn big" onclick="makeIcs()">📅 매일 알림 추가 (.ics)</button>
    <p class="k">추천: 저녁 9시 (자기 전 복습). 아침 알림도 원하면 시간을 바꿔서 한 번 더 추가하세요.<br>
    아이폰: 파일을 열고 '모두 추가'를 누르면 캘린더에 들어가요.</p></div>
  <div class="card"><h2>아이폰에 앱으로 설치</h2>
    <p>Safari로 이 페이지를 열고 <b>공유 버튼 → 홈 화면에 추가</b>를 누르세요. 설치 후에는 오프라인에서도 돼요.</p></div>
  <div class="card"><h2>정보</h2><p class="k">획순 데이터: <a href="http://kanjivg.tagaini.net">KanjiVG</a> © Ulrich Apel, CC BY-SA 3.0</p></div>
  <div class="card"><h2>백업</h2>
    <p class="k">학습 기록은 이 기기에만 저장돼요. 가끔 백업해 두세요.</p>
    <button class="btn ghost" onclick="exportData()">내보내기</button>
    <label class="btn ghost file">가져오기<input type="file" accept=".json" hidden onchange="importData(this.files[0])"></label>
    <button class="btn link danger" onclick="if(confirm('모든 학습 기록을 지울까요?')){S=defaults();save();go('home')}">기록 초기화</button></div>`;
}
function dl(name, type, text){
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function makeIcs(){
  const [h, m] = S.settings.remind.split(":");
  const now = new Date(); const ds = ymd(now).replaceAll("-", "");
  const url = location.href.split("#")[0].split("?")[0];
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//nihongo-kana//KO", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:kana-${h}${m}@nihongo-kana`, `DTSTAMP:${ds}T000000Z`, `DTSTART:${ds}T${h}${m}00`, `DTEND:${ds}T${h}${m}00`,
    "RRULE:FREQ=DAILY", "SUMMARY:일본어 복습 시간", `DESCRIPTION:오늘의 히라가나/가타카나 복습! ${url}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:일본어 복습 시간", "TRIGGER:PT0S", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
  dl(`일본어복습-${h}${m}.ics`, "text/calendar", L.join("\r\n"));
}
function exportData(){ dl(`nihongo-backup-${ymd()}.json`, "application/json", JSON.stringify(S)); }
function importData(f){
  if (!f) return; const r = new FileReader();
  r.onload = () => { try { const o = JSON.parse(r.result); if (!o.items) throw 0; S = Object.assign(defaults(), o); save(); toast("가져왔어요"); go("home"); } catch (e) { toast("올바른 백업 파일이 아니에요"); } };
  r.readAsText(f);
}

/* ===== 키보드: 1~4 로 선택지 고르기 ===== */
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-4]$/.test(e.key)){
    const o = document.querySelectorAll(".opt")[+e.key - 1];
    if (o && !o.disabled){ e.preventDefault(); o.click(); }
  }
});

/* 예기치 못한 오류가 나도 앱이 멈춘 것처럼 보이지 않도록 안내 */
window.addEventListener("error", () => toast("앗, 문제가 생겼어요. 홈으로 돌아가 다시 시도해 주세요."));
window.addEventListener("unhandledrejection", () => {});

/* ===== 시작 ===== */
sessLoad();
document.querySelectorAll("nav button").forEach(b => b.onclick = () => go(b.dataset.t));
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
