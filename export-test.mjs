import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const out = '/tmp/live-export-short.mp4';
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage();
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
page.on('console', m => { if (m.type()==='error') console.log('ERR:', m.text().slice(0,160)); });
await page.goto('http://localhost:4173/motion-studio/?project=test-project.json',{waitUntil:'networkidle2',timeout:60000});
await new Promise(r=>setTimeout(r,2500));
const clickText = async (needle) => page.evaluate((n) => {
  const els=[...document.querySelectorAll('button,a')];
  const el=els.find(e=>e.textContent.replace(/\s+/g,' ').includes(n));
  if(!el) return false; el.click(); return true;
}, needle);
console.log('export step:', await clickText('4التصدير') || await clickText('التصدير'));
await new Promise(r=>setTimeout(r,1500));
console.log('render btn:', await clickText('ابدأ الرندر'));
const started=Date.now();
let blobInfo=null;
while (Date.now()-started < 95000) {
  await new Promise(r=>setTimeout(r,3000));
  blobInfo = await page.evaluate(() => {
    const a=[...document.querySelectorAll('a')].find(x=>x.href.startsWith('blob:'));
    if(!a) return null;
    return {href:a.href, text:a.textContent};
  });
  if (blobInfo) break;
}
if(!blobInfo){
  console.log('NO BLOB within window');
  const txt = await page.evaluate(() => document.body.innerText);
  console.log('PAGE:', txt.split('\n').filter(l=>l.trim()).slice(0,40).join(' | ').slice(0,900));
  const caps = await page.evaluate(async () => {
    const out = {VideoEncoder: typeof VideoEncoder, AudioEncoder: typeof AudioEncoder};
    try { out.h264 = (await VideoEncoder.isConfigSupported({codec:'avc1.42001E', width:720, height:1280, bitrate:2000000, framerate:30})).supported; } catch(e){ out.h264 = 'err:'+e.message; }
    try { out.aac = (await AudioEncoder.isConfigSupported({codec:'mp4a.40.2', sampleRate:48000, numberOfChannels:2, bitrate:128000})).supported; } catch(e){ out.aac = 'err:'+e.message; }
    return out;
  });
  console.log('CAPS:', JSON.stringify(caps));
}
else {
  console.log('link text:', blobInfo.text, 'after', Math.round((Date.now()-started)/1000)+'s');
  const b64 = await page.evaluate(async (href) => {
    const res = await fetch(href); const buf = await res.arrayBuffer();
    let bin=''; const bytes=new Uint8Array(buf);
    const chunk=0x8000;
    for (let i=0;i<bytes.length;i+=chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+chunk));
    return btoa(bin);
  }, blobInfo.href);
  fs.writeFileSync(out, Buffer.from(b64,'base64'));
  console.log('saved', out, fs.statSync(out).size);
}
await browser.close();
