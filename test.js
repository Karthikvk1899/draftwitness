const test=require('node:test');
const assert=require('node:assert/strict');
const {compare,scan}=require('./witness');
const changes=(a,b)=>compare(a,b).changes;
test('refund review',()=>{
 const r=changes('We may refund $250 by Friday if the item is returned. Shipping is not refundable.','We will refund $350 by Monday. Shipping is refundable.');
 assert.deepEqual(r.map(c=>c.type),['Commitment','Amount','Date','Condition','Negation']);
});
test('reordering is allowed',()=>assert.equal(changes('Basic costs $10. Pro costs $50.','Pro costs $50. Basic costs $10.').length,0));
test('swapped prices',()=>assert.deepEqual(changes('Basic costs $10. Pro costs $50.','Basic costs $50. Pro costs $10.').map(c=>c.kind),['Changed','Changed']));
test('duplicates counted separately',()=>assert.equal(changes('Pay $50. Pay $50.','Pay $50.')[0].kind,'Removed'));
test('link paths preserve case',()=>assert.equal(changes('https://example.com/A','https://example.com/a')[0].type,'Link'));
test('time, currency, date and percentage',()=>assert.deepEqual(scan('10:30 AM, $1,000.50, May 12, 2027 and 15%').map(x=>x.value),['10:30 AM','$1,000.50','May 12, 2027','15%']));
test('context change',()=>assert.equal(changes('Deposit $300.','Penalty $300.')[0].kind,'Context'));
test('added negation',()=>assert.equal(changes('Eligible','Not eligible')[0].kind,'Added'));
test('UTF-16 offsets',()=>{const s='🌱 email a@example.org.';for(const f of scan(s))assert.equal(s.slice(f.start,f.end),f.value)});
test('bounded work',()=>{for(const a of ['','x'.repeat(30001),'$3 '.repeat(451)])assert.throws(()=>compare(a,'hello'))});
test('no claims about synonyms',()=>assert.equal(changes('happy','sad').length,0));
test('stable repeated results',()=>assert.deepEqual(compare('May 22','June 22'),compare('May 22','June 22')));
test('command exit status and JSON report',t=>{
 const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'dw-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const a=path.join(dir,'a'),b=path.join(dir,'b');
 fs.writeFileSync(a,'Refund $50');fs.writeFileSync(b,'Refund $250');
 const run=(...args)=>spawnSync(process.execPath,[path.join(__dirname,'witness.js'),...args],{encoding:'utf8'});
 assert.equal(run(a,a).status,0);
 const result=run(a,b);assert.equal(result.status,1);
 assert.equal(JSON.parse(result.stdout).changes[0].rewrite.value,'$250');
 assert.equal(run(a).status,2);
});
test('UI logic: review, filter, undo, clear stale decisions',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 class Element {
  constructor(){this.children=[];this.value='';this.selectedIndex=0;this.dataset={};this.style={};this.classList={toggle(){}}}
  append(...v){this.children.push(...v)}
  replaceChildren(){this.children=[]}
  click(){this.onclick()}
  focus(){}
  querySelector(){return this.children[2].children[0]}
 }
 const nodes={},document={getElementById:id=>nodes[id]??=new Element(),createElement:()=>new Element()};
 const html=fs.readFileSync(__dirname+'/index.html','utf8');
 vm.runInNewContext(html.split('<script>').pop().split('</script>')[0],{DraftWitness:require('./witness'),document});
 const card=nodes.cards.children[0];
 assert.equal(nodes.cards.children.length,5);
 const controls=card.children[2].children[1].children;
 controls[0].click();nodes.filter.click();assert.equal(card.hidden,true);
 nodes.filter.click();controls[2].click();assert.equal(nodes.summary.textContent,'5 pending · 0 reviewed');
 controls[1].click();nodes.a.oninput();assert.ok(nodes.review.hidden);
 nodes.run.click();assert.equal(nodes.summary.textContent,'5 pending · 0 reviewed');
 nodes.reset.click();assert.equal(nodes.b.value,'');
});
