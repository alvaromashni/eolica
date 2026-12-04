import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright'));}catch{({chromium}=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));}
const output='art/screens/characters-v5';await mkdir(output,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','scripts/vite-world-qa.config.mjs','--host','127.0.0.1','--port','4182'],{stdio:'ignore'});
const base=process.env.PREVIEW_URL??'http://127.0.0.1:4182';let browser;
try{
 for(let i=0;;i++){if(i>60||server.exitCode!==null)throw new Error('Review server unavailable');try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1194/chrome-win/chrome.exe'),args:['--use-gl=angle','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:1600,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/?cena=modelos&personagem=aventureira&animacao=Walk&paused=1&time=0.18&angle=three`);
 await page.waitForSelector('#app[data-ready="true"]');
 if(!process.env.PREVIEW_URL&&!process.argv.includes('--poses')){
 const report=await page.evaluate(async()=>{
  const {loadCharacter,createCharacter,MODEL_IDS,disposeCharacterAsset}=await import('/src/ui/world/characters.ts');
  const {Vector3}=await import('/node_modules/three/build/three.module.js');
  const rows=[];const point=new Vector3();
  for(const id of MODEL_IDS){
   const asset=await loadCharacter(id);const actor=createCharacter(asset,id),second=createCharacter(asset,id);
   const bones=[];actor.root.traverse(n=>{if(n.isBone)bones.push(n);});
   let shared=false;second.root.traverse(n=>{if(n.isBone&&bones.includes(n))shared=true;});
   if(shared||bones.length<20)throw new Error(`${id}: skeleton clone error`);
   const record={id,bones:bones.length,clips:[],minimumY:Infinity,maximumContactError:0};
   const armBones=bones.filter(b=>['upper_armR','forearmR','handR'].includes(b.name.replaceAll('.','')));
   const angles=armBones.map(b=>({bone:b.name,travel:0,maxStep:0}));let previous;
   for(let frame=0;frame<=240;frame++){
    actor.sample('Greet',3*frame/240);
    const current=armBones.map(b=>b.quaternion.clone());
    if(previous)current.forEach((q,i)=>{const angle=q.angleTo(previous[i]);angles[i].travel+=angle;angles[i].maxStep=Math.max(angles[i].maxStep,angle);});
    previous=current;
   }
   record.greetRotation=angles;
   if(armBones.length!==3)throw new Error(`${id}: missing greeting arm joints`);
   for(const [i,angle] of angles.entries()){
    if(angle.travel>[3,4,3][i]||angle.maxStep>.12)throw new Error(`${id}: spinning greeting joint ${JSON.stringify(angle)}`);
   }
   let speed=0;actor.root.traverse(n=>{if(n.userData.walkSpeed)speed=n.userData.walkSpeed;});
   for(const name of ['Idle','Walk','Greet']){
    const clip=asset.animations.find(c=>c.name===name);if(!clip)throw new Error(`${id}: missing ${name}`);
    actor.sample(name,0);const start=bones.map(b=>b.matrixWorld.clone());
    actor.sample(name,clip.duration-1e-6);
    const seam=Math.max(...bones.flatMap((b,i)=>b.matrixWorld.elements.map((v,j)=>Math.abs(v-start[i].elements[j]))));
    if(seam>.001)throw new Error(`${id}/${name}: loop seam ${seam}`);
    let bodyMotion=0,footSliding=0;let previousStance;
    for(let frame=0;frame<48;frame++){
     const time=frame/48*clip.duration;actor.sample(name,time);
     let floor=Infinity;
     actor.root.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      n.skeleton.update();
      for(let vertex=0;vertex<n.geometry.attributes.position.count;vertex++){
       n.getVertexPosition(vertex,point).applyMatrix4(n.matrixWorld);
       if(!Number.isFinite(point.lengthSq()))throw new Error(`${id}: invalid skin coordinate`);
       floor=Math.min(floor,point.y);
      }
     });
     record.minimumY=Math.min(record.minimumY,floor);record.maximumContactError=Math.max(record.maximumContactError,Math.abs(floor-.002));
     if(floor<-.018||floor>.032)throw new Error(`${id}/${name}: ground contact ${floor} at ${frame}/48`);
     const hips=bones.find(b=>b.name==='hips');bodyMotion=Math.max(bodyMotion,Math.abs(hips.matrixWorld.elements[12]-start[bones.indexOf(hips)].elements[12]));
     if(name==='Walk'){
      const foot=bones.find(b=>b.name.replaceAll('.','')==='footL');const z=foot.getWorldPosition(new Vector3()).z+speed*time;
      if(frame>3&&frame<25&&previousStance!==undefined)footSliding=Math.max(footSliding,Math.abs(z-previousStance));
      previousStance=z;
     }
    }
    if(name==='Walk'&&(bodyMotion<.003||footSliding>.003))throw new Error(`${id}: body/stance quality ${bodyMotion}/${footSliding}`);
    record.clips.push({name,duration:clip.duration,loopSeam:seam,bodyMotion,maximumStanceSlip:footSliding});
   }
   if(id==='mago'){
    let staff;actor.root.traverse(n=>{if(n.isSkinnedMesh&&n.name.startsWith('staff'))staff=n;});
    if(!staff?.isSkinnedMesh)throw new Error('Mage staff missing');
    const lengths=[];
    for(let i=0;i<20;i++){
     actor.sample('Walk',i/20);staff.skeleton.update();
     const a=staff.getVertexPosition(0,new Vector3()),b=staff.getVertexPosition(staff.geometry.attributes.position.count-1,new Vector3());lengths.push(a.distanceTo(b));
    }
    if(Math.max(...lengths)-Math.min(...lengths)>.0001)throw new Error('Mage staff deforms');
    record.rigidStaff=true;
   }
   rows.push(record);actor.dispose();second.dispose();disposeCharacterAsset(asset);
  }
  return {checks:'7 independent rigs, Idle/Walk/Greet, finite skinning, floor contact, loop seams, full-body motion, stance speed, bounded greeting rotations and rigid staff passed',characters:rows};
 });
 await writeFile(`${output}/validation.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }
 const quick=process.argv.includes('--quick');
 for(const id of quick?['aventureira','mago']:['aventureira','mago','nobre','colecionador','elfo','goblin','orc']){
  if(process.argv.includes('--poses')){
   for(const clip of ['Idle','Greet']){
    await page.goto(`${base}/?cena=modelos&personagem=${id}&animacao=${clip}&paused=1&time=1.5&angle=three`);
    await page.waitForSelector('#app[data-ready="true"]');await page.screenshot({path:`${output}/${id}-${clip.toLowerCase()}.png`});
   }
   continue;
  }
  for(const angle of quick?['three','side']:['three','side','rear']){
   await page.goto(`${base}/?cena=modelos&personagem=${id}&animacao=Walk&paused=1&time=0.18&angle=${angle}`);
   await page.waitForSelector('#app[data-ready="true"]');await page.screenshot({path:`${output}/${id}-${angle}.png`});
  }
 }
 if(!quick&&!process.argv.includes('--poses')){
  await page.setViewportSize({width:2400,height:1000});
  await page.goto(`${base}/?cena=modelos&personagem=todos&animacao=Walk&paused=1&time=0.18&angle=three`);
  await page.waitForSelector('#app[data-ready="true"]');await page.screenshot({path:`${output}/todos-walk.png`});
  await page.setViewportSize({width:1280,height:900});
  await mkdir(`${output}/frames`,{recursive:true});
  for(let i=0;i<36;i++){
   await page.goto(`${base}/?cena=modelos&personagem=aventureira&animacao=Walk&paused=1&time=${i/36*28/30}&angle=three`);
   await page.waitForSelector('#app[data-ready="true"]');await page.screenshot({path:`${output}/frames/${String(i).padStart(3,'0')}.png`});
  }
 }
 if(errors.length)throw new Error(errors.join('\n'));
 if(process.argv.includes('--greet-sequence')){
  await page.setViewportSize({width:2400,height:1000});
  await page.goto(`${base}/?cena=modelos&personagem=todos&animacao=Greet&paused=1&angle=three`);
  await page.waitForSelector('#app[data-ready="true"]');
  await mkdir(`${output}/greet-frames`,{recursive:true});
  for(let i=0;i<72;i++){
   await page.locator('input[type=range]').evaluate((input,time)=>{input.value=String(time);input.dispatchEvent(new Event('input',{bubbles:true}));},i/24);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.screenshot({path:`${output}/greet-frames/${String(i).padStart(3,'0')}.png`});
  }
 }
 console.log('Animated GLB capture completed.');
}finally{if(browser)await browser.close();server.kill();}
