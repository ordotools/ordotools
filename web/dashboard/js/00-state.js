const ORIG = document.getElementById('state').textContent;
let S = JSON.parse(ORIG);
const root = document.getElementById('app-root');
const DAY = 864e5;
const D = s => Date.UTC(+s.slice(0,4), +s.slice(5,7)-1, +s.slice(8,10));
const iso = t => new Date(t).toISOString().slice(0,10);
const now = new Date();
const TODAY = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmt = t => { const d = new Date(t); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
const fmtL = t => { const d = new Date(t); return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const pct = v => Math.round(v * 100);
const COL = {green:'var(--green)', gold:'var(--gold)', rose:'var(--rose)', violet:'var(--violet)', slate:'var(--slate)'};
const SOFT = {green:'var(--green-soft)', gold:'var(--gold-soft)', rose:'var(--rose-soft)', violet:'var(--violet-soft)', slate:'var(--slate-soft)'};
const LAYER = {rubric:['Rubric logic','green'], data:['Data access','gold'], build:['Build and admin','rose'], engine:['Engine','violet'], tool:['Tests and tooling','slate'], legacy:['Legacy','slate'], office:['Divine Office','gold']};

let view = 'code', showDeps = true, dirty = [], saver = null, sheetOpen = null;
let ui = {};
try { const v = localStorage.getItem('oc-view'); if (v && v === 'code') view = v; const d = localStorage.getItem('oc-deps'); if (d) showDeps = d === '1'; } catch (e) {}
