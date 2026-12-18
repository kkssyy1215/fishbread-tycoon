// 붕어빵 골목 그림: 손님·사장님·골목 건물·붕어빵·봉투(app.js가 쓴다)
window.Art = (() => {
  const INK = "#231a16";
  const hashOf = (str) => [...str].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) >>> 0, 7);
  const shade = (c, k) => "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");

  // 손님: 겨울 외투 차림. 이름 해시로 외투 모양·색·머리·모자를 고른다(같은 사람은 늘 같은 모습)
  const SKIN = ["#f7d7bd", "#efc6a2", "#e4b48e", "#d6a27c"];
  const HAIR = ["#231a16", "#3a281c", "#563823", "#6e4a2e"];
  const COATS = ["#2b2f3a", "#2f3e63", "#7d2f3a", "#c79a5b", "#e9e2d2", "#4f6b4e", "#d8a13c", "#d98c8c", "#5e8fb8", "#8a5a8c", "#b7462f", "#6f7a86"];
  const COATS_OLD = ["#6b4a3a", "#7d2f3a", "#4f5a6b", "#8a6a4a", "#5b4a6b", "#3e4a3e"];
  const ACC = ["#e2473b", "#f2c230", "#f4efe4", "#5fae8a", "#7aa7d9", "#e98bb3", "#9a6fd0", "#ef8a3c"];
  const PANTS = ["#2c3142", "#3b4a6b", "#5a4a3c", "#43464d", "#6b7380"];
  const BOOTS = ["#3a2a1f", "#5b3b26", "#2a2a2e", "#c8b59a"];
  function personSvg({ name, age = 30, female = false }) {
    let h = hashOf(name);  // 짧은 이름은 해시 위쪽 비트가 비어 있어 한 번 섞는다
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h = (h ^ (h >>> 16)) >>> 0;
    const pick = (a, s) => a[((h >>> s) ^ (h >>> (s + 13))) % a.length];
    const kid = age < 9, child = age < 14, old = age >= 65;
    const O = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
    const skin = pick(SKIN, 1), coat = pick(old ? COATS_OLD : COATS, 3), acc = pick(ACC, 6), pants = pick(PANTS, 9), boot = pick(BOOTS, 12);
    const hair = old ? "#cfd2da" : name === "Emma" ? "#e7c36a" : pick(HAIR, 15);
    const cut = kid ? 0 : (h >>> 17) % 4;            // 0 짧은 패딩, 1 롱패딩, 2 울 코트, 3 후드 점퍼
    let hat = (h >>> 22) % 8;                         // 0 비니, 1 귀마개, 2 털모자 후드, 3 버킷햇, 4~7 없음
    if (hat === 2 && cut > 1) hat = 0;
    if (hat === 3 && (old || kid)) hat = 4;
    const R = kid ? 10.5 : child ? 9.5 : 8.5, cy = 23 - R + (kid ? 1 : 0.5);
    const dark = shade(coat, 0.78), mitt = h % 2 ? acc : shade(coat, 0.6);

    const hem = cut === 1 ? 71 : cut === 2 ? 61 : cut === 3 ? 52 : 55;
    const quilt = (n) => Array.from({ length: n }, (_, k) => { const y = 32 + k * 8; return `M9.8 ${y} Q20 ${y + 2.5} 30.2 ${y}`; }).join(" ");
    const body = cut === 2
      ? `<path d="M12 24 Q20 21.5 28 24 L31 ${hem} Q20 ${hem + 2.5} 9 ${hem}Z" fill="${coat}" ${O}/>
         <path d="M16 23.5 L20 34 L24 23.5" fill="none" stroke="${dark}" stroke-width="1.4"/>
         <circle cx="21.6" cy="40" r=".9" fill="${INK}"/><circle cx="21.6" cy="47" r=".9" fill="${INK}"/>
         ${female ? `<rect x="9.6" y="43" width="20.8" height="3" fill="${dark}"/>` : ""}`
      : cut === 3
        ? `<ellipse cx="20" cy="23" rx="9.5" ry="3.6" fill="${dark}" ${O}/>
           <path d="M11 24.5 Q20 21 29 24.5 L30 ${hem} Q20 ${hem + 2.5} 10 ${hem}Z" fill="${coat}" ${O}/>
           <path d="M18 25 L17.6 31 M22 25 L22.4 31 M14 44 H26" stroke="${dark}" stroke-width="1.2" fill="none"/>`
        : `<path d="M11 24.5 Q20 20.5 29 24.5 Q32 ${hem - 16} 30.8 ${hem} Q20 ${hem + 3} 9.2 ${hem} Q8 ${hem - 16} 11 24.5Z" fill="${coat}" ${O}/>
           <path d="${quilt(cut === 1 ? 5 : 3)}" stroke="#0003" stroke-width="1.2" fill="none"/>
           <path d="M20 26 V${hem + 1}" stroke="#0002" stroke-width="1"/>`;

    const scarf = cut !== 3 && hat !== 2 && (h >>> 20) % 3 !== 0
      ? `<path d="M12.5 22.6 Q20 27 27.5 22.6 L28 26.4 Q20 31 12 26.4Z" fill="${acc}" ${O}/><path d="M22.6 27.4 L24.6 36.5 L21.2 37 L20.4 28.2Z" fill="${acc}" ${O}/>`
      : "";

    // 머리카락: 뒷머리(얼굴 뒤) + 앞머리(얼굴 위)
    let back = "", front = "";
    const top = cy - R;                               // 정수리 y
    if (old && female) {
      back = "";
      front = [[-7.5, 3], [-6, -0.5], [-2.6, -2.4], [1.6, -2.6], [5.6, -1], [7.8, 2.6]]
        .map(([dx, dy]) => `<circle cx="${20 + dx}" cy="${top + 5 + dy}" r="3.3" fill="${hair}" ${O}/>`).join("")
        + `<ellipse cx="20" cy="${top + 4.6}" rx="7" ry="3.6" fill="${hair}"/>`;
    } else if (old) {
      front = `<path d="M${20 - R + 0.3} ${cy + 1} Q${20 - R} ${cy - 5} ${20 - R + 3} ${cy - 6} L${20 - R + 3.5} ${cy}Z M${20 + R - 0.3} ${cy + 1} Q${20 + R} ${cy - 5} ${20 + R - 3} ${cy - 6} L${20 + R - 3.5} ${cy}Z" fill="${hair}" ${O}/>
               <ellipse cx="17" cy="${top + 2.6}" rx="2.4" ry="1" fill="#fff" opacity=".45"/>`;
    } else if (female) {
      const style = (h >>> 25) % 3;                   // 0 긴 머리, 1 단발, 2 올림머리
      const low = style === 0 ? 29 : style === 1 ? cy + 7.5 : 0;
      if (low) back = `<path d="M${20 - R - 0.5} ${cy - 1} Q${20 - R - 0.5} ${top - 0.5} 20 ${top - 0.5} Q${20 + R + 0.5} ${top - 0.5} ${20 + R + 0.5} ${cy - 1} L${20 + R + 1.2} ${low} Q20 ${low + 2} ${20 - R - 1.2} ${low}Z" fill="${hair}" ${O}/>`;
      else back = `<circle cx="20" cy="${top - 1}" r="3.6" fill="${hair}" ${O}/>`;
      front = `<path d="M${20 - R + 0.2} ${cy + 1} Q${20 - R} ${top} 20 ${top} Q${20 + R} ${top} ${20 + R - 0.2} ${cy + 1} Q${20 + R - 2} ${cy - 4} 22 ${cy - 4.2} Q20.5 ${cy - 1.8} 16 ${cy - 2.4} Q${20 - R + 1.6} ${cy - 2.4} ${20 - R + 0.2} ${cy + 1}Z" fill="${hair}" ${O}/>`;
    } else {
      const style = (h >>> 25) % 2;
      front = style
        ? `<path d="M${20 - R + 0.3} ${cy} Q${20 - R - 1} ${top - 1} 20.5 ${top - 1} Q${20 + R + 1.4} ${top - 0.5} ${20 + R - 0.2} ${cy} Q${20 + R - 2.5} ${cy - 5} 19 ${cy - 4} Q${20 - R + 3} ${cy - 3.5} ${20 - R + 0.3} ${cy}Z" fill="${hair}" ${O}/>`
        : `<path d="M${20 - R + 0.4} ${cy - 0.5} Q${20 - R + 0.4} ${top} 20 ${top} Q${20 + R - 0.4} ${top} ${20 + R - 0.4} ${cy - 0.5} Q${20 + R - 2} ${cy - 4} 23 ${cy - 4.5} Q21 ${cy - 2.6} 16 ${cy - 3.2} Q${20 - R + 2} ${cy - 3.2} ${20 - R + 0.4} ${cy - 0.5}Z" fill="${hair}" ${O}/>`;
    }

    // 모자
    let hood = "", hatTop = "";
    if (hat === 0) {
      const b = shade(acc, 0.82);
      hatTop = `<path d="M${20 - R - 0.6} ${cy - 1} Q${20 - R - 0.6} ${top - 3.5} 20 ${top - 3.5} Q${20 + R + 0.6} ${top - 3.5} ${20 + R + 0.6} ${cy - 1}Z" fill="${acc}" ${O}/>
        <rect x="${20 - R - 1.2}" y="${cy - 4}" width="${2 * R + 2.4}" height="4" rx="2" fill="${b}" ${O}/>
        <circle cx="20" cy="${top - 4}" r="2.6" fill="#f4efe4" ${O}/>`;
      if (!old) front = "";
    } else if (hat === 1) {
      hatTop = `<path d="M${20 - R - 0.4} ${cy + 1} Q${20 - R} ${top - 2} 20 ${top - 2} Q${20 + R} ${top - 2} ${20 + R + 0.4} ${cy + 1}" fill="none" stroke="${INK}" stroke-width="2.6"/>
        <path d="M${20 - R - 0.4} ${cy + 1} Q${20 - R} ${top - 2} 20 ${top - 2} Q${20 + R} ${top - 2} ${20 + R + 0.4} ${cy + 1}" fill="none" stroke="${acc}" stroke-width="1.2"/>
        <circle cx="${20 - R - 0.4}" cy="${cy + 1.5}" r="3.1" fill="${acc}" ${O}/><circle cx="${20 + R + 0.4}" cy="${cy + 1.5}" r="3.1" fill="${acc}" ${O}/>`;
    } else if (hat === 2) {
      hood = `<path d="M${20 - R - 2.5} ${cy + 2} Q${20 - R - 3} ${top - 3.5} 20 ${top - 3.5} Q${20 + R + 3} ${top - 3.5} ${20 + R + 2.5} ${cy + 2} Q${20 + R + 2} ${cy + R + 1.5} 20 ${cy + R + 2} Q${20 - R - 2} ${cy + R + 1.5} ${20 - R - 2.5} ${cy + 2}Z" fill="${coat}" ${O}/>`;
      hatTop = `<circle cx="20" cy="${cy}" r="${R + 0.9}" fill="none" stroke="${INK}" stroke-width="4.2"/><circle cx="20" cy="${cy}" r="${R + 0.9}" fill="none" stroke="#efe6d6" stroke-width="2.4" stroke-dasharray="1.6 .9"/>`;
      front = female && !old ? `<path d="M${20 - R + 1.5} ${cy - 1} Q20 ${top + 1} ${20 + R - 1.5} ${cy - 1} Q20 ${cy - 4} ${20 - R + 1.5} ${cy - 1}Z" fill="${hair}"/>` : "";
      back = "";
    } else if (hat === 3) {
      hatTop = `<path d="M${20 - R + 0.5} ${cy - 2} Q${20 - R + 1} ${top - 3} 20 ${top - 3} Q${20 + R - 1} ${top - 3} ${20 + R - 0.5} ${cy - 2}Z" fill="${acc}" ${O}/>
        <path d="M${20 - R - 3} ${cy - 0.6} Q20 ${cy - 5} ${20 + R + 3} ${cy - 0.6} L${20 + R + 1.5} ${cy + 1} Q20 ${cy - 2.6} ${20 - R - 1.5} ${cy + 1}Z" fill="${shade(acc, 0.85)}" ${O}/>`;
      if (!female) front = "";
    } else if (old && !female && hat === 4) {
      hatTop = `<path d="M${20 - R + 0.2} ${cy - 2} Q${20 - R + 1} ${top - 1.5} 20 ${top - 1.5} Q${20 + R - 1} ${top - 1.5} ${20 + R - 0.2} ${cy - 2} Q20 ${cy - 4} ${20 - R + 0.2} ${cy - 2}Z" fill="${shade(coat, 0.7)}" ${O}/>
        <path d="M${20 - R + 1} ${cy - 2} Q16 ${cy - 4.2} 25 ${cy - 1.8} L23.5 ${cy - 0.4} Q16 ${cy - 2.4} ${20 - R + 1} ${cy - 0.6}Z" fill="${shade(coat, 0.55)}" ${O}/>`;
    }

    const ey = cy + 1, ex = kid ? 3.6 : 3.2, er = kid ? 1.2 : 1;
    const glasses = (old && h % 2) || (!kid && h % 9 === 4)
      ? `<circle cx="${20 - ex}" cy="${ey}" r="2.2" fill="#ffffff26" stroke="${INK}" stroke-width=".9"/><circle cx="${20 + ex}" cy="${ey}" r="2.2" fill="#ffffff26" stroke="${INK}" stroke-width=".9"/><path d="M${20 - ex + 2.2} ${ey} H${20 + ex - 2.2}" stroke="${INK}" stroke-width=".9"/>`
      : "";
    // 얼굴 부품은 .face(고개 돌림), 눈은 .eyes(깜빡임)로 묶는다
    const face = `<g class="face"><g class="eyes"><ellipse cx="${20 - ex}" cy="${ey}" rx="${er * 0.9}" ry="${er * 1.15}" fill="${INK}"/><ellipse cx="${20 + ex}" cy="${ey}" rx="${er * 0.9}" ry="${er * 1.15}" fill="${INK}"/></g>
      <ellipse cx="${20 - ex - 1.8}" cy="${ey + 2.6}" rx="1.7" ry="1.05" fill="#f2786c" opacity=".5"/><ellipse cx="${20 + ex + 1.8}" cy="${ey + 2.6}" rx="1.7" ry="1.05" fill="#f2786c" opacity=".5"/>
      <path d="M18.8 ${ey + 3.4} Q20 ${ey + 4.4} 21.2 ${ey + 3.4}" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>${glasses}</g>`;
    const ears = hat === 2 ? "" : `<circle cx="${20 - R + 0.2}" cy="${cy + 1.2}" r="1.9" fill="${skin}" ${O}/><circle cx="${20 + R - 0.2}" cy="${cy + 1.2}" r="1.9" fill="${skin}" ${O}/>`;
    // 팔은 위팔 + 아래팔(.fore, 팔꿈치에서 굽는다). 다리는 엉덩이에서 돈다. 회전 중심은 style.css
    const arm = (s) => { const m = (x) => (s < 0 ? x : 40 - x);
      return `<g class="arm ${s < 0 ? "l" : "r"}"><path d="M${m(11.8)} 26 Q${m(7.6)} 27 ${m(7.1)} 32 L${m(6.9)} 38 Q${m(9.3)} 39.4 ${m(11.9)} 38 L${m(12.6)} 30Z" fill="${coat}" ${O}/>
        <g class="fore"><path d="M${m(6.9)} 35.6 L${m(6.8)} 45.6 Q${m(9.2)} 47.2 ${m(11.8)} 45.6 L${m(11.9)} 35.6 Q${m(9.3)} 34.6 ${m(6.9)} 35.6Z" fill="${coat}" ${O}/><circle cx="${m(9.3)}" cy="47.6" r="2.7" fill="${mitt}" ${O}/></g></g>`; };
    const leg = (s, x) => `<g class="leg ${s}"><rect x="${x}" y="48" width="5.6" height="28" rx="2.6" fill="${pants}" ${O}/><path d="M${x - 1.6} 74 H${x + 6.4} V79.6 Q${x + 6.4} 81 ${x + 5} 81 H${x - 1.4} Q${x - 2.8} 81 ${x - 2.8} 79.4 V76.6 Q${x - 2.8} 74 ${x - 1.6} 74Z" fill="${boot}" ${O}/></g>`;
    const scale = kid ? 0.62 : child ? 0.76 : age < 18 ? 0.9 : 1;
    // 사람마다 걸음 위상(--ph)과 보폭 빠르기(--sp)가 달라 같이 걸어도 발이 딱 맞지 않는다. 아이는 잰걸음, 노인은 느린 걸음
    const ph = -((h >>> 4) % 1000) / 1000, sp = kid ? 0.78 : old ? 1.18 : 0.93 + ((h >>> 8) % 14) / 100;
    return `<svg class="fig" viewBox="0 0 40 86" width="${Math.round(40 * scale)}" height="${Math.round(86 * scale)}" style="--ph:${ph.toFixed(3)};--sp:${sp.toFixed(2)}" aria-hidden="true">
      <ellipse class="shadow" cx="20" cy="82" rx="12" ry="2.6" fill="#0007"/>
      ${leg("l", 14.2)}${leg("r", 20.2)}
      <g class="up">
        <g class="hb">${hood}${back}</g>${body}${scarf}${arm(-1)}${arm(1)}
        <g class="head">${ears}<circle cx="20" cy="${cy}" r="${R}" fill="${skin}" ${O}/>${face}${front}${hatTop}</g>
      </g>
    </svg>`;
  }

  // 가게 사장님: 가판 뒤에 선 상반신. 왼팔은 손님 부를 때 흔들고, 오른팔은 꼬챙이·집게로 붕어빵을 뒤집거나 봉투를 건넨다
  function keeperSvg(rival) {
    const O = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;
    const skin = rival ? "#efc6a2" : "#f7d7bd";
    const sleeve = rival ? "#b8322a" : "#e9a23b";
    const dy = rival ? 3 : 0;   // 왕사장은 콧수염 때문에 입이 조금 아래
    const arm = (side, x) => `<g class="k-arm ${side}">
        ${side === "r" ? (rival
          ? `<path d="M${x + 5.5} 95 L${x + 20} 108 M${x + 5.5} 95 L${x + 17} 111" stroke="#c9ced6" stroke-width="2.4" stroke-linecap="round"/>`
          : `<path d="M${x + 5.5} 95 L${x + 18} 112" stroke="#c9ced6" stroke-width="2.2" stroke-linecap="round"/>`) : ""}
        <path d="M${x} 66 Q${x} 61 ${x + 5.5} 61 Q${x + 11} 61 ${x + 11} 66 L${x + 11.5} 90 H${x - 0.5}Z" fill="${sleeve}" ${O}/>
        ${rival
          ? `<rect x="${x - 1}" y="83" width="13" height="7" rx="3.5" fill="#f6f1e6" ${O}/><path d="M${x + 3} 86.5 h1 M${x + 7.5} 86.5 h1" stroke="${INK}" stroke-width="1.6"/>`
          : `<rect x="${x - 0.5}" y="78" width="12" height="12" rx="3" fill="#f4efe4" ${O}/><path d="M${x} 82 H${x + 11}" stroke="#e2473b" stroke-width="2"/>`}
        <circle cx="${x + 5.5}" cy="95" r="5" fill="${skin}" ${O}/>
        ${side === "r" ? `<g class="k-bag"><path d="M${x - 1} 98 h13 l1.5 15 h-16z" fill="#e9c98f" ${O}/><path d="M${x + 2} 98 q3.5 -6 7 0" stroke="${INK}" stroke-width="1.6" fill="none"/><path d="M${x + 1.5} 105 h10" stroke="#c99a52" stroke-width="1.4"/></g>` : ""}
      </g>`;
    const torso = rival
      ? `<path d="M8 104 Q6 80 16 66 Q24 60 33 59 L57 59 Q66 60 74 66 Q84 80 82 104 Z" fill="#b8322a" ${O}/>
         <path d="M36 61 L45 104 L54 61Z" fill="#f2e3b8" ${O}/>
         <path d="M41 70 h0 M43 80 h0 M45 90 h0" stroke="#d9a63a" stroke-width="3.4" stroke-linecap="round"/>
         <path d="M13 67 Q24 57 45 60 Q66 57 77 67 Q74 76 62 74 Q54 72 45 66 Q36 72 28 74 Q16 76 13 67Z" fill="#f6f1e6" ${O}/>
         <path d="M20 68 v2.6 M30 66 v2.6 M60 66 v2.6 M70 68 v2.6" stroke="${INK}" stroke-width="1.8"/>
         <path d="M14 97 Q12 86 16 76 M76 97 Q78 86 74 76" stroke="#0003" stroke-width="1.6" fill="none"/>
         <circle cx="64" cy="86" r="7.5" fill="#f2c230" ${O}/><text x="64" y="89.5" text-anchor="middle" font-size="10" font-weight="700" fill="#7a3a10">王</text>`
      : `<path d="M14 104 L15 74 Q17 62 31 60 L59 60 Q73 62 75 74 L76 104 Z" fill="#2f3e63" ${O}/>
         <path d="M15 80 Q30 83 45 82 Q60 83 75 80 M15 92 Q30 95 45 94 Q60 95 75 92" stroke="#0003" stroke-width="1.5" fill="none"/>
         <path d="M33 58 Q45 66 57 58 L54 63 Q45 69 36 63Z" fill="#e9a23b" ${O}/>
         <path d="M30 67 L60 67 L62.5 104 L27.5 104Z" fill="#fbf3e2" ${O}/><rect x="30.4" y="67.6" width="29.2" height="4" fill="#e2473b"/>
         <path d="M31 67 L36 58 M59 67 L54 58" stroke="#fbf3e2" stroke-width="3"/>
         <path d="M33 99 H57" stroke="#0001" stroke-width="2"/>
         <path d="M4 12 Q12 2 26 6 L36 2 L33 12 L36 22 L26 18 Q12 22 4 12Z" transform="translate(36 81) scale(.5)" fill="#e7a548" stroke="#a86a22" stroke-width="2.4"/>`;
    const head = rival
      ? `<path d="M26 36 Q22 30 26.5 26 Q26 21 31.5 20.5 Q30 27 32.5 31 Q28 31 26 36Z M64 36 Q68 30 63.5 26 Q64 21 58.5 20.5 Q60 27 57.5 31 Q62 31 64 36Z" fill="#8f8f96" ${O}/>
         <ellipse cx="38" cy="21.5" rx="5" ry="2.2" fill="#fff" opacity=".5"/>
         <g transform="rotate(-8 45 14)"><path d="M31 18 L32.5 3 L38.5 10 L45 0 L51.5 10 L57.5 3 L59 18 Z" fill="#f2c230" ${O}/><rect x="31" y="14.5" width="28" height="4.5" rx="1.5" fill="#d99a1c" ${O}/>
           <circle cx="45" cy="9.5" r="2" fill="#e2473b" stroke="${INK}" stroke-width="1"/><circle cx="37.5" cy="16.7" r="1.2" fill="#5fae8a"/><circle cx="52.5" cy="16.7" r="1.2" fill="#7aa7d9"/></g>
         <path d="M32 29 L41 31 M49 31 L58 29" stroke="#3a3a3a" stroke-width="3.4" stroke-linecap="round"/>
         <path d="M36 52 Q45 56 54 52" stroke="#0004" stroke-width="1.4" fill="none"/>`
      : `<path d="M26.5 34 Q25.5 17 45 15.5 Q64.5 17 63.5 34 Q58 26 45 27 Q32 26 26.5 34Z" fill="#3a281c" ${O}/>
         <path d="M25.5 30 Q25 12.5 45 11.5 Q65 12.5 64.5 30 Q45 22.5 25.5 30Z" fill="#e2473b" ${O}/>
         <circle cx="35" cy="20" r="1.3" fill="#fbf3e2"/><circle cx="45" cy="16.5" r="1.3" fill="#fbf3e2"/><circle cx="55" cy="20" r="1.3" fill="#fbf3e2"/><circle cx="40" cy="24.5" r="1.1" fill="#fbf3e2"/><circle cx="50" cy="24.5" r="1.1" fill="#fbf3e2"/>
         <path d="M62 21 L72.5 15 L70.5 23Z M62 24 L71.5 28.5 L63 30Z" fill="#e2473b" ${O}/>
         <path d="M34 30 Q38 28 41 30 M49 30 Q52 28 56 30" stroke="#3a281c" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    return `<svg class="kfig" viewBox="0 0 90 104" aria-hidden="true">
      <g class="k-all">
        <rect x="39" y="48" width="12" height="13" fill="${skin}" ${O}/>
        ${torso}
        <g class="k-head">
          <circle cx="26.5" cy="37" r="4.5" fill="${skin}" ${O}/><circle cx="63.5" cy="37" r="4.5" fill="${skin}" ${O}/>
          <circle cx="45" cy="34" r="19" fill="${skin}" ${O}/>
          ${head}
          <g class="k-eyes"><ellipse cx="38" cy="36.5" rx="2.2" ry="${rival ? 2 : 2.8}" fill="${INK}"/><ellipse cx="52" cy="36.5" rx="2.2" ry="${rival ? 2 : 2.8}" fill="${INK}"/><circle cx="38.8" cy="35.4" r=".85" fill="#fff"/><circle cx="52.8" cy="35.4" r=".85" fill="#fff"/></g>
          <path class="k-happy" d="M35.5 37 Q38 33 40.5 37 M49.5 37 Q52 33 54.5 37" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
          <ellipse cx="31.5" cy="42.5" rx="3.4" ry="2" fill="#f2786c" opacity=".5"/><ellipse cx="58.5" cy="42.5" rx="3.4" ry="2" fill="#f2786c" opacity=".5"/>
          <path class="k-smile" d="M40 ${43.5 + dy} Q45 ${47.5 + dy} 50 ${43.5 + dy}" stroke="#7a3a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <g class="k-open"><path d="M40 ${43 + dy} Q45 ${52 + dy} 50 ${43 + dy} Z" fill="#7a2a1a" ${O}/><ellipse cx="45" cy="${47.8 + dy}" rx="2.6" ry="1.4" fill="#f2786c"/></g>
          ${rival ? `<path d="M34 43 Q39.5 38 45 41.5 Q50.5 38 56 43 Q52 47 45 44.5 Q38 47 34 43Z" fill="#4a3a30" ${O}/>` : ""}
          <path class="k-sweat" d="M30 24 Q26 31 30 33 Q34 31 30 24Z" fill="#8fd3ff" ${O}/>
        </g>
        ${arm("l", rival ? 7 : 11)}${arm("r", rival ? 72 : 68)}
      </g>
    </svg>`;
  }

  // 골목 건물: 2~4층 상가 건물, 1층 간판·셔터, 지붕 눈, 전봇대와 전깃줄, 전구 줄(고정 씨앗이라 늘 같은 모양)
  function drawSkyline() {
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const W = 1200, G = 200;
    const WALLS = ["#2a3150", "#30304c", "#26384f", "#3a3046", "#2d3b52"];
    const SIGNS = [["세탁소", "#3f7fbf"], ["분식", "#d0493a"], ["철물점", "#4f8a5b"], ["약국", "#2f8f7a"], ["만두", "#c9822f"], ["복덕방", "#6a5aa8"], ["미용실", "#c35a8a"], ["문방구", "#c99a2a"], ["슈퍼", "#3a6fb0"], ["떡집", "#b5543a"]];
    const VSIGNS = [["노래방", "#ff8fb4"], ["당구장", "#7fe0ff"], ["기원", "#ffd36b"], ["학원", "#9dffb8"]];
    let x = -14, out = "", i = 0;
    while (x < W) {
      const w = Math.round(104 + rnd() * 70), floors = 2 + Math.floor(rnd() * 3), top = G - 36 - floors * 30;
      const wall = WALLS[i % WALLS.length], [sign, sc] = SIGNS[i % SIGNS.length];
      out += `<rect x="${x}" y="${top}" width="${w}" height="${G - top}" fill="${wall}"/>`
        + `<rect x="${x - 2}" y="${top - 4}" width="${w + 4}" height="5" fill="${shade(wall, 1.3)}"/>`
        + `<path d="M${x - 3} ${top - 3} q${w * 0.25} -5 ${w * 0.5} -2 t${w * 0.5 + 6} 0 v2.5 h-${w + 6}z" fill="#e9eef8"/>`;
      const roof = rnd();
      if (roof < 0.4) out += `<rect x="${x + w * 0.62}" y="${top - 22}" width="24" height="15" rx="4" fill="#3c4766"/><path d="M${x + w * 0.62 + 4} ${top - 7} v4 M${x + w * 0.62 + 20} ${top - 7} v4" stroke="#3c4766" stroke-width="2"/><rect x="${x + w * 0.62 - 1}" y="${top - 24}" width="26" height="4" rx="2" fill="#e9eef8"/>`;
      else if (roof < 0.7) out += `<path d="M${x + w * 0.3} ${top - 4} v-20 M${x + w * 0.3 - 8} ${top - 18} h16 M${x + w * 0.3 - 5} ${top - 12} h10" stroke="#1c2238" stroke-width="1.6"/>`;
      for (let f = 0; f < floors; f += 1) {
        const wy = top + 8 + f * 30, n = Math.max(2, Math.floor((w - 12) / 30)), gap = (w - n * 18) / (n + 1);
        for (let k = 0; k < n; k += 1) {
          const wx = x + gap + k * (18 + gap), r = rnd();
          const glass = r < 0.42 ? "#ffcf7f" : r < 0.52 ? "#8fb8ff" : "#1b2240";
          out += `<rect x="${wx}" y="${wy}" width="18" height="15" rx="1.5" fill="${glass}" stroke="#171c30" stroke-width="1.5"/>`;
          if (r < 0.42) out += `<rect x="${wx + (rnd() < 0.5 ? 1 : 10)}" y="${wy + 1}" width="7" height="13" fill="#e8a95a"/>`;
          if (r < 0.52) out += `<path d="M${wx + 9} ${wy} v15" stroke="#171c30" stroke-width="1"/>`;
          out += `<rect x="${wx - 1.5}" y="${wy + 15}" width="21" height="2.2" rx="1" fill="#dfe6f2"/>`;
        }
        if (rnd() < 0.3) out += `<rect x="${x + w - 26}" y="${wy + 19}" width="16" height="9" rx="1" fill="#59647f"/><circle cx="${x + w - 18}" cy="${wy + 23.5}" r="3" fill="none" stroke="#2a3150"/>`;
      }
      // 1층: 간판 + 불 켜진 가게 유리창 또는 내린 셔터
      const sy = G - 36, lit = i % 3 !== 1;
      out += `<rect x="${x + 4}" y="${sy}" width="${w - 8}" height="13" rx="2" fill="${lit ? sc : shade(sc, 0.5)}"/>`
        + `<text x="${x + w / 2}" y="${sy + 10.5}" text-anchor="middle" font-size="10" fill="${lit ? "#fffaf0" : "#ffffff66"}">${sign}</text>`
        + (lit
          ? `<rect x="${x + 8}" y="${sy + 16}" width="${w - 16}" height="20" fill="#ffd99a"/><path d="M${x + 8 + (w - 16) / 3} ${sy + 16} v20 M${x + 8 + (2 * (w - 16)) / 3} ${sy + 16} v20" stroke="#8a5a32" stroke-width="2"/><rect x="${x + 8}" y="${sy + 16}" width="${w - 16}" height="20" fill="none" stroke="#171c30" stroke-width="2"/>`
          : `<rect x="${x + 8}" y="${sy + 16}" width="${w - 16}" height="20" fill="#525a74"/><path d="${Array.from({ length: 6 }, (_, k) => `M${x + 8} ${sy + 19 + k * 3}h${w - 16}`).join("")}" stroke="#3d445c" stroke-width="1"/>`);
      if (i % 3 === 2) { // 세로 간판(네온)
        const [vs, vc] = VSIGNS[(i / 3) % VSIGNS.length | 0], vx = x + w - 18, vy = top + 10;
        out += `<rect x="${vx}" y="${vy}" width="14" height="${vs.length * 13 + 6}" rx="2" fill="#1a1e33" stroke="${vc}" stroke-width="1.5"/>`
          + [...vs].map((ch, k) => `<text x="${vx + 7}" y="${vy + 14 + k * 13}" text-anchor="middle" font-size="11" fill="${vc}">${ch}</text>`).join("");
      }
      x += w + 3 + Math.round(rnd() * 5); i += 1;
    }
    // 전봇대·전깃줄·전구 줄
    const poles = [170, 610, 1040];
    let wires = "", bulbs = "";
    const pts = [-30, ...poles, W + 30];
    for (let k = 0; k < pts.length - 1; k += 1) {
      const a = pts[k], b = pts[k + 1], m = (a + b) / 2;
      wires += `M${a} 36 Q${m} 58 ${b} 36 M${a} 44 Q${m} 70 ${b} 44 `;
      const colors = ["#ffd36b", "#ff8f7a", "#9de6c0", "#ffe9b0"];
      for (let t = 0.06; t < 1; t += 0.085) {
        const bx = (1 - t) * (1 - t) * a + 2 * (1 - t) * t * m + t * t * b, by = (1 - t) * (1 - t) * 52 + 2 * (1 - t) * t * 84 + t * t * 52;
        bulbs += `<path d="M${bx} ${by - 2} v3" stroke="#151a2c" stroke-width="1"/><circle cx="${bx}" cy="${by + 3}" r="3" fill="${colors[Math.round(t * 12) % 4]}" class="lamp"/>`;
      }
      wires += `M${a} 52 Q${m} 84 ${b} 52 `;
    }
    const poleSvg = poles.map((p) => `<rect x="${p - 3.5}" y="22" width="7" height="${G - 22}" fill="#171b2c"/><rect x="${p - 20}" y="32" width="40" height="4" fill="#171b2c"/><rect x="${p - 14}" y="40" width="28" height="3" fill="#171b2c"/><circle cx="${p - 16}" cy="31" r="2" fill="#9aa3b8"/><circle cx="${p + 16}" cy="31" r="2" fill="#9aa3b8"/><rect x="${p - 3.5}" y="22" width="7" height="3" fill="#e9eef8"/>`).join("")
      + `<rect x="${poles[1] + 4}" y="58" width="12" height="18" rx="3" fill="#3a4258"/><path d="M${poles[1] - 3.5} 120 h7 M${poles[1] - 3.5} 128 h7 M${poles[1] - 3.5} 136 h7" stroke="#2b3044" stroke-width="2"/>`;
    document.querySelector("#street .skyline").innerHTML =
      `<svg viewBox="0 0 ${W} ${G}" preserveAspectRatio="xMidYMax slice">
        <circle cx="790" cy="34" r="30" fill="#fff3d6" opacity=".08"/><circle cx="790" cy="34" r="12" fill="#fff3d6"/><circle cx="785" cy="31" r="2.4" fill="#e9dcbc"/><circle cx="794" cy="38" r="1.6" fill="#e9dcbc"/>
        ${out}${poleSvg}<path d="${wires}" stroke="#121626" stroke-width="1.3" fill="none"/>${bulbs}
      </svg>`;
  }

  const FISH = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M4 12 Q12 2 26 6 L36 2 L33 12 L36 22 L26 18 Q12 22 4 12Z" fill="#e7a548" stroke="#a86a22" stroke-width="1.5"/><path d="M15 8 Q18 12 15 16 M20 7 Q23 12 20 17" stroke="#c9852f" fill="none"/><circle cx="10" cy="10.5" r="1.6" fill="#5a3410"/></svg>';
  const BAG = (color) => `<svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true"><path d="M6 7 Q10 0 14 7" stroke="#5a3410" stroke-width="2" fill="none"/><rect x="2" y="6" width="16" height="15" rx="2" fill="${color}" stroke="#5a3410"/></svg>`;
  return { personSvg, keeperSvg, drawSkyline, FISH, BAG };
})();
