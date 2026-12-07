/* ===== 여행 탭 화면 ===== */
let T = { scene:null, mode:"home", q:null, answered:false };
function tgo(scene, mode){ T.scene = scene; T.mode = mode; viewTravel($("#view")); window.scrollTo(0, 0); }

function viewTravel(v){
  if (T.mode === "cards" && T.scene) return viewTravelCards(v);
  if ((T.mode === "read" || T.mode === "listen") && T.q) return viewPractice(v);
  if (T.mode === "kanji") return viewKanji(v);
  viewTravelHome(v);
}

function viewTravelHome(v){
  v.innerHTML = `<div class="card"><h2>✈️ 여행 상황별 문장</h2>
    <div class="tgrid">${TRAVEL_SCENES.map(s => `<button class="btn tbtn" onclick="tgo('${s.id}','cards')"><span aria-hidden="true">${s.icon}</span>${s.name}</button>`).join("")}</div></div>
    <div class="card"><h2>연습하기</h2>
    <button class="btn ghost" onclick="startPractice('read')">🪧 간판 한자 읽기</button>
    <button class="btn ghost" onclick="startPractice('listen')">👂 듣고 뜻 고르기</button>
    <button class="btn ghost" onclick="tgo(null,'kanji')">📖 간판 한자 목록</button></div>`;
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

/* ----- 연습(읽기·듣기 공용). 오답은 SRS에 넣지 않고 record(ok)만 1회 호출 ----- */
function startPractice(kind){
  const q = makeChoiceQ(kind);
  if (!q){ toast("문제를 만들 수 없어요"); tgo(null, "home"); return; }
  T.q = q; T.answered = false; T.mode = kind; viewTravel($("#view")); window.scrollTo(0, 0);
  if (kind === "listen" && jaVoice()) speak(q.say, true);   // 시작하면 한 번 들려 준다(소리가 안 나도 다시 듣기 버튼이 있다)
}
function practiceHead(q){
  if (q.kind === "listen"){
    const no = !jaVoice();
    return `${no ? `<p class="k">이 기기에는 일본어 소리가 없어요. 설정에서 확인해 주세요.</p>` : ""}
      <button class="btn big" id="tplay" ${no ? "disabled" : ""} aria-label="다시 듣기" onclick="speak(T.q.say,true)">🔊 다시 듣기</button>
      <p>무슨 뜻일까요?</p>`;
  }
  return `<div class="tbig" lang="ja">${q.prompt}</div><p>이 표지는 무슨 뜻일까요?</p>`;
}
function viewPractice(v){
  const q = T.q, blind = q.kind === "listen" && !jaVoice();   // 소리가 없으면 찍기가 기록되지 않도록 보기도 막는다
  v.innerHTML = `<div class="card center"><button class="btn ghost" onclick="tgo(null,'home')">← 뒤로</button>
    ${practiceHead(q)}
    <div class="topts">${q.options.map((o, i) => `<button class="btn ghost topt" ${blind ? "disabled" : ""} onclick="answerPractice(${i})">${o}</button>`).join("")}</div>
    <div id="tfb" aria-live="polite"></div></div>`;
}
function answerPractice(i){
  if (!T.q || T.answered) return;
  if (T.q.kind === "listen" && !jaVoice()) return;
  T.answered = true;
  const q = T.q, ok = i === q.answer;
  record(ok); save(); beep(ok);
  document.querySelectorAll(".topt").forEach((b, j) => {
    b.disabled = true;
    if (j === q.answer) b.classList.add("good"); else if (j === i) b.classList.add("bad");
    b.textContent = (j === q.answer ? "✓ " : j === i ? "✗ " : "") + q.options[j];
  });
  $("#tfb").innerHTML = `<p>${practiceReveal(q)}</p><button class="btn big" onclick="startPractice('${q.kind}')">다음 ▶</button>`;
}
function practiceReveal(q){
  if (q.kind === "listen"){
    const p = TRAVEL_SCENES.flatMap(s => s.phrases).find(x => x.ja === q.say);
    return p ? `<b lang="ja">${p.ja}</b><br>${p.pron}` : "";
  }
  const k = TRAVEL_KANJI.find(x => x.k === q.prompt);
  return k ? `<b lang="ja">${k.k}</b> · <span lang="ja">${k.kana}</span> · ${k.ko}` : "";
}

function viewKanji(v){
  v.innerHTML = `<div class="card"><button class="btn ghost" onclick="tgo(null,'home')">← 뒤로</button>
    <h2>📖 간판 한자</h2>
    ${TRAVEL_KANJI.map(x => `<div class="krow"><span class="kk" lang="ja">${x.k}</span><span class="kr" lang="ja">${x.kana}</span><span class="km">${x.ko}</span>
      <button class="btn ghost kb" aria-label="${x.ko} 소리 듣기" onclick="speak('${x.kana}',true)">🔊</button></div>`).join("")}</div>`;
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
  const k = kana !== ja && /[一-鿿]/.test(ja) ? `<div class="skana" lang="ja">${kana}</div>` : "";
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
