const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
(async()=>{
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'yss-e2e-'));
  const extension = path.join(root,'extension');
  await fs.cp(process.cwd(),extension,{recursive:true,filter:p=>!p.includes('/.git') && !p.includes('/node_modules') && path.basename(p)!=='keywords.json'});
  await fs.copyFile(path.join(extension,'keywords.example.json'),path.join(extension,'keywords.json'));
  const ctx = await chromium.launchPersistentContext(path.join(root,'profile'),{...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'chromium'}),headless:true,args:['--disable-extensions-except='+extension,'--load-extension='+extension]});
  try {
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker',{timeout:15000});
    const id = new URL(sw.url()).host;
    const p = await ctx.newPage();
    await p.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html><head><style>ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,yt-lockup-view-model,ytm-shorts-lockup-view-model-v2,ytd-playlist-panel-video-renderer{display:block}img{width:40px;height:40px}</style></head><body>
    <ytd-rich-item-renderer id="bad"><yt-lockup-view-model><h3 class="yt-lockup-metadata-view-model__title">Avengers DoomSday</h3><yt-thumbnail-view-model><img id="badimg"></yt-thumbnail-view-model></yt-lockup-view-model></ytd-rich-item-renderer>
    <ytd-rich-item-renderer id="good"><yt-lockup-view-model><h3 class="yt-lockup-metadata-view-model__title">Linux coding tips</h3><yt-thumbnail-view-model><img id="goodimg"></yt-thumbnail-view-model></yt-lockup-view-model></ytd-rich-item-renderer>
    <ytd-compact-video-renderer id="sidebar"><a id="video-title">Marvel reaction</a></ytd-compact-video-renderer>
    <ytm-shorts-lockup-view-model-v2 id="short"><span class="shortsLockupViewModelHostMetadataTitle">Doomsday reaction</span></ytm-shorts-lockup-view-model-v2>
    <ytd-playlist-panel-video-renderer id="playlist"><span id="video-title">Robert Downey interview</span></ytd-playlist-panel-video-renderer>
    <div class="ytp-videowall-still" id="end"><span class="ytp-videowall-still-info-title">Avengers reveal</span></div>
    <ytd-video-renderer id="desc"><a id="video-title">Coffee beans</a><div>Marvel in description</div></ytd-video-renderer>
    <ytd-universal-watch-card-renderer id="movie" style="display:block"><ytd-watch-card-rich-header-renderer><ytd-channel-name id="channel-name"><span id="text">Avengers</span></ytd-channel-name></ytd-watch-card-rich-header-renderer><ytd-watch-card-compact-video-renderer id="trailer" style="display:block"><span class="title">Marvel trailer</span></ytd-watch-card-compact-video-renderer></ytd-universal-watch-card-renderer><ytd-rich-item-renderer id="game"><ytd-mini-game-card-view-model><h3 class="ytMiniGameCardViewModelTitle">Chess</h3></ytd-mini-game-card-view-model></ytd-rich-item-renderer><div id="comment">Doomsday</div><ytd-video-renderer id="pending"></ytd-video-renderer></body></html>`}));
    await p.goto('https://www.youtube.com/');
    await p.waitForFunction(()=>document.querySelector('#bad')?.getAttribute('data-yss-state')==='block');
    for (const sel of ['#bad','#sidebar','#short','#playlist','#end','#movie','#trailer']) assert.equal(await p.locator(sel).evaluate(e=>getComputedStyle(e).display),'none',sel);
    for (const sel of ['#good','#desc','#comment','#game']) assert.equal(await p.locator(sel).evaluate(e=>getComputedStyle(e).visibility),'visible',sel);
    assert.equal(await p.locator('#goodimg').evaluate(e=>getComputedStyle(e).opacity),'1');
    assert(await p.locator('#goodimg').isVisible());
    assert(!(await p.locator('#badimg').isVisible()));
    assert.equal(await p.locator('#pending').evaluate(e=>getComputedStyle(e).visibility),'visible');
    await p.locator('#pending').evaluate(e=>e.innerHTML='<a id="video-title">Gardening</a>');
    await p.waitForFunction(()=>document.querySelector('#pending').getAttribute('data-yss-state')==='allow');
    await p.locator('#good h3').evaluate(e=>e.textContent='Avengers clips');
    await p.waitForFunction(()=>document.querySelector('#good').getAttribute('data-yss-state')==='block');
    console.log('PASS home, sidebar, shorts cards, playlist, end screen, comments/descriptions, unmatched layouts, reused card, selective thumbnails');
    const popup=await ctx.newPage(); await popup.goto('chrome-extension://'+id+'/popup.html');
    await popup.locator('#count').waitFor();
    await popup.waitForFunction(()=>document.querySelector('#count').textContent.includes('active'));
    await popup.locator('#search').fill('Avengers');
    const rule=popup.locator('.rule').filter({hasText:/^Avengers$/}).locator('input');
    await rule.uncheck(); await p.waitForFunction(()=>document.querySelector('#good').getAttribute('data-yss-state')==='allow');
    assert.equal(await p.locator('#bad').evaluate(e=>getComputedStyle(e).display),'none');
    assert.equal(await popup.locator('#thumbnails').count(),0);
    assert(await p.locator('#goodimg').isVisible());
    await popup.locator('#enabled').uncheck(); await p.waitForFunction(()=>getComputedStyle(document.querySelector('#bad')).display!=='none');
    await popup.locator('#enabled').check(); await p.waitForFunction(()=>getComputedStyle(document.querySelector('#bad')).display==='none');
    console.log('PASS popup rule toggle, selective card and thumbnail restoration, master off/on, existing tab live restoration');
    await popup.locator('#new-keywords').fill('Coffee beans, Gardening\nCOFFEE BEANS');
    await popup.locator('#new-keywords').press('Enter');
    await p.waitForFunction(()=>document.querySelector('#desc').getAttribute('data-yss-state')==='block');
    await p.waitForFunction(()=>document.querySelector('#pending').getAttribute('data-yss-state')==='block');
    await popup.reload();
    await popup.getByRole('button',{name:'Remove Gardening'}).waitFor();
    await popup.getByRole('button',{name:'Remove Gardening'}).click();
    await p.waitForFunction(()=>document.querySelector('#pending').getAttribute('data-yss-state')==='allow');
    await popup.getByRole('button',{name:'Remove Coffee beans'}).click();
    await p.waitForFunction(()=>document.querySelector('#desc').getAttribute('data-yss-state')==='allow');
    await popup.locator('#new-keywords').fill('Gardening');
    await popup.locator('#add').click();
    await p.waitForFunction(()=>document.querySelector('#pending').getAttribute('data-yss-state')==='block');
    console.log('PASS Enter-to-add, bulk paste, dedupe, reload persistence, remove, and button add');
    await fs.writeFile(path.join(extension,'keywords.json'),JSON.stringify({keywords:['Coffee']}));
    await p.waitForFunction(()=>document.querySelector('#desc').getAttribute('data-yss-state')==='block',{},{timeout:12000});
    assert.equal(await p.locator('#bad').evaluate(e=>getComputedStyle(e).display),'block');
    assert.equal(await p.locator('#pending').evaluate(e=>getComputedStyle(e).display),'none');
    await fs.writeFile(path.join(extension,'keywords.json'),'{bad');
    await popup.waitForFunction(()=>document.querySelector('#status').textContent.includes('File error'),{},{timeout:12000});
    assert.equal(await p.locator('#desc').evaluate(e=>getComputedStyle(e).display),'none');
    console.log('PASS on-disk file change without reload, malformed JSON retains rules');
  } finally { await ctx.close(); await fs.rm(root,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exit(1)});
