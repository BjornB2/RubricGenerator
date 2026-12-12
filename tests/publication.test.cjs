const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
execFileSync('python3',['.github/scripts/build-pages.py']);
const generated=fs.readFileSync('output/pages/published-analytics.js','utf8');
function page(hostname='onlinerubric.nl',hash='',pathname='/',dnt='0') {
  const scripts=[],calls=[];
  const context={location:{hostname,hash,pathname,search:'?private=value'},navigator:{doNotTrack:dnt},
    window:{umami:{track(payload){calls.push(payload);return Promise.resolve();}}},
    document:{title:'Private rubric title',createElement(){return {dataset:{}};},head:{appendChild(s){scripts.push(s);}}}};
  vm.runInNewContext(generated,context);
  return {scripts,calls,context};
}
test('publication leaves source HTML analytics-free and adds accurate deployment privacy and CSP',()=>{
  for(const name of ['index.html','ai.html']) {
    const source=fs.readFileSync(name,'utf8'),built=fs.readFileSync('output/pages/'+name,'utf8');
    assert(!source.includes('published-analytics.js'));
    assert(!source.includes('umami.bjrno.com'));
    assert(built.includes('published-analytics.js'));
    assert(built.includes("connect-src https://umami.bjrno.com;"));
    assert(built.includes('leerlingdeellinks worden niet gemeten'));
  }
});
test('official page sends one allowlisted pageview without personal URL, referrer or title',()=>{
  const p=page();assert.equal(p.scripts.length,1);
  assert.equal(p.scripts[0].dataset.autoTrack,'false');
  assert.equal(p.scripts[0].referrerPolicy,'no-referrer');
  p.scripts[0].onload();
  assert.deepEqual(JSON.parse(JSON.stringify(p.calls)),[{website:'ba55e7ff-5e31-4828-87fa-6a6af8368e9d',hostname:'onlinerubric.nl',url:'/',title:'OnlineRubric'}]);
  const ai=page('onlinerubric.nl','','/ai.html');ai.scripts[0].onload();assert.equal(ai.calls[0].url,'/ai.html');
});
test('shared links, source copies and Do Not Track never load Umami',()=>{
  for(const args of [['onlinerubric.nl','#rubric=v1.private'],['localhost'],['bjornb2.github.io'],['onlinerubric.nl','','/','1']]) assert.equal(page(...args).scripts.length,0);
});
test('switching to a shared link while tracker loads prevents sending a pageview',()=>{
  const p=page();p.context.location.hash='#rubric=v1.private';p.scripts[0].onload();assert.equal(p.calls.length,0);
});
test('blocked analytics does not prevent the application loading',()=>{
  const p=page();delete p.context.window.umami;assert.doesNotThrow(()=>p.scripts[0].onload());
});
