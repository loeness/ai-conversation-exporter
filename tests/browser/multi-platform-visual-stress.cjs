'use strict';
// Provider-shaped synthetic pages. These exercise adapter/extension paths, not the live UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { selectRegion } = require('./visual-capture-browser.cjs');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'test-results', 'multi-platform-visual-stress-' + Date.now());
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const python = process.env.GPT_EXPORTER_TEST_PYTHON || (fs.existsSync(bundled) ? bundled : 'python');
const definitions = [
  ['claude', 'https://claude.ai/chat/visual-stress', (role, id, body, index) =>
    '<div data-testid="transcript-row" data-index="'+index+'" data-rs-index="'+index+'"><div data-testid="'+role+'-message" data-message-id="'+id+'"><div class="message-content">'+body+'</div></div></div>'],
  ['gemini', 'https://gemini.google.com/app/visual-stress', (role, id, body) => role === 'user' ?
    '<user-query data-message-id="'+id+'"><div class="query-text">'+body+'</div></user-query>' :
    '<model-response data-message-id="'+id+'"><structured-content-container class="model-response-text">'+body+'</structured-content-container></model-response>'],
  ['grok', 'https://grok.com/c/visual-stress', (role,id,body) =>
    '<div data-testid="'+role+'-message" data-message-id="'+id+'"><div class="message-content">'+body+'</div></div>']
];
const rounds = [
  {round:1, pairs:8, formulas:8, media:4, density:'compact', size:9, orientation:'portrait'},
  {round:2, pairs:40, formulas:32, media:12, density:'standard', size:11, orientation:'portrait'},
  {round:3, pairs:99, formulas:84, media:20, density:'roomy', size:13, orientation:'landscape'}
];
const mermaid = [
  ['flowchart', 'flowchart LR\n  A[Portable entry] --> B[Portable exit]'],
  ['sequence', 'sequenceDiagram\n  participant A as Portable request\n  participant B as Portable response\n  A->>B: Event'],
  ['class', 'classDiagram\n  class PortableAdapter {\n    +render()\n  }'],
  ['state', 'stateDiagram-v2\n  [*] --> Ready\n  Ready --> PortableDone'],
  ['gantt', 'gantt\n  title Portable schedule\n  dateFormat YYYY-MM-DD\n  section Run\n  Build and test :a1, 2026-01-01, 2d']
];
const colors = [[225,25,70],[196,100,25],[30,170,70],[70,36,190]];
const dims = [142,90];
const rgb = color => 'rgb('+color.join(',')+')';
const marker = n => 'TURN-CHECK-'+String(n).padStart(3,'0');
const escapes = s => s.replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const code = (language,value) => '<pre data-language="'+language+'"><code>'+escapes(value)+'</code></pre>';
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="372" height="131" viewBox="0 0 372 131"><rect width="372" height="131" fill="#2468ac"/><text x="24" y="70" font-size="20" fill="white">Portable authored SVG</text></svg>';
// Portable SVG examples, not provider-specific or ChatGPT native chart data.
const charts = [
  ['line',[23,63,105],'<path d="M30 111 L83 82 L126 93 L175 57 L223 62 L273 35" stroke="#f4db67" stroke-width="5" fill="none"/>'],
  ['bar',[56,77,126],'<g fill="#facb81"><rect x="43" y="77" width="39" height="34"/><rect x="104" y="55" width="39" height="56"/><rect x="165" y="37" width="39" height="74"/><rect x="226" y="65" width="39" height="46"/></g>'],
  ['pie',[22,101,91],'<circle cx="151" cy="79" r="41" fill="#f9ba58"/><path d="M151 79 V38 A41 41 0 0 1 192 79 Z" fill="#fc7184"/><path d="M151 79 H192 A41 41 0 0 1 125 111 Z" fill="#8cdbeb"/>'],
  ['scatter',[99,52,118],'<g fill="#f4db67"><circle cx="51" cy="106" r="5"/><circle cx="91" cy="75" r="5"/><circle cx="116" cy="90" r="5"/><circle cx="158" cy="59" r="5"/><circle cx="191" cy="73" r="5"/><circle cx="224" cy="53" r="5"/><circle cx="267" cy="42" r="5"/></g>']
].map(([family,color,graphic], i)=>({family,color,graphic,width:300+i*10,height:140+i*6,title:'Portable '+family+' chart'}));
function chartSvg({family,color,graphic,width,height,title}) {
  const axes=family==='pie'?'':'<path d="M26 33 V113 H280" stroke="#ecf2f8" fill="none"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><title>'+title+'</title><rect width="'+width+'" height="'+height+'" fill="'+rgb(color)+'"/><text x="16" y="22" font-size="14" fill="white">'+title+'</text>'+axes+graphic+'</svg>';
}
const rasterStyles = ['PNG','JPEG','WEBP','GIF'];
const taintedImage='https://visual-fixture.example/tainted.png';
function mediaFixtures(origin, count) {
  const script = [
    'import base64,io,json,sys',
    'from PIL import Image',
    'out=[]; kinds=["PNG","JPEG","WEBP","GIF"]',
    'for i in range(int(sys.argv[1])):',
    ' im=Image.new("RGB",(170+i*2,102+i*2),(36+i*7,111,183-i*4)); b=io.BytesIO(); kind=kinds[i%4]',
    ' if kind=="GIF": im.save(b,format=kind,save_all=True,append_images=[Image.new("RGB",im.size,(249,34,213))],duration=[300,300],loop=0)',
    ' else: im.save(b,format=kind)',
    ' out.append(base64.b64encode(b.getvalue()).decode())',
    'print(json.dumps(out))'
  ].join('\n');
  const files = JSON.parse(execFileSync(python,['-c',script,String(count)],{encoding:'utf8'}));
  return new Map(files.map((data,i)=>[origin+'/__visual_stress_asset_'+i,{
    contentType:'image/'+rasterStyles[i%4].toLowerCase(),body:Buffer.from(data,'base64')
  }]));
}

