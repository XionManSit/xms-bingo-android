// Chromium, embedded files only. Synthetic Auth and an isolated card renderer.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Bingo');
const origin='https://localhost/',files=new Set(fs.readdirSync(app));
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},locale:'id-ID'});
  await c.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   return url.origin+'/'===origin&&files.has(file)?r.fulfill({path:path.join(app,file)}):r.abort();
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message.slice(0,128)));p.on('dialog',evt=>evt.dismiss());
  p.setDefaultTimeout(6500);
  const shot=name=>p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  await p.goto(origin+'index.html');await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  const l=p.frames().find(f=>f.url().includes('landing.html'));
  await l.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'demo',email:'demo@example.invalid'}});});
  await p.evaluate(()=>{
   window.xmsUid=()=> 'demo';
   window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid:'demo',username:'Demo'}:null;
   setAuthUser({username:'Demo'});
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  await l.evaluate(()=>renderTampilanUser({username:'Demo'}));
  // Render real card components against deterministic synthetic room snapshots.
  for(const id of ['bingo75','multi','kilat']){
   const name=id==='kilat'?'papan':id;
   await p.evaluate(async name=>{switchView(name);await xmsMuatFrame(name);},name);
   const f=p.frames().find(f=>f.url().includes(name+'.html'));
   // Compare incremental draws to an independent row/column/diagonal oracle.
   // Rendering a single marked row does not prove a five-line Multi victory.
   const stats=await f.evaluate(id=>{
    const range=n=>Array.from({length:n},(_,i)=>i);
    const classic=id==='bingo75',multi=id==='multi',small=id==='kilat';
    const dim=small?3:5,numbers=range(classic?75:25).map(i=>i+1);
    const lines=[...range(dim).map(r=>range(dim).map(c=>r*dim+c)),
     ...range(dim).map(c=>range(dim).map(r=>r*dim+c)),
     range(dim).map(i=>i*dim+i),range(dim).map(i=>(i+1)*(dim-1))];
    let steps=0,rounds=0,first=numbers.length,last=0;
    const check=(ok,why)=>{if(!ok)throw Error(id+' '+why);};
    for(const shape of small?['garis','sudut','penuh']:['garis']){
     for(let shift=0;shift<numbers.length;shift++){
      const card=small?acak([...numbers]).slice(0,9):acakKartu();
      check(card.length===dim*dim&&new Set(card).size===card.length,'card layout');
      card.forEach((num,i)=>check(classic&&i===12?num==='FREE':
       numbers.includes(num)&&(!classic||Math.floor((num-1)/15)===i%5),'card value'));
      const pool=numbers.map((_,i)=>numbers[(shift+7*i)%numbers.length]);
      let win=false;
      for(let n=0;n<=numbers.length&&!win;n++){
       const called=pool.slice(0,n),marked=i=>card[i]==='FREE'||called.includes(card[i]);
       const completed=lines.filter(line=>line.every(marked));
       win=shape==='penuh'?range(9).every(marked):shape==='sudut'?[0,2,6,8].every(marked):completed.length>=(multi?5:1);
       if(small){
        check(polaLengkap(card,keluarKilat({urut:pool,n}),shape)===win,'Kilat '+shape);
       }else{
        check(hitungGaris(card,called)===completed.length,'line count');
        check(!!garisBingo(card,called)===(completed.length>0),'line highlight');
        if(classic)check(kartuBingo(card,called)===win,'classic claim');
        if(multi){
         const proof=buktiBingoMulti(card,called);
         check(!!proof===win,'multi claim');
         if(win){
          check(Object.keys(proof).length===5,'five lines');
          for(const [key,indexes] of Object.entries(proof)){
           const line=lines[+key.slice(1)];
           check(indexes.length===5&&indexes.every((at,i)=>called[+at]===card[line[i]]),'proof indexes');
          }
         }
        }
       }
       steps++;
       if(win){rounds++;first=Math.min(first,n);last=Math.max(last,n);}
      }
      check(win,'no terminal draw');
     }
    }
    return {rounds,steps,first,last};
   },id);
   assert.equal(stats.rounds,id==='multi'?25:75);
   console.log('PASS card draws through first valid claim',id,JSON.stringify(stats));
   const result=await f.evaluate(id=>{
    const el=s=>document.getElementById(s);
    const show=s=>{el(s).classList.remove('hidden');el(s).style.display='block';};
    const hide=s=>el(s).style.display='none';
    if(id==='kilat'){
     xmsPapanPilih('kilat');hide('vMenu');show('vRoom');show('areaMain');
     data={game:id,host:'Ria',pemain:{Ria:{t:1},Demo:{t:2}},status:'main',kartuK:{Demo:[3,8,5,4,21,23,11,2,1]},pola:'garis',urut:[3,5,23,8],n:4};
     gambar();
     return [el('kilatKartu').children.length,el('kilatKartu').querySelectorAll('.t').length,polaLengkap(data.kartuK.Demo,keluarKilat(data),'garis')];
    }
    hide('home');
    const classic=id==='bingo75';
    myCard=Array.from({length:25},(_,j)=>classic?j===12?'FREE':j%5*15+Math.floor(j/5)+1:(j*13)%25+1);
    const called=myCard.slice(0,5);
    if(classic){
     show('player');hide('menunggu');show('areaMainPemain');
     el('namaPemain').textContent='Demo';el('angkaPlayer').textContent=called[4];
     renderKartu(called);
    }else{
     show('game');hide('lobbyReady');show('areaMain');el('labelKodeRoom').textContent='QA';el('labelNamaSaya').textContent='Demo';
     el('angkaTerakhir').textContent=called[4];renderKartuKu(called,true,'local');
    }
    return [el('kartu').querySelectorAll('.cell').length,el('kartu').querySelectorAll('.mark').length,!!garisBingo(myCard,called)];
   },id);
   assert.deepEqual(result,id==='kilat'?[9,4,true]:[25,id==='bingo75'?6:5,true]);
   const board=f.locator(id==='kilat'?'#kilatKartu':'#kartu');
   await board.waitFor();await board.evaluate(e=>e.scrollIntoView({block:'center'}));
   await p.waitForTimeout(400);
   const box=await board.boundingBox();
   assert(box.width>120&&box.height>120&&box.x>=0&&box.x+box.width<=391,JSON.stringify(box));
   await shot(id);
   console.log('PASS synthetic board and marked row',id,JSON.stringify(result));
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
