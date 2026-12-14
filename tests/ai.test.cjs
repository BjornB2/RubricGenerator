const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('ai.html');
const schema = JSON.parse(read('rubric.schema.json'));
const example = JSON.parse(read('examples/ai-voorbeeld.rubric'));
const singlePointExample = JSON.parse(read('examples/ai-single-point-voorbeeld.rubric'));
const levelsSchema = schema.$defs.levelsRubric;
const singlePointSchema = schema.$defs.singlePointRubric;

function ai(clipboard) {
  const details = {open:false};
  const field = {value:'',focused:false,selected:false,closest(selector){assert.equal(selector,'details');return details;},focus(){this.focused=true;},select(){this.selected=true;}};
  const status = {textContent:''};
  let click;
  const nodes = {'#aiInstruction':field,'#copyStatus':status,'#copyInstruction':{addEventListener(type,fn){assert.equal(type,'click');click=fn;}}};
  vm.runInNewContext(read('ai.js'), {navigator:clipboard === undefined ? {} : {clipboard},document:{querySelector:selector=>{assert.ok(nodes[selector],selector);return nodes[selector];}}});
  return {field,status,details,click};
}

function theme({preference=null,dark=false,blocked=false}={}) {
  const dataset = {};
  const windowListeners = {},mediaListeners={};
  const media = {matches:dark,addEventListener:(type,fn)=>mediaListeners[type]=fn};
  const storage = {preference};
  vm.runInNewContext(read('ai-theme.js'),{
    document:{documentElement:{dataset}},
    localStorage:{getItem(key){assert.equal(key,'rubricbouwer.theme.v1');if(blocked)throw Error('Storage unavailable');return storage.preference;}},
    window:{matchMedia(query){assert.equal(query,'(prefers-color-scheme: dark)');return media;},addEventListener:(type,fn)=>windowListeners[type]=fn}
  });
  return {dataset,media,storage,windowListeners,mediaListeners};
}

test('AI prompt initializes and embeds exactly the downloadable rubric',()=>{
  const a=ai();
  const match=a.field.value.match(/VOORBEELD VAN HET BESTANDSFORMAAT VOOR PUNTNIVEAUS\n([\s\S]*?)\n\nFORMAAT ALLEEN/);
  assert.ok(match);assert.deepEqual(JSON.parse(match[1]),example);
  assert.match(a.field.value,/version: 5/);assert.match(a.field.value,/3 tot en met 5/);
  assert.match(a.field.value,/"mode":"nterm","n":1/);assert.match(a.field.value,/2×/);assert.match(a.field.value,/3×/);
  assert.match(a.field.value,/https:\/\/onlinerubric\.nl\/rubric\.schema\.json/);
  assert.doesNotMatch(a.field.value,/\.json-bestand|JSON plakken/);
});

test('AI clipboard success copies the whole instruction and starts guided conversation',async()=>{
  let copied;
  const a=ai({writeText:async text=>{copied=text;}});
  await a.click();assert.equal(copied,a.field.value);assert.match(a.status.textContent,/verstuur hem in een nieuw gesprek/);
  assert.equal(a.details.open,false);assert.equal(a.field.selected,false);
});

for(const [name,clipboard] of [['permission rejected',{writeText:async()=>{throw Error('NotAllowedError');}}],['clipboard unavailable',undefined]]) {
  test(`AI clipboard fallback: ${name}`,async()=>{
    const a=ai(clipboard);await a.click();
    assert.equal(a.details.open,true);assert.equal(a.field.focused,true);assert.equal(a.field.selected,true);
    assert.match(a.status.textContent,/Ctrl\+C of ⌘C/);assert.ok(a.field.value.length>2000);
  });
}

test('clipboard can be retried after rejection',async()=>{
  let fail=true,copied;
  const a=ai({writeText:async text=>{if(fail)throw Error('Denied');copied=text;}});
  await a.click();fail=false;await a.click();assert.equal(copied,a.field.value);assert.match(a.status.textContent,/gekopieerd/);
});

