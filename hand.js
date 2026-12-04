/* 손글씨 채점: KanjiVG 정답 획과 비교 (획 수 · 획순 · 방향 · 모양)
   좌표 공간: 정답 글자 한 칸 = 109x109, 두 글자(요음)는 가로로 이어 붙여 218x109 */
const HAND = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const cache = {};
  const N = 24;                       // 획당 비교 점 개수

  function sample(d, n){
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", d);
    const L = p.getTotalLength(), out = [];
    for (let i = 0; i < n; i++){ const t = p.getPointAtLength(L * i / (n - 1)); out.push([t.x, t.y]); }
    return out;
  }
  /* 글자(1~2자)의 정답 획들: 각 획은 점 배열. 두 번째 글자는 x를 109만큼 이동 */
  function ref(ch){
    if (cache[ch]) return cache[ch];
    const out = [];
    [...ch].forEach((c, ci) => (STROKES[c] || []).forEach(d => out.push(sample(d, 48).map(([x, y]) => [x + 109 * ci, y]))));
    return (cache[ch] = out);
  }
  function resample(pts, n){
    if (pts.length < 2) return Array.from({ length: n }, () => pts[0].slice());
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1];
    if (L < 1e-6) return Array.from({ length: n }, () => pts[0].slice());
    const out = []; let j = 1;
    for (let i = 0; i < n; i++){
      const t = L * i / (n - 1);
      while (j < cum.length - 1 && cum[j] < t) j++;
      const seg = (cum[j] - cum[j - 1]) || 1e-6;
      const u = Math.min(1, Math.max(0, (t - cum[j - 1]) / seg));
      out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u]);
    }
    return out;
  }
  const bbox = strokes => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    strokes.forEach(s => s.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); return s / a.length; };
  const close = d => Math.max(0, Math.min(1, 1 - d / 24));   // 24칸(≈22%) 벗어나면 0점

  /* 캔버스(320px) 위의 배치: 정답 공간 -> 캔버스 */
  function layout(ch){
    const n = [...ch].length, k = n > 1 ? 320 / (109 * n) : 320 / 109;
    return { k, ox: 0, oy: (320 - 109 * k) / 2 };
  }

  /* user: 캔버스 좌표의 획 배열(각 획은 [x,y] 배열). 반환: 점수와 세부 결과 */
  function score(ch, user){
    const R = ref(ch);
    const U = user.filter(s => s.length > 0);
    const res = { score: 0, nUser: U.length, nRef: R.length, countOk: U.length === R.length, orderBad: [], dirBad: [], per: [], reason: "" };
    if (!R.length){ res.reason = "nodata"; return res; }
    if (!U.length){ res.reason = "empty"; return res; }
    // 크기·위치 보정: 내 글씨의 바운딩 박스를 정답에 맞춘다(너무 작게/크게 쓴 경우 대비)
    const L = layout(ch);
    const u109 = U.map(s => s.map(([x, y]) => [(x - L.ox) / L.k, (y - L.oy) / L.k]));
    const bu = bbox(u109), br = bbox(R);
    const du = Math.max(bu.w, bu.h), dr = Math.max(br.w, br.h);
    if (du < 8){ res.reason = "tiny"; return res; }
    const sc = Math.min(2.2, Math.max(0.45, dr / du));
    const U2 = u109.map(s => resample(s.map(([x, y]) => [(x - bu.cx) * sc + br.cx, (y - bu.cy) * sc + br.cy]), N));
    const R2 = R.map(s => resample(s, N));
    const rev = a => a.slice().reverse();

    const m = Math.min(U2.length, R2.length);
    const closeness = [];
    for (let i = 0; i < R2.length; i++){
      if (i < U2.length){
        const d = dist(U2[i], R2[i]), dr2 = dist(U2[i], rev(R2[i]));
        if (dr2 < d * 0.75 && d > 7){ res.dirBad.push(i + 1); closeness.push(close(dr2) * 0.8); }
        else closeness.push(close(d));
        // 순서 오류: 이 획이 다른 정답 획과 훨씬 더 비슷하면 순서가 바뀐 것
        if (U2.length === R2.length && d > 11){
          for (let j = 0; j < R2.length; j++){
            if (j !== i && dist(U2[i], R2[j]) < d * 0.6){ res.orderBad.push(i + 1); break; }
          }
        }
      } else {
        // 빠진 획: 어떤 내 획과도 비슷하지 않으면 0점
        let best = 1e9; U2.forEach(u => { best = Math.min(best, dist(u, R2[i])); });
        closeness.push(close(best) * 0.5);
      }
    }
    // 획이 더 많은 경우: 남는 획은 감점
    const extra = Math.max(0, U2.length - R2.length);
    res.per = closeness.map(x => Math.round(x * 100));
    let sc100 = closeness.reduce((a, b) => a + b, 0) / R2.length;
    if (!res.countOk) sc100 *= Math.max(0.45, 1 - 0.15 * (Math.abs(U2.length - R2.length)));
    if (res.orderBad.length) sc100 *= 0.88;
    sc100 *= Math.max(0.7, 1 - 0.06 * res.dirBad.length);
    res.score = Math.round(Math.max(0, Math.min(1, sc100)) * 100);
    res.extra = extra;
    return res;
  }

  /* 채점 결과를 사람이 읽을 문장으로 */
  function feedback(r){
    if (r.reason === "nodata") return { stars: 0, lines: ["이 글자는 채점 데이터가 없어요."] };
    if (r.reason === "empty") return { stars: 0, lines: ["먼저 글자를 써 주세요."] };
    if (r.reason === "tiny") return { stars: 0, lines: ["글씨가 너무 작아요. 칸을 크게 써 보세요."] };
    const lines = [];
    lines.push(r.countOk ? `✓ 획 수가 맞아요 (${r.nRef}획)` : `✗ 획 수가 달라요: 내가 쓴 ${r.nUser}획 / 정답 ${r.nRef}획`);
    if (r.countOk) lines.push(r.orderBad.length ? `✗ 획순이 달라요 (${r.orderBad.join("·")}번째 획 확인)` : "✓ 획순이 맞아요");
    lines.push(r.dirBad.length ? `✗ ${r.dirBad.join("·")}번째 획은 방향이 반대예요` : "✓ 쓰는 방향이 맞아요");
    const worst = r.per.length ? r.per.reduce((bi, v, i, a) => v < a[bi] ? i : bi, 0) : -1;
    if (worst >= 0 && r.per[worst] < 70) lines.push(`△ ${worst + 1}번째 획의 모양과 위치를 더 비슷하게 써 보세요`);
    else lines.push("✓ 모양이 비슷해요");
    const stars = r.score >= 85 ? 3 : r.score >= 65 ? 2 : 1;
    return { stars, lines };
  }
  return { ref, resample, score, feedback, layout, bbox, N };
})();
