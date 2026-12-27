/* The designs a calendar can be drawn in. The first is the seminary's own sheet and stays the default;
   the others change only the look (designs.css), except the Kalendarium, which lays the month out as a
   register, one day to a line. Editing, periods, class counts and dubia work the same in all of them. */
(() => {
  'use strict';
  const mini = (bg, ink, rub, body) => `<svg viewBox="0 0 84 60" aria-hidden="true"><rect width="84" height="60" fill="${bg}"/><g stroke="${ink}" fill="none" stroke-width=".8">${body(ink, rub)}</g></svg>`;
  const grid = (x, y, w, h, c, r) => { let s = ''; for (let i = 0; i <= c; i++) s += `M${x + i * w / c} ${y}v${h}`; for (let i = 0; i <= r; i++) s += `M${x} ${y + i * h / r}h${w}`; return s };
  const LIST = [
    { id: 'seminary', name: 'Seminary', note: 'The seminary’s own printed sheet: its rules, inks and fast days.', fonts: [],
      mini: mini('#fff', '#000', '#f00', () => `<path stroke-width="1.4" d="${grid(8, 14, 68, 40, 7, 4)}"/><path stroke-width="2" d="M28 8h28"/>`) },
    { id: 'antiphonale', name: 'Antiphonale', note: 'After a page of chant: the weekdays stand under seven notes on a red four-line staff. Black and one red, no boxes.', fonts: ['Goudy Bookletter 1911', 'Cardo'], staff: true,
      mini: mini('#fffefa', '#1d1a17', '#b01e23', (k, r) => `<path stroke-width="2.2" d="M28 8h28"/><path stroke="${r}" stroke-width=".7" d="M8 14h68M8 16.500h68M8 19h68M8 21.500h68M8 36h68M8 47h68"/><path stroke-width="2.6" d="M12 21.500h2.600M21 20.300h2.600M31 19h2.600M41 17.700h2.600M51 16.500h2.600M60 15.200h2.600M70 14h2.600"/><path stroke-width="1" d="M9 29h5M19 29h5M29 29h5M39 29h5M49 29h5M59 29h5M69 29h5M9 41h5M19 41h5M29 41h5M39 41h5M49 41h5M59 41h5M69 41h5"/>`) },
    { id: 'altar', name: 'Altar card', note: 'Set on the centre like an altar card: Roman capitals, a small cross, one fine gold frame, and white space.', fonts: ['Cinzel', 'Cormorant Garamond'], caps: true,
      mini: mini('#fffefb', '#23201c', '#a8822a', (k, r) => `<rect x="5" y="6" width="74" height="49" stroke="${r}"/><path stroke="none" fill="#fffefb" d="M37 4h10v4H37z"/><path stroke="#8e1b2c" stroke-width="1.6" d="M42 2.500v7M38.500 6h7"/><path stroke-width="2" d="M27 14h30"/><path stroke="${r}" stroke-width=".6" d="M10 21h64M10 32h64M10 43h64"/><path stroke-width="1.2" d="M13 25h3M23 25h3M32 25h3M41 25h3M50 25h3M59 25h3M68 25h3M11 28h7M21 28h7M39 28h7M57 28h7M13 36h3M23 36h3M32 36h3M41 36h3M50 36h3M59 36h3M68 36h3"/>`) },
    { id: 'cloister', name: 'Cloister', note: 'One black ink, for any printer; only the period bands keep their colours. Rank shows by capitals and small capitals; each day hangs from its own rule.', fonts: ['Gentium Book Plus'], romanYear: true,
      mini: mini('#ffffff', '#1a1a18', '#1a1a18', k => `<path stroke-width="3" d="M8 9h26"/><path stroke-width=".9" d="M62 9h14"/><path stroke-width="1" d="M8 20h8M18 20h8M28 20h8M38 20h8M48 20h8M58 20h8M68 20h8M8 32h8M18 32h8M28 32h8M38 32h8M48 32h8M58 32h8M68 32h8M8 44h8M18 44h8M28 44h8M38 44h8M48 44h8M58 44h8M68 44h8"/><path stroke-width="2" d="M8 24h3M18 24h3M28 24h3M38 24h3M48 24h3M58 24h3M68 24h3M8 36h3M18 36h3M28 36h3M38 36h3M48 36h3M58 36h3M68 36h3"/>`) },
    { id: 'orphrey', name: 'Orphrey', note: 'A band of the day’s vestment colour runs over each week, edged in gold like the orphrey of a chasuble. Everything else is plain.', fonts: ['Spectral'], vest: true,
      mini: mini('#ffffff', '#20242c', '#a3261a', (k, r) => `<path stroke-width="2.4" d="M8 9h30"/>` + [18, 31, 44].map((y, w) => `<g stroke="none">${['#2f6b3f', '#fffdf5', r, '#fffdf5', '#5b3a86', r, '#fffdf5'].map((c, i, a) => `<path fill="${a[(i + w * 2) % 7]}" d="M${8 + i * 9.714} ${y}h9.714v3.500H${8 + i * 9.714}z"/>`).join('')}</g><path stroke="#a8822a" stroke-width=".7" d="M8 ${y}h68M8 ${y + 3.5}h68"/>`).join('')) },
    { id: 'missal', name: 'Missal', note: 'Two inks, black and red, on open vellum. Hairlines instead of boxes, large red Sundays.', fonts: ['EB Garamond', 'UnifrakturMaguntia'],
      mini: mini('#fffdf8', '#1c1814', '#a3172a', (k, r) => `<path stroke="${r}" d="M8 14h68M8 15.8h68"/><path stroke-width=".5" d="M8 26h68M8 36h68M8 46h68"/><path stroke="${r}" stroke-width="2.4" d="M9 21h4M9 31h4M9 41h4"/><path stroke-width="1" d="M19 21h7M29 21h7M39 21h7M49 21h7M59 21h7M19 31h7M29 31h7M39 31h7M49 31h7"/><path stroke="${r}" stroke-width="2.2" d="M30 9h24"/>`) },
    { id: 'almanack', name: 'Victorian almanack', note: 'An engraved plate: double frame, Bodoni capitals, oxblood and bottle green on cream.', fonts: ['Bodoni Moda', 'Libre Caslon Text'],
      mini: mini('#f3ead7', '#2a1e17', '#6e1423', (k, r) => `<rect x="4" y="4" width="76" height="52" stroke="#9a7b3c" stroke-width="1.6"/><rect x="6.5" y="6.5" width="71" height="47"/><path d="${grid(11, 18, 62, 32, 7, 4)}"/><path stroke="${r}" stroke-width="2.2" d="M26 12.5h32"/>`) },
    { id: 'kalendarium', name: 'Kalendarium', note: 'One day to a line, after the kalendar at the front of the old Missal and Breviary: dominical letter, Roman date, feast.', fonts: ['IM Fell English', 'IM Fell English SC'], register: true,
      mini: mini('#fffdf8', '#1c1814', '#a3172a', (k, r) => `<path stroke="${r}" stroke-width="2.2" d="M28 8h28"/><path d="M14 13v42M22 13v42M34 13v42"/><path stroke-width="1" d="M37 17h30M37 22h22M37 32h26M37 37h32M37 42h20M37 52h28"/><path stroke="${r}" stroke-width="1" d="M9 27h3M37 27h34M9 47h3M37 47h28"/>`) },
    { id: 'hours', name: 'Book of Hours', note: 'An illuminated page: a painted vine border, a great initial, and each date on a tile of the day’s vestment colour.', fonts: ['Uncial Antiqua', 'Sorts Mill Goudy'], vest: true,
      mini: mini('#fbf5e6', '#6a5630', '#b5301f', (k, r) => `<rect x="3.500" y="3.500" width="77" height="53" stroke="#c59a3a" stroke-width="5"/><path stroke="${k}" stroke-dasharray="3 2.500" stroke-width="1.6" d="M3.500 3.500h77v53h-77z"/><g stroke="none"><circle cx="4" cy="4" r="4" fill="#244a94"/><circle cx="80" cy="4" r="4" fill="#244a94"/><circle cx="4" cy="56" r="4" fill="#244a94"/><circle cx="80" cy="56" r="4" fill="#244a94"/><path fill="#244a94" d="M11 10h11v11H11z"/><path fill="${r}" d="M11 27h5v5h-5zM43 27h5v5h-5zM22 39h5v5h-5z"/><path fill="#5b3a86" d="M22 27h5v5h-5zM54 39h5v5h-5z"/><path fill="#2f6b3f" d="M33 27h5v5h-5zM11 39h5v5h-5zM65 39h5v5h-5z"/></g><path stroke-width="2" d="M26 16h26"/>`) },
    { id: 'wall', name: 'Wall', note: 'To be read across a room: large numerals and feast names, commemorations small, room to write. Navy, olive and ivory.', fonts: ['Marcellus', 'Alegreya Sans'],
      mini: mini('#faf6e9', '#1b2a49', '#6b6b2a', (k, r) => `<path stroke="none" fill="${k}" d="M6 6h72v9H6z"/><path stroke="#cfc8ae" d="${grid(6, 18, 72, 36, 7, 3)}"/><path stroke-width="3" d="M8 23h4M18 23h4M29 23h4M39 23h4M49 23h4M60 23h4M70 23h4"/><path stroke="${r}" stroke-width="1.4" d="M8 28h7M29 28h6M49 28h7"/>`) },
  ];
  const get = id => LIST.find(d => d.id === id) || LIST[0];

  /* The Roman date of a day, as printed in the old kalendars: Kal., iv Non., Prid. Id., xix Kal.
     In a leap year vj Kal. Mart. is said twice, on 24 and 25 February, and the letter f serves both days. */
  const NUM = ['', '', '', 'iij', 'iv', 'v', 'vj', 'vij', 'viij', 'ix', 'x', 'xj', 'xij', 'xiij', 'xiv', 'xv', 'xvj', 'xvij', 'xviij', 'xix'];
  const leap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  function roman(iso) {
    const [y, m, d0] = iso.split('-').map(Number), bis = m === 2 && leap(y), d = bis && d0 >= 25 ? d0 - 1 : d0;
    const len = m === 2 ? 28 : new Date(y, m, 0).getDate(), non = [3, 5, 7, 10].includes(m) ? 7 : 5, idus = non + 8;
    const say = (n, w) => n === 1 ? w : n === 2 ? 'Prid.' : NUM[n];
    if (d === 1) return 'Kal.';
    if (d <= non) return say(non - d + 1, 'Non.');
    if (d <= idus) return say(idus - d + 1, 'Idib.');
    return say(len - d + 2, 'Kal.');
  }
  function letter(iso) {
    const [y, m, d0] = iso.split('-').map(Number), d = m === 2 && leap(y) && d0 >= 25 ? d0 - 1 : d0;
    const n = Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 864e5);   // 2001: a common year
    return 'Abcdefg'[n % 7];
  }
  /* Seven notes for seven days, fa to mi with the do clef on the third line: a plain scale, not a melody. */
  const STAFF = '<svg class="staff" aria-hidden="true" height="46"><g class="sl">' + [10, 19, 28, 37].map(y => `<line x1="0" x2="100%" y1="${y}" y2="${y}"/>`).join('') + '</g>'
    + '<path d="M5 9.500h3v19H5zM8 9.500l7 2v5l-7-2zM8 23.500l7-2v5l-7 2z"/>'
    + [37, 32.5, 28, 23.5, 19, 14.5, 10].map((y, i) => `<svg x="${((i + .5) * 100 / 7).toFixed(3)}%" y="${y}" overflow="visible"><path d="M-6.500-4.500q3.250-2.200 6.500 0t6.500 0v9q-3.250 2.200-6.500 0t-6.500 0z"/></svg>`).join('')
    + '<svg x="100%" overflow="visible"><path d="M-1.200 10h1.200v27h-1.200zM-5 10h1.200v27h-1.200z"/></svg></svg>';
  const romanYear = y => [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]
    .reduce((s, [n, c]) => { while (y >= n) { s += c; y -= n } return s }, '');
  window.Designs = { STAFF, romanYear, LIST, get, roman, letter };
})();