test('schema and example agree on v5 point labels, level counts and constraints',()=>{
  for(const key of levelsSchema.required)assert.ok(key in example,key);
  assert.equal(example.version,levelsSchema.properties.version.const);
  assert.equal(example.rubricType,levelsSchema.properties.rubricType.const);
  assert.ok(levelsSchema.properties.rounding.enum.includes(example.rounding));
  assert.ok(levelsSchema.properties.levelNames.enum.some(labels=>JSON.stringify(labels)===JSON.stringify(example.levelNames)));
  assert.deepEqual(levelsSchema.properties.levelNames.enum.map(labels=>labels.length),[3,4,5]);
  for(const labels of levelsSchema.properties.levelNames.enum)assert.deepEqual(labels,labels.map((_,i)=>`${i} ${i===1?'punt':'punten'}`));
  assert.ok(example.title.length<=levelsSchema.properties.title.maxLength);
  const fields=schema.$defs.criterion.properties,ids=new Set();
  for(const c of example.criteria){
    for(const key of schema.$defs.criterion.required)assert.ok(key in c,key);
    assert.match(c.id,new RegExp(fields.id.pattern));assert.equal(ids.has(c.id),false);ids.add(c.id);
    assert.ok(c.title.length<=fields.title.maxLength);
    assert.equal(c.levels.length,example.levelNames.length);assert.ok(c.levels.every(t=>typeof t==='string'&&t.length<=fields.levels.items.maxLength));
    assert.ok(fields.weight.enum.includes(c.weight));
  }
  assert.equal(example.grading.mode,'nterm');assert.equal(example.grading.n,1);
  const custom=levelsSchema.properties.grading.oneOf.find(option=>option.properties.mode.const==='custom');
  assert.equal(custom.properties.sixAt.type,'number');assert.equal(custom.properties.sixAt.exclusiveMinimum,0);assert.equal(custom.properties.sixAt.exclusiveMaximum,100);
  for(const count of [3,4,5]){
    const condition=levelsSchema.allOf.find(rule=>rule.if.properties.levelNames.minItems===count);
    assert.equal(condition.if.properties.levelNames.maxItems,count);
    assert.deepEqual(condition.then.properties.criteria.items.properties.levels,{minItems:count,maxItems:count});
  }
});

for(const dark of [false,true])for(const preference of [null,'light','dark','invalid']){
  test(`AI theme honors ${String(preference)} preference with ${dark?'dark':'light'} system`,()=>{
    const t=theme({preference,dark});
    assert.equal(t.dataset.theme,['light','dark'].includes(preference)?preference:dark?'dark':'light');
  });
}

test('AI theme falls back to system if localStorage access is denied',()=>{
  assert.equal(theme({dark:true,blocked:true}).dataset.theme,'dark');
  assert.equal(theme({dark:false,blocked:true}).dataset.theme,'light');
});

test('AI theme follows system changes unless a user preference is set',()=>{
  const t=theme();t.media.matches=true;t.mediaListeners.change();assert.equal(t.dataset.theme,'dark');
  t.storage.preference='light';t.mediaListeners.change();assert.equal(t.dataset.theme,'light');
});

test('AI theme follows shared preference updates and localStorage clearing',()=>{
  const t=theme({preference:'light',dark:true});
  t.storage.preference='dark';t.windowListeners.storage({key:'unrelated'});assert.equal(t.dataset.theme,'light');
  t.windowListeners.storage({key:'rubricbouwer.theme.v1'});assert.equal(t.dataset.theme,'dark');
  t.storage.preference='light';t.windowListeners.storage({key:'rubricbouwer.theme.v1'});assert.equal(t.dataset.theme,'light');
  t.storage.preference=null;t.windowListeners.storage({key:null});assert.equal(t.dataset.theme,'dark');
});

