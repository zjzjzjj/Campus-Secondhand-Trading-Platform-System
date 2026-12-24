import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve(process.cwd(), "apps/web/public/demo");
fs.mkdirSync(OUT_DIR, { recursive: true });

const ink = "#1d352b";
const paper = "#fffdf8";

function frame(bgA, bgB, accent, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bgA}"/><stop offset="1" stop-color="${bgB}"/>
    </linearGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="${ink}" flood-opacity="0.16"/>
    </filter>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <circle cx="660" cy="110" r="160" fill="${accent}" opacity="0.28"/>
  <circle cx="120" cy="516" r="150" fill="${paper}" opacity="0.38"/>
  <path d="M86 120h72M86 140h48" stroke="${ink}" stroke-opacity="0.16" stroke-width="8" stroke-linecap="round"/>
  <circle cx="706" cy="500" r="7" fill="${ink}" opacity="0.18"/>
  <circle cx="734" cy="468" r="4" fill="${ink}" opacity="0.18"/>
  <ellipse cx="400" cy="512" rx="210" ry="26" fill="${ink}" opacity="0.12"/>
  <g filter="url(#shadow)" stroke="${ink}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
    ${content}
  </g>
</svg>`;
}

const assets = {
  "tablet.svg": frame("#dcebff", "#c7dcfb", "#8fb8f5", `
    <rect x="268" y="128" width="236" height="324" rx="30" fill="${paper}"/>
    <rect x="288" y="150" width="196" height="270" rx="16" fill="#355e8f" stroke="none"/>
    <circle cx="386" cy="140" r="4" fill="${ink}" stroke="none"/>
    <rect x="312" y="182" width="104" height="16" rx="8" fill="#d8f28b" stroke="none"/>
    <rect x="312" y="218" width="148" height="10" rx="5" fill="#ffffff" opacity=".45" stroke="none"/>
    <rect x="312" y="240" width="120" height="10" rx="5" fill="#ffffff" opacity=".3" stroke="none"/>
    <rect x="520" y="150" width="26" height="282" rx="13" fill="#f6d98a" transform="rotate(8 533 291)"/>
    <path d="M520 420l8 16-6 12-8-16z" fill="#f2c66d"/>
    <path d="M556 166c46 0 46 44 0 44" fill="none" stroke-width="6"/>`),

  "headphones.svg": frame("#e4e0d6", "#cfc8b7", "#f0b36e", `
    <path d="M250 310v-52c0-88 64-148 150-148s150 60 150 148v52" fill="none" stroke-width="26"/>
    <path d="M250 310v-52c0-88 64-148 150-148s150 60 150 148v52" fill="none" stroke="${paper}" stroke-width="10"/>
    <rect x="206" y="286" width="98" height="170" rx="42" fill="#f2b35d"/>
    <rect x="496" y="286" width="98" height="170" rx="42" fill="#f2b35d"/>
    <rect x="228" y="316" width="46" height="110" rx="23" fill="${ink}" stroke="none" opacity=".85"/>
    <rect x="526" y="316" width="46" height="110" rx="23" fill="${ink}" stroke="none" opacity=".85"/>
    <circle cx="400" cy="276" r="9" fill="${ink}" stroke="none"/>`),

  "keyboard.svg": frame("#f2e9d7", "#e3d2b8", "#f4a97e", `
    <rect x="178" y="186" width="444" height="248" rx="34" fill="${paper}"/>
    <g fill="#f1eee4" stroke-width="4">
      ${[0, 1, 2, 3].map((row) => [0, 1, 2, 3, 4, 5, 6, 7].map((col) => `<rect x="${208 + col * 46}" y="${212 + row * 46}" width="36" height="34" rx="8" fill="${row === 2 && col === 5 ? "#d8f28b" : "#f1eee4"}"/>`).join("")).join("")}
    </g>
    <rect x="300" y="396" width="200" height="24" rx="12" fill="#d8f28b" stroke-width="5"/>
    <path d="M648 226c40 28 40 84 0 112" fill="none" stroke-width="7" opacity=".5"/>`),

  "camera.svg": frame("#fbe5ec", "#f3cdd8", "#f29b8b", `
    <rect x="220" y="196" width="360" height="236" rx="34" fill="${paper}"/>
    <rect x="278" y="164" width="116" height="46" rx="14" fill="#f4b1bd"/>
    <circle cx="412" cy="314" r="86" fill="#d9e9ee"/>
    <circle cx="412" cy="314" r="62" fill="#385a6d"/>
    <circle cx="412" cy="314" r="36" fill="#203644"/>
    <circle cx="390" cy="292" r="12" fill="#fff" opacity=".7" stroke="none"/>
    <circle cx="532" cy="232" r="13" fill="#f6c25e" stroke-width="6"/>
    <rect x="250" y="230" width="42" height="22" rx="10" fill="#f29b8b" stroke="none"/>
    <path d="M544 344h22M555 333v22" stroke-width="6"/>`),

  "monitor.svg": frame("#e5eefc", "#cddbf3", "#9dc0f2", `
    <rect x="176" y="116" width="448" height="292" rx="24" fill="${ink}"/>
    <rect x="198" y="138" width="404" height="248" rx="10" fill="#eaf4f7" stroke="none"/>
    <rect x="226" y="166" width="148" height="16" rx="8" fill="#4d7f62" stroke="none"/>
    <rect x="226" y="198" width="168" height="92" rx="14" fill="#d8f28b" stroke="none"/>
    <rect x="410" y="198" width="166" height="46" rx="14" fill="#f2c7b5" stroke="none"/>
    <rect x="410" y="258" width="166" height="92" rx="14" fill="#c2d9ca" stroke="none"/>
    <rect x="226" y="306" width="168" height="44" rx="14" fill="#dbe9f8" stroke="none"/>
    <rect x="354" y="408" width="92" height="72" rx="10" fill="#b8c7c1"/>
    <rect x="290" y="474" width="220" height="26" rx="13" fill="${paper}"/>`),

  "powerbank.svg": frame("#dff3ee", "#c1e5dd", "#7ac3b5", `
    <rect x="292" y="138" width="216" height="330" rx="38" fill="${paper}"/>
    <rect x="322" y="184" width="156" height="12" rx="6" fill="#d8f28b" stroke="none"/>
    <path d="M412 246l-34 70h30l-12 62 44-84h-30l14-48z" fill="#f3bd55" stroke-width="5"/>
    <circle cx="370" cy="416" r="6" fill="${ink}" stroke="none" opacity=".5"/>
    <circle cx="392" cy="416" r="6" fill="${ink}" stroke="none" opacity=".5"/>
    <circle cx="414" cy="416" r="6" fill="${ink}" stroke="none" opacity=".3"/>
    <path d="M508 196c66 34 66 142 0 176" fill="none" stroke-width="14"/>
    <rect x="536" y="266" width="64" height="36" rx="12" fill="${paper}" stroke-width="6"/>`),

  "books.svg": frame("#fff0d8", "#f5dcb0", "#eab567", `
    <rect x="212" y="352" width="376" height="64" rx="12" fill="#f0a482" transform="rotate(-2 400 384)"/>
    <rect x="232" y="286" width="340" height="64" rx="12" fill="#8eb8a2" transform="rotate(3 400 318)"/>
    <rect x="206" y="220" width="388" height="68" rx="12" fill="${paper}" transform="rotate(-3 400 254)"/>
    <path d="M254 224v60M556 214v62" stroke-width="5"/>
    <rect x="234" y="242" width="118" height="14" rx="7" fill="${ink}" stroke="none" opacity=".2"/>
    <path d="M478 214v72l18-14 18 14v-72z" fill="#f2b84b"/>`),

  "englishbooks.svg": frame("#f3ead6", "#e5d4b3", "#d9b477", `
    <rect x="214" y="142" width="164" height="336" rx="14" fill="#3f6b57" transform="rotate(-8 296 310)"/>
    <rect x="236" y="166" width="118" height="70" rx="10" fill="none" stroke="${paper}" stroke-width="5" opacity=".6"/>
    <text x="295" y="300" fill="${paper}" stroke="none" font-family="Georgia, serif" font-size="64" font-weight="700" text-anchor="middle" transform="rotate(-8 295 300)">Aa</text>
    <rect x="412" y="132" width="180" height="346" rx="14" fill="${paper}" transform="rotate(6 502 305)"/>
    <rect x="438" y="176" width="128" height="16" rx="8" fill="#ee6a4b" stroke="none"/>
    <rect x="438" y="210" width="98" height="10" rx="5" fill="${ink}" stroke="none" opacity=".25"/>
    <circle cx="502" cy="330" r="56" fill="#d8f28b" stroke="none"/>
    <path d="M472 330h60M502 300v60" stroke-width="6"/>`),

  "kaoyan-notes.svg": frame("#e7f2e0", "#cfe3c4", "#9cc489", `
    <rect x="230" y="128" width="330" height="360" rx="26" fill="${paper}" transform="rotate(-3 395 308)"/>
    <rect x="260" y="168" width="270" height="16" rx="8" fill="#d8f28b" stroke="none"/>
    <rect x="260" y="206" width="206" height="10" rx="5" fill="${ink}" stroke="none" opacity=".18"/>
    <rect x="260" y="238" width="232" height="10" rx="5" fill="${ink}" stroke="none" opacity=".14"/>
    <rect x="260" y="270" width="178" height="10" rx="5" fill="${ink}" stroke="none" opacity=".14"/>
    <rect x="260" y="330" width="124" height="88" rx="14" fill="#f8d6a0" stroke-width="5"/>
    <path d="M484 292l92 132-26 18-92-132z" fill="#f2b84b"/>
    <path d="M484 292l28-10 20 30-26 18z" fill="#ee6a4b"/>
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${216 + i * 52}" cy="148" r="12" fill="${ink}"/>`).join("")}
    <path d="M216 146v362" stroke-width="9"/>`),

  "textbook.svg": frame("#f6ebd8", "#ead6b7", "#d9ad77", `
    <path d="M180 202c80-42 150-38 220 12v252c-72-48-142-52-220-10V202z" fill="${paper}"/>
    <path d="M620 202c-80-42-150-38-220 12v252c72-48 142-52 220-10V202z" fill="#f4ebdb"/>
    <path d="M400 214v252" fill="none"/>
    <path d="M226 246c48-18 88-14 128 10M226 286c48-18 88-14 128 10M226 326c48-18 88-14 128 10" fill="none" stroke-width="6" opacity=".3"/>
    <path d="M446 256c48-24 88-28 128-10M446 296c48-24 88-28 128-10" fill="none" stroke-width="6" opacity=".3"/>
    <path d="M470 396c28-56 64-56 92 0" fill="none" stroke-width="6"/>
    <path d="M470 396h92" fill="none" stroke-width="6"/>`),

  "lamp.svg": frame("#e8f3e2", "#cee2c5", "#b5d49e", `
    <ellipse cx="310" cy="470" rx="116" ry="30" fill="${paper}"/>
    <path d="M310 450L350 292l128-92" fill="none" stroke-width="22"/>
    <path d="M310 450L350 292l128-92" fill="none" stroke="${paper}" stroke-width="8"/>
    <circle cx="350" cy="292" r="16" fill="${ink}"/>
    <path d="M430 174l112 62-58 94-108-64z" fill="#f1bb5c"/>
    <path d="M376 266l94 54" fill="none" stroke-width="7" opacity=".5"/>
    <path d="M394 328l-18 112h210l-32-116z" fill="#f8e3a0" stroke="none" opacity=".45"/>
    <path d="M300 224l-26-20M278 266l-34-4M338 176l-8-30" stroke-width="7" opacity=".5"/>`),

  "fridge.svg": frame("#e4f1f7", "#c8e0eb", "#9cc6d8", `
    <rect x="270" y="106" width="260" height="388" rx="34" fill="${paper}"/>
    <path d="M270 254h260" fill="none"/>
    <rect x="456" y="150" width="18" height="66" rx="9" fill="${ink}"/>
    <rect x="456" y="286" width="18" height="90" rx="9" fill="${ink}"/>
    <rect x="306" y="146" width="54" height="54" rx="12" fill="#f4b2bd" stroke-width="5"/>
    <path d="M318 174c14-20 34-20 42 0" fill="none" stroke-width="5"/>
    <circle cx="328" cy="330" r="10" fill="#f2c15f" stroke-width="5"/>
    <rect x="312" y="378" width="58" height="56" rx="10" fill="#d8f28b" stroke-width="5"/>
    <path d="M286 492v18M514 492v18" fill="none" stroke-width="12"/>`),

  "cooker.svg": frame("#fbe7dc", "#f1cdb9", "#efac8c", `
    <rect x="250" y="260" width="300" height="196" rx="58" fill="${paper}"/>
    <path d="M280 260c12-66 228-66 240 0" fill="#f2b35d"/>
    <rect x="368" y="178" width="64" height="28" rx="14" fill="${ink}"/>
    <path d="M250 310h-48M550 310h48" fill="none" stroke-width="18"/>
    <rect x="316" y="330" width="168" height="18" rx="9" fill="#f8d6a0" stroke="none"/>
    <circle cx="400" cy="388" r="24" fill="#d8f28b" stroke-width="6"/>
    <path d="M330 156c-16-28 18-36 4-64M400 144c-16-28 18-36 4-64M470 156c-16-28 18-36 4-64" fill="none" stroke="${paper}" stroke-width="10" opacity=".8"/>`),

  "diffuser.svg": frame("#eae7fb", "#d6d0f1", "#b3a8e3", `
    <path d="M400 214c-72 0-98 44-98 118s26 128 98 128 98-54 98-128-26-118-98-118z" fill="${paper}"/>
    <ellipse cx="400" cy="232" rx="58" ry="28" fill="#d8f28b"/>
    <path d="M400 214V96M382 214L330 86M418 214l52-128" fill="none" stroke="#b98d5f" stroke-width="14"/>
    <rect x="356" y="318" width="88" height="56" rx="14" fill="#f4b2bd" stroke-width="5"/>
    <path d="M374 346h52" fill="none" stroke-width="5" opacity=".6"/>
    <circle cx="506" cy="162" r="18" fill="${paper}" opacity=".7" stroke="none"/>
    <circle cx="542" cy="126" r="10" fill="${paper}" opacity=".6" stroke="none"/>
    <circle cx="292" cy="190" r="12" fill="${paper}" opacity=".6" stroke="none"/>`),

  "storage.svg": frame("#f1e9dc", "#e0d2bd", "#d2b897", `
    <path d="M230 270l170-42 170 42v122l-170 44-170-44z" fill="${paper}"/>
    <path d="M230 270l170 44 170-44M400 314v122" fill="none" stroke-width="7"/>
    <path d="M206 150l194-46 194 46v106l-194 46-194-46z" fill="#d8f28b"/>
    <path d="M206 150l194 46 194-46M400 196v106" fill="none" stroke-width="7"/>
    <rect x="354" y="238" width="92" height="20" rx="10" fill="${paper}" stroke-width="6"/>
    <path d="M334 396c44 12 88 12 132 0" fill="none" stroke-width="6" opacity=".4"/>`),

  "bike.svg": frame("#dff3ef", "#bfe4dd", "#7ac7bc", `
    <circle cx="246" cy="378" r="108" fill="none" stroke-width="18"/>
    <circle cx="554" cy="378" r="108" fill="none" stroke-width="18"/>
    <circle cx="246" cy="378" r="88" fill="none" stroke="${paper}" stroke-width="6" opacity=".7"/>
    <circle cx="554" cy="378" r="88" fill="none" stroke="${paper}" stroke-width="6" opacity=".7"/>
    <path d="M246 378l98-130h116l94 130M344 248l104 130h-202M448 248l-42-58h-54M448 248l20-62h48" fill="none" stroke="#e7794f" stroke-width="15"/>
    <circle cx="400" cy="378" r="24" fill="${paper}" stroke-width="8"/>
    <path d="M400 378l-54-120" fill="none" stroke-width="10"/>
    <path d="M326 232h58" fill="none" stroke-width="16"/>
    <path d="M476 178h58" fill="none" stroke-width="14"/>`),

  "racket.svg": frame("#e4f2f0", "#c8e3de", "#8ccac1", `
    <g transform="rotate(-28 330 280)">
      <ellipse cx="330" cy="212" rx="92" ry="116" fill="${paper}"/>
      <ellipse cx="330" cy="212" rx="58" ry="80" fill="none" stroke-width="5" opacity=".4"/>
      <path d="M302 312h56v164c0 24-56 24-56 0z" fill="#f2b35d"/>
      <path d="M308 326v140M330 326v140M352 326v140" fill="none" stroke-width="3" opacity=".4"/>
    </g>
    <g transform="rotate(24 500 280)">
      <ellipse cx="500" cy="212" rx="92" ry="116" fill="#f8d6a0"/>
      <ellipse cx="500" cy="212" rx="58" ry="80" fill="none" stroke-width="5" opacity=".4"/>
      <path d="M472 312h56v164c0 24-56 24-56 0z" fill="#3f6b57"/>
      <path d="M478 326v140M500 326v140M522 326v140" fill="none" stroke-width="3" opacity=".4"/>
    </g>
    <circle cx="400" cy="466" r="24" fill="${paper}" stroke-width="6"/>
    <path d="M400 466l38-56 12 28-28 44z" fill="#d8f28b"/>`),

  "yoga.svg": frame("#f2e5f2", "#e3cde4", "#ce9fd1", `
    <rect x="510" y="176" width="86" height="260" rx="43" fill="#9b7fc4"/>
    <ellipse cx="553" cy="176" rx="43" ry="18" fill="${paper}"/>
    <ellipse cx="553" cy="176" rx="26" ry="10" fill="#6d559c" stroke="none"/>
    <path d="M206 392c58-44 200-52 320-22v82c-120-30-262-22-320 22z" fill="#c6a7e3"/>
    <path d="M206 392c58-44 200-52 320-22" fill="none" stroke="${paper}" stroke-width="7" opacity=".5"/>
    <rect x="330" y="372" width="62" height="90" rx="16" fill="${ink}" stroke="none" opacity=".85"/>
    <path d="M230 468c64-26 196-28 298-8" fill="none" stroke-width="7" opacity=".35"/>`),

  "campchair.svg": frame("#e9f1df", "#d2e2c0", "#aacb8f", `
    <path d="M268 196h264l52 242H216z" fill="${paper}"/>
    <path d="M300 196l-26 242M500 196l26 242" fill="none" stroke-width="7" opacity=".35"/>
    <path d="M232 438h336l40 44H192z" fill="#f2b35d"/>
    <path d="M250 438l-58 44M550 438l58 44M286 438l-24 44M514 438l24 44" fill="none" stroke-width="12"/>
    <rect x="356" y="302" width="88" height="44" rx="20" fill="#d8f28b" stroke-width="5"/>
    <path d="M248 212c40-16 264-16 304 0" fill="none" stroke-width="7" opacity=".3"/>`),

  "tote.svg": frame("#fbe8ee", "#f2d1dc", "#e5a4b7", `
    <path d="M278 244h244l30 240H248z" fill="${paper}"/>
    <path d="M320 244c0-92 160-92 160 0" fill="none" stroke-width="16"/>
    <path d="M330 244c0-72 140-72 140 0" fill="none" stroke="${paper}" stroke-width="6"/>
    <path d="M400 426c-8-58 24-100 78-104-6 54-34 90-78 104z" fill="#d8f28b" stroke-width="6"/>
    <path d="M400 426c2-42-20-76-58-86 2 42 22 72 58 86z" fill="#8eb8a2" stroke-width="6"/>
    <path d="M400 426v-54" fill="none" stroke-width="6"/>
    <path d="M276 476h248" fill="none" stroke-width="7" opacity=".35"/>`),

  "cap.svg": frame("#f6ead7", "#ead4b5", "#dbb47d", `
    <path d="M244 338c0-126 78-196 166-196s160 72 160 196z" fill="${paper}"/>
    <path d="M244 338h326" fill="none"/>
    <path d="M562 318c78 0 122 26 130 58-78 18-154 10-210-22z" fill="#e3b877"/>
    <path d="M400 144v194" fill="none" stroke-width="6" opacity=".3"/>
    <path d="M310 220c22-34 60-54 90-54s68 20 90 54" fill="none" stroke-width="6" opacity=".3"/>
    <circle cx="400" cy="150" r="16" fill="#ee6a4b" stroke-width="6"/>
    <path d="M270 342c40 18 220 18 274 0" fill="none" stroke-width="6" opacity=".25"/>`),

  "perfume.svg": frame("#f2e6f1", "#e4d1e5", "#cfa3d0", `
    <rect x="310" y="196" width="180" height="266" rx="26" fill="${paper}"/>
    <rect x="348" y="144" width="104" height="54" rx="14" fill="#f2b35d"/>
    <rect x="370" y="98" width="60" height="48" rx="10" fill="${ink}"/>
    <rect x="344" y="262" width="112" height="112" rx="14" fill="#fbe5ec" stroke-width="5"/>
    <path d="M372 318h56M386 336h28" fill="none" stroke-width="5" opacity=".45"/>
    <path d="M490 296c62-22 100-4 124 44-54 8-96-8-124-44z" fill="#d8f28b" stroke-width="6"/>
    <path d="M490 296c30 18 58 36 86 54" fill="none" stroke-width="5" opacity=".6"/>`),

  "guitar.svg": frame("#f2e4d2", "#e0c7a4", "#c99b69", `
    <path d="M318 226c-64 0-112 54-112 118 0 54 34 96 84 96 26 0 40-12 56-12s30 12 56 12c50 0 84-42 84-96 0-64-48-118-112-118-24 0-36 12-52 12s-28-12-52-12z" fill="#e6a969"/>
    <circle cx="400" cy="322" r="48" fill="#6e4a2d"/>
    <circle cx="400" cy="322" r="32" fill="${ink}"/>
    <rect x="330" y="186" width="140" height="30" fill="${ink}"/>
    <path d="M388 104h24v354h-24z" fill="#6e4a2d"/>
    <rect x="372" y="82" width="56" height="44" rx="12" fill="${paper}"/>
    <path d="M396 88v382M404 88v382" fill="none" stroke-width="4" stroke="${paper}" opacity=".8"/>
    <path d="M340 356h120" fill="none" stroke-width="7" opacity=".5"/>`),

  "skateboard.svg": frame("#e2f0f6", "#c5e0ea", "#8ec2d4", `
    <g transform="rotate(-14 400 310)">
      <rect x="168" y="262" width="464" height="88" rx="44" fill="#ee6a4b"/>
      <rect x="190" y="278" width="420" height="36" rx="18" fill="#f8d6a0" stroke="none" opacity=".7"/>
      <circle cx="252" cy="378" r="34" fill="${paper}"/>
      <circle cx="548" cy="378" r="34" fill="${paper}"/>
      <circle cx="252" cy="378" r="12" fill="${ink}"/>
      <circle cx="548" cy="378" r="12" fill="${ink}"/>
      <path d="M330 306l56 26M430 306l42-16" fill="none" stroke-width="6" opacity=".4"/>
    </g>
    <path d="M544 158l36-28M590 182l44-12M584 128l14-36" stroke-width="7" opacity=".45"/>`),

  "plant.svg": frame("#e8f3e4", "#d2e7cb", "#a9cf9e", `
    <path d="M330 306h140l-20 170H350z" fill="#e8a47f"/>
    <path d="M318 286h164v34H318z" fill="#f2b898"/>
    <path d="M400 286V150" fill="none" stroke="#4d7f62" stroke-width="12"/>
    <path d="M400 222c-62-12-94-56-92-118 62 6 98 48 92 118z" fill="#6da27f" stroke-width="7"/>
    <path d="M400 252c58-18 98-60 108-120-64 0-106 44-108 120z" fill="#41745a" stroke-width="7"/>
    <path d="M400 174c28-8 52-28 62-56-34 2-58 22-62 56z" fill="#d8f28b" stroke-width="6"/>
    <path d="M352 476h96" fill="none" stroke-width="7" opacity=".35"/>`),

  "chair.svg": frame("#e8efe7", "#cfddce", "#a6c0a6", `
    <rect x="304" y="102" width="192" height="190" rx="46" fill="${paper}"/>
    <rect x="332" y="136" width="136" height="128" rx="30" fill="#d8f28b" stroke="none"/>
    <rect x="270" y="288" width="260" height="76" rx="34" fill="#3f6b57"/>
    <path d="M400 364v86" fill="none" stroke-width="22"/>
    <path d="M400 448l-108 42M400 448l108 42M400 448v54" fill="none" stroke-width="14"/>
    <circle cx="288" cy="492" r="16" fill="${ink}"/>
    <circle cx="512" cy="492" r="16" fill="${ink}"/>
    <circle cx="400" cy="504" r="16" fill="${ink}"/>
    <path d="M254 320h38M508 320h38" fill="none" stroke-width="14"/>`),

  "kindle.svg": frame("#e2eaf3", "#c7d8e8", "#9db9d3", `
    <rect x="270" y="100" width="260" height="392" rx="30" fill="${ink}"/>
    <rect x="294" y="136" width="212" height="292" rx="10" fill="#eef1e8" stroke="none"/>
    <rect x="322" y="170" width="118" height="14" rx="7" fill="${ink}" stroke="none" opacity=".65"/>
    <rect x="322" y="204" width="154" height="8" rx="4" fill="${ink}" stroke="none" opacity=".25"/>
    <rect x="322" y="224" width="142" height="8" rx="4" fill="${ink}" stroke="none" opacity=".25"/>
    <rect x="322" y="244" width="150" height="8" rx="4" fill="${ink}" stroke="none" opacity=".25"/>
    <rect x="322" y="276" width="154" height="8" rx="4" fill="${ink}" stroke="none" opacity=".25"/>
    <rect x="322" y="296" width="112" height="8" rx="4" fill="${ink}" stroke="none" opacity=".25"/>
    <rect x="340" y="348" width="120" height="52" rx="10" fill="#cfe1c3" stroke="none"/>
    <circle cx="400" cy="462" r="14" fill="${paper}"/>`),

  "mouse.svg": frame("#e7e9f4", "#cdd2e8", "#a7afd5", `
    <path d="M400 130c86 0 130 84 130 190 0 112-40 174-130 174s-130-62-130-174c0-106 44-190 130-190z" fill="${paper}"/>
    <path d="M400 134v174" fill="none" stroke-width="7"/>
    <path d="M400 210h126" fill="none" stroke-width="7" opacity=".35"/>
    <rect x="382" y="218" width="36" height="72" rx="18" fill="#d8f28b" stroke-width="6"/>
    <path d="M298 350c54 34 150 34 204 0" fill="none" stroke-width="7" opacity=".25"/>
    <path d="M520 182c32 24 44 58 46 98" fill="none" stroke-width="8" opacity=".4"/>`),

  "curtain.svg": frame("#f4eadf", "#e5d4c1", "#d2b69c", `
    <rect x="210" y="116" width="380" height="362" rx="16" fill="${paper}"/>
    <rect x="240" y="150" width="142" height="294" rx="12" fill="#d9e9ee" stroke-width="6"/>
    <rect x="410" y="150" width="142" height="294" rx="12" fill="#d9e9ee" stroke-width="6"/>
    <path d="M230 112h340" fill="none" stroke-width="14"/>
    <path d="M260 126c-26 96-22 234 16 344h72c-28-104-28-238 0-344z" fill="#f1dcc4"/>
    <path d="M472 126c-26 96-22 234 16 344h72c-28-104-28-238 0-344z" fill="#e6c7a8"/>
    <path d="M286 150c-14 90-10 220 14 300M502 150c-14 90-10 220 14 300" fill="none" stroke-width="5" opacity=".35"/>
    <rect x="446" y="302" width="86" height="22" rx="11" fill="#d8f28b" stroke-width="5"/>`),
};

for (const [name, content] of Object.entries(assets)) {
  fs.writeFileSync(path.join(OUT_DIR, name), content.replace(/\s{2,}/g, " ").replace(/> </g, "><"), "utf8");
}
console.log(`Generated ${Object.keys(assets).length} demo assets into ${OUT_DIR}`);