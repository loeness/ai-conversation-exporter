'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const flow = require('./flow-diagrams-browser.cjs');
const dil = require('./dil-visuals-browser.cjs');
const comparison = require('./comparison-views-browser.cjs');
const capture = require('./visual-capture-browser.cjs');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'test-results', 'visual-stress-' + Date.now());
const bundledPython = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'python', 'python.exe');
const python = process.env.GPT_EXPORTER_TEST_PYTHON || (fs.existsSync(bundledPython) ? bundledPython : 'python');
const rounds = [
  { name: '01-baseline', extraPairs: 0, media: 4, math: 4, viewport: [1440, 1000], layout: 'compact', size: 9, orientation: 'portrait' },
  { name: '02-long-conversation', extraPairs: 36, media: 10, math: 30, viewport: [1180, 910], layout: 'standard', size: 11, orientation: 'portrait' },
  { name: '03-media-formula-peak', extraPairs: 95, media: 20, math: 84, viewport: [1050, 870], layout: 'roomy', size: 13, orientation: 'landscape' }
];
const autoCoverage = [
  'authored SVG', 'Mermaid flowchart/sequence/class/state/Gantt', 'native line/bar/pie/scatter',
  'saved-state flow and DIL interaction', 'DIL side-by-side layout and three-choice comparison table',
  'PNG/Python plot, JPEG/image asset, WebP and animated GIF', 'LaTeX and ASCII/Unicode'
];
const captureCoverage = ['Canvas 2D', 'cross-origin iframe / HTML-JS widget', 'map / rich cards', 'WebGL 3D'];
const captureColors = [[231, 27, 93], [208, 102, 19], [37, 173, 69], [66, 37, 203]];
const assetColors = Array.from({ length: 20 }, (_, i) => [31 + 10 * i, 116 + (i % 2) * 37, 229 - i * 4]);
const frameColor = [249, 34, 213];
const kinds = ['png', 'jpeg', 'webp', 'gif'];
function mediaFiles(count) {
  const script = [
    'import base64,io,json,sys',
    'from PIL import Image,ImageDraw',
    'colors=json.loads(sys.argv[1]); out=[]',
    'formats=["PNG","JPEG","WEBP","GIF"]',
    'for n,c in enumerate(colors):',
    '  w,h=186+n*2,114+n*2',
    '  im=Image.new("RGB",(w,h),tuple(c)); d=ImageDraw.Draw(im)',
    '  for x,y in [(0,0),(w-15,0),(0,h-15),(w-15,h-15)]: d.rectangle((x,y,x+14,y+14),fill=(20,21,22))',
    '  draw=ImageDraw.Draw(im); draw.line([(22,h-25),(44,h-43),(70,h-30)],fill=(255,255,255),width=3)',
    '  b=io.BytesIO(); kind=formats[n%4]',
    '  if kind=="GIF": im.save(b,format=kind,save_all=True,append_images=[Image.new("RGB",(w,h),(249,34,213))],duration=[450,450],loop=0)',
    '  elif kind=="WEBP": im.save(b,format=kind,lossless=True)',
    '  else: im.save(b,format=kind,quality=96)',
    '  out.append(base64.b64encode(b.getvalue()).decode())',
    'print(json.dumps(out))'
  ].join('\n');
  return JSON.parse(execFileSync(python, ['-c', script, JSON.stringify(assetColors.slice(0, count))], { encoding: 'utf8' }));
}
function rowsOf(html) {
  return JSON.parse(html.match(/id="octane-conversation-transcript" type="application\/json">([\s\S]+?)<\/script>/)[1]).rows;
}
function mixed(round, id) {
  const mapping = { root: { id: 'root', parent: null, children: [], message: null } };
  const rows = [];
  let parent = 'root';
  function add(key, role, text, media = [], src) {
    const frame = { id: key, role, text };
    rows.push({ key, origin: 'server', frame, ...(src ? {source: { ...src, publicShareId: id }} : {}) });
    mapping[key] = { id: key, parent, children: [], message: {
      id: key, author: { role }, create_time: 1700000000, metadata: {},
      content: { content_type: 'multimodal_text', parts: [text, ...media.map(n => ({
        content_type: 'image_asset_pointer', asset_pointer: 'sediment://file-stress-img-' + n
      }))] }
    } };
    mapping[parent].children.push(key);
    parent = key;
  }
  for (let i = 0; i < round.extraPairs; i++) {
    add('u'+i, 'user', '背景问题 '+i+': 保留与图有关的上下文。');
    add('a'+i, 'assistant', '对话压力样例 '+i+'：说明、表格与文字均应保留。\n\n| Tag | Value |\n|---|---|\n| Record | '+i+' |');
  }
  add('flow-query','user','请把图表、公式、示意图和代码排进同一份文档。');
  add('flow-answer','assistant',flow.answer);
  for (const item of [...rowsOf(dil.sharedPage()), ...rowsOf(comparison.sharedPage())]) {
    const text = item.frame.text === 'Question from transcript fallback' ? 'How does the watershed survey dashboard look?' : item.frame.text;
    add(item.frame.id, item.frame.role, text, [], item.source);
  }
  add('media-query','user','以下是位图、动画帧及新增公式。');
  add('media-answer','assistant','MEDIA-STRESS-BEGIN\n\n'+Array.from({length:round.math},(_,n) =>
    '式 '+n+'：$\\frac{'+n+'+x^2}{\\sqrt{1+y^2}}$').join('\n\n')+'\n\nMEDIA-STRESS-END',
    Array.from({length:round.media},(_,n)=>n));
  const transcript = JSON.stringify({rows}).replace(/</g,'\\u003c')
    .replace(/[\uE200-\uE202]/g, ch => '\\u' + ch.charCodeAt(0).toString(16));
  const rgb = color => 'rgb('+color.join(',')+')';
  const html = '<!doctype html><meta charset="utf-8"><title>Mixed visual stress</title><link rel="icon" href="data:,">' +
    '<script id="octane-conversation-transcript" type="application/json">'+transcript+'</script>' +
    '<main><article data-testid="conversation-turn-1"><div data-message-author-role="assistant" data-message-id="media-answer">DOM fallback must not be used</div></article></main>' +
    '<section style="margin:12px;display:grid;grid-template-columns:210px 210px;gap:10px;width:440px">' +
    '<canvas id="canvas2d" width="204" height="132"></canvas>' +
    '<iframe id="widget" title="cross-origin widget" style="border:0;width:204px;height:132px" src="https://visual-stress.example/widget"></iframe>' +
    '<div id="map" style="width:204px;height:132px;background:'+rgb(captureColors[2])+'"><span style="position:absolute;margin:6px">Map / Rich card</span></div>' +
    '<canvas id="webgl" width="204" height="132"></canvas></section>' +
    '<script>let c=document.querySelector("#canvas2d").getContext("2d");c.fillStyle="'+rgb(captureColors[0])+'";c.fillRect(0,0,204,132);'+
    'let g=document.querySelector("#webgl").getContext("webgl",{preserveDrawingBuffer:true,alpha:false});if(g){g.clearColor('+captureColors[3].map(n=>n/255).join(',')+',1);g.clear(g.COLOR_BUFFER_BIT);document.body.dataset.gl="ready";}</script>';
  return { graph:{conversation_id:id,title:'Mixed visual stress ' + round.name,current_node:parent,mapping},html, messages:round.extraPairs*2+8 };
}
function inspectVisualPdf(file, round) {
  const script = [
    'import json,sys,math,pypdfium2 as pdfium',
    'from pypdf import PdfReader',
    'f=sys.argv[1]; expected=json.loads(sys.argv[2]); reader=PdfReader(f); doc=pdfium.PdfDocument(f)',
    'draws=[]; bad_bounds=[]',
    'for k,(page,raster) in enumerate(zip(reader.pages,doc)):',
    '  _,_,w,h=raster.get_bbox()',
    '  for obj in raster.get_objects(filter=(3,)):',
    '    a,b,c,d=obj.get_bounds()',
    '    if a < -0.6 or b < -0.6 or c > w+0.6 or d > h+0.6: bad_bounds.append([k+1,a,b,c,d])',
    '  objects=page["/Resources"].get("/XObject",{}); contents=page.get_contents()',
    '  if contents is None: continue',
    '  cache={}',
    '  for args,op in contents.operations:',
    '    if op!=b"Do" or args[0] not in objects or objects[args[0]].get("/Subtype")!="/Image": continue',
    '    key=str(args[0])',
    '    if key not in cache:',
    '      im=page.images[key].image.convert("RGB"); iw,ih=im.size;',
    '      cache[key]=[iw,ih,list(im.getpixel((iw//2,ih//2))),[list(im.getpixel(pt)) for pt in [(5,5),(iw-6,5),(5,ih-6),(iw-6,ih-6)]]]',
    '    draws.append(cache[key])',
    'print(json.dumps(dict(pages=len(doc),draws=draws,bad_bounds=bad_bounds)))'
  ].join('\n');
  const pdf = JSON.parse(execFileSync(python, ['-c', script, file, JSON.stringify(assetColors)], { encoding: 'utf8' }));
  assert.deepEqual(pdf.bad_bounds, [], 'No image extends outside a PDF page');
  const matches = (a,b,tolerance=4) => b.every((color,i)=>Math.abs(color-a[i])<=tolerance);
  for (const [i,color] of assetColors.slice(0,round.media).entries()) {
    const [w,h] = [186+2*i,114+2*i];
    const entries = pdf.draws.filter(([iw,ih,c])=> iw===w && ih===h && matches(c,color));
    assert.equal(entries.length, 1, 'Exactly one source image at its expected dimensions and color: ' + i);
    assert.ok(entries[0][3].every(pixel => matches(pixel, [20,21,22], 12)), 'All four image corners survived: ' + i);
  }
  assert.ok(!pdf.draws.some(row=>matches(row[2],frameColor)), 'GIF never includes the later test frame');
  for (const color of captureColors) {
    const frames = pdf.draws.filter(([w,h,c])=>w===152 && h===94 && matches(c,color));
    assert.equal(frames.length, 1, 'Exactly one pixel-checked frame per manually captured region: ' + color.join(','));
  }
  return { pages: pdf.pages, actualImageDraws: pdf.draws.length };
}
async function runRound(round, extension, index) {
  const dir = path.join(output, round.name);
  const start = Date.now();
  const context = await chromium.launchPersistentContext(path.join(dir,'profile'),{
    ...(process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE ? {executablePath:process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE} : {channel:'chromium'}),
    headless:true, acceptDownloads:true, downloadsPath:path.join(dir,'downloads'), viewport:null,
    args:['--window-size='+round.viewport.join(','),'--force-device-scale-factor=1','--enable-unsafe-swiftshader',
      '--disable-extensions-except='+extension,'--load-extension='+extension]
  });
  try {
    const id = 'aaaaaaa'+(index+1)+'-1111-4111-8111-111111111111';
    const data = mixed(round,id);
    const files=mediaFiles(round.media);
    const errors=[];
    context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
    const urls = {share:'https://chatgpt.com/share/'+id, widget:'https://visual-stress.example/widget'};
    await context.route(/^https?:\/\//,route=>{
      const url=new URL(route.request().url());
      if(url.href===urls.share) return route.fulfill({contentType:'text/html;charset=utf-8',body:data.html});
      if(url.href===urls.widget) return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0;background:rgb('+captureColors[1].join(',')+')"><button>Mock widget</button></body>'});
      if(url.hostname==='chatgpt.com' && url.pathname==='/api/auth/session') return route.fulfill({json:{accessToken:'fixture-only-token'}});
      if(url.hostname==='chatgpt.com' && url.pathname.startsWith('/backend-api/')){
        const assetIndex = Number(/file-stress-img-(\d+)/.exec(url.pathname)?.[1]);
        if (Number.isInteger(assetIndex)) return route.fulfill({json:{download_url:'https://files.oaiusercontent.com/stress/'+assetIndex,file_name:'stress-'+assetIndex+'.'+kinds[assetIndex%4],mime_type:'image/'+kinds[assetIndex%4]}});
        if (url.pathname.includes(id)) return route.fulfill({json:data.graph});
      }
      return route.abort();
    });
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    // Keep the Chinese regression fixtures in their original interface locale.
    await worker.evaluate(() => chrome.storage.local.set({'gptExporter.interfaceLanguage':'zh-CN'}));
    await worker.evaluate(({files,kinds})=>{
      const fallback=globalThis.fetch;
      globalThis.fetch=(url,opts)=>{
        const match=/^https:\/\/files\.oaiusercontent\.com\/stress\/(\d+)$/.exec(String(url));
        if (!match) return fallback(url,opts);
        const n=Number(match[1]);
        return Promise.resolve(new Response(Uint8Array.from(atob(files[n]), c=>c.charCodeAt(0)),{headers:{'content-type':'image/'+kinds[n%4]}}));
      };
    },{files,kinds});
    const popup=await context.newPage();
    await popup.goto('chrome-extension://'+new URL(worker.url()).hostname+'/popup.html');
    const chat=await context.newPage();
    await chat.addInitScript(graph=>{window.__reactRouterContext={state:{loaderData:{
      'routes/share.$shareId.($action)':{serverResponse:{data:graph}}
    }}};},data.graph);
    await chat.goto(urls.share);
    await chat.bringToFront();
    await chat.locator('#gpt-exporter-launcher').waitFor();
    assert.equal(await chat.locator('body').getAttribute('data-gl'),'ready','A real WebGL frame is available');
    await popup.evaluate(()=>document.getElementById('start-visual-capture').click());
    const host=chat.locator('#gpt-exporter-visual-capture');
    await host.waitFor();
    for (const [n,source] of ['#canvas2d','#widget','#map','#webgl'].entries()) {
      await capture.selectRegion(chat,host,chat.locator(source),152,94);
      await host.locator('#save').click();
      await capture.waitForFrames(host,n+1);
      if(n<3) await new Promise(resolve=>setTimeout(resolve,650));
    }
    await host.locator('#close').click();
    const pending=context.waitForEvent('page');
    await chat.locator('#gpt-exporter-select').click();
    const reader=await pending, preview=reader.locator('#preview-content'), t=Date.now();
    await preview.getByText('MEDIA-STRESS-BEGIN',{exact:true}).waitFor({timeout:60000});
    await preview.locator('.ge-data-chart img').last().waitFor();
    await preview.locator('.ge-dil-slider').waitFor();
    await preview.locator('table').filter({hasText:'Observed value'}).last().waitFor();
    await reader.waitForFunction(({n})=>{
      const all=Array.from(document.querySelectorAll('#preview-content img'));
      const w=new Set(all.filter(im=>im.complete&&im.naturalWidth>0).map(im=>im.naturalWidth));
      return Array.from({length:n},(_,i)=>186+i*2).every(x=>w.has(x)) && all.filter(im=>/^画面 /.test(im.alt)).length===4;
    },{n:round.media},{timeout:45000});
    const readerMessages = await preview.locator('article[data-role]').evaluateAll(articles => articles.filter(
      article => !article.querySelector('img[alt^="画面 "]')).length);
    assert.equal(readerMessages,data.messages);
    assert.equal(await preview.locator('.ge-data-chart img').count(),4);
    assert.equal(await preview.locator('table').filter({hasText:'Observed value'}).count(),3);
    const authored = preview.locator('img.ge-authored-svg');
    await authored.waitFor({timeout:15000});
    assert.deepEqual(await authored.evaluate(async image=>{await image.decode();return [image.naturalWidth,image.naturalHeight];}),[444,168]);
    for (const label of ['MERMAID-START-FIXTURE','Sequence request','PdfExporter','Snapshot done','Release build']) {
      await preview.locator('svg.ge-mermaid-diagram text').filter({hasText:label}).first().waitFor({timeout:20000});
    }
    const standaloneSvgVisible=await authored.count();
    const mermaids=await preview.locator('svg.ge-mermaid-diagram').count();
    assert.ok(mermaids>=5,'All five Mermaid families rendered in reader');
    assert.ok((await preview.locator('.ge-rendered-math').count())>=round.math);
    assert.match(await preview.locator('pre').filter({hasText:'Descriptor 3'}).innerText(),/    ├── Descriptor 0/);
    const previewMs=Date.now()-t;
    await reader.locator('[data-format="pdf"]').click();
    const pick=async (selector, value)=>{const target=reader.locator(selector);if(await target.count())await target.selectOption(value);};
    await pick('#pdf-density',round.layout);
    await reader.locator('#pdf-font-size').fill(String(round.size));
    await pick('#pdf-orientation',round.orientation);
    const pdfStart=Date.now();
    const previewPdf=await flow.previewPdf(reader,'mixed-preview.pdf','',dir);
    const previewHash=await reader.evaluate(async url => {
      const bytes=await (await fetch(url)).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    },previewPdf.url);
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dir,'mixed-preview.pdf'))).digest('hex'),previewHash,
      'The previewed PDF and the downloaded PDF are byte-identical');
    await worker.evaluate(()=>{
      globalThis.stressDirectPhases=[];
      chrome.runtime.onMessage.addListener(msg=>{
        if(msg?.type==='GPT_EXPORTER_DIRECT_PROGRESS')stressDirectPhases.push([msg.phase,msg.completed,msg.total,Date.now()]);
      });
    });
    const monitor=setInterval(async()=>{try{
      const phases=await worker.evaluate(()=>globalThis.stressDirectPhases||[]);
      fs.writeFileSync(path.join(dir,'direct-phases.json'),JSON.stringify(phases,null,2));
    }catch{}},2000);
    const quick=process.env.GPT_EXPORTER_STRESS_PREVIEW_ONLY ? null : await flow.quickPdf(chat,worker,dir,null).catch(async error=>{
      const phases=await worker.evaluate(()=>globalThis.stressDirectPhases || []);
      fs.writeFileSync(path.join(dir,'direct-phases.json'),JSON.stringify(phases,null,2));
      const status=await chat.locator('#gpt-exporter-launcher .status').textContent();
      throw new Error('Quick PDF status: '+status+', last phases: '+JSON.stringify(phases.slice(-6)),{cause:error});
    }).finally(()=>clearInterval(monitor));
    clearInterval(monitor);
    const names=['mixed-preview.pdf','flow-quick.pdf'];
    const records=[];
    for (const [i,pdf] of [previewPdf.pdf, quick].filter(Boolean).entries()){
      flow.assertPdf(pdf);
      const file=path.join(dir,names[i]);
      dil.assertPdf(file);
      comparison.assertPdf(file);
      records.push({path:names[i],...inspectVisualPdf(file,round)});
    }
    assert.deepEqual(errors,[]);
    const result={...round,messages:data.messages,previewMs,pdfAndQuickMs:Date.now()-pdfStart,totalMs:Date.now()-start,
      preview:{charts:4,mermaids,standaloneSvgVisible}, records, status:standaloneSvgVisible===1?'pass':'fail'};
    fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2));
    await reader.screenshot({path:path.join(dir,'reader-visible.png'),timeout:15000}).catch(()=>{});
    assert.equal(standaloneSvgVisible,1,'Standalone authored SVG must be a rendered image in reader, not source code');
    return result;
  } finally {await context.close();}
}
async function main() {
  fs.mkdirSync(output,{recursive:true});
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ge-visual-stress-'));
  const extension=path.join(tmp,'extension');
  let results=[];
  try{
    fs.cpSync(path.join(root,'extension'),extension,{recursive:true});
    const file=path.join(extension,'manifest.json');
    const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
    // The test opens the toolbar popup as a regular tab; that cannot grant activeTab.
    // Use only a temporary fixture copy; the shipped extension manifest is untouched.
    manifest.host_permissions.push('<all_urls>');
    fs.writeFileSync(file,JSON.stringify(manifest));
    for(const [i,round] of rounds.entries()){
      if(process.env.GPT_EXPORTER_STRESS_ROUND && process.env.GPT_EXPORTER_STRESS_ROUND!==String(i+1))continue;
      try{const item=await runRound(round,extension,i);results.push(item);console.log(JSON.stringify(item));}
      catch(err){results.push({name:round.name,status:'fail',error:String(err.stack||err)});console.error(round.name,err);}
    }
  }finally{
    fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify({autoCoverage,captureCoverage,rounds:results},null,2));
    if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('ge-visual-stress-'))fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});
    console.log('Visual stress evidence: '+output);
  }
  if(results.some(item=>item.status!=='pass'))process.exitCode=1;
}
main().catch(err=>{console.error(err);process.exitCode=1;});