function pageFixture(platform, round) {
  const [id,url,wrap]=platform, origin=new URL(url).origin;
  const assetUrls = Array.from({length:round.media},(_,i)=>origin+'/__visual_stress_asset_'+i);
  const domProbes = '<section id="provider-shape-probes" style="position:fixed;left:20px;top:20px;z-index:2;background:white;display:grid;grid-template-columns:195px 195px;gap:12px">'+
    '<canvas id="providerCanvas" width="190" height="128"></canvas>'+
    '<iframe id="providerEmbed" title="'+id+'-artifact-fixture" width="190" height="128" style="border:none;display:block" src="https://visual-fixture.example/artifact"></iframe>'+
    '<svg id="providerInlineSvg" xmlns="http://www.w3.org/2000/svg" width="190" height="128" viewBox="0 0 190 128" role="img" aria-label="Provider inline chart"><title>Provider inline chart</title><desc>PROVIDER-INLINE-PROBE</desc><rect width="190" height="128" fill="'+rgb(colors[2])+'"/></svg>'+
    '<canvas id="providerWebgl" width="190" height="128"></canvas></section>';
  const rich = '<p>PORTABLE-CORE-START</p>'+
    mermaid.map(([,m])=>code('mermaid',m)).join('')+code('svg',svg)+
    charts.map(chart=>'<p>CHART-CHECK-'+chart.family.toUpperCase()+'</p>'+code('svg',chartSvg(chart))).join('')+
    '<pre style="white-space:pre">PORTABLE-MONO-START\n    +--- fanout\n    |    +--- estimator\n    +--- sink</pre>'+
    '<table><thead><tr><th>PORTABLE-TABLE</th><th>Value</th></tr></thead><tbody><tr><td>Weighted total</td><td>42</td></tr></tbody></table>'+
    Array.from({length:round.formulas},(_,i)=>'<p>Math specimen '+i+': <span class="katex"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mi>x</mi><annotation encoding="application/x-tex">\\frac{'+i+'+x^2}{\\sqrt{1+y^2}}</annotation></semantics></math></span></p>').join('')+
    assetUrls.map((src,i)=>'<p><img src="'+src+'" alt="Raster '+i+'"></p>').join('')+
    '<p><img src="'+taintedImage+'" alt="Tainted raster probe"></p><p>PORTABLE-CORE-END</p>';
  const messages = Array.from({length:round.pairs},(_,i)=>[
    wrap('user','u'+i,'<p>Question '+marker(i*2)+'</p>',i*2),
    wrap('assistant','a'+i,'<p>Answer '+marker(i*2+1)+' Stable transcript evidence for long conversations.</p>'+
      (i===0?domProbes:'')+(i===round.pairs-1?rich:''),i*2+1)
  ]).flat().join('');
  return '<!doctype html><meta charset="utf-8"><title>'+id+' synthetic visual stress</title><link rel="icon" href="data:,">'+
    '<aside>SIDEBAR-MUST-NOT-EXPORT</aside><main><section class="conversation-transcript">'+messages+'</section></main>'+
    '<script>const c=document.querySelector("#providerCanvas").getContext("2d");c.fillStyle="'+rgb(colors[0])+'";c.fillRect(0,0,190,128);'+
    'const g=document.querySelector("#providerWebgl").getContext("webgl",{preserveDrawingBuffer:true,alpha:false});if(g){g.clearColor('+colors[3].map(n=>n/255).join(',')+',1);g.clear(g.COLOR_BUFFER_BIT);document.body.dataset.gl="ready";}</script>';
}

