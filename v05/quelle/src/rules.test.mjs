import * as R from "./rules.js"; import assert from "node:assert";
const c = R.cleanChar({ n: "G", a: [5,3,3,4,3,4], f: [{ n: "Handwerk", r: 2 }], m: [{ n: "Starker Rücken", r: 1 }], x: ["Misstrauen"], glueck: 4 });
const S = { a: 0, f: 0, m: 0, x: -1, um: 0 }; let p = R.pool(c, S);
assert.deepEqual([p.w,p.m,p.f,p.fest,p.minus],[5,1,0,2,0]);
for (const [n,w] of [[0,5],[1,5],[2,4],[3,3],[4,2]]) { c.ersch=n; assert.equal(R.pool(c,S).w,w); } c.ersch=0;
for (const [n,m,f] of [[0,1,0],[1,1,0],[2,0,1],[3,0,2],[4,0,3]]) { c.furcht=n; p=R.pool(c,S); assert.deepEqual([p.m,p.f],[m,f]); }
p=R.pool(c,{...S,gr:true,f:-1,m:-1,gw:1,gm:2,gf:2}); assert.deepEqual([p.w,p.m,p.f,p.fest],[6,2,0,2]); c.furcht=0; // Beispiel S. 12: 6W6 + 2MW6 + 2 feste
c.wf[0]=2; assert.equal(R.pool(c,S).w,3); c.wf[0]=0; c.last=true; assert.equal(R.pool(c,{...S,x:0}).minus,2); c.last=false;
assert.equal(R.pool(c,{...S,a:1,um:-2}).w,1); c.ersch=4; assert.equal(R.pool(c,{...S,a:1,um:-2}).w,0); c.ersch=0;
// Beispiel S. 10: 3 Erfolge, W6 2 und 4, MW6 6 -> 4
const d=(k,v,p)=>({k,v,p}); let r={dice:[d("w",5),d("w",3),d("w",1),d("m",2)],fest:2,minus:0};
assert.equal(R.total(r.dice,2,0),3); assert.ok(R.canPush({...r,sg:4})); assert.ok(!R.canPush({...r,sg:3})); assert.ok(R.canPush(r)); assert.ok(!R.canPush({...r,gr:true})); assert.ok(!R.canPush({...r,lucked:true})); assert.ok(!R.canPush({...r,sl:true}));
assert.equal(R.total([d("w",5),d("w",2,true),d("w",4,true),d("m",6,true)],2,0),4);
assert.equal(R.total([d("w",5),d("w",2,true),d("w",4,true),d("m",3,true)],2,0),2);
assert.equal(R.total([d("m",1,true)],0,0),-1); assert.equal(R.total([d("f",1),d("f",6),d("f",3)],0,0),0);
assert.ok(R.panicked([d("f",4),d("f",4)])); assert.ok(R.panicked([d("f",4),d("f",1),d("f",4)])); assert.ok(!R.panicked([d("f",4),d("w",4)]));
assert.ok(!R.pushable(d("f",3))); assert.ok(!R.canPush({dice:[d("f",1),d("w",1)],fest:0,minus:0})); // unter 0: kein Push
assert.deepEqual([5,4,3,2,1,0,-1].map((n)=>R.grade(n,3)),[0,1,1,2,3,3,4]);
assert.equal(R.luckAfter(1),0); assert.equal(R.luckAfter(4),2); assert.ok(R.canLuck(r,1)); assert.ok(!R.canLuck({...r,pushed:true},3)); assert.ok(!R.canLuck(r,0));
for (let s=2;s<=12;s++) assert.ok(R.panik(s)); assert.equal(R.panik(3)[2],"Davonstürzen");
const e=R.cleanRoll({dice:[{k:"wm",v:99,hex:"red"}],name:"<b>x",fest:-4}); assert.equal(e.dice[0].v,6); assert.equal(e.name,"bx"); assert.equal(e.fest,0);
console.log("Regeln ok");