test('AI help resources and navigation resolve locally without external runtime dependencies',()=>{
  const links=[...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m=>m[1]);
  for(const link of links){
    if(/^(https?:|#)/.test(link))continue;
    assert.ok(fs.existsSync(path.join(root,link.split(/[?#]/)[0])),`Missing ${link}`);
  }
  for(const script of html.matchAll(/<script[^>]*src="([^"]+)"/g))assert.doesNotMatch(script[1],/^https?:/);
  assert.match(html,/href="examples\/ai-voorbeeld\.rubric" download=/);
  assert.match(html,/href="rubric\.schema\.json" download/);
  assert.ok(html.indexOf('src="ai-theme.js"')<html.indexOf('href="ai.css'));
  assert.match(read('ai.css'),/html\[data-theme="dark"\]/);
});

test('AI help keeps native keyboard controls, selectable instruction and announced feedback',()=>{
  assert.match(html,/<button[^>]*id="copyInstruction"[^>]*type="button"/);
  assert.match(html,/<details><summary>/);
  assert.match(html,/<label[^>]*for="aiInstruction"/);
  assert.match(html,/<textarea[^>]*id="aiInstruction"[^>]*readonly/);
  assert.match(html,/<p[^>]*id="copyStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.doesNotMatch(html,/tabindex="-1"[^>]*id="(?:copyInstruction|aiInstruction)"/);
});

test('AI help CSP permits same-origin scripts and blocks connections, forms and embeds',()=>{
  const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for(const directive of ["default-src 'self'","script-src 'self'","style-src 'self'","connect-src 'none'","object-src 'none'","frame-src 'none'","form-action 'none'"])assert.ok(policy.includes(directive),directive);
  assert.doesNotMatch(html,/<script(?![^>]*src=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/);
  assert.doesNotMatch(html,/\son(?:click|load|change)=/);
});

test('guided prompt waits for goals, optional files and explicit confirmation before rubric output',()=>{
  const prompt=ai().field.value;
  assert.match(prompt,/steeds één vraag tegelijk/);
  assert.match(prompt,/ondersteunende bestanden/);
  assert.match(prompt,/wat buiten de beoordeling valt/);
  assert.match(prompt,/Wacht op mijn bevestiging voordat je criteria ontwerpt/);
  assert.match(prompt,/Maak pas daarna het downloadbare bestand/);
  assert.match(prompt,/Begin nu alleen met de eerste vraag/);
  assert.match(html,/en verstuur het bericht/);
  assert.match(html,/eigen account/);
  assert.doesNotMatch(html,/A \+ B|onderdeel [AB]|Stel één bericht samen/);
});


test('AI single point example, instructions and schema agree without changing the default',()=>{
  const prompt=ai().field.value;
  const match=prompt.match(/VOORBEELD SINGLE POINT BESTAND\n([\s\S]*?)\n\nCONTROLEER VOOR HET AANBIEDEN/);
  assert.ok(match);assert.deepEqual(JSON.parse(match[1]),singlePointExample);
  assert.match(prompt,/Wil je een rubric met 3, 4 of 5 puntniveaus, of een single point rubric/);
  assert.match(prompt,/Stel deze keuzevraag niet opnieuw als mijn voorkeur al duidelijk is/);
  assert.match(prompt,/Wacht op mijn antwoord/);
  assert.match(prompt,/6 criteria en 3 niveaus/);
  assert.match(prompt,/een klassieke rubric met 3 puntniveaus als vertrekpunt/);
  assert.match(prompt,/verwachting voor een 5,5/);
  assert.match(prompt,/cijfer van 1 tot en met 10/);
  assert.doesNotMatch(prompt,/cijfer van 0 tot en met 10/);
  assert.match(prompt,/gewogen gemiddelde, zonder N-term/);
  assert.match(prompt,/description:.*maximaal 1000 tekens/);
  assert.match(html,/href="examples\/ai-single-point-voorbeeld\.rubric" download=/);
  assert.deepEqual(schema.oneOf,[{$ref:'#/$defs/levelsRubric'},{$ref:'#/$defs/singlePointRubric'}]);
  for(const key of singlePointSchema.required)assert.ok(key in singlePointExample,key);
  const fields=singlePointSchema.properties;
  assert.equal(singlePointExample.version,7);
  assert.deepEqual(fields.version.enum,[6,7]);
  assert.equal(fields.version.default,7);
  assert.equal(singlePointExample.rubricType,fields.rubricType.const);
  assert.equal(singlePointExample.rounding,fields.rounding.const);
  assert.equal(singlePointExample.grading.mode,fields.grading.properties.mode.const);
  assert.deepEqual(singlePointExample.levelNames,[]);
  assert.equal(fields.levelNames.maxItems,0);
  assert.equal(fields.grading.additionalProperties,false);
  const criterion=schema.$defs.singlePointCriterion;
  const ids=new Set();
  for(const c of singlePointExample.criteria){
    for(const key of criterion.required)assert.ok(key in c,key);
    assert.match(c.id,new RegExp(criterion.properties.id.pattern));assert.equal(ids.has(c.id),false);ids.add(c.id);
    assert.ok(c.title.length<=criterion.properties.title.maxLength);
    assert.equal(typeof c.description,'string');assert.ok(c.description.length<=1000);
    assert.equal(criterion.properties.description.maxLength,1000);
    assert.ok(criterion.properties.weight.enum.includes(c.weight));
    assert.equal(c.levels,undefined);assert.equal(c.feedback,undefined);assert.equal(c.grade,undefined);
    assert.equal(c.improvements,undefined);assert.equal(c.strengths,undefined);
  }
  assert.equal(criterion.properties.levels.maxItems,0);
  assert.equal(singlePointExample.assessments,undefined);
});
