import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright'));}catch{({chromium}=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));}
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','scripts/vite-world-qa.config.mjs','--host','127.0.0.1','--port','4183'],{stdio:'ignore'});
let browser;const base='http://127.0.0.1:4183';
try{
 for(let i=0;;i++){if(i>60||server.exitCode!==null)throw new Error('World review server unavailable');try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1194/chrome-win/chrome.exe'),args:['--use-gl=angle','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:1600,height:1000}});const errors=[],loaded=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().endsWith('.glb')){loaded.push(r.url());if(!r.ok())errors.push(`${r.status()} ${r.url()}`);}});
 await page.goto(`${base}/?cena=modelos&personagem=goblin&animacao=nenhuma`);await page.waitForSelector('#app[data-ready="true"]');
 const stats=await page.evaluate(async()=>{
  const {createWorldScene}=await import('/src/ui/world/scene.ts');
  const canvas=document.createElement('canvas');Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'100'});document.body.append(canvas);
  const world=await createWorldScene(canvas);world.resize(innerWidth,innerHeight);world.setCamera({x:3,y:1.65,z:7.5},0,0);
  const ids=['mago','nobre','aventureiro','colecionador'];const handles=ids.map(id=>world.spawnNpc(id));
  handles.forEach((handle,i)=>world.moveNpc(handle,{x:.4+i*1.7,z:2.2},0,false));
  const start=performance.now();
  await new Promise(resolve=>{const tick=now=>{const t=Math.min(2,(now-start)/1000);handles.forEach((h,i)=>world.moveNpc(h,{x:.4+i*1.7,z:2.2+t*[.396,.648,.72,.468][i]},0,true));if(t<2)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});
  return world.getStats();
 });
 for(const id of ['mago','nobre','aventureira','colecionador'])if(!loaded.some(url=>url.endsWith(`/characters-v5/${id}.glb`)))throw new Error(`World did not load ${id} v5`);
 if(loaded.some(url=>url.includes('characters-v3')))throw new Error('World still loads old characters');
 if(errors.length)throw new Error(errors.join('\n'));
 await mkdir('art/screens/characters-v5',{recursive:true});await page.screenshot({path:'art/screens/characters-v5/world-walk.png'});
 await writeFile('art/screens/characters-v5/world-validation.json',JSON.stringify({checks:'World loads and animates all four customer models from v5 without page errors',stats,models:loaded.filter(url=>url.includes('characters-v5')).map(url=>new URL(url).pathname)},null,2));
 console.log('World integration passed',stats);
}finally{if(browser)await browser.close();server.kill();}