function pdfEvidence(file) {
  const source = [
    'import json,sys,pypdfium2 as pdfium',
    'from pypdf import PdfReader',
    'r=PdfReader(sys.argv[1]); doc=pdfium.PdfDocument(sys.argv[1]); images=[]; out=[]',
    'for k,(page,raster) in enumerate(zip(r.pages,doc)):',
    ' _,_,w,h=raster.get_bbox()',
    ' for obj in raster.get_objects(filter=(3,)):',
    '  a,b,c,d=obj.get_bounds()',
    '  if a < -0.6 or b < -0.6 or c > w+0.6 or d > h+0.6: out.append([k+1,a,b,c,d])',
    ' stream=page.get_contents(); objects=page["/Resources"].get("/XObject",{}); cache={}',
    ' if stream is None: continue',
    ' for args,op in stream.operations:',
    '  if op!=b"Do" or args[0] not in objects or objects[args[0]].get("/Subtype")!="/Image": continue',
    '  key=str(args[0])',
    '  if key not in cache:',
    '   im=page.images[key].image.convert("RGB"); iw,ih=im.size; cache[key]=[iw,ih,list(im.getpixel((8,8)))]',
    '  images.append(cache[key])',
    'print(json.dumps(dict(pages=len(doc),dimensions=[list(p.get_size()) for p in doc],images=images,out=out,text="\\n".join(page.extract_text() or "" for page in r.pages))))'
  ].join('\n');
  return JSON.parse(execFileSync(python,['-c',source,file],{encoding:'utf8',maxBuffer:16*1024*1024}));
}
const near = (a,b)=>a.every((n,i)=>Math.abs(n-b[i])<=5);
async function run(platform, round, extension) {
  const [id,url]=platform;
  const dir=path.join(output,id,'round-'+round.round);
  fs.mkdirSync(dir,{recursive:true});
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ge-provider-'));
  const started=Date.now();
  const trace=(step)=>console.log(id+' round '+round.round+': '+step);
  let context;
  try {
    context=await chromium.launchPersistentContext(profile,{
      ...(process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE?{executablePath:process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE}:{channel:'chromium'}),
      headless:true, acceptDownloads:true, viewport:null,
      args:['--window-size=1240,900','--force-device-scale-factor=1','--enable-unsafe-swiftshader','--disable-extensions-except='+extension,'--load-extension='+extension]
    });
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
    const extensionId=new URL(worker.url()).host;
    const assets=mediaFixtures(new URL(url).origin,round.media);
    const html=pageFixture(platform,round);
    await context.route(/^https?:\/\//,route=>{
      const to=route.request().url();
      if (to===url) return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if (assets.has(to)) return route.fulfill(assets.get(to));
      if (to===taintedImage) return route.fulfill(assets.values().next().value);
      if (to==='https://visual-fixture.example/artifact') return route.fulfill({contentType:'text/html',
        body:'<!doctype html><body style="margin:0;background:'+rgb(colors[1])+'"></body>'});
      return route.abort();
    });
    const popup=await context.newPage();
    await popup.goto('chrome-extension://'+extensionId+'/popup.html');
    const chat=await context.newPage();
    await chat.goto(url);
    await chat.bringToFront();
    await chat.locator('#gpt-exporter-launcher').waitFor();
    assert.equal(await chat.locator('body').getAttribute('data-gl'),'ready');
    assert.equal(await chat.locator('img[alt^="Raster "]').evaluateAll(nodes=>nodes.filter(n=>n.naturalWidth).length),round.media);
    trace('fixture loaded; capturing');
    assert.equal(await chat.locator('img[alt="Tainted raster probe"]').evaluate(img=>img.naturalWidth),170,'Source displays the non-CORS cross-origin image');
    await popup.evaluate(()=>document.getElementById('start-visual-capture').click());
    const host=chat.locator('#gpt-exporter-visual-capture');
    await host.waitFor();
    for (const [i,sel] of ['#providerCanvas','#providerEmbed','#providerInlineSvg','#providerWebgl'].entries()) {
      await selectRegion(chat,host,chat.locator(sel),...dims);
      await host.locator('#save').click();
      await host.locator('#count').getByText(new RegExp((i+1)+'\\s*/\\s*24')).waitFor({timeout:10000}).catch(async error=>{throw new Error('Capture '+sel+' failed: '+await host.locator('#status').textContent(),{cause:error});});
      await new Promise(resolve=>setTimeout(resolve,650));
    }
    await host.locator('#close').click();
    trace('captured all four regions');
    const pendingReader=context.waitForEvent('page');
    await chat.locator('#gpt-exporter-select').click();
    const reader=await pendingReader;
    const main=reader.locator('#preview-content');
    const name='provider-preview.pdf';
    await main.getByText('PORTABLE-CORE-END',{exact:true}).waitFor({timeout:60000});
    trace('reader ready');
    const exportId=new URL(reader.url()).searchParams.get('id');
    const model=await worker.evaluate(async key=>(await chrome.storage.session.get(key))[key],'export:'+exportId);
    assert.equal(model.source.kind,'dom');
    assert.equal(model.source.complete,false);
    assert.equal(model.source.platform,id);
    const fixtureMessages=model.messages.filter(m=>m.text.includes('TURN-CHECK-'));
    assert.equal(fixtureMessages.length,round.pairs*2);
    for (const [i,m] of fixtureMessages.entries()) assert.ok(m.text.includes(marker(i)),'DOM order: '+marker(i));
    await reader.waitForFunction(()=>document.querySelectorAll('#preview-content svg.ge-mermaid-diagram').length===5,null,{timeout:45000});
    trace('five Mermaid diagrams ready');
    const svgImages=main.locator('.ge-authored-svg');
    await reader.waitForFunction(n=>document.querySelectorAll('#preview-content img.ge-authored-svg').length===n,2+charts.length,{timeout:30000});
    const allSvg=await svgImages.evaluateAll(imgs=>Promise.all(imgs.map(async img=>{await img.decode();return [img.alt,img.naturalWidth,img.naturalHeight];})));
    assert.deepEqual(allSvg.slice(0,2).map(row=>row.slice(1)),[[380,256],[744,262]],'Fenced and vetted provider inline SVG render locally');
    for (const {family,title,width,height} of charts) {
      assert.deepEqual(allSvg.find(([alt])=>alt===title),[title,width*2,height*2],'Decoded chart image: '+family);
      assert.equal(await main.getByText('CHART-CHECK-'+family.toUpperCase(),{exact:true}).count(),1);
    }
    assert.equal(await main.locator('.ge-rendered-math').count(),round.formulas);
    assert.match(await main.locator('pre').filter({hasText:'PORTABLE-MONO-START'}).innerText(),/\n    \+--- fanout/);
    assert.equal(await main.getByRole('table').filter({hasText:'PORTABLE-TABLE'}).count(),1);
    trace('formula/table/monospace checks passed');
    const originalAssets=model.assets.filter(a=>/^Raster \d+\.png$/.test(a.name));
    assert.equal(originalAssets.length,round.media,'Model contains only the bounded, origin-clean original raster images');
    assert.ok(!model.assets.some(a=>a.name.startsWith('Tainted raster probe')),'Tainted original is not registered as a local image asset');
    const readerCaptured=await main.locator('img[alt^="Frame "]').count();
    assert.equal(readerCaptured,4);
    await reader.waitForFunction(n=>Array.from(document.querySelectorAll('#preview-content img[alt^="Raster "]'))
      .filter(img=>img.naturalWidth>0).length===n,round.media,{timeout:18000}).catch(async()=>{
      const actual=await main.locator('img[alt^="Raster "]').evaluateAll(nodes=>nodes.filter(n=>n.naturalWidth).length);
      const sampled=await main.locator('img').evaluateAll(nodes=>nodes.map(n=>[n.alt,n.naturalWidth,n.naturalHeight]));
      assert.equal(actual,round.media,'Origin-clean raster images in reader: '+JSON.stringify(sampled));
    });
    const readerRaster=round.media;
    assert.equal(await main.locator('img[alt="Tainted raster probe"]').evaluateAll(nodes=>nodes.filter(n=>n.naturalWidth).length),0,'Cross-origin tainted image cannot be embedded');
    assert.equal(await main.locator('#providerCanvas,#providerEmbed,#providerInlineSvg,#providerWebgl').count(),0);
    await reader.locator('[data-format="pdf"]').click();
    await reader.locator('#pdf-density').selectOption(round.density);
    await reader.locator('#pdf-font-size').fill(String(round.size));
    await reader.locator('#pdf-orientation').selectOption(round.orientation);
    trace('generating PDF');
    const ready=await reader.waitForFunction(opts=>{
      const doc=document, frame=doc.querySelector('#pdf-preview-frame');
      return frame?.src.startsWith('blob:') && doc.querySelector('#pdf-density').value===opts.density &&
        doc.querySelector('#pdf-orientation').value===opts.orientation &&
        !doc.querySelector('#pdf-preview-download').disabled && frame.src;
    },round,{timeout:90000});
    const previewUrl=await ready.jsonValue();
    const hash=await reader.evaluate(async blob=>{
      const bytes=await (await fetch(blob)).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    },previewUrl);
    const pendingDownload=reader.waitForEvent('download',{timeout:90000});
    await reader.locator('#pdf-preview-download').click();
    const file=path.join(dir,name);
    await (await pendingDownload).saveAs(file);
    assert.equal(hash,createHash('sha256').update(fs.readFileSync(file)).digest('hex'),'Preview and download bytes match');
    trace('downloaded PDF; inspecting');
    const pdf=pdfEvidence(file);
    for (let i=0;i<round.pairs*2;i++) assert.ok(pdf.text.includes(marker(i)),'PDF searchable transcript marker '+marker(i));
    assert.ok(!pdf.text.includes('SIDEBAR-MUST-NOT-EXPORT'));
    assert.ok(pdf.text.includes('PORTABLE-TABLE')&&pdf.text.includes('PORTABLE-MONO-START'));
    assert.deepEqual(pdf.out,[],'No images beyond page bounds');
    assert.ok(pdf.dimensions.every(([w,h])=>round.orientation==='landscape'?w>h:h>w),'PDF matches the configured orientation');
    assert.ok(pdf.images.some(([w,h,c])=>(w===372&&h===131||w===744&&h===262)&&near(c,[36,104,172])),'Authored SVG pixels copied to PDF');
    assert.ok(pdf.images.some(([w,h,c])=>(w===190&&h===128||w===380&&h===256)&&near(c,colors[2])),'Vetted provider DOM SVG pixels copied to PDF');
    const captured=colors.filter(color=>pdf.images.some(([w,h,c])=>w===dims[0]&&h===dims[1]&&near(c,color))).length;
    assert.equal(captured,4,'Pixel evidence for all manual captures');
    const pdfRaster=Array.from({length:round.media},(_,i)=>i).filter(i=>
      pdf.images.some(([w,h,c])=>w===170+i*2&&h===102+i*2&&near(c,[36+i*7,111,183-i*4]))).length;
    assert.equal(pdfRaster,round.media,'Original loaded raster formats and GIF first frame copied to PDF');
    for (const {family,width,height,color} of charts) {
      assert.ok(pdf.text.includes('CHART-CHECK-'+family.toUpperCase()),'Searchable chart marker: '+family);
      const matching=pdf.images.filter(([w,h,c])=>(w===width&&h===height||w===width*2&&h===height*2)&&near(c,color));
      assert.equal(matching.length,1,'Exactly one chart drawn at expected dimensions and pixel color: '+family);
    }
    assert.equal(pdf.images.length,round.formulas+mermaid.length+2+charts.length+captured+pdfRaster,'Expected one PDF draw per formula, Mermaid diagram, SVG and available raster/capture');
    assert.ok(!pdf.images.some(([,,c])=>near(c,[249,34,213])),'No later animated GIF frame embedded');
    const result={status:'pass',platform:id,round:round.round,messages:fixtureMessages.length,formulas:round.formulas,
      mermaid:mermaid.map(([family])=>family),svgFenced:1,svgInline:1,portableSvgCharts:charts.map(({family})=>family),manualCapture:{reader:readerCaptured,pdf:captured},externalRaster:{
        fixture:round.media,reader:readerRaster,pdf:pdfRaster,mode:readerRaster===round.media&&pdfRaster===round.media?'embedded':'limited'
      },pdfPages:pdf.pages,pdfImageDraws:pdf.images.length,previewHash:hash,totalMs:Date.now()-started,
      providerGraphics:{automaticNativeChartData:'not tested: no real provider payload',inlineSvg:'retained as a sanitized static illustration',canvasWebglIframe:'not retained as DOM nodes; verified via manual static capture',taintedExternalRaster:'not embedded'}};
    fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n');
    return result;
  } finally {
    if (context) await context.close();
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});
  }
}
async function main(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ge-provider-copy-'));
  const extension=path.join(tmp,'extension');
  const results=[];
  fs.mkdirSync(output,{recursive:true});
  try {
    fs.cpSync(path.join(root,'extension'),extension,{recursive:true});
    const manifestPath=path.join(extension,'manifest.json');
    const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
    // A Playwright-created popup tab does not grant activeTab. Widen only the temporary test copy.
    manifest.host_permissions.push('<all_urls>');
    fs.writeFileSync(manifestPath,JSON.stringify(manifest));
    for (const platform of definitions) {
      if (process.env.GPT_EXPORTER_STRESS_PROVIDER && process.env.GPT_EXPORTER_STRESS_PROVIDER!==platform[0]) continue;
      for (const round of rounds) {
        if (process.env.GPT_EXPORTER_STRESS_ROUND && process.env.GPT_EXPORTER_STRESS_ROUND!==String(round.round)) continue;
        try{ const result=await run(platform,round,extension); results.push(result); console.log(JSON.stringify(result)); }
        catch(error){const failed={status:'fail',platform:platform[0],round:round.round,error:String(error.stack||error)};
          results.push(failed); console.error(JSON.stringify(failed));}
      }
    }
  } finally {
    const summary=path.join(output,'summary.json');
    fs.writeFileSync(summary,JSON.stringify({source:'local synthetic DOM only; no live provider or account access',results},null,2)+'\n');
    console.log('Provider stress evidence: '+summary);
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});
  }
  if (!results.length||results.some(item=>item.status!=='pass')) process.exitCode=1;
}
main().catch(error=>{console.error(error);process.exitCode=1;});
