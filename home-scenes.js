// 首頁火車每節車廂的顏色與窗景插畫（build-home.js 使用），以 public/tools.json 的 path 對應。
// 新專區沒有畫窗景也沒關係，會自動改用 tools.json 的圖示。畫布 360×190，class 開頭 s- 的元素在車廂靠站時會動。
'use strict';

const sky = (a, b) => `<rect width="360" height="190" fill="${a}"/><rect y="105" width="360" height="85" fill="${b}"/>`;
const lantern = (x, y, s, cls) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="${cls}"><path d="M-15-22Q0-32 15-22L19 14Q0 21-19 14Z" fill="#f26b2c"/><path d="M-6-26Q0-29 6-26L8 17Q0 19-8 17Z" fill="#ffb547"/><ellipse cy="15" rx="13" ry="4" fill="#fff0b8"/></g></g>`;
const stall = (x, c, goods) => `<g transform="translate(${x} 0)"><path d="M6 86V172M98 86V172" stroke="#7a5236" stroke-width="5"/><path d="M4 126H100V172H4Z" fill="#b98557"/><path d="M4 126H100V134H4Z" fill="#8f6240"/>${goods}<path d="M8 58H96L106 88H-2Z" fill="${c}"/><path d="M26 58H43L41 88H19ZM61 58H78L85 88H63Z" fill="#fff"/><path d="M-2 88a10.800 9 0 0 0 21.600 0a10.800 9 0 0 0 21.600 0a10.800 9 0 0 0 21.600 0a10.800 9 0 0 0 21.600 0a10.800 9 0 0 0 21.600 0Z" fill="${c}"/></g>`;
const dots = (list, r, c) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const flap = (x, n, i) => `<g transform="translate(${x} 58)"><g class="s-flap" style="animation-delay:${i * 0.12}s"><rect width="56" height="78" rx="7" fill="#15233f"/><path d="M0 39H56" stroke="#3d5077" stroke-width="2"/><text x="28" y="58" text-anchor="middle" font-size="54" font-weight="800" fill="#ffd75e" font-family="ui-monospace,Menlo,Consolas,monospace">${n}</text></g></g>`;

module.exports = {
  // 平溪天燈
  '/events/': { color: '#b8400f', art: sky('#ffd9a0', '#ffc27d') +
    '<circle cx="284" cy="62" r="25" fill="#fff3cf"/><path d="M0 128L62 74L118 122L184 66L262 126L312 92L360 124V190H0Z" fill="#d98a5b"/><path d="M0 152Q90 116 180 146T360 138V190H0Z" fill="#8c5a4a"/>' +
    lantern(92, 78, 1.35, 's-rise') + lantern(182, 52, 0.95, 's-rise s-b') + lantern(246, 104, 0.7, 's-rise s-c') + lantern(38, 42, 0.6, 's-rise s-c') +
    '<g fill="#4e3029"><path d="M150 190V171q0-9 8-9t8 9V190ZM172 190V176q0-7 6-7t6 7V190ZM132 190V178q0-6 6-6t6 6V190Z"/><circle cx="158" cy="155" r="7"/><circle cx="178" cy="164" r="5.500"/><circle cx="138" cy="167" r="5"/></g>' },
  // 山間民宿
  '/bnb/': { color: '#86521c', art: sky('#cfeaf2', '#d9efdc') +
    '<path d="M0 120L70 44L128 104L196 34L290 118L330 86L360 108V190H0Z" fill="#8dbfae"/><path d="M0 150Q100 116 200 142T360 132V190H0Z" fill="#6aa570"/>' +
    '<path d="M108 100H252V166H108Z" fill="#fff6e3"/><path d="M92 104L180 48L268 104Z" fill="#b5522e"/><path d="M206 52H222V78L206 68Z" fill="#8f3f22"/><path d="M168 126H192V166H168Z" fill="#7a4a28"/><circle cx="187" cy="147" r="2" fill="#ffd75e"/>' +
    '<g fill="#ffd15c" stroke="#7a4a28" stroke-width="3"><path class="s-glow" d="M122 116H152V142H122Z"/><path class="s-glow" d="M208 116H238V142H208Z"/><circle class="s-glow" cx="180" cy="86" r="10"/></g><path d="M137 116V142M223 116V142" stroke="#7a4a28" stroke-width="2.500"/>' +
    '<g fill="#3f7d4f"><circle cx="58" cy="138" r="22"/><circle cx="302" cy="134" r="25"/><path d="M55 150H61V172H55ZM299 150H305V170H299Z" fill="#6b4a2f"/></g><path d="M170 166H190L206 190H154Z" fill="#ecd9b0"/><g class="s-puff" fill="#fff"><circle cx="216" cy="38" r="7"/><circle cx="226" cy="24" r="9"/></g>' },
  // 台灣地圖＋環島路線
  '/taiwan-pass/': { color: '#0b6e69', art: '<rect width="360" height="190" fill="#bfe6ee"/>' +
    '<g stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M22 46q8-7 16 0t16 0M296 40q8-7 16 0t16 0M30 152q8-7 16 0t16 0M300 146q8-7 16 0t16 0"/></g>' +
    '<path d="M206 12C222 8 236 18 230 34C224 58 218 88 204 118C196 138 190 158 184 180C174 174 168 160 160 144C146 120 148 96 160 72C172 48 186 22 206 12Z" fill="#7dbf7a"/><path d="M208 30C214 40 206 72 196 98C190 116 184 132 180 146C172 132 170 112 178 90C186 66 196 44 208 30Z" fill="#5aa466"/>' +
    '<path class="s-route" pathLength="100" d="M204 24C186 38 170 66 160 92C152 116 164 140 180 162C190 146 204 108 214 74C220 54 224 34 204 24Z" fill="none" stroke="#e2551d" stroke-width="5" stroke-linecap="round"/>' +
    '<g fill="#fff" stroke="#e2551d" stroke-width="3.500"><circle cx="204" cy="24" r="5.500"/><circle cx="158" cy="98" r="5.500"/><circle cx="180" cy="162" r="5.500"/><circle cx="213" cy="78" r="5.500"/></g>' +
    '<g transform="translate(284 98) rotate(10)"><g class="s-bob"><path d="M-46-26H46V-8a8 8 0 0 0 0 16V26H-46V8a8 8 0 0 0 0-16Z" fill="#ffcf4d"/><path d="M22-22V22" stroke="#b07d12" stroke-width="2" stroke-dasharray="4 4"/><text x="-12" y="-2" text-anchor="middle" font-size="15" font-weight="800" fill="#0b5e5a">PASS</text><text x="-12" y="15" text-anchor="middle" font-size="12" font-weight="700" fill="#0b5e5a">連續 3 日</text></g></g>' },
  // 月台上的學生與優惠票
  '/youth-discount/': { color: '#1c64a3', art: sky('#d3ebff', '#c6dff2') +
    '<path d="M0 42H360V54H0Z" fill="#4d7fa8"/><path d="M44 54V150M316 54V150" stroke="#4d7fa8" stroke-width="7"/><path d="M0 148H360V190H0Z" fill="#dcd6c6"/><path d="M0 154H360V161H0Z" fill="#f4c430"/>' +
    '<g transform="translate(118 0)"><path d="M-17 104Q0 94 17 104L20 142H-20Z" fill="#fff"/><path d="M-27 104Q-32 122-26 138L-15 138V102Z" fill="#e2551d"/><path d="M-16 140H16V174H4V152H-4V174H-16Z" fill="#2b4a72"/><circle cy="80" r="17" fill="#f3c9a2"/><path d="M-18 80Q-19 60 0 60T18 78Q8 68-6 72Q-12 74-18 80Z" fill="#2b221d"/><path class="s-wave" d="M16 108L34 88" stroke="#f3c9a2" stroke-width="8" stroke-linecap="round"/></g>' +
    '<g transform="translate(230 98) rotate(-7)"><g class="s-bob"><path d="M-64-36H64V-9a9 9 0 0 0 0 18V36H-64V9a9 9 0 0 0 0-18Z" fill="#fff" stroke="#1c64a3" stroke-width="3"/><text x="-14" y="16" text-anchor="middle" font-size="44" font-weight="800" fill="#d2430f">5折</text><path d="M34-30V30" stroke="#1c64a3" stroke-width="2.500" stroke-dasharray="5 5"/><text x="49" y="-7" text-anchor="middle" font-size="13" font-weight="700" fill="#1c64a3">青</text><text x="49" y="9" text-anchor="middle" font-size="13" font-weight="700" fill="#1c64a3">少</text><text x="49" y="25" text-anchor="middle" font-size="13" font-weight="700" fill="#1c64a3">年</text></g></g>' },
  // 計算機、錢幣
  '/rail-budget/': { color: '#6a4596', art: sky('#eee3fa', '#ddcbf0') +
    '<g transform="translate(112 18)"><rect width="112" height="154" rx="13" fill="#5b3a86"/><rect x="12" y="13" width="88" height="34" rx="5" fill="#d8f0d2"/><text class="s-glow" x="93" y="38" text-anchor="end" font-size="23" font-weight="800" fill="#24472c" font-family="ui-monospace,Menlo,Consolas,monospace">3,680</text>' +
    [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${12 + c * 23}" y="${59 + r * 29}" width="19" height="22" rx="4" fill="${c === 3 ? '#ff9f45' : '#f3ebfc'}"/>`).join('')).join('') + '</g>' +
    '<g class="s-bob"><g fill="#f2b632" stroke="#b07d12" stroke-width="2.500"><ellipse cx="276" cy="158" rx="30" ry="10"/><ellipse cx="276" cy="147" rx="30" ry="10"/><ellipse cx="276" cy="136" rx="30" ry="10"/><ellipse cx="276" cy="125" rx="30" ry="10"/></g><text x="276" y="130" text-anchor="middle" font-size="13" font-weight="800" fill="#7a5508">NT$</text></g>' +
    '<g transform="translate(58 104) rotate(-10)"><rect x="-32" y="-46" width="58" height="92" rx="4" fill="#fff"/><path d="M-22-30H14M-22-16H14M-22-2H14M-22 12H2" stroke="#a48cc4" stroke-width="5" stroke-linecap="round"/><path d="M-22 31H14" stroke="#e2551d" stroke-width="7" stroke-linecap="round"/></g>' },
  // 傳統市場攤位
  '/market-map/': { color: '#a93226', art: sky('#fff0cf', '#f5dfb4') + '<path d="M0 168H360V190H0Z" fill="#cdb48a"/>' +
    '<path d="M0 22Q90 46 180 24T360 26" fill="none" stroke="#7a5236" stroke-width="2.500"/><g class="s-sway"><circle cx="66" cy="42" r="11" fill="#dd3a24"/><circle cx="180" cy="36" r="11" fill="#dd3a24"/><circle cx="292" cy="29" r="11" fill="#dd3a24"/></g>' +
    stall(20, '#cf3f2b', dots([[20, 119], [36, 119], [52, 119], [28, 107], [44, 107]], 8, '#f39c2b') + dots([[74, 119], [89, 119], [81, 107]], 8, '#d63b2f')) +
    stall(128, '#1f8a70', '<path d="M12 126Q18 100 30 106Q40 96 48 126Z" fill="#4f9d3f"/><path d="M54 112H92L87 126H59Z" fill="#fff"/><g class="s-puff" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M64 107q-5-6 0-11M74 107q-5-6 0-11M84 107q-5-6 0-11"/></g>') +
    stall(236, '#e08a1e', '<path d="M12 126a17 15 0 0 1 34 0Z" fill="#3c8f4a"/><path d="M52 126a19 16 0 0 1 38 0Z" fill="#e8c33a"/><path d="M21 114V125M29 111V126M37 114V125" stroke="#24632f" stroke-width="3"/>') },
  // 山海鐵道
  '/guides/': { color: '#2b6f3a', art: sky('#c4e9f7', '#7cc3d8') +
    '<circle cx="66" cy="40" r="17" fill="#ffd75e"/><path d="M150 106L214 38L262 84L304 50L360 98V106Z" fill="#79b58a"/><path d="M212 106Q290 70 360 82V190H120Q210 160 212 106Z" fill="#4c9a58"/><g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"><path d="M18 128H52M74 142H112M28 160H64M126 122H156"/></g>' +
    '<path d="M150 190Q250 164 256 120T330 88" fill="none" stroke="#efe2c0" stroke-width="17"/><path d="M150 190Q250 164 256 120T330 88" fill="none" stroke="#6b4a2f" stroke-width="13" stroke-dasharray="4 7"/><path d="M150 190Q250 164 256 120T330 88" fill="none" stroke="#efe2c0" stroke-width="5"/>' +
    '<g transform="translate(252 122)"><g class="s-drop"><path d="M0 0C-24-28-22-54 0-54S24-28 0 0Z" fill="#e2551d"/><circle cy="-33" r="9" fill="#fff"/></g></g><path d="M34 112q10-13 24-13q16 0 25 13Z" fill="#5c9f91"/>' },
  // 騰雲號時代蒸汽機車
  '/rail-history/': { color: '#5a4231', art: sky('#f7e7c4', '#ecd3a0') +
    '<path d="M0 124Q70 84 150 116T360 98V190H0Z" fill="#cfae76"/><path d="M0 160H360V190H0Z" fill="#a78252"/><path d="M0 163H360" stroke="#4a3527" stroke-width="5"/>' +
    '<g fill="#fffaf0" class="s-puff"><circle cx="112" cy="42" r="13"/><circle cx="136" cy="29" r="17"/><circle cx="168" cy="24" r="13"/></g>' +
    '<path d="M92 88H206V130H92Z" fill="#2f4a3c"/><circle cx="92" cy="109" r="21" fill="#24392e"/><path d="M104 60H122L118 88H108Z" fill="#24392e"/><path d="M99 54H127V62H99Z" fill="#c9962e"/><path d="M146 88a13 15 0 0 1 26 0Z" fill="#c9962e"/><path d="M206 64H266V140H206Z" fill="#7b2d20"/><path d="M198 56H274V66H198Z" fill="#24392e"/><path d="M218 76H254V102H218Z" fill="#fbe9b9"/><path d="M84 130H270V142H84Z" fill="#7b2d20"/><path d="M62 160L84 134V160Z" fill="#24392e"/><path d="M130 88V130M182 88V130" stroke="#c9962e" stroke-width="4"/>' +
    [[108, 145, 16], [150, 145, 16], [192, 145, 16], [246, 148, 13]].map(([x, y, r]) => `<g transform="translate(${x} ${y})"><g class="s-spin"><circle r="${r}" fill="#24392e"/><circle r="${r - 5}" fill="#c9962e"/><path d="M0-${r - 4}V${r - 4}M-${r - 4} 0H${r - 4}" stroke="#24392e" stroke-width="3.500"/></g></g>`).join('') },
  // 翻牌式車次看板
  '/train-numbers/': { color: '#1f3f74', art: sky('#d6e2f5', '#c2d2ec') +
    '<path d="M70 0V34M290 0V34" stroke="#5c6f92" stroke-width="7"/><rect x="42" y="28" width="276" height="136" rx="12" fill="#2c4270"/><text x="60" y="49" font-size="14" font-weight="700" fill="#dbe6fb">車次 Train No.</text>' +
    [4, 1, 2, 8].map((n, i) => flap(56 + i * 64, n, i)).join('') + '<circle cx="292" cy="44" r="5" fill="#6fe08a" class="s-glow"/><text x="180" y="155" text-anchor="middle" font-size="13" font-weight="700" fill="#dbe6fb">尾數看方向・首碼看分類</text>' },
};
