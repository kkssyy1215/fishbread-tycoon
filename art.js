// 붕어빵 골목 그림: 손님·사장님·골목 건물·붕어빵·봉투(app.js가 쓴다)
window.Art = (() => {
  // 사람 그림: 나이·성별로 키와 머리 모양, 이름으로 옷 색을 정한다(같은 사람은 늘 같은 모습)
  const SKIN = ["#f6d3b3", "#efc4a0", "#e8b98f"];
  const TOPS = ["#e86a5a", "#4f8fd6", "#f2b843", "#6bbf8a", "#8e6fd6", "#e98bb3", "#3d4a5c", "#d9734e", "#5bb5c9", "#a0c35a"];
  const BOTTOMS = ["#3d4a5c", "#2f3d6b", "#6b5a48", "#4a4a4a", "#7b8794", "#2d5b4f"];
  const hashOf = (str) => [...str].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) >>> 0, 7);
  function personSvg({ name, age = 30, female = false, apron = false, crown = false }) {
    const h = hashOf(name);
    const O = 'stroke="#2b1d14" stroke-width="1.6" stroke-linejoin="round"';
    const skin = SKIN[h % 3], top = TOPS[h % TOPS.length], bottom = BOTTOMS[(h >> 3) % BOTTOMS.length];
    const hair = age >= 65 ? "#d8d8de" : name === "Emma" ? "#ecc76a" : ["#2b2118", "#3d2a1c", "#5a3a22"][(h >> 5) % 3];
    const scarf = !apron && h % 3 === 0 ? TOPS[(h >> 7) % TOPS.length] : "";
    const beanie = !apron && !crown && age < 65 && h % 4 === 1 ? TOPS[(h >> 9) % TOPS.length] : "";
    const scale = age < 9 ? 0.62 : age < 14 ? 0.76 : age < 18 ? 0.9 : 1;
    // 겨울 외투: 여자는 아래로 퍼지는 코트, 남자는 패딩(가로 누빔선)
    const body = female && age >= 9
      ? `<path d="M12 26 Q20 22 28 26 L31 57 Q20 59 9 57 Z" fill="${top}" ${O}/><path d="M20 27 V57" stroke="#0003"/>`
      : `<rect x="10.5" y="25.5" width="19" height="29" rx="7" fill="${top}" ${O}/><path d="M11 34 H29 M11 42 H29 M11 49 H29" stroke="#0002" stroke-width="1.5"/>`;
    const longHair = female ? `<path d="M9 15 A11 11 0 0 1 31 15 L31.5 ${age >= 65 ? 23 : 32} Q20 35 8.5 ${age >= 65 ? 23 : 32} Z" fill="${hair}" ${O}/>` : "";
    const hat = crown ? `<path d="M11 8 L13.5 1 L17 5 L20 -0.5 L23 5 L26.5 1 L29 8 Z" fill="#f2c230" ${O}/>`
      : apron ? `<path d="M9.5 12 Q20 1 30.5 12 L30.5 14 L9.5 14Z" fill="#fff" ${O}/>`
      : beanie ? `<path d="M9 14 Q9 3.5 20 3.5 Q31 3.5 31 14 Z" fill="${beanie}" ${O}/><rect x="8.5" y="11.5" width="23" height="4" rx="2" fill="${beanie}" ${O}/><circle cx="20" cy="3" r="2.6" fill="#fff" ${O}/>`
      : `<path d="M9.5 15 A10.5 10.5 0 0 1 30.5 15 Q26 8.5 20 9.5 Q14 8.5 9.5 15 Z" fill="${hair}" ${O}/>`;
    return `<svg class="fig" viewBox="0 0 40 86" width="${Math.round(40 * scale)}" height="${Math.round(86 * scale)}" aria-hidden="true">
      <ellipse cx="20" cy="82" rx="13" ry="3" fill="#0005"/>
      <g class="leg l"><rect x="13" y="50" width="6" height="27" rx="3" fill="${bottom}" ${O}/><rect x="11" y="75" width="9" height="5.5" rx="2.7" fill="#3a2a1a" ${O}/></g>
      <g class="leg r"><rect x="21" y="50" width="6" height="27" rx="3" fill="${bottom}" ${O}/><rect x="20" y="75" width="9" height="5.5" rx="2.7" fill="#3a2a1a" ${O}/></g>
      <g class="arm l"><rect x="6.5" y="27" width="5.5" height="21" rx="2.7" fill="${top}" ${O}/><circle cx="9.3" cy="48.5" r="2.7" fill="${skin}" ${O}/></g>
      <g class="arm r"><rect x="28" y="27" width="5.5" height="21" rx="2.7" fill="${top}" ${O}/><circle cx="30.7" cy="48.5" r="2.7" fill="${skin}" ${O}/></g>
      ${longHair}${body}
      ${apron ? `<path d="M14 31 h12 v21 q-6 3 -12 0z" fill="#fffdf7" ${O}/>` : ""}
      ${scarf ? `<path d="M13 24 Q20 28 27 24 L27 28 Q20 31 13 28 Z" fill="${scarf}" ${O}/><path d="M23 28 l2 9 l-4 0 z" fill="${scarf}" ${O}/>` : ""}
      <circle cx="20" cy="15" r="10" fill="${skin}" ${O}/>
      ${hat}
      <circle cx="16.5" cy="16.5" r="1.4" fill="#2b2118"/><circle cx="23.5" cy="16.5" r="1.4" fill="#2b2118"/>
      <circle cx="17" cy="16" r=".45" fill="#fff"/><circle cx="24" cy="16" r=".45" fill="#fff"/>
      <path d="M18 20.3 Q20 21.8 22 20.3" stroke="#8a4a2a" stroke-width="1.1" fill="none" stroke-linecap="round"/>
      <ellipse cx="14.3" cy="19.4" rx="1.9" ry="1.3" fill="#ff9a8f" opacity=".55"/><ellipse cx="25.7" cy="19.4" rx="1.9" ry="1.3" fill="#ff9a8f" opacity=".55"/>
    </svg>`;
  }
  // 가게 사장님: 가판 뒤에 선 상반신. 왼팔은 손님 부를 때 흔들고, 오른팔은 꼬챙이·집게로 붕어빵을 뒤집거나 봉투를 건넨다
  function keeperSvg(rival) {
    const O = 'stroke="#2b1d14" stroke-width="1.8" stroke-linejoin="round"';
    const skin = rival ? "#efc4a0" : "#f6d3b3";
    const cloth = rival ? "url(#k-check)" : "#f2b134", toshi = rival ? "#2f3d6b" : "#f18bb0";
    const dy = rival ? 3 : 0;   // 왕사장은 콧수염 때문에 입이 조금 아래
    const arm = (side, x) => `<g class="k-arm ${side}">
        ${side === "r" ? (rival
          ? `<path d="M${x + 5.5} 95 L${x + 20} 108 M${x + 5.5} 95 L${x + 17} 111" stroke="#9aa3ad" stroke-width="2.4" stroke-linecap="round"/>`
          : `<path d="M${x + 5.5} 95 L${x + 18} 112" stroke="#9aa3ad" stroke-width="2.2" stroke-linecap="round"/>`) : ""}
        <rect x="${x}" y="62" width="11" height="30" rx="5.5" fill="${cloth}" ${O}/>
        <rect x="${x - 0.5}" y="80" width="12" height="10" rx="3" fill="${toshi}" ${O}/>
        <circle cx="${x + 5.5}" cy="95" r="5" fill="${skin}" ${O}/>
        ${side === "r" ? `<g class="k-bag"><path d="M${x - 1} 98 h13 l1.5 15 h-16z" fill="#f3d9a8" ${O}/><path d="M${x + 2} 98 q3.5 -6 7 0" stroke="#2b1d14" stroke-width="1.6" fill="none"/></g>` : ""}
      </g>`;
    const torso = rival
      ? `<path d="M8 104 Q6 80 16 66 Q24 60 33 59 L57 59 Q66 60 74 66 Q84 80 82 104 Z" fill="url(#k-check)" ${O}/>
         <path d="M8 104 Q6 80 16 66 Q24 60 33 59 L38 59 L40 104Z M82 104 Q84 80 74 66 Q66 60 57 59 L52 59 L50 104Z" fill="#c9372c" ${O}/>
         <path d="M12 78 H39 M10 90 H40 M51 78 H78 M50 90 H80" stroke="#0003" stroke-width="1.5"/>
         <path d="M37 60 Q45 71 53 60" stroke="#f2c230" stroke-width="2" fill="none"/>
         <circle cx="65" cy="83" r="7.5" fill="#f2c230" ${O}/><text x="65" y="86.5" text-anchor="middle" font-size="10" font-weight="700" fill="#7a3a10">王</text>`
      : `<path d="M14 104 L15 74 Q17 62 31 60 L59 60 Q73 62 75 74 L76 104 Z" fill="#f2b134" ${O}/>
         <rect x="36" y="55" width="18" height="8" rx="3.5" fill="#d9952a" ${O}/>
         <path d="M30 66 L60 66 L62 104 L28 104Z" fill="#fffaf0" ${O}/><rect x="30.5" y="66.5" width="29" height="4" fill="#e2473b"/>
         <path d="M31 66 L37 57 M59 66 L53 57" stroke="#fffaf0" stroke-width="3"/>
         <path d="M4 12 Q12 2 26 6 L36 2 L33 12 L36 22 L26 18 Q12 22 4 12Z" transform="translate(36 81) scale(.5)" fill="#e7a548" stroke="#a86a22" stroke-width="2.4"/>`;
    const head = rival
      ? `<path d="M25 33 Q21 29 26 26 Q25 21 31 21 Q29 27 32 31 Q28 30 25 33Z M65 33 Q69 29 64 26 Q65 21 59 21 Q61 27 58 31 Q62 30 65 33Z" fill="#6b6b6b" ${O}/>
         <ellipse cx="38" cy="22" rx="5" ry="2.4" fill="#fff" opacity=".45"/>
         <g transform="rotate(-9 45 14)"><path d="M33 17 L35 5 L40 10.5 L45 2 L50 10.5 L55 5 L57 17 Z" fill="#f2c230" ${O}/><circle cx="45" cy="12.5" r="1.9" fill="#e2473b"/></g>
         <path d="M32 29 L41 31 M49 31 L58 29" stroke="#3a3a3a" stroke-width="3.2" stroke-linecap="round"/>
         <path d="M36 52 Q45 56 54 52" stroke="#0004" stroke-width="1.4" fill="none"/>`
      : `<path d="M27 33 Q26 18 45 16 Q64 18 63 33 Q58 26 45 27 Q32 26 27 33Z" fill="#3a2618" ${O}/>
         <path d="M25.5 30 Q25 13 45 12 Q65 13 64.5 30 Q45 23 25.5 30Z" fill="#e2473b" ${O}/>
         <circle cx="36" cy="19" r="1.3" fill="#fff"/><circle cx="45" cy="16" r="1.3" fill="#fff"/><circle cx="54" cy="19" r="1.3" fill="#fff"/><circle cx="40" cy="24" r="1.1" fill="#fff"/><circle cx="51" cy="24" r="1.1" fill="#fff"/>
         <path d="M62 21 L72 15 L70 23Z M62 24 L71 28 L63 30Z" fill="#e2473b" ${O}/>
         <path d="M34 29.5 Q38 27.5 41 29.5 M49 29.5 Q52 27.5 56 29.5" stroke="#3a2618" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
    return `<svg class="kfig" viewBox="0 0 90 104" aria-hidden="true">
      ${rival ? '<defs><pattern id="k-check" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e9e3d6"/><path d="M0 .5H6M0 3.5H6M.5 0V6M3.5 0V6" stroke="#9fb3c8"/></pattern></defs>' : ""}
      <g class="k-all">
        <rect x="39" y="48" width="12" height="13" fill="${skin}" ${O}/>
        ${torso}
        <g class="k-head">
          <circle cx="26.5" cy="37" r="4.5" fill="${skin}" ${O}/><circle cx="63.5" cy="37" r="4.5" fill="${skin}" ${O}/>
          <circle cx="45" cy="34" r="19" fill="${skin}" ${O}/>
          ${head}
          <g class="k-eyes"><ellipse cx="38" cy="36" rx="2.4" ry="${rival ? 2 : 3}" fill="#2b1d14"/><ellipse cx="52" cy="36" rx="2.4" ry="${rival ? 2 : 3}" fill="#2b1d14"/><circle cx="38.8" cy="35" r=".9" fill="#fff"/><circle cx="52.8" cy="35" r=".9" fill="#fff"/></g>
          <path class="k-happy" d="M35.5 37 Q38 33 40.5 37 M49.5 37 Q52 33 54.5 37" stroke="#2b1d14" stroke-width="2" fill="none" stroke-linecap="round"/>
          <ellipse cx="32" cy="42" rx="3.2" ry="2" fill="#ff8f86" opacity=".55"/><ellipse cx="58" cy="42" rx="3.2" ry="2" fill="#ff8f86" opacity=".55"/>
          <path class="k-smile" d="M40 ${43.5 + dy} Q45 ${47.5 + dy} 50 ${43.5 + dy}" stroke="#7a3a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <g class="k-open"><path d="M40 ${43 + dy} Q45 ${52 + dy} 50 ${43 + dy} Z" fill="#7a2a1a" ${O}/><ellipse cx="45" cy="${47.8 + dy}" rx="2.6" ry="1.4" fill="#ff8f86"/></g>
          ${rival ? `<path d="M35 43 Q40 38.5 45 42 Q50 38.5 55 43 Q50 46.5 45 44.5 Q40 46.5 35 43Z" fill="#3b2a20" ${O}/>` : ""}
          <path class="k-sweat" d="M30 24 Q26 31 30 33 Q34 31 30 24Z" fill="#8fd3ff" ${O}/>
        </g>
        ${arm("l", rival ? 7 : 11)}${arm("r", rival ? 72 : 68)}
      </g>
    </svg>`;
  }
  // 골목 건물: 창문에 불 켜진 실루엣과 전구 줄(같은 모양이 늘 나오게 고정 씨앗)
  function drawSkyline() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    let x = 0, out = "";
    while (x < 1000) {
      const w = 60 + rnd() * 80, top = 18 + rnd() * 45, shade = ["#232246", "#2a2850", "#1f1e3e"][Math.floor(rnd() * 3)];
      out += `<rect x="${x}" y="${top}" width="${w - 4}" height="${100 - top}" fill="${shade}"/>`;
      for (let wy = top + 8; wy < 86; wy += 14) {
        for (let wx = x + 8; wx < x + w - 16; wx += 16) {
          const lit = rnd() < 0.45;
          out += `<rect x="${wx}" y="${wy}" width="8" height="8" rx="1" fill="${lit ? (rnd() < 0.7 ? "#ffcf7a" : "#a9d6ff") : "#17163a"}" opacity="${lit ? 0.9 : 1}"/>`;
        }
      }
      x += w;
    }
    let lights = '<path d="M0 30 Q125 52 250 32 T500 32 T750 32 T1000 30" stroke="#151330" stroke-width="1.5" fill="none"/>';
    const colors = ["#ffcf5a", "#ff7f74", "#8fe3b8", "#b49cff"];
    for (let i = 0; i < 40; i += 1) {
      const t = i / 40, lx = t * 1000, ly = 32 + Math.sin(t * Math.PI * 4 + Math.PI / 2) * -9 + 4;
      lights += `<circle cx="${lx + 12}" cy="${ly}" r="3.2" fill="${colors[i % 4]}" class="lamp"/>`;
    }
    document.querySelector("#street .skyline").innerHTML =
      `<svg viewBox="0 0 1000 100" preserveAspectRatio="none">${out}<rect y="96" width="1000" height="4" fill="#151330"/>${lights}</svg>`;
  }
  const FISH = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M4 12 Q12 2 26 6 L36 2 L33 12 L36 22 L26 18 Q12 22 4 12Z" fill="#e7a548" stroke="#a86a22" stroke-width="1.5"/><path d="M15 8 Q18 12 15 16 M20 7 Q23 12 20 17" stroke="#c9852f" fill="none"/><circle cx="10" cy="10.5" r="1.6" fill="#5a3410"/></svg>';
  const BAG = (color) => `<svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true"><path d="M6 7 Q10 0 14 7" stroke="#5a3410" stroke-width="2" fill="none"/><rect x="2" y="6" width="16" height="15" rx="2" fill="${color}" stroke="#5a3410"/></svg>`;
  return { personSvg, keeperSvg, drawSkyline, FISH, BAG };
})();
