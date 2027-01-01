(function(){
  const L = CFG.labels || {};
  const m = boot();
  m.innerHTML = `<div class="card">
    <div class="drop" id="drop"><b>📄 ${esc(L.pick||'')}</b>${esc(L.pickHint||'')}</div>
    <div class="note" id="info"></div>
    <div class="field" style="margin-top:12px"><label>${esc(L.mode||'')}</label>
      <div class="seg" id="mode">
        <button data-v="safe" class="on">${esc(L.modeSafe||'')}</button>
        <button data-v="rebuild">${esc(L.modeRebuild||'')}</button>
      </div>
      <div class="note" id="modeHint"></div>
    </div>
    <button class="btn grad" id="run">${esc(L.run||'')}</button>
    <div class="err" id="err"></div>
  </div>
  <div class="card">
    <div class="result"><div class="lbl">${esc(L.saved||'')}</div><div class="big" id="big">—</div><div class="sub" id="sub"></div></div>
    <div class="stat" style="margin-top:10px">
      <div class="tile"><b id="oldS">—</b><span>${esc(L.originalSize||'')}</span></div>
      <div class="tile"><b id="newS">—</b><span>${esc(L.newSize||'')}</span></div>
      <div class="tile"><b id="pages">—</b><span>${esc(L.pages||'')}</span></div>
    </div>
    <div class="note" id="gainNote" style="display:none"></div>
    <button class="btn grad" id="dl" disabled style="margin-top:10px">${esc(L.save||'')}</button>
  </div>`;
  let state = null, mode = 'safe', outBlob = null, outName = '';
  function err(msg){ const e = $('#err'); if(!msg){ e.style.display='none'; e.textContent=''; } else { e.style.display='block'; e.textContent = msg; } }
  function updateHint(){ $('#modeHint').textContent = mode === 'safe' ? (L.safeHint||'') : (L.rebuildHint||''); }
  async function loadFile(f){
    err(''); outBlob = null; $('#dl').disabled = true; $('#big').textContent = '—';
    try{
      const buf = await f.arrayBuffer();
      const { PDFDocument } = PDFLib;
      const doc = await PDFDocument.load(buf, {ignoreEncryption:true});
      if(doc.isEncrypted) throw new Error(L.encrypted||'');
      state = {name: f.name || 'dokumen.pdf', bytes: buf, pages: doc.getPageCount()};
      $('#info').textContent = state.name + ' · ' + state.pages + ' ' + (L.pages||'') + ' · ' + bytes(buf.byteLength);
      $('#oldS').textContent = bytes(buf.byteLength); $('#newS').textContent = '—'; $('#pages').textContent = state.pages;
      $('#sub').textContent = ''; $('#gainNote').style.display = 'none';
      return true;
    }catch(e){ state = null; $('#info').textContent = ''; err((L.badPdf||'') + ' ' + (e.message||e)); return false; }
  }
  async function compress(){
    if(!state){ err(L.noFile||''); return; }
    err(''); $('#run').disabled = true; $('#dl').disabled = true;
    try{
      const { PDFDocument } = PDFLib;
      const src = await PDFDocument.load(state.bytes, {ignoreEncryption:true});
      if(src.isEncrypted) throw new Error(L.encrypted||'');
      let outDoc;
      if(mode === 'rebuild'){
        outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, src.getPageIndices());
        copied.forEach(function(p){ outDoc.addPage(p); });
      } else {
        outDoc = await PDFDocument.load(state.bytes, {ignoreEncryption:true});
      }
      try{
        outDoc.setTitle(''); outDoc.setAuthor(''); outDoc.setSubject(''); outDoc.setKeywords([]);
        outDoc.setCreator(''); outDoc.setProducer('');
      }catch(e){}
      const saved = await outDoc.save({useObjectStreams:true, objectsPerTick:50});
      const len = saved.byteLength || saved.length;
      const oldLen = state.bytes.byteLength;
      outBlob = new Blob([saved], {type:'application/pdf'});
      const pct = (1 - len / oldLen) * 100;
      const sign = pct >= 0 ? '' : '−';
      $('#big').innerHTML = sign + num(Math.abs(pct), 1) + '<small>%</small>';
      $('#oldS').textContent = bytes(oldLen); $('#newS').textContent = bytes(len); $('#pages').textContent = state.pages;
      $('#sub').textContent = state.name + ' · ' + state.pages + ' ' + (L.pages||'') + ' · ' + (mode === 'safe' ? (L.modeSafe||'') : (L.modeRebuild||''));
      const note = $('#gainNote');
      if(pct < 0.5){ note.style.display = 'block'; note.textContent = L.noGain||''; } else { note.style.display = 'none'; }
      outName = state.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-') + '-compressed.pdf';
      $('#dl').disabled = false;
    }catch(e){ outBlob = null; err((e.message||e)); }
    finally{ $('#run').disabled = false; }
  }
  $$('#mode button').forEach(function(b){
    b.onclick = function(){
      $$('#mode button').forEach(function(x){ x.classList.remove('on'); });
      b.classList.add('on'); mode = b.dataset.v; updateHint();
    };
  });
  $('#drop').onclick = function(){ pickFiles('application/pdf', false).then(function(fs){ if(fs.length) loadFile(fs[0]); }); };
  $('#run').onclick = compress;
  $('#dl').onclick = function(){ if(outBlob) saveBlob(outBlob, outName || 'document-compressed.pdf'); };
  updateHint();
  if(isDemo()){
    (async function(){
      try{
        const { PDFDocument, StandardFonts, rgb } = PDFLib;
        const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.HelveticaBold); const fr = await d.embedFont(StandardFonts.Helvetica);
        for(let i = 1; i <= 8; i++){
          const p = d.addPage([595, 842]);
          p.drawText('Laporan demo - halaman ' + i, {x: 56, y: 760, size: 22, font: f, color: rgb(.1,.2,.4)});
          for(let k = 0; k < 18; k++){
            p.drawText('Paragraf contoh nomor ' + (k + 1) + ': dokumen ini dipakai untuk menguji kompresi PDF di perangkat tanpa koneksi internet.', {x: 56, y: 710 - k * 28, size: 11, font: fr, color: rgb(.25,.3,.4)});
          }
        }
        d.setTitle('Demo dokumen yang panjang '.repeat(30));
        d.setAuthor('Contoh'); d.setSubject('Uji kompresi PDF luring ' + 'x'.repeat(400)); d.setKeywords(['demo','pdf','offline']);
        const b = await d.save({useObjectStreams:false});
        const ok = await loadFile(new File([b], 'laporan-demo.pdf', {type:'application/pdf'}));
        if(ok) await compress();
      }catch(e){ err(String(e.message||e)); }
    })();
  }
})();
