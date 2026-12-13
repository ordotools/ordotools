  /* ---------- PDF export ---------- */
  let jsPDFLoad=null;
  function loadJsPDF(){
    if(window.jspdf) return Promise.resolve(window.jspdf);
    if(jsPDFLoad) return jsPDFLoad;
    jsPDFLoad=new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload=()=>window.jspdf?res(window.jspdf):rej(new Error('PDF library did not load')); s.onerror=()=>{ jsPDFLoad=null; rej(new Error('Could not load the PDF library')) }; document.head.appendChild(s) });
    return jsPDFLoad;
  }
  const W1252={'\u2013':'-','\u2014':'--','\u2018':"'",'\u2019':"'",'\u201c':'"','\u201d':'"','\u2026':'...','\u2192':'->','\u2190':'<-','\u2191':'^','\u2193':'v','\u2265':'>=','\u2264':'<=','\u2260':'!=','\u00d7':'x','\u2022':'*','\u25b8':'>','\u25be':'v','\u2197':'->','\u2713':'v','\u00a0':' ','\u2212':'-','\u2009':' ','\u200b':''};
  const pdfText=s=>String(s==null?'':s).replace(/[\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u2190-\u2193\u2265\u2264\u2260\u00d7\u2022\u25b8\u25be\u2197\u2713\u00a0\u2212\u2009\u200b]/g,c=>W1252[c]).replace(/[^\x09\x0a\x0d\x20-\x7e\xa1-\xff]/g,'?');
  /* markdown-lite -> runs */
  function runsOf(md){
    const out=[]; const re=/`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\]\n]+)\]\((ordo:[^)\s]+|https?:\/\/[^)\s]+)\)/g; let i=0,m;
    md=String(md||'');
    while((m=re.exec(md))){ if(m.index>i) out.push({t:md.slice(i,m.index)});
      if(m[1]!=null) out.push({t:m[1],code:1}); else if(m[2]!=null) out.push({t:m[2],b:1}); else if(m[3]!=null) out.push({t:m[3],i:1});
      else out.push({t:m[4],link:m[5]}); i=re.lastIndex }
    if(i<md.length) out.push({t:md.slice(i)}); return out;
  }
  /* ---------- traditional typography: red and black, Fell types, liturgical colours ---------- */
  const LIT_SVG={'--fg':'#1c1814','--muted':'#6b6255','--surface':'#fffdf8','--bg':'#fffdf8','--rule':'#cdbfa3','--accent':'#5b3a86','--f-engine':'#ece5f4','--green':'#2f6b3f','--f-rubric':'#e4efe6','--gold':'#926e1e','--f-data':'#f6eed8','--rose':'#aa5074','--f-build':'#f8e7ed','--red':'#b3192b','--f-broken':'#f7e0e0','--slate':'#4a433c','--f-legacy':'#ebe7e1'};
  function svgPng(svg,pal){
    return new Promise(res=>{
      try{
        const cs=getComputedStyle(document.documentElement), c=svg.cloneNode(true);
        c.querySelectorAll('.hits').forEach(x=>x.remove());
        let s=new XMLSerializer().serializeToString(c).replace(/var\((--[\w-]+)\)/g,(_,v)=>(pal&&pal[v])||cs.getPropertyValue(v).trim()||'#000');
        if(!/xmlns=/.test(s)) s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
        const bg=(pal&&pal['--surface'])||'#fff';
        s=s.replace('<svg','<svg font-family="Helvetica, Arial, sans-serif" style="background:'+bg+'"');
        const vb=svg.viewBox.baseVal, w=vb&&vb.width||1080, h=vb&&vb.height||700, sc=2;
        const img=new Image(); const url=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));
        img.onload=()=>{ const cv=document.createElement('canvas'); cv.width=w*sc; cv.height=h*sc; const g=cv.getContext('2d'); g.fillStyle=bg; g.fillRect(0,0,cv.width,cv.height); g.drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(url); try{ res({data:cv.toDataURL('image/png'),w,h}) }catch(_){ res(null) } };
        img.onerror=()=>{ URL.revokeObjectURL(url); res(null) }; img.src=url;
      }catch(_){ res(null) }
    });
  }
  let fontCache=null;
  async function loadPdfFonts(){
    if(fontCache) return fontCache;
    const L=[['Fell','normal','IMFeENrm28P.ttf'],['Fell','italic','IMFeENit28P.ttf'],['FellSC','normal','IMFeENsc28P.ttf'],['Fraktur','normal','UnifrakturMaguntia-Book.ttf']];
    const out=await Promise.all(L.map(async([n,s,f])=>{ try{ const r=await fetch('fonts/'+f); if(!r.ok) return null; const u=new Uint8Array(await r.arrayBuffer()); let b=''; for(let i=0;i<u.length;i+=32768) b+=String.fromCharCode.apply(null,u.subarray(i,i+32768)); return {n,s,f,b64:btoa(b)} }catch(_){ return null } }));
    fontCache=out.filter(Boolean); return fontCache;
  }
  async function makePdf(progress){
    if(!dkBuilt){ dkBuilt=true; buildDoc() }
    const {jsPDF}=await loadJsPDF();
    const fonts=await loadPdfFonts();
    const doc=new jsPDF({unit:'pt',format:'letter',compress:true});
    fonts.forEach(x=>{ try{ doc.addFileToVFS(x.f,x.b64); doc.addFont(x.f,x.n,x.s) }catch(_){} });
    const has=new Set(fonts.map(x=>x.n+':'+x.s));
    const PW=612,PH=792,ML=72,MR=72,MT=88,MB=74,CW=PW-ML-MR,CX=PW/2;
    const INK=[28,24,20], RUB=[163,23,42], GILT=[168,130,42], SEPIA=[107,98,85], PAPER=[251,248,240], LINK=[122,86,24];
    const LITC={white:{f:[251,248,240],s:[205,191,163]},red:{f:[179,25,43]},green:{f:[47,107,63]},violet:{f:[91,58,134]},rose:{f:[212,138,163]},black:{f:[26,23,21]},gold:{f:[198,158,66]}};
    /* type faces, each with a period-appropriate fallback when a font file is unavailable */
    const T={
      fell:(sz)=>{ has.has('Fell:normal')?doc.setFont('Fell','normal'):doc.setFont('times','normal'); doc.setFontSize(sz) },
      fellI:(sz)=>{ has.has('Fell:italic')?doc.setFont('Fell','italic'):doc.setFont('times','italic'); doc.setFontSize(sz) },
      sc:(sz)=>{ has.has('FellSC:normal')?doc.setFont('FellSC','normal'):doc.setFont('times','bold'); doc.setFontSize(sz) },
      frak:(sz)=>{ has.has('Fraktur:normal')?doc.setFont('Fraktur','normal'):doc.setFont('times','bold'); doc.setFontSize(sz) },
    };
    const scText=s=>has.has('FellSC:normal')?s:String(s).toUpperCase();
    let y=MT, page=1; const dests=new Map(), links=[], outline=[], heads={};
    let curHead='';
    const wm=await wmImage(), wmW=wm?(WM&&WM.size==='medium'?180:118):0, wmH=wm?wmW*wm.h/wm.w:0;
    function paper(cover){ doc.setFillColor(...PAPER); doc.rect(0,0,PW,PH,'F');
      if(wm&&!cover){ try{ doc.saveGraphicsState(); doc.setGState(new doc.GState({opacity:0.075})); doc.addImage(wm.data,'PNG',CX-wmW/2,PH/2-wmH/2,wmW,wmH,'ordo-wm','FAST'); doc.restoreGraphicsState() }catch(_){} } doc.setDrawColor(...RUB); doc.setLineWidth(1.1); doc.rect(34,34,PW-68,PH-68); doc.setLineWidth(0.4); doc.rect(38.5,38.5,PW-77,PH-77) }
    const newPage=()=>{ doc.addPage(); page++; paper(); y=MT; heads[page]=curHead };
    const ensure=h=>{ if(y+h>PH-MB) newPage() };
    /* a cross pat\u00e9e drawn as four flared arms */
    function cross(cx,cy,s,col){ doc.setFillColor(...(col||RUB)); const a=s*0.13,b=s*0.42;
      [[0,-1],[0,1],[-1,0],[1,0]].forEach(([dx,dy])=>{ if(dx===0){ doc.triangle(cx-a,cy,cx+a,cy,cx+b,cy+dy*s,'F'); doc.triangle(cx-a,cy,cx+b,cy+dy*s,cx-b,cy+dy*s,'F') } else { doc.triangle(cx,cy-a,cx,cy+a,cx+dx*s,cy+b,'F'); doc.triangle(cx,cy-a,cx+dx*s,cy+b,cx+dx*s,cy-b,'F') } });
      doc.rect(cx-a,cy-a,2*a,2*a,'F') }
    function orn(yy,w){ w=w||CW*0.62; doc.setDrawColor(...RUB); doc.setLineWidth(0.6); doc.line(CX-w/2,yy,CX-11,yy); doc.line(CX+11,yy,CX+w/2,yy); doc.setLineWidth(0.3); doc.line(CX-w/2+8,yy+2.2,CX-14,yy+2.2); doc.line(CX+14,yy+2.2,CX+w/2-8,yy+2.2); cross(CX,yy+1,5.2) }
    function swatch(x,yy,c,sz){ const L=LITC[c]; if(!L) return; sz=sz||7; doc.setFillColor(...L.f); doc.setDrawColor(...(L.s||[60,50,40])); doc.setLineWidth(0.5); doc.rect(x,yy,sz,sz,'FD') }
    const center=(t,yy,opts)=>{ const w=doc.getTextWidth(t)+(opts&&opts.charSpace?opts.charSpace*(t.length-1):0); doc.text(t,CX-w/2,yy,opts||{}) };
    const font=(r,sz)=>{ if(r.code){ doc.setFont('courier','normal'); doc.setFontSize(sz-1) } else { doc.setFont('times',r.b&&r.i?'bolditalic':r.b?'bold':r.i?'italic':'normal'); doc.setFontSize(sz) } };
    function para(runs,o={}){
      const sz=o.size||10, lh=o.lh||sz*1.38, x0=ML+(o.indent||0), maxW=CW-(o.indent||0);
      let drop=null;
      if(o.drop&&runs.length&&!runs[0].code&&/^[A-Za-z]/.test(runs[0].t.trimStart())){ const t0=runs[0].t.trimStart(); drop={ch:t0[0].toUpperCase(),lines:2}; runs=[{...runs[0],t:t0.slice(1)}].concat(runs.slice(1));
        T.fell(sz*2.85); drop.w=doc.getTextWidth(drop.ch)+4 }
      const words=[]; runs.forEach(r=>{ pdfText(r.t).split(/(\n| +)/).forEach(w=>{ if(w==='') return; words.push({...r,t:w}) }) });
      let line=[], lw=0, ln=0;
      const off=()=>drop&&ln<drop.lines?drop.w:0;
      const flush=()=>{ ensure(lh); if(drop&&ln===0){ ensure(lh*2); T.fell(sz*2.85); doc.setTextColor(...RUB); doc.text(drop.ch,x0,y+sz*2.05) }
        let x=x0+off(); while(line.length&&/^ +$/.test(line[line.length-1].t)) line.pop();
        line.forEach(w=>{ font(w,sz); const col=w.link?LINK:o.color||(w.code?[92,60,44]:INK); doc.setTextColor(...col); doc.text(w.t,x,y+sz*0.8); const ww=doc.getTextWidth(w.t);
          if(w.link&&!/^ +$/.test(w.t)){ links.push({page,x,y,w:ww,h:sz*1.1,link:w.link}); doc.setDrawColor(...LINK); doc.setLineWidth(0.4); doc.setLineDashPattern([0.8,1.2],0); doc.line(x,y+sz*0.98,x+ww,y+sz*0.98); doc.setLineDashPattern([],0) }
          x+=ww });
        y+=lh; ln++; line=[]; lw=0 };
      words.forEach(w=>{ if(w.t==='\n'){ flush(); return } font(w,sz); const ww=doc.getTextWidth(w.t);
        if(/^ +$/.test(w.t)&&!line.length) return;
        if(lw+ww>maxW-off()&&line.length){ flush(); if(/^ +$/.test(w.t)) return }
        if(ww>maxW-off()){ let t=w.t; while(t.length){ let n=t.length; while(n>1&&doc.getTextWidth(t.slice(0,n))>maxW-off()-lw) n--; line.push({...w,t:t.slice(0,n)}); lw+=doc.getTextWidth(t.slice(0,n)); t=t.slice(n); if(t.length) flush() } return }
        line.push(w); lw+=ww });
      if(line.length) flush();
      if(drop&&ln<drop.lines) y+=(drop.lines-ln)*lh;
      y+=o.after==null?4:o.after;
    }
    /* chapter: new page, CHAPTER numeral in red, title in small capitals, ornament */
    function chapter(no,title,dest,proper,label){
      if(y>MT) newPage();
      curHead=title; heads[page]='';
      y=MT+24; T.sc(10.5); doc.setTextColor(...RUB); center(scText(label||('Chapter '+no)),y,{charSpace:2.2});
      y+=30; T.sc(22); doc.setTextColor(...INK);
      doc.splitTextToSize(scText(pdfText(title)),CW-40).forEach(l=>{ center(l,y); y+=26 });
      if(proper){ T.fellI(12.5); doc.setTextColor(...RUB); center(pdfText(proper),y); y+=18 }
      orn(y+2); y+=30;
      dests.set(dest,{page,y:MT}); const node={title:no+'. '+title,page,kids:[]}; outline.push(node); return node;
    }
    /* section: red number, title in Fell, a gilt hairline below */
    function section(no,title,dest,parent,smallCaps){
      ensure(78); y+=12;
      T.fell(12.5); doc.setTextColor(...RUB); doc.text(no,ML,y+12); const nw=doc.getTextWidth(no)+9;
      smallCaps?T.sc(13.5):T.fell(13.5); doc.setTextColor(...INK);
      const lines=doc.splitTextToSize(smallCaps?scText(pdfText(title)):pdfText(title),CW-nw);
      lines.forEach((l,i)=>{ doc.text(l,ML+nw,y+12); if(i<lines.length-1) y+=16 });
      y+=19; doc.setDrawColor(...GILT); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y); doc.setLineWidth(0.2); doc.line(ML,y+1.8,ML+CW,y+1.8); y+=9;
      if(dest) dests.set(dest,{page,y:y-40});
      const node={title:no+'  '+title,page,kids:[]}; (parent||outline).push(node); return node;
    }
    /* rubric: a red heading line for each code segment, with the liturgical colour where the entry has one */
    function rubric(text,right,lit,dest){
      ensure(40); y+=7;
      T.fellI(8); doc.setTextColor(...SEPIA); const rw=doc.getTextWidth(right); doc.text(right,ML+CW-rw,y+9);
      let x=ML; if(lit){ swatch(ML,y+2.6,lit,7.2); x+=12 }
      T.fell(11); doc.setTextColor(...RUB);
      const lines=doc.splitTextToSize(pdfText(text),CW-(x-ML)-rw-10);
      lines.forEach((l,i)=>{ if(i) ensure(14); doc.text(l,x,y+10); y+=13.5 });
      if(dest) dests.set(dest,{page,y:y-20});
      y+=1.5;
    }
    function nota(md){ ensure(28); y+=1; T.fell(10); doc.setTextColor(...RUB); doc.text('\u00b6',ML+2,y+9); T.fellI(9.5); doc.text('Nota.',ML+12,y+9); y+=13;
      md.split(/\n{2,}/).forEach(pp=>para(runsOf(pp),{size:9.2,indent:14,after:2})); y+=2 }

    const embP=await embPng('papal'), embM=await embPng('marian');
    /* ---- title page, in the manner of a missal frontispiece ---- */
    paper(true);
    T.sc(12); doc.setTextColor(...RUB); center(scText(pdfText(plainST('cover:eyebrow',COVER.eyebrow))),150,{charSpace:3.2});
    T.frak(54); doc.setTextColor(...INK); { const t=pdfText(plainST('cover:title',COVER.title)); let sz=54; doc.setFontSize(sz); while(doc.getTextWidth(t)>CW&&sz>24){ sz-=2; doc.setFontSize(sz) } center(t,222) }
    T.sc(18); doc.setTextColor(...RUB); center(scText(pdfText(plainST('cover:sub',COVER.sub))),262,{charSpace:1.4});
    orn(282,CW*0.5);
    T.fellI(12.5); doc.setTextColor(...INK);
    doc.splitTextToSize(pdfText(plainST('cover:lede',COVER.lede)).replace(/ The text of each segment is shared[^.]*\./,''),340).slice(0,7).forEach((l,i)=>center(l,316+i*17));
    cross(CX,440,30);
    { const ew=70; if(embP) doc.addImage(embP.data,'PNG',CX-128-ew/2,440-ew*embP.h/embP.w/2,ew,ew*embP.h/embP.w,'ordo-emb-p','FAST');
      if(embM) doc.addImage(embM.data,'PNG',CX+128-ew/2,440-ew*embM.h/embM.w/2,ew,ew*embM.h/embM.w,'ordo-emb-m','FAST') }
    T.fell(10.5); doc.setTextColor(...INK); center(pdfText(FILES.length+' files  \u00b7  '+FILES.reduce((a,f)=>a+f.n.length,0).toLocaleString()+' documented segments  \u00b7  '+FOLDERS.length+' chapters of code'),540);
    T.sc(10); doc.setTextColor(...RUB); center(scText('Commit '+pdfText(COMMIT)),640,{charSpace:1.6});
    T.fellI(10); doc.setTextColor(...SEPIA); center('Printed from the documentation page, with your edits, on '+new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}),656);
    outline.push({title:'Title page',page:1,kids:[]});

    if(SHOW_DED) /* ---- dedication page, after the title page and before the contents ---- */
    { doc.addPage(); page++; paper(true);
    { const D=DED, colW=CW/2-14, xs=[ML+colW/2, ML+CW-colW/2];
      T.sc(11); doc.setTextColor(...RUB); center(scText(D.ded_eyebrow),132,{charSpace:3.2});
      T.fellI(21); doc.setTextColor(...INK); center(pdfText(D.ded_1),176); center(pdfText(D.ded_2),203);
      orn(222,CW*0.5);
      const emW=104, embs=[embP,embM];
      embs.forEach((im,i)=>{ if(im) doc.addImage(im.data,'PNG',xs[i]-emW/2,250,emW,emW*im.h/im.w,'ordo-ded-'+i,'FAST') });
      const cols=[[D.p_head,D.p_v1,D.p_r1,D.p_v2,D.p_r2,D.p_bz,GILT],[D.m_head,D.m_v1,D.m_r1,D.m_v2,D.m_r2,D.m_bz,[42,85,150]]];
      cols.forEach((c,i)=>{ const cx=xs[i]; let yy=388;
        const ctr=(t,yv)=>doc.text(t,cx-doc.getTextWidth(t)/2,yv);
        T.sc(13); doc.setTextColor(...c[6]); ctr(scText(pdfText(c[0])),yy); yy+=22;
        [[c[1],c[2]],[c[3],c[4]]].forEach(([v,r])=>{ T.fellI(11.5); doc.setTextColor(...INK); doc.splitTextToSize(pdfText(v),colW-10).forEach(l=>{ ctr(l,yy); yy+=15 });
          T.sc(9); doc.setTextColor(...RUB); ctr(scText(pdfText(r)),yy+1); yy+=21 });
        doc.setDrawColor(...GILT); doc.setLineWidth(0.4); doc.line(cx-colW/3,yy-6,cx+colW/3,yy-6); yy+=8;
        T.fell(8.8); doc.setTextColor(...SEPIA); doc.splitTextToSize(pdfText(c[5]),colW-6).forEach(l=>{ ctr(l,yy); yy+=11.6 });
      });
      T.sc(11); doc.setTextColor(...RUB); const ct=scText(D.colophon); center(ct,PH-112,{charSpace:2});
      const cw=doc.getTextWidth(ct)+2*(ct.length-1); cross(CX-cw/2-16,PH-116,5.6); cross(CX+cw/2+16,PH-116,5.6);
      dests.set('dk-ded',{page,y:MT}); outline.push({title:'Dedication',page,kids:[]});
    }
    }
    newPage(); const contentStart=page; const TOC0=SHOW_DED?3:2, OL0=SHOW_DED?2:1;

    /* ---- dashboard tables and figures, set in the liturgical colours ---- */
    const HAIR=[227,217,198], MUTED=[107,98,85];
    const PAL={white:{s:[176,160,128],f:[255,253,248]},violet:{s:[91,58,134],f:[236,229,244]},green:{s:[47,107,63],f:[228,239,230]},gold:{s:[146,110,30],f:[246,238,216]},rose:{s:[170,80,116],f:[248,231,237]},red:{s:[179,25,43],f:[247,224,224]},black:{s:[74,67,60],f:[235,231,225]}};
    const CHIPLIT={'c-run':'violet','c-tool':'green','c-logic':'gold','c-build':'rose','c-break':'red','c-debt':'black'};
    const OUTLIT=['black','green','gold','violet','rose','green','gold','red','red'];
    const LATIN={white:'Albus',violet:'Violaceus',green:'Viridis',gold:'Aureus',rose:'Rosaceus',red:'Ruber',black:'Niger'};
    const sansF=(r,sz)=>{ if(r&&r.code){ doc.setFont('courier','normal'); doc.setFontSize(sz-0.7) } else { doc.setFont('helvetica',r&&r.b?'bold':r&&r.i?'oblique':'normal'); doc.setFontSize(sz) } };
    const monoF=(r,sz)=>{ doc.setFont('courier',r&&r.b?'bold':'normal'); doc.setFontSize(sz-0.5) };
    const serifF=(r,sz)=>{ if(r&&r.code){ doc.setFont('courier','normal'); doc.setFontSize(sz-1.2) } else T.fell(sz) };
    function wrapRuns(runs,maxW,sz,ff){ ff=ff||sansF; const words=[]; runs.forEach(r=>pdfText(r.t).split(/(\n| +)/).forEach(w=>{ if(w!=='') words.push({...r,t:w}) }));
      const lines=[]; let line=[],lw=0; const push=()=>{ while(line.length&&/^ +$/.test(line[line.length-1].t)) line.pop(); lines.push(line); line=[]; lw=0 };
      words.forEach(w=>{ if(w.t==='\n'){ push(); return } ff(w,sz); const ww=doc.getTextWidth(w.t); if(/^ +$/.test(w.t)&&!line.length) return;
        if(lw+ww>maxW&&line.length){ push(); if(/^ +$/.test(w.t)) return }
        if(ww>maxW){ let t=w.t; while(t.length){ let n=t.length; while(n>1&&doc.getTextWidth(t.slice(0,n))>maxW-lw) n--; line.push({...w,t:t.slice(0,n)}); lw+=doc.getTextWidth(t.slice(0,n)); t=t.slice(n); if(t.length) push() } return }
        line.push(w); lw+=ww });
      if(line.length) push(); return lines }
    function drawLines(lines,x,yy,sz,lh,col,ff,align,w){ ff=ff||sansF; col=col||{};
      lines.forEach((ln,i)=>{ let xx=x; if(align==='right'){ let tw=0; ln.forEach(t=>{ ff(t,sz); tw+=doc.getTextWidth(t.t) }); xx=x+w-tw }
        ln.forEach(t=>{ ff(t,sz); doc.setTextColor(...(t.code?(col.code||[122,30,40]):(col.t||INK))); doc.text(t.t,xx,yy+i*lh+sz*0.82); xx+=doc.getTextWidth(t.t) }) }) }
    const cellRuns=el=>runsOf(htmlToText(el.innerHTML)).map(r=>r.link?{t:r.t,code:1}:r);
    /* a chip as the dashboard draws it: a tinted label with a bar of the colour at its edge */
    function chip(x,yy,label,lit,w){ const P=PAL[lit]||PAL.black; doc.setFont('helvetica','bold'); doc.setFontSize(6.2); const t=pdfText(label).toUpperCase(); const tw=doc.getTextWidth(t)+t.length*0.5, cw=w||tw+11;
      doc.setFillColor(...P.f); doc.rect(x,yy,cw,11,'F'); doc.setFillColor(...P.s); doc.rect(x,yy,1.8,11,'F'); doc.setTextColor(...P.s); doc.text(t,x+5.5,yy+7.6,{charSpace:0.5}); return cw }
    function subhead(t){ ensure(80); y+=8; T.sc(11); doc.setTextColor(...RUB); doc.text(scText(pdfText(t)),ML,y+10); y+=16 }
    function smallPara(runs,o={}){ const sz=o.size||8, lh=sz*1.42, x=ML+(o.indent||0), w=CW-(o.indent||0); const lines=wrapRuns(runs,w,sz);
      lines.forEach(ln=>{ ensure(lh); drawLines([ln],x,y,sz,lh,{t:o.color||MUTED,code:[110,52,44]}); y+=lh }); y+=o.after==null?4:o.after }
    /* a table in the dashboard manner: small capital column labels, a gilt rule, hairlines between rows */
    function table(cols,rows,o={}){
      const sz=o.size||8.1, lh=sz*1.36, pad=4.6, gap=10, ws=cols.map(c=>c.w*CW);
      const head=()=>{ ensure(30); doc.setFont('helvetica','bold'); doc.setFontSize(6.3); doc.setTextColor(...MUTED); let x=ML;
        cols.forEach((c,i)=>{ const t=(c.h||'').toUpperCase(), tw=doc.getTextWidth(t)+t.length*0.6; doc.text(t,c.align==='right'?x+ws[i]-tw:x,y+8,{charSpace:0.6}); x+=ws[i] });
        y+=12; doc.setDrawColor(...(o.rule?PAL[o.rule].s:GILT)); doc.setLineWidth(0.8); doc.line(ML,y,ML+CW,y); y+=0.5 };
      y+=3; head();
      rows.forEach((r,ri)=>{
        const cells=r.cells.map((runs,i)=>wrapRuns(runs,ws[i]-(i<cols.length-1?gap:0)-(i===0&&r.lit?7:0),sz,cols[i].mono?monoF:sansF));
        const h=Math.max(...cells.map(c=>c.length))*lh+pad*2;
        if(y+h>PH-MB){ newPage(); head() }
        if(ri){ doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y) }
        let x=ML; if(r.lit){ const P=PAL[r.lit]; doc.setFillColor(...P.s); doc.rect(ML,y+pad+1,2.2,lh*cells[0].length-2,'F') }
        cells.forEach((ln,i)=>{ const c=cols[i]; drawLines(ln,x+(i===0&&r.lit?7:0),y+pad,sz,lh,{t:c.color||(c.muted?[70,62,54]:INK),code:c.code||[122,30,40]},c.mono?monoF:sansF,c.align,ws[i]-(i<cols.length-1?gap:0)); x+=ws[i] });
        y+=h });
      doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y); y+=8 }
    /* the occurrence matrix: each outcome in the colour the dashboard gives it */
    function matrix(tbl,outs){
      const heads=[...tbl.querySelectorAll('thead th')].slice(1).map(th=>th.textContent.trim()), rows=[...tbl.querySelectorAll('tbody tr')];
      const lw=100, n=Math.max(1,heads.length), cs=Math.min(19,(CW-lw)/n), hh=88, rh=13.4;
      ensure(hh+rh*rows.length+10); y+=4;
      doc.setFont('helvetica','normal'); doc.setFontSize(6.2); doc.setTextColor(...MUTED);
      heads.forEach((t,i)=>doc.text(pdfText(t),ML+lw+i*cs+cs/2+2.2,y+hh-4,{angle:90}));
      y+=hh;
      rows.forEach(tr=>{ const th=tr.querySelector('th'); doc.setFont('helvetica','normal'); doc.setFontSize(6.6); doc.setTextColor(...MUTED); const t=pdfText(th?th.textContent.trim():''); doc.text(t,ML+lw-6-doc.getTextWidth(t),y+rh/2+2.3);
        [...tr.querySelectorAll('td')].forEach((td,i)=>{ const v=td.textContent.trim(), P=PAL[OUTLIT[+v]]||PAL.white; doc.setFillColor(...P.f); doc.rect(ML+lw+i*cs+0.7,y+0.7,cs-1.4,rh-1.4,'F');
          doc.setFont('courier','bold'); doc.setFontSize(7.4); doc.setTextColor(...P.s); doc.text(v,ML+lw+i*cs+cs/2-doc.getTextWidth(v)/2,y+rh/2+2.6) });
        y+=rh });
      y+=10;
      if(!outs) return;
      const items=[...outs.querySelectorAll(':scope > div')], colW=(CW-16)/2;
      for(let i=0;i<items.length;i+=2){ const pair=[items[i],items[i+1]].filter(Boolean);
        const L=pair.map(it=>{ const sp=it.querySelector('span:not(.k)'); return wrapRuns(sp?cellRuns(sp):[],colW-26,7.8) }); const h=Math.max(...L.map(l=>l.length))*10.4+4; ensure(h);
        pair.forEach((it,j)=>{ const k=(it.querySelector('.k')||{}).textContent||'', P=PAL[OUTLIT[+k]]||PAL.white, x=ML+j*(colW+16);
          doc.setFillColor(...P.f); doc.rect(x,y,17,11,'F'); doc.setFont('courier','bold'); doc.setFontSize(7.4); doc.setTextColor(...P.s); doc.text(k.trim(),x+8.5-doc.getTextWidth(k.trim())/2,y+8);
          drawLines(L[j],x+25,y+0.6,7.8,10.4,{t:[60,54,48]}) });
        y+=h }
      y+=4 }
    /* the diagram legend, with the Latin name of each colour */
    function legend(){ ensure(34); y+=2; let x=ML; doc.setFont('helvetica','normal'); doc.setFontSize(7);
      const item=(draw,label)=>{ const w=doc.getTextWidth(label)+30; if(x+w>ML+CW){ x=ML; y+=13 } draw(x); doc.setFont('helvetica','normal'); doc.setFontSize(7); doc.setTextColor(...MUTED); doc.text(label,x+20,y+7); x+=w };
      const ln=(c,dash)=>x0=>{ doc.setDrawColor(...c); doc.setLineWidth(1.1); if(dash) doc.setLineDashPattern([3,2],0); doc.line(x0,y+4.5,x0+15,y+4.5); doc.setLineDashPattern([],0) };
      item(ln(INK),'runtime call'); item(ln(PAL.gold.s,1),'build-time data flow'); item(ln(PAL.red.s,1),'broken link');
      [['violet','engine'],['green','rubric logic'],['gold','data access'],['rose','build-time'],['red','broken'],['black','not on the runtime path']].forEach(([c,l])=>item(x0=>{ doc.setFillColor(...PAL[c].f); doc.setDrawColor(...PAL[c].s); doc.setLineWidth(0.7); doc.rect(x0+1,y+1,13,8,'FD') },l+' \u00b7 '+LATIN[c]));
      y+=20 }

    /* ---- chapter I: the overview, read from the editable copy so every edit is kept ---- */
    const ch1=chapter('I',plainST('ch:1:title',chTitle(1)),'dk-ch1');
    for(const [[id,t],i] of OVERVIEW.map((x,i)=>[x,i])){
      const sec=$('dk-ov-'+id); section('I.'+(i+1),plainST('ov:'+id+':h',t),'dk-ov-'+id,ch1.kids,true);
      if(!sec) continue;
      const intro=sec.querySelector(':scope > p'); if(intro) para(runsOf(htmlToText(intro.innerHTML).replace(/ Click any box.*$/,'')),{drop:true,size:9.8});
      if(id==='layers'){ const im=await svgPng(sec.querySelector('svg'),LIT_SVG);
        if(im){ const h=CW*im.h/im.w; ensure(h+40); y+=2; doc.setDrawColor(...HAIR); doc.setLineWidth(0.6); doc.rect(ML,y,CW,h); doc.addImage(im.data,'PNG',ML,y,CW,h); y+=h+8; legend() } }
      else if(id==='pipeline'){ const lis=[...sec.querySelectorAll('.steps > li')]; y+=2;
        lis.forEach((li,k)=>{ const w=li.querySelector('.what'), hw=li.querySelector('.how');
          const wl=wrapRuns(w?cellRuns(w):[],CW-40,11,serifF), hl=wrapRuns(hw?cellRuns(hw):[],CW-40,8.2); const h=wl.length*13.5+hl.length*11.2+12;
          ensure(Math.min(h,120)); if(k){ doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y) }
          T.fell(12.5); doc.setTextColor(...RUB); const rn=ROMAN(k+1)+'.'; doc.text(rn,ML+28-doc.getTextWidth(rn),y+15);
          y+=5; drawLines(wl,ML+40,y,11,13.5,{t:INK},serifF); y+=wl.length*13.5+1;
          hl.forEach(ln=>{ ensure(11.2); drawLines([ln],ML+40,y,8.2,11.2,{t:[70,62,54],code:[110,52,44]}); y+=11.2 }); y+=6 });
        doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y); y+=8 }
      else if(id==='precedence'){ const m=sec.querySelector('table.matrix'); if(m) matrix(m,sec.querySelector('.outcomes')) }
      else if(id==='model'){ sec.querySelectorAll('.two > div > *').forEach(el=>{
          if(el.matches('h3')) subhead(el.textContent.trim());
          else if(el.matches('table.kv')) table([{h:'Table',w:.29,mono:1},{h:'Columns',w:.57,muted:1},{h:'Rows',w:.14,align:'right',mono:1}],[...el.querySelectorAll('tr')].map(tr=>({cells:[...tr.children].map(cellRuns),lit:'gold'})),{rule:'gold'});
          else if(el.matches('.ids')) table([{h:'Identifier',w:.34,mono:1,color:RUB},{h:'Meaning',w:.66,muted:1}],[...el.querySelectorAll(':scope > div')].map(d=>({cells:[cellRuns(d.querySelector('code')||d),cellRuns(d.querySelector('span')||d)]})));
          else if(el.matches('p')) smallPara(cellRuns(el),{after:6});
        }) }
      else if(id==='findings'){ const fs=[...sec.querySelectorAll('.finding')]; y+=4; const cw=74;
        fs.forEach((f,k)=>{ const c=f.querySelector('.chip'), t1=f.querySelector('.t'), d1=f.querySelector('.d');
          const tl=wrapRuns(t1?cellRuns(t1).map(r=>({...r,b:!r.code})):[],CW-cw,8.8), dl=wrapRuns(d1?cellRuns(d1):[],CW-cw,8);
          const h=tl.length*12+dl.length*11+12; ensure(Math.min(h,140));
          if(k){ doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y) } y+=6;
          const lit=c?CHIPLIT[[...c.classList].find(x=>CHIPLIT[x])]:null; if(c){ const w=chip(ML,y,c.textContent.trim(),lit||'black',cw-12); if(c.dataset.gl) links.push({page,x:ML,y,w,h:11,link:'gl:'+c.dataset.gl}) }
          drawLines(tl,ML+cw,y,8.8,12,{t:INK}); y+=tl.length*12+1;
          dl.forEach(ln=>{ ensure(11); drawLines([ln],ML+cw,y,8,11,{t:[70,62,54],code:[110,52,44]}); y+=11 }); y+=6 });
        doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y); y+=8 }
      if(progress) progress(4+i);
    }
    /* I.6 the liturgical colours */
    section('I.'+(OVERVIEW.length+1),plainST('ov:colours:h','The liturgical colours'),'dk-ov-colours',ch1.kids,true);
    para(runsOf(ST('lit:intro',LIT_INTRO)),{size:9.8,drop:true});
    const counts=litCounts();
    const LITPAL={white:'white',red:'red',green:'green',violet:'violet',rose:'rose',black:'black'};
    table([{h:'Colour',w:.25},{h:'Worn for',w:.75,muted:1}],LIT_USE.map(([c,use])=>({lit:LITPAL[c],cells:[[{t:LIT[c].la,b:1},{t:'\n'+LIT[c].en+(counts[c]?' \u00b7 '+counts[c]+' entr'+(counts[c]===1?'y':'ies'):'')}],runsOf(ST('lit:use:'+c,use))]})),{size:8.4});

    /* ---- chapters II and on: the code, with every edit ---- */
    let done=0; const total=FILES.length;
    for(const [gi,g] of FOLDERS.entries()){
      const ch=chapter(ROMAN(gi+2),plainST('ch:'+(gi+2)+':title',chTitle(gi+2)),'dk-ch'+(gi+2),plainST('ch:'+(gi+2)+':proper',chProper(gi+2)));
      for(const f of g.files){
        section(fileNo.get(f.p),f.p,anchorId(f.p),ch.kids,false);
        { const cw=chip(ML,y-5,S[f.st][0],CHIPLIT[S[f.st][1]]||'black'); links.push({page,x:ML,y:y-5,w:cw,h:11,link:'gl:status:'+f.st}); doc.setFont('helvetica','normal'); doc.setFontSize(7.4); doc.setTextColor(...MUTED); doc.text(pdfText(f.lines.toLocaleString()+' lines  \u00b7  '+f.n.length+' notes'),ML+cw+8,y+2.6); y+=14 }
        const fc=curFor(f.p,'file');
        para(runsOf(fc.title).map(r=>({...r,i:!r.code})),{size:10.6,after:3});
        if(fc.text) para(runsOf(fc.text),{size:9.8,drop:true});
        if(fc.extra) nota(fc.extra);
        f.n.forEach((n,k)=>{
          const c=curFor(f.p,String(k)), lit=litOf(f.p,String(k));
          rubric(c.title.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[`*]/g,''),(lit?LIT[lit].la+'  \u00b7  ':'')+(n.e>n.s?'Lines '+n.s+'-'+n.e:'Line '+n.s),lit&&litKey(lit),anchorId(f.p,k));
          if(c.text) para(runsOf(c.text),{size:9.4,after:2});
          if(c.extra) nota(c.extra);
        });
        done++; if(progress&&done%6===0){ progress(10+Math.round(done/total*80)); await new Promise(r=>setTimeout(r,0)) }
      }
    }

    /* ---- appendix: the glossary ---- */
    { const ap=chapter('A','Glossary','dk-appx','Glossarium','Appendix A'), ents=GL.entries(), cats=GL.cats();
      para(runsOf('The labels used in this documentation and on the page, each in the liturgical colour it is given.'),{size:9.8,drop:true});
      cats.forEach((c,ci)=>{ const list=ents.filter(e=>e.cat===c.id); if(!list.length) return;
        section('A.'+(ci+1),c.title,glAnchor(c.id,'dk-glc-'),ap.kids,true);
        if(c.la){ T.fellI(11); doc.setTextColor(...RUB); doc.text(pdfText(c.la),ML,y+3); y+=14 }
        if(c.intro) para(runsOf(c.intro),{size:9.6,after:6});
        list.forEach(e=>{ ensure(52); y+=5; const y0=y, p0=page, P=PAL[e.colour]||PAL.white, u=GL.usage(e);
          doc.setDrawColor(...HAIR); doc.setLineWidth(0.45); doc.line(ML,y,ML+CW,y); y+=8;
          T.sc(12.5); doc.setTextColor(...INK); const tt=scText(pdfText(e.term)); doc.text(tt,ML+12,y+9); const tw=doc.getTextWidth(tt);
          const L=LITC[e.colour==='gold'?'gold':e.colour]||LITC.white; doc.setFillColor(...L.f); doc.setDrawColor(...(L.s||P.s)); doc.setLineWidth(0.5); doc.circle(ML+12+tw+10,y+5.6,3.6,'FD');
          T.fellI(10); doc.setTextColor(...SEPIA); doc.text(pdfText((GL_COL[e.colour]||GL_COL.white).la),ML+12+tw+18,y+9);
          if(u){ doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(...MUTED); const ut='Applies to '+u.label; doc.text(ut,ML+CW-doc.getTextWidth(ut),y+8.6) }
          y+=16; dests.set('gl:'+e.id,{page,y:y0});
          if(e.def) para(runsOf(e.def),{size:9.6,indent:12,after:2});
          if(page===p0){ doc.setFillColor(...P.s); doc.rect(ML,y0+7,2.6,y-y0-9,'F') }
          y+=3 });
      });
    }

    /* ---- appendix B: the history of changes ---- */
    { const ids=typeof HS!=='undefined'?[...new Set(HS.all().map(e=>e.uid).filter(Boolean))]:[]; if(ids.length) await hsResolveNames(ids);
      const ap=chapter('B','Code history','dk-appx-hist','Historia mutationum','Appendix B'), G=histGroups(400);
      para(runsOf('Every change made on the page (to the code, its notes, this documentation, the glossary and the watermark) and every Ordo and pre-push check produced for a version of the code, with whether it succeeded, each with the date and time it happened.'),{size:9.8,drop:true});
      if(!G.total) para(runsOf('No changes had been recorded when this was printed.'),{size:9.6});
      const LITK={white:'white',red:'red',green:'green',violet:'violet',rose:'rose',black:'black',gold:'gold'};
      G.groups.forEach((g,i)=>{ section('B.'+(i+1),g.title,'dk-histg-'+i,ap.kids,true);
        table([{h:'When',w:.17,muted:1},{h:'Who',w:.13},{h:'Area',w:.15},{h:'What',w:.55}],g.list.map(e=>{ const k=HS_KIND[e.kind]||HS_KIND.note;
          const tag=e.fmt==='run'&&hsRunTag[e.act]?hsRunTag[e.act][1]:'';
          const what=[{t:hsVerb(e).replace(/^./,c=>c.toUpperCase())+' '},{t:e.label||'',i:1}];
          if(e.fmt==='run'&&e.after) what.push({t:'\n'+e.after.split('\n').filter(Boolean).slice(0,e.ref&&e.ref.rec?80:3).join('\n'),code:1});
          else if(e.fmt==='code'&&e.ref&&e.ref.p) what.push({t:'\n'+e.ref.p+' \u00b7 '+(e.ref.whole?'whole file':'lines '+e.ref.s+(e.ref.e>e.ref.s?'-'+e.ref.e:'')),code:1});
          return {lit:LITK[k.lit]||'white',cells:[[{t:new Date(e.t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}],[{t:hsWhoE(e)}],[{t:k.label,b:1}].concat(tag?[{t:'\n'+tag}]:[]),what]} }),{size:7.6});
      });
      if(G.total>G.shown) para(runsOf('The '+G.shown+' most recent of '+G.total+' changes are listed; the History tab on the page has them all.'),{size:9});
    }

    /* ---- colophon ---- */
    { ensure(90); y+=34; orn(y,CW*0.42); y+=34; const t=pdfText(plainST('colophon',COLOPHON)); T.sc(13); doc.setTextColor(...RUB); const w=doc.getTextWidth(scText(t))+t.length*1.6; center(scText(t),y,{charSpace:1.6}); cross(CX-w/2-16,y-4.4,5.6); cross(CX+w/2+16,y-4.4,5.6) }

    /* ---- contents, set after the title page ---- */
    const tocEntries=[]; outline.slice(OL0).forEach(c=>{ tocEntries.push({lvl:1,n:c}); c.kids.forEach(k=>tocEntries.push({lvl:2,n:k})) });
    const rowH=15, first0=MT+70, perFirst=Math.floor((PH-MB-first0)/rowH), perNext=Math.floor((PH-MB-MT)/rowH);
    const tocPages=1+Math.max(0,Math.ceil((tocEntries.length-perFirst)/perNext));
    for(let i=0;i<tocPages;i++){ doc.insertPage(TOC0+i); paper(); }
    const shift=n=>n>=contentStart?n+tocPages:n;
    const H2={}; Object.keys(heads).forEach(k=>{ H2[shift(+k)]=heads[k] }); for(let i=0;i<tocPages;i++) H2[TOC0+i]='Contents';
    doc.setPage(TOC0); T.sc(22); doc.setTextColor(...RUB); center(scText('Contents'),MT+20,{charSpace:2}); orn(MT+38,CW*0.5);
    tocEntries.forEach((e,i)=>{
      const pg=i<perFirst?TOC0:TOC0+1+Math.floor((i-perFirst)/perNext); doc.setPage(pg);
      const yy=i<perFirst?first0+i*rowH:MT+((i-perFirst)%perNext)*rowH;
      const pn=String(shift(e.n.page)); let x=ML;
      if(e.lvl===1){ const m=/^([IVXLCAB]+)\.\s*(.*)$/.exec(e.n.title)||[0,'',e.n.title]; T.sc(10.5); doc.setTextColor(...RUB); doc.text(m[1]+'.',ML,yy); x=ML+30; doc.setTextColor(...INK); let lab=scText(pdfText(m[2])); while(doc.getTextWidth(lab)>CW-80&&lab.length>4) lab=lab.slice(0,-2); doc.text(lab,x,yy); x+=doc.getTextWidth(lab) }
      else { const m=/^(\S+)\s+(.*)$/.exec(e.n.title)||[0,'',e.n.title]; T.fell(9.5); doc.setTextColor(...SEPIA); doc.text(m[1],ML+30,yy); x=ML+30+Math.max(28,doc.getTextWidth(m[1])+8); doc.setTextColor(...INK); let lab=pdfText(m[2]); while(doc.getTextWidth(lab)>CW-(x-ML)-40&&lab.length>4) lab=lab.slice(0,-2); doc.text(lab,x,yy); x+=doc.getTextWidth(lab) }
      T.fell(e.lvl===1?10.5:9.5); doc.setTextColor(...INK); const pw=doc.getTextWidth(pn); doc.text(pn,ML+CW-pw,yy);
      doc.setFont('times','normal'); doc.setFontSize(7.5); doc.setTextColor(...SEPIA); const dw=ML+CW-pw-6-(x+6); if(dw>8){ let dots=''; while(doc.getTextWidth(dots+' .')<dw) dots+=' .'; doc.text(dots,x+4,yy) }
      doc.link(ML,yy-10,CW,13,{pageNumber:shift(e.n.page)});
    });
    /* internal links from code references to the referenced file's section */
    links.forEach(l=>{ if(/^gl:/.test(l.link)){ doc.setPage(shift(l.page)); const d=dests.get(l.link); if(d) doc.link(l.x,l.y,l.w,l.h,{pageNumber:shift(d.page)}); return } const m=/^ordo:([^#]+)(?:#L(\d+))?$/.exec(l.link); doc.setPage(shift(l.page));
      if(m){ const d=dests.get(anchorId(m[1])); if(d) doc.link(l.x,l.y,l.w,l.h,{pageNumber:shift(d.page)}) } else doc.link(l.x,l.y,l.w,l.h,{url:l.link}) });
    if(doc.outline){ const add=(parent,n)=>{ const node=doc.outline.add(parent,pdfText(n.title),{pageNumber:shift(n.page)}); n.kids.forEach(k=>add(node,k)) };
      add(null,outline[0]); if(SHOW_DED) add(null,outline[1]); doc.outline.add(null,'Contents',{pageNumber:TOC0}); outline.slice(OL0).forEach(n=>add(null,n)) }
    /* running heads: page number at the outer corner, chapter in red small capitals */
    const N=doc.getNumberOfPages();
    for(let i=TOC0;i<=N;i++){ doc.setPage(i); const odd=i%2===1;
      T.fell(10); doc.setTextColor(...INK); const pn=String(i); doc.text(pn,odd?ML+CW-doc.getTextWidth(pn):ML,62);
      const hd=H2[i]||''; if(hd){ T.sc(8.5); doc.setTextColor(...RUB); let t=scText(pdfText(hd)); while(doc.getTextWidth(t)>CW-80&&t.length>4) t=t.slice(0,-2); center(t,62,{charSpace:1.2}) }
      doc.setDrawColor(...RUB); doc.setLineWidth(0.5); doc.line(ML,68,ML+CW,68) }
    doc.setProperties({title:'Ordotools Code Documentation',subject:'Architecture and per-file code documentation',creator:'Ordotools Architecture Map'});
    if(progress) progress(100);
    return {blob:doc.output('blob'),pages:N};
  }

  /* ---------- the published PDF, typeset here from the document ---------- */
  let pubDirty=true, pubBusy=false, pubBlob=null;
  TextStore.subs.add(()=>{ pubDirty=true; if(dkBuilt) sfRefresh() });
  TextStore.connect();
  async function renderGenerated(){
    if(pubBusy) return; pubBusy=true; pubDirty=false;
    pdfStatus('Typesetting the PDF from the document\u2026');
    try{
      const r=await makePdf(n=>pdfStatus('Typesetting the PDF from the document \u00b7 '+n+'%'));
      pubBlob=r.blob; const buf=await r.blob.arrayBuffer(); pdf.buf=buf;
      const m=DATA.meta||{};
      pdf.info={title:'Ordotools Code Documentation',filename:'ordotools-documentation.pdf',version:m.version||'0.0.44',snapshot:new Date().toISOString().slice(0,10),commit:m.commit,short:COMMIT,pages:r.pages,bytes:r.blob.size,generated:new Date().toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})};
      pdfHead();
      if(!window.pdfjsLib) throw new Error('the PDF viewer library did not load');
      pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      if(pdf.doc){ try{ pdf.doc.destroy() }catch(_){} pdf.doc=null }
      pdf.doc=await pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;
      pdfStatus(''); await pdfLayout(); pe.outline.replaceChildren(); await pdfOutline(); pe.dl.disabled=false;
    }catch(e){ pdfStatus('The PDF could not be typeset here ('+((e&&e.message)||e)+'). Download PDF still works from the editable document.',true) }
    pubBusy=false; if(pubDirty&&dkView==='pub') renderGenerated();
  }
