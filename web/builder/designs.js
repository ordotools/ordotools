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
    { id: 'missal', name: 'Missal', note: 'Two inks, black and red, on open vellum. Hairlines instead of boxes, large red Sundays.', fonts: ['EB Garamond', 'UnifrakturMaguntia'],
      mini: mini('#fffdf8', '#1c1814', '#a3172a', (k, r) => `<path stroke="${r}" d="M8 14h68M8 15.8h68"/><path stroke-width=".5" d="M8 26h68M8 36h68M8 46h68"/><path stroke="${r}" stroke-width="2.4" d="M9 21h4M9 31h4M9 41h4"/><path stroke-width="1" d="M19 21h7M29 21h7M39 21h7M49 21h7M59 21h7M19 31h7M29 31h7M39 31h7M49 31h7"/><path stroke="${r}" stroke-width="2.2" d="M30 9h24"/>`) },
    { id: 'almanack', name: 'Victorian almanack', note: 'An engraved plate: double frame, Bodoni capitals, oxblood and bottle green on cream.', fonts: ['Bodoni Moda', 'Libre Caslon Text'],
      mini: mini('#f3ead7', '#2a1e17', '#6e1423', (k, r) => `<rect x="4" y="4" width="76" height="52" stroke="#9a7b3c" stroke-width="1.6"/><rect x="6.5" y="6.5" width="71" height="47"/><path d="${grid(11, 18, 62, 32, 7, 4)}"/><path stroke="${r}" stroke-width="2.2" d="M26 12.5h32"/>`) },
    { id: 'kalendarium', name: 'Kalendarium', note: 'One day to a line, after the kalendar at the front of the old Missal and Breviary: dominical letter, Roman date, feast.', fonts: ['IM Fell English', 'IM Fell English SC'], register: true,
      mini: mini('#fffdf8', '#1c1814', '#a3172a', (k, r) => `<path stroke="${r}" stroke-width="2.2" d="M28 8h28"/><path d="M14 13v42M22 13v42M34 13v42"/><path stroke-width="1" d="M37 17h30M37 22h22M37 32h26M37 37h32M37 42h20M37 52h28"/><path stroke="${r}" stroke-width="1" d="M9 27h3M37 27h34M9 47h3M37 47h28"/>`) },
    { id: 'hours', name: 'Book of Hours', note: 'An illuminated page: a painted vine border, a great initial, and each date on a tile of the day’s vestment colour.', fonts: ['Uncial Antiqua', 'Sorts Mill Goudy'],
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
  window.Designs = { LIST, get, roman, letter };
})();
