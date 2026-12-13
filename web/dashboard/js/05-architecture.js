/* architecture */
function arch(M){
  const CS = S.components.filter(c => c.phase === 'code');
  const CW = 140, NW = 124, NH = 46, RHh = 58, PADX = 12, PADY = 30;
  const by = Object.fromEntries(CS.map(c => [c.id, c]));
  const maxc = Math.max(...CS.map(c => c.pos[0])), maxr = Math.max(...CS.map(c => c.pos[1]));
  const W = PADX*2 + maxc*CW + NW, H = PADY + maxr*RHh + NH + 16;
  const P = c => ({ x: PADX + c.pos[0]*CW, y: PADY + c.pos[1]*RHh });
  const bandY = PADY + 5.0*RHh - 6;
  let s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Components and their dependencies, shaded by completion">';
  s += '<text x="' + PADX + '" y="18" style="font-size:12px;letter-spacing:.06em;font-weight:600;fill:var(--muted)">CODE SET · DUE 1 DEC 2026</text>';
  CS.forEach(c => c.deps.forEach(d => { const A = by[d]; if (!A) return; const a = P(A), b = P(c);
    const x1 = a.x + NW, y1 = a.y + NH/2, x2 = b.x, y2 = b.y + NH/2, mx = (x1 + x2)/2;
    s += '<path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + (x2-3) + ' ' + y2 + '" fill="none" stroke="var(--muted)" stroke-width="1" opacity=".5"/>'; }));
  CS.forEach(c => { const p = P(c), e = M.eff[c.id], o = M.own[c.id], col = LAYER[c.layer][1];
    s += '<g class="node" data-comp="' + c.id + '" tabindex="0" role="button" aria-label="' + esc(c.name + ': ' + pct(e) + '% after dependencies, ' + pct(o) + '% own criteria') + '">'
      + '<title>' + esc(c.name + '\nOwn ' + pct(o) + '% · after dependencies ' + pct(e) + '% · weight ' + M.w[c.id]) + '</title>'
      + '<rect class="nb" x="' + p.x + '" y="' + p.y + '" width="' + NW + '" height="' + NH + '" rx="6" fill="var(--surface)" stroke="' + COL[col] + '" stroke-width="1.2"/>'
      + '<text x="' + (p.x + 9) + '" y="' + (p.y + 18) + '" style="font-size:12.5px;font-weight:600;fill:var(--ink)">' + esc(c.name.length > 19 ? c.name.slice(0,18) + '…' : c.name) + '</text>'
      + '<text x="' + (p.x + NW - 9) + '" y="' + (p.y + 36) + '" text-anchor="end" style="font-size:12px;font-weight:600;fill:var(--ink);font-variant-numeric:tabular-nums">' + pct(e) + '%</text>'
      + '<rect x="' + (p.x + 9) + '" y="' + (p.y + 30) + '" width="' + (NW - 50) + '" height="6" rx="3" fill="var(--sunk)"/>'
      + '<rect x="' + (p.x + 9) + '" y="' + (p.y + 30) + '" width="' + ((NW - 50) * o) + '" height="6" rx="3" fill="' + SOFT[col] + '" stroke="' + COL[col] + '" stroke-width=".6"/>'
      + '<rect x="' + (p.x + 9) + '" y="' + (p.y + 30) + '" width="' + ((NW - 50) * e) + '" height="6" rx="3" fill="' + COL[col] + '"/>'
      + '</g>'; });
  s += '</svg>';
  const rowsC = CS.slice().sort((a,b) => M.w[b.id] - M.w[a.id] || a.name.localeCompare(b.name));
  const tbl = '<div class="scroll"><table class="tbl"><thead><tr><th>Component</th><th>Phase</th><th class="n">Criteria met</th><th class="n">Own</th><th class="n">After dependencies</th><th class="n">Weight</th></tr></thead><tbody>'
    + rowsC.map(c => '<tr data-comp="' + c.id + '"><td><span class="lay" style="background:' + COL[LAYER[c.layer][1]] + '"></span>' + esc(c.name) + '</td><td>' + (c.phase === 'code' ? 'Code set' : 'Office') + '</td><td class="n">' + M.met[c.id][0] + ' / ' + M.met[c.id][1] + '</td><td class="n">' + pct(M.own[c.id]) + '%</td><td class="n">' + pct(M.eff[c.id]) + '%<span class="mini"><b style="width:' + (M.eff[c.id]*100).toFixed(0) + '%"></b></span></td><td class="n">' + M.w[c.id] + '</td></tr>').join('')
    + '</tbody></table></div>';
  return '<section aria-labelledby="a-h"><div class="sh"><h3 id="a-h" style="font-size:20px">Progress through the architecture</h3><p>Components follow the layers of the Architecture Map; arrows run from what a component imports to the component itself. The pale bar is its own criteria, the solid bar what remains after its foundations are accounted for.</p></div>'
   + '<div class="scroll" data-keep="arch">' + s + '</div>'
   + '<div class="legend">' + ['rubric','data','build','engine','tool'].map(k => '<span><i style="background:' + COL[LAYER[k][1]] + '"></i>' + LAYER[k][0] + '</span>').join('') + '</div>'
   + '<details class="more"><summary>All components, by weight</summary>' + tbl + '</details></section>';
}
