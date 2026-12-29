/* DraftWitness • shared browser and Node.js comparison engine */
'use strict';
const DraftWitness = (() => {
  const version = '1.0.0';
  const limit = 30000;
  const rules = [
    ['Contact', /(?<![\w.+-])[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi],
    ['Link', /https?:\/\/[^\s<>"]*[^\s.,;:!?<>")]/gi],
    ['Date', /\b(?:\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|yesterday)\b/gi],
    ['Time', /\b\d{1,2}(?::\d{2}\s*(?:[ap]m)?|\s*[ap]m)\b/gi],
    ['Amount', /(?:[-+]?[$€£₹]\s*|\b(?:USD|EUR|GBP|INR)\s+)[-+]?\d[\d,]*(?:\.\d+)?[kKmM]?/gi],
    ['Quantity', /[-+]?\d[\d,]*(?:\.\d+)?\s*(?:%|(?:hours?|days?|weeks?|months?|years?|minutes?|mg|kg|ml|miles?|percent)\b)/gi],
    ['Negation', /\b(?:not|never|no|without|cannot|unable|\w+n['’]t)\b/gi],
    ['Commitment', /\b(?:will|would|must|may|might|could|should|can|shall|guarantee[d]?|promise[d]?|expect(?:ed)?|estimate[d]?|confirm(?:ed)?|agree[d]?|tentative(?:ly)?|approved?|pending|required|optional)\b/gi],
    ['Condition', /\b(?:only if|unless|if|subject to|provided that|at least|at most|up to|before|after|until|by|except|within|no later than)\b/gi],
    ['Number', /[-+]?\d+(?:[.,]\d+)*/g]
  ];
  const stop = new Set('the a an and it of with for to is was are at on as we i you your our please this that in be from will may can by'.split(' '));
  const words = s => s.toLowerCase().match(/[\p{L}]+/gu)?.filter(w=>!stop.has(w)) || [];
  function scan(text) {
    let hits = [];
    for (const [type,re] of rules) {
      for (const m of text.matchAll(re)) {
        const value = m[0].trim().replace(/,$/, '');
        hits.push({type,value,start:m.index,end:m.index+value.length});
      }
    }
    hits.sort((a,b)=>a.start-b.start || b.end-a.end);
    let last = 0;
    const facts = [];
    for (const hit of hits) {
      if (hit.start < last) continue;
      last = hit.end;
      const before = text.slice(Math.max(0,hit.start-120),hit.start).split(/[.!?;\n]/).pop();
      const after = text.slice(last,last+120).split(/[.!?;\n]/)[0];
      const context = [...words(before).slice(-4), ...words(after).slice(0,4)];
      const key = ['Link','Contact'].includes(hit.type) ? hit.value : hit.value.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ');
      facts.push({...hit,key,context,excerpt:before+hit.value+after});
      if (facts.length>450) throw Error('Too many details. Compare a shorter section (450 details per side).');
    }
    return facts;
  }
  function compare(original,rewrite) {
    for (const s of [original,rewrite]) {
      if (typeof s!=='string'||!s.trim()) throw Error('Provide both the original and the rewrite.');
      if (s.length>limit) throw Error('Compare up to 30,000 characters on each side.');
    }
    const left=scan(original),right=scan(rewrite), pairs=[];
    // Match each occurrence once. Prefer a shared subject over an unchanged
    // value in another clause, so a swap is visible even if totals agree.
    left.forEach((a,i)=>right.forEach((b,j)=>{
      if(a.type!==b.type)return;
      const same=a.key===b.key;
      const overlap=a.context.filter(w=>b.context.includes(w)).length;
      const similarity=2*overlap/Math.max(1,a.context.length+b.context.length);
      const anchor=a.context.length && a.context[0]===b.context[0];
      const score=similarity*5+(same?3:0)+(anchor?2:0)-Math.abs(i-j)/Math.max(left.length,right.length);
      pairs.push({i,j,score});
    }));
    pairs.sort((a,b)=>b.score-a.score||a.i-b.i||a.j-b.j);
    const used=new Set(),matched=new Map();
    for(const {i,j} of pairs){
      if(matched.has(i)||used.has(j))continue;
      matched.set(i,right[j]);used.add(j);
    }
    const changes=[];
    let preserved=0;
    function add(kind,a,b) {
      const type=(a||b).type;
      changes.push({id:changes.length+1,type,kind,original:a||null,rewrite:b||null});
    }
    left.forEach((a,i)=>{
      const b=matched.get(i);
      if(!b)add('Removed',a,null);
      else if(a.key!==b.key)add('Changed',a,b);
      else if(a.context.length&&b.context.length&&!a.context.some(w=>b.context.includes(w)))add('Context',a,b);
      else preserved++;
    });
    right.forEach((b,j)=>{if(!used.has(j))add('Added',null,b)});
    return {version,preserved,originalCount:left.length,rewriteCount:right.length,changes};
  }
  return {compare,scan,version,limit};
})();
if(typeof module!=='undefined' && module.exports){
  module.exports=DraftWitness;
  if(require.main===module){
    try{
      const fs=require('node:fs');
      const args=process.argv.slice(2);
      if(args.length!==2)throw Error('Usage: node witness.js original.txt rewrite.txt');
      const report=DraftWitness.compare(...args.map(path=>fs.readFileSync(path,'utf8')));
      console.log(JSON.stringify(report,null,2));
      process.exitCode=report.changes.length?1:0;
    }catch(e){console.error(e.message);process.exitCode=2}
  }
}
