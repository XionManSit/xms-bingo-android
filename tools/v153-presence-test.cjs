const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../xms-135.js'),'utf8');
function harness(){
 let account='alice',state={type:'rooms-papan',code:'TT246810',session:1000,status:'main',turn:'alice',round:1};
 let calls=[],notices=[],hooks={},pill={hidden:true,textContent:''},clock=100000;
 const root={xmsUid:()=>account,getAuthUser:()=>({username:account}),xmsServerNow:()=>clock,xmsViewAktif:'papan',frameWindow:()=>({xms135State:()=>state}),XMS134:{identity:async()=>{if(hooks.identity)await hooks.identity();}},XMS137:{notify:(...args)=>notices.push(args)},xmsApi:async(...args)=>{calls.push(args);if(hooks.api)return hooks.api(...args);return null;}};
 vm.runInNewContext(source,{window:root,document:{readyState:'loading',hidden:false,addEventListener(){},getElementById:()=>pill},navigator:{onLine:true},Date:{now:()=>clock},encodeURIComponent});
 return {tick:root.XMS135.tick,calls,notices,hooks,pill,setAccount:v=>account=v,setState:v=>state={...state,...v},advance:n=>clock+=n};
}
(async()=>{
 let h=harness();await h.tick();assert.equal(h.calls[0][1],'/xms135/presence/rooms-papan/TT246810/alice.json');assert.equal(h.notices.length,1);
 await h.tick();assert.equal(h.calls.length,2);assert.equal(h.notices.length,1);
 h.setAccount('bob');await h.tick();assert.equal(h.calls[2][1],'/xms135/presence/rooms-papan/TT246810/bob.json');assert.equal(h.notices.length,1);
 h=harness();h.hooks.identity=()=>h.setAccount('bob');await h.tick();assert.equal(h.calls.length,0);assert.equal(h.notices.length,0);
 h=harness();h.hooks.identity=()=>h.setState({session:2000});await h.tick();assert.equal(h.calls.length,0);
 h=harness();h.hooks.api=()=>{h.setAccount('bob');return null;};await h.tick();assert.equal(h.calls.length,1);assert.equal(h.notices.length,0);
 h=harness();h.hooks.api=(m)=>{if(m==='GET')h.setState({code:'TT654321'});return null;};await h.tick();assert.equal(h.notices.length,0);
 h=harness();h.hooks.api=(m)=>{if(m==='GET')h.setState({turn:'bob'});return null;};await h.tick();assert.equal(h.notices.length,0);assert.equal(h.pill.textContent,'Giliran bob');
 console.log('PASS 8 presence/session regression scenarios (mocked client; not network reconnect).');
})().catch(e=>{console.error(e);process.exitCode=1});
