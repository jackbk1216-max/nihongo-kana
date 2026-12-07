/* ===== 여행 탭 화면 ===== */
let T = { scene:null, mode:"home", q:null, answered:false };
function tgo(scene, mode){ T.scene = scene; T.mode = mode; viewTravel($("#view")); window.scrollTo(0, 0); }

function viewTravel(v){
  if (T.mode === "cards" && T.scene) return viewTravelCards(v);
  viewTravelHome(v);
}

function viewTravelHome(v){
  v.innerHTML = `<div class="card"><h2>✈️ 여행 상황별 문장</h2>
    <div class="tgrid">${TRAVEL_SCENES.map(s => `<button class="btn tbtn" onclick="tgo('${s.id}','cards')"><span aria-hidden="true">${s.icon}</span>${s.name}</button>`).join("")}</div></div>
    <div class="card"><h2>연습하기</h2>
    <button class="btn ghost" onclick="toast('준비 중이에요')">🪧 간판 한자 읽기</button>
    <button class="btn ghost" onclick="toast('준비 중이에요')">👂 듣고 뜻 고르기</button>
    <button class="btn ghost" onclick="toast('준비 중이에요')">📖 간판 한자 목록</button></div>`;
}

function viewTravelCards(v){
  const s = TRAVEL_SCENES.find(x => x.id === T.scene);
  v.innerHTML = `<div class="card"><button class="btn ghost" onclick="tgo(null,'home')">← 뒤로</button>
    <h2>${s.icon} ${s.name}</h2>
    <p class="k">미확인 문장 — 사용 전 일본어 화자에게 확인하세요.</p></div>
    ${s.id === "shop" ? `<div class="card center"><h2>💴 가격 보여 주기</h2>
      <input id="pin" type="text" inputmode="numeric" autocomplete="off" aria-label="금액(엔)" placeholder="금액 (예: 1280)" oninput="tprice(this.value)">
      <div id="pres" aria-live="polite"></div></div>` : ""}
    ${s.phrases.map(p => `<div class="card tcard">
      <div class="tja" lang="ja">${p.ja}</div>
      <div>${p.ko}</div><div class="k">${p.pron}</div>
      <div class="row2"><button class="btn ghost" aria-label="소리 듣기" onclick="speak('${p.ja}',true)">🔊 듣기</button>
      <button class="btn" aria-label="상대에게 보여 주기" onclick="tshow('${p.id}')">📣 보여 주기</button></div></div>`).join("")}`;
}

/* 가격 카드: 잘못된 입력이면 결과 영역을 비우기만 한다(오류 문구 없음) */
function tprice(val){
  const r = $("#pres"); if (!r) return;
  const p = priceText(val.trim());
  T.price = p;
  r.innerHTML = p ? `<div class="tja" lang="ja">${p.ja}</div><div class="k">${p.ko}</div>
    <div class="row2"><button class="btn ghost" aria-label="소리 듣기" onclick="speak(T.price.ja,true)">🔊 듣기</button>
    <button class="btn" aria-label="상대에게 보여 주기" onclick="openShow(T.price.ja,T.price.kana,T.price.ko)">📣 보여 주기</button></div>` : "";
}

/* 보여 주기: 상대가 읽는 화면이라 일본어만 크게. 한국어 뜻은 넣지 않는다 */
let _showFrom = null;
function openShow(ja, kana, ko){
  closeShow(); _showFrom = document.activeElement;
  const d = document.createElement("div"); d.id = "show"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "상대에게 보여 주기");
  const k = kana !== ja ? `<div class="skana" lang="ja">${kana}</div>` : "";
  d.innerHTML = `<div class="sja" lang="ja">${ja}</div>${k}
    <div class="srow">${jaVoice() ? `<button class="btn" aria-label="소리 듣기" onclick="speak(${JSON.stringify(ja).replace(/"/g, "&quot;")},true)">🔊</button>` : ""}
    <button class="btn ghost" id="sclose">닫기</button></div>`;
  document.body.appendChild(d);
  $("#sclose").onclick = closeShow; $("#sclose").focus();
}
function closeShow(){
  const d = $("#show"); if (!d) return; d.remove();
  try { if (_showFrom && document.contains(_showFrom)) _showFrom.focus(); } catch (e) {}
  _showFrom = null;
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeShow(); });

function tphrase(id){ for (const s of TRAVEL_SCENES) for (const p of s.phrases) if (p.id === id) return p; return null; }
function tshow(id){ const p = tphrase(id); if (p && typeof openShow === "function") openShow(p.ja, p.kana, p.ko); }
