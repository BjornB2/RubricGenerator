const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const {webcrypto} = require('node:crypto');
const source = fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
function app(initialStorage = {}) {
  const nodes = new Map(), saved = new Map(Object.entries(initialStorage));
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector,{value:'',textContent:'',innerHTML:'',hidden:false,childNodes:[{}],lastChild:{},children:[],dataset:{},listeners:{},classList:{add(){},remove(){},contains(){return false;},toggle(){}},style:{setProperty(){}},setAttribute(){},removeAttribute(){},addEventListener(type,fn){this.listeners[type]=fn;},querySelector(){return node(selector+' child');},querySelectorAll(){return [];},showModal(){this.open=true;this.modalCount=(this.modalCount||0)+1;},close(){this.open=false;},focus(){},select(){}});
    return nodes.get(selector);
  };
  const context = vm.createContext({crypto:webcrypto,console,Blob,Response,CompressionStream,DecompressionStream,Uint8Array,Map,Set,URL,btoa,atob,setTimeout(){},clearTimeout(){},requestAnimationFrame(){},navigator:{},history:{replaceState(){}},location:{origin:'https://example.test',pathname:'/',hash:''},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},document:{querySelector:node,querySelectorAll(){return [];},addEventListener(){},documentElement:{dataset:{}},body:node('body')},window:{addEventListener(type,fn){this.listeners??={};this.listeners[type]=fn;},matchMedia(){return {matches:false};},confirm(){return true;},scrollTo(){}}});
  vm.runInContext(source.slice(0,source.lastIndexOf('\napplyTheme();')),context);
  return {run:code=>vm.runInContext(code,context),node,context,saved};
}
const fixture = count => ({version:4,rubricType:'levels',rounding:'decimal',title:'Project',levelNames:Array.from({length:count},(_,i)=>'Niveau '+i),criteria:[{id:'one',title:'Onderzoek',levels:Array(count).fill('Beschrijving'),weight:2},{id:'two',title:'Presentatie',levels:Array(count).fill('Beschrijving'),weight:1}]});
test('rubric-only files open directly with no choice dialog; legacy files only show their conversion notice',()=>{
 const a=app();const rubric={...fixture(3),version:5,subjectType:'group',levelNames:['0 punten','1 punt','2 punten'],grading:{mode:'linear'}};
 a.run(`prepareImport(${JSON.stringify(rubric)})`);assert.equal(a.run('state.title'),'Project');assert.equal(a.run('assessmentBook.subjectType'),'group');assert.equal(a.node('#assessmentImportDialog').modalCount,undefined);assert.equal(a.node('#subjectTypeMismatchDialog').modalCount,undefined);assert.match(a.node('#toast').textContent,/50%.*5,5/);
 const b=app();b.run(`prepareImport(${JSON.stringify(fixture(3))})`);assert.equal(b.node('#assessmentImportDialog').modalCount,undefined);assert.equal(b.node('#convertRubricDialog').modalCount,1);
});
test('rubric-only import asks specifically before discarding a class and can be cancelled',()=>{
 const a=app();a.run("assessment.student='Bewaren';state.title='Huidig project'");
 a.run(`prepareImport(${JSON.stringify(fixture(3))})`);assert.equal(a.node('#assessmentImportDialog').open,true);assert.match(a.node('#assessmentImportTitle').textContent,/beoordelingen vervangen/);assert.equal(a.node('#importStudentListOnly').hidden,true);assert.equal(a.node('#importRubricAndAssessments').hidden,true);assert.equal(a.run('assessment.student'),'Bewaren');
 a.node('#cancelAssessmentImport').listeners.click();assert.equal(a.run('state.title'),'Huidig project');assert.equal(a.run('assessment.student'),'Bewaren');
 a.run(`prepareImport(${JSON.stringify(fixture(3))})`);a.node('#importRubricOnly').listeners.click();assert.equal(a.run('assessment.student'),'');assert.equal(a.run('state.title'),'Project');
});
test('import explains the actual original or linear grading and rounding',()=>{
 const a=app();const old={...fixture(3),version:3};delete old.rounding;
 a.run(`prepareImport(${JSON.stringify(old)})`);assert.match(a.node('#importGradingSummary').textContent,/50%.*6,0.*halve cijfers/);
 a.node('#importRubricOnly').listeners.click();assert.match(a.node('#legacyGradingSummary').textContent,/50%.*6,0/);assert.match(a.node('#legacyGradingSummary').textContent,/halve cijfers/);
 const modern={...fixture(3),version:5,levelNames:['0 punten','1 punt','2 punten'],grading:{mode:'linear'}};
 a.run(`prepareImport(${JSON.stringify(modern)})`);assert.match(a.node('#importGradingSummary').textContent,/Lineair.*50%.*5,5.*één decimaal/);
 a.run(`prepareImport(${JSON.stringify({...modern,grading:{mode:'custom',sixAt:65}})})`);assert.match(a.node('#importGradingSummary').textContent,/65%.*6,0/);
 a.run("prepareImport({type:'rubricbouwer-leerlingen',students:['Voorbeeld']})");assert.equal(a.node('#importGradingSummary').hidden,true);
});
test('rubric-only import from a graded class removes grading protection and permits explicit N-term conversion',()=>{
 const a=app();const rubric={...fixture(3),version:3,gradingLocked:true,gradingCriteria:['one','two']};delete rubric.rounding;
 const payload={type:'rubricbouwer-beoordelingen',version:1,rubric,assessments:[{id:'student',student:'Voorbeeld',choices:{one:1,two:1}}]};
 a.run(`prepareImport(${JSON.stringify(payload)})`);a.node('#importRubricOnly').listeners.click();
 assert.equal(a.run('state.gradingLocked'),false);assert.equal(a.run('state.gradingCriteria'),undefined);assert.equal(a.run('assessment.student'),'');assert.equal(a.run('Object.keys(assessment.choices).length'),0);
 assert.equal(a.node('#convertRubricLockExplanation').hidden,true);assert.equal(a.node('#confirmConvertRubric').disabled,false);
 assert.equal(a.run('state.rounding'),'half');assert.equal(a.run('gradeFor(1,2)'),6);
 a.node('#confirmConvertRubric').listeners.click();assert.equal(a.run('state.grading.mode'),'nterm');assert.equal(a.run('gradeFor(1,2)'),5.5);
});
test('opening a legacy class immediately offers one dialog and keeping it preserves all grades',()=>{
 const a=app();const payload={type:'rubricbouwer-beoordelingen',version:1,rubric:{...fixture(3),version:3},assessments:[{id:'student',student:'Voorbeeld',choices:{one:1,two:1}}]};delete payload.rubric.rounding;
 a.run(`prepareImport(${JSON.stringify(payload)})`);a.node('#importRubricAndAssessments').listeners.click();
 assert.equal(a.node('#convertRubricDialog').open,true);assert.equal(a.node('#convertRubricLockExplanation').hidden,false);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6);
 a.node('#cancelConvertRubric').listeners.click();assert.equal(a.run('state.version'),4);assert.equal(a.run('state.rounding'),'half');assert.equal(a.run('assessment.student'),'Voorbeeld');
 a.run('showLegacyFormatDialog()');a.node('#confirmConvertRubric').listeners.click();assert.equal(a.run('state.version'),5);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),5.5);assert.equal(a.run('conversionNeedsSave'),true);
});
test('legacy design offers explicit conversion; modern imports and read-only views get no legacy prompt',()=>{
 const a=app();a.run(`prepareImport(${JSON.stringify(fixture(3))})`);a.node('#importRubricOnly').listeners.click();
 assert.equal(a.node('#convertRubricDialog').modalCount,1);assert.equal(a.node('#confirmConvertRubric').disabled,false);
 a.node('#cancelConvertRubric').listeners.click();a.run('sharedLinkMode=true;showLegacyFormatDialog()');assert.equal(a.node('#convertRubricDialog').modalCount,1);
 const b=app();const modern={...fixture(3),version:5,levelNames:['0 punten','1 punt','2 punten'],grading:{mode:'linear'}};b.run(`prepareImport(${JSON.stringify(modern)})`);b.node('#importRubricOnly').listeners.click();assert.equal(b.node('#convertRubricDialog').modalCount,undefined);
});
test('changing a graded criterion weight requires styled confirmation and recalculates without changing the norm',async()=>{
 const a=app();a.run(`importRubricOnly(${JSON.stringify(fixture(3))});assessment.student='Voorbeeld';assessment.choices={one:2,two:0};saveAssessmentBook()`);
 const before=a.run('gradeFor(assessmentScore(),maxPoints())');
 let pending=a.run('changeCriterionWeight(state.criteria[0],1)');assert.equal(a.node('#weightChangeDialog').open,true);assert.equal(a.run('state.criteria[0].weight'),2);
 a.node('#cancelWeightChange').listeners.click();assert.equal(await pending,false);assert.equal(a.run('state.criteria[0].weight'),2);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),before);
 pending=a.run('changeCriterionWeight(state.criteria[0],1)');a.node('#confirmWeightChange').listeners.click();assert.equal(await pending,true);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6);assert.notEqual(before,6);assert.equal(a.run('state.gradingLocked'),true);assert.equal(a.run('state.grading.sixAt'),50);
});
test('downloadable AI example is accepted by the actual rubric importer',()=>{
 const a=app();const example=JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/ai-voorbeeld.rubric'),'utf8'));
 a.run(`importRubricOnly(${JSON.stringify(example)})`);
 assert.equal(a.run('state.title'),example.title);assert.equal(a.run('state.rounding'),'decimal');
 assert.equal(a.run('state.criteria[0].levels.length'),example.levelNames.length);
});
test('legacy rubric retains half grades; new rubric uses decimal',()=>{
 const a=app(); const old={...fixture(3),version:3}; delete old.rounding; delete old.rubricType;
 assert.equal(a.run(`normalizeState(${JSON.stringify(old)}).rounding`),'half');
 assert.equal(a.run('defaultState().rounding'),'decimal');
 a.run(`state=normalizeState(${JSON.stringify(fixture(3))})`);
 assert.equal(a.run('gradeFor(2,7)'),3.9);
 a.run("state.rounding='half'");assert.equal(a.run('gradeFor(2,7)'),4);
 assert.equal(a.run('gradeFor(0,7)'),1);assert.equal(a.run('gradeFor(7,7)'),10);
});
test('new level counts use point labels; legacy labels remain unchanged until conversion',()=>{
 const a=app();a.run('state=defaultState()');
 for(const count of [4,5,3]) {
  a.node('#levelCount').listeners.change({target:{value:String(count)}});
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(state.levelNames)')),Array.from({length:count},(_,i)=>`${i} ${i===1?'punt':'punten'}`));
 }
 a.node('#levelCount').listeners.change({target:{value:'2'}});assert.equal(a.run('state.levelNames.length'),3);
 a.run(`state=normalizeState(${JSON.stringify(fixture(3))})`);
 a.node('#levelCount').listeners.change({target:{value:'4'}});
 assert.deepEqual(JSON.parse(a.run('JSON.stringify(state.levelNames)')),fixture(3).levelNames);
});
test('2–5 levels preserve descriptions, weighted totals and all valid selections',()=>{
 for(let count=2;count<=5;count++) {
  const a=app(),f=fixture(count);a.run(`state=normalizeState(validateRubric(${JSON.stringify(f)}));assessment={student:'Test',choices:{one:${count-1},two:${count-1}}}`);
  assert.equal(a.run('state.criteria[0].levels.length'),count);assert.equal(a.run('maxPoints()'),3*(count-1));assert.equal(a.run('assessmentScore()'),3*(count-1));assert.equal(a.run('isAssessmentComplete(assessment)'),true);
  a.run(`assessment.choices.one=${count}`);assert.equal(a.run('isAssessmentComplete(assessment)'),false);assert.equal(a.run('assessmentScore()'),count-1);
 }
});
test('unsupported, malformed and ambiguous imports are refused without changing state',()=>{
 const a=app();const invalid=[{}, {...fixture(3),version:6}, {...fixture(3),rubricType:'single-point'}, {...fixture(3),levelNames:['one']}, {...fixture(3),criteria:[{...fixture(3).criteria[0],levels:['one']}]}, {...fixture(3),criteria:[fixture(3).criteria[0],fixture(3).criteria[0]]}];
 const before=a.run('JSON.stringify(state)');
 for(const value of invalid) assert.throws(()=>a.run(`prepareImport(${JSON.stringify(value)})`));
 assert.equal(a.run('JSON.stringify(state)'),before);
});
test('full assessment exports round trip model options, scores and fifth level',()=>{
 const a=app(),f=fixture(5);a.run(`state=normalizeState(${JSON.stringify(f)});assessment={id:'student',student:'Leerling',teacher:'AB',comment:'Feedback',choices:{one:4,two:3}};assessmentBook={subjectType:'group',className:'2B',teacherName:'AB',activeId:'student',assessments:[assessment]}`);
 const data=a.run('JSON.stringify(assessmentExportData())');a.run(`restoreAssessmentExport(JSON.parse(${JSON.stringify(data)}))`);
 assert.equal(a.run('state.version'),4);assert.equal(a.run('state.rounding'),'decimal');assert.equal(a.run('state.levelNames.length'),5);assert.equal(a.run('assessment.choices.one'),4);assert.equal(a.run('assessmentBook.subjectType'),'group');assert.equal(a.run('assessmentScore()'),11);
});
test('share links carry complete v4 rubric model and preserve legacy sharing',async()=>{
 const a=app();a.run(`state=normalizeState(${JSON.stringify(fixture(5))})`);
 const link=await a.run('createShareUrl({student:"Leerling",choices:{one:4,two:4}})');
 const encoded=link.split('v1.')[1];const payload=JSON.parse(await a.run(`gzipDecode(${JSON.stringify(encoded)})`));
 assert.equal(payload.r.levelNames.length,5);assert.equal(payload.r.rounding,'decimal');assert.equal(payload.r.version,4);assert.equal(payload.a.choices.one,4);
});
test('changing ungraded new level count preserves descriptions and permits cancellation',()=>{
 const a=app();a.run(`state=normalizeState({...${JSON.stringify(fixture(5))},version:5,grading:{mode:'linear'}})`);
 a.node('#levelCount').listeners.change({target:{value:'3'}});
 assert.equal(a.run('state.levelNames.length'),3);assert.equal(a.run('state.criteria[0].levels.length'),3);
 a.run('window.confirm=()=>false');a.node('#levelCount').listeners.change({target:{value:'5'}});
 // Adding levels loses no text, so it remains reversible without a confirmation.
 assert.equal(a.run('state.levelNames.length'),5);
 a.node('#levelCount').listeners.change({target:{value:'3'}});assert.equal(a.run('state.levelNames.length'),3);
 a.run("state.criteria[0].levels[2]='Text'");a.node('#levelCount').listeners.change({target:{value:'4'}});
 a.run("state.criteria[0].levels[3]='Lost text'");a.node('#levelCount').listeners.change({target:{value:'3'}});assert.equal(a.run('state.levelNames.length'),4);
});
test('renaming project preserves students and marks updated title',()=>{
 const a=app();a.run("assessment.student='Behoud';assessment.choices={one:2}");
 a.node('#rubricTitle').listeners.input({target:{value:'Nieuwe titel'}});
 assert.equal(a.run('assessment.student'),'Behoud');assert.equal(a.run('assessment.choices.one'),2);assert.equal(a.run('assessmentBook.rubricTitle'),'Nieuwe titel');
});
test('real PDF generation supports all level counts and fifth-level statistics',()=>{
 const {jsPDF}=require('../vendor/jspdf.umd.min.js');
 require('../vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
 for(let count=2;count<=5;count++) {
  const a=app();a.context.window.jspdf={jsPDF};
  a.run(`state=normalizeState(${JSON.stringify(fixture(count))});assessment={id:'a',student:'Leerling',teacher:'AB',comment:'Test',choices:{one:${count-1},two:${count-1}}};assessmentBook={subjectType:'student',className:'2B',teacherName:'AB',assessments:[assessment]}`);
  const pdf=a.run('buildPdf(validCriteria(),maxPoints(),assessment)');
  assert.equal(pdf.lastAutoTable.columns.length,count+2);assert.ok(pdf.output().startsWith('%PDF-'));
  const stats=a.run("buildGradeListPdf('both')");assert.ok(stats.getNumberOfPages()>=2);assert.ok(stats.output().startsWith('%PDF-'));
 }
});
test('new linear and custom norms calculate endpoints and pivots independently of legacy defaults',()=>{
 const a=app();a.run('state=defaultState()');assert.equal(a.run('gradeFor(5,10)'),5.5);assert.equal(a.run('gradeFor(0,10)'),1);assert.equal(a.run('gradeFor(10,10)'),10);
 a.run("state.grading={mode:'custom',sixAt:70}");assert.equal(a.run('gradeFor(7,10)'),6);assert.equal(a.run('gradeFor(0,10)'),1);assert.equal(a.run('gradeFor(10,10)'),10);assert.equal(a.run('gradeFor(3.5,10)'),3.5);
 for(const grading of [{mode:'custom',sixAt:0},{mode:'custom',sixAt:100},{mode:'custom',sixAt:'70'},{mode:'other'}]) assert.throws(()=>a.run(`validateRubric({...${JSON.stringify(fixture(3))},version:5,levelNames:['0 punten','1 punt','2 punten'],grading:${JSON.stringify(grading)}})`));
});
test('first assessment makes grading and rounding lock sticky and persisted across removal and list import',()=>{
 const a=app();a.run(`state=normalizeState({...${JSON.stringify(fixture(3))},version:5,grading:{mode:'custom',sixAt:70}});assessment.choices.one=0;saveAssessmentBook()`);
 assert.equal(a.run('state.gradingLocked'),true);assert.equal(JSON.parse(a.saved.get('rubricbouwer.v1')).gradingLocked,true);
 a.node('#gradeRounding').listeners.change({target:{value:'half'}});assert.equal(a.run('state.rounding'),'decimal');
 a.node('#gradingNterm').listeners.change({target:{value:'1.5'}});assert.equal(a.run('state.grading.mode'),'custom');assert.equal(a.run('state.grading.sixAt'),70);
 a.node('#levelCount').listeners.change({target:{value:'5'}});assert.equal(a.run('state.levelNames.length'),3);
 a.run('assessment.choices={};saveAssessmentBook()');assert.equal(a.run('state.gradingLocked'),true);
 a.run("restoreStudentList({type:'rubricbouwer-leerlingen',students:['Nieuwe naam']})");assert.equal(a.run('state.gradingLocked'),true);
 const restored=app(Object.fromEntries(a.saved));assert.equal(restored.run('state.gradingLocked'),true);assert.equal(restored.run('state.grading.sixAt'),70);
});
test('legacy local and full assessment imports reconstruct protection including a zero score',()=>{
 const f={...fixture(3),version:3};delete f.rounding;
 const a=app({'rubricbouwer.v1':JSON.stringify(f),'rubricbouwer.assessments.v2':JSON.stringify({activeId:'student',assessments:[{id:'student',student:'Leerling',choices:{one:0}}]})});
 assert.equal(a.run('state.gradingLocked'),true);assert.equal(a.run('state.rounding'),'half');assert.equal(a.run('state.grading.sixAt'),50);
 const payload={type:'rubricbouwer-beoordelingen',version:1,rubric:f,assessments:[{id:'student',student:'Leerling',choices:{one:0,two:1},grade:10}]};
 a.run(`restoreAssessmentExport(${JSON.stringify(payload)})`);assert.equal(a.run('state.gradingLocked'),true);assert.equal(a.run('gradeListData().rows[0].grade'),2.5);
 a.run(`importRubricOnly(${JSON.stringify(payload)})`);assert.equal(a.run('state.gradingLocked'),false);assert.equal(a.run('assessmentBook.assessments[0].student'),'');
});
test('explicit conversion of a graded legacy rubric recalculates while retaining choices and structural protection',()=>{
 const a=app();const f={...fixture(3),version:3};delete f.rounding;
 a.run(`state=normalizeState(${JSON.stringify(f)});assessment.student='Behoud';assessment.choices={one:1,two:1};saveAssessmentBook()`);
 assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6);
 a.run('convertRubric()');assert.equal(a.run('state.version'),5);assert.equal(a.run('state.grading.mode'),'nterm');assert.equal(a.run('state.grading.n'),1);assert.equal(a.run('state.rounding'),'decimal');assert.equal(a.run('state.gradingLocked'),true);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),5.5);assert.equal(a.run('assessment.student'),'Behoud');assert.equal(a.run('assessment.choices.one'),1);assert.equal(a.run('conversionNeedsSave'),true);
 assert.deepEqual(JSON.parse(a.run('JSON.stringify(state.levelNames)')),['0 punten','1 punt','2 punten']);
 a.node('#gradingNterm').listeners.change({target:{value:'1.5'}});assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6);
 a.run('copyRubricWithoutAssessments()');assert.equal(a.run('state.grading.mode'),'nterm');assert.equal(a.run('state.grading.n'),1);assert.equal(a.run('state.rounding'),'decimal');assert.equal(a.run('state.gradingLocked'),false);assert.equal(a.run('assessment.student'),'');assert.equal(a.run('Object.keys(assessment.choices).length'),0);
});
test('converted N-term survives full class export and remains editable after reopening',()=>{
 const a=app();a.run(`state=normalizeState(${JSON.stringify(fixture(4))});convertRubric()`);assert.equal(a.run('state.version'),5);assert.equal(a.run('state.grading.mode'),'nterm');assert.equal(a.run('gradeFor(5,10)'),5.5);
 a.run("assessment.student='Leerling';assessment.choices.one=1;saveAssessmentBook()");const data=a.run('JSON.stringify(assessmentExportData())');
 const b=app();b.run(`restoreAssessmentExport(${data})`);assert.equal(b.run('state.gradingLocked'),true);assert.equal(b.run('state.grading.mode'),'nterm');assert.equal(b.run('state.version'),5);
 b.node('#gradingNterm').listeners.change({target:{value:'0.5'}});assert.equal(b.run('state.grading.n'),.5);
});
test('actual loading of old pupil links preserves old grading and local data remains untouched',async()=>{
 for(const version of [3,4]) {
  const a=app();a.run("assessment.student='Lokale leerling';assessment.choices={one:2};saveAssessmentBook()");const localBefore=JSON.stringify([...a.saved]);
  const f={...fixture(3),version};if(version===3) delete f.rounding;
  const payload={v:1,r:f,s:'group',a:{id:'shared',student:'Gedeelde leerling',teacher:'AB',choices:{one:1,two:1}}};
  const encoded=await a.run(`gzipEncode(${JSON.stringify(JSON.stringify(payload))})`);a.context.location.hash='#rubric=v1.'+encoded;await a.run('loadSharedLink()');
  assert.equal(a.run('assessment.student'),'Gedeelde leerling');assert.equal(a.run('assessmentBook.assessments.length'),1);assert.equal(a.run('assessmentBook.subjectType'),'group');assert.equal(a.run('state.grading.sixAt'),50);assert.equal(a.run('state.rounding'),version===3?'half':'decimal');assert.equal(a.run('gradeFor(3,6)'),6);assert.equal(a.run('state.gradingLocked'),true);assert.equal(JSON.stringify([...a.saved]),localBefore);
 }
});
test('rubric-only link resets existing class and does not inherit local grading protection',async()=>{
 const a=app();a.run("assessment.student='Lokale leerling';assessment.choices={one:2};saveAssessmentBook()");
 const payload={v:1,r:{...fixture(3),version:5,levelNames:['0 punten','1 punt','2 punten'],grading:{mode:'linear'},gradingLocked:false},s:'student'};
 const encoded=await a.run(`gzipEncode(${JSON.stringify(JSON.stringify(payload))})`);a.context.location.hash='#rubric=v1.'+encoded;await a.run('loadSharedLink()');
 assert.equal(a.run('assessment.student'),'');assert.equal(a.run('Object.keys(assessment.choices).length'),0);assert.equal(a.run('state.gradingLocked'),false);assert.equal(a.run('state.grading.mode'),'linear');assert.equal(a.run('sharedLinkMode'),false);
});
test('snapshot explanation opens after successful clipboard write only and respects saved opt-out',async()=>{
 const a=app();a.run(`state=normalizeState(${JSON.stringify(fixture(3))});navigator.clipboard={writeText:async()=>{}}`);
 await a.run('makeShareLink(false)');assert.equal(a.node('#shareSnapshotDialog').modalCount,1);
 a.node('#hideShareSnapshot').checked=true;a.node('#confirmShareSnapshot').listeners.click();await a.run('makeShareLink(false)');assert.equal(a.node('#shareSnapshotDialog').modalCount,1);
 const b=app();b.context.console={...console,error(){}};b.run(`state=normalizeState(${JSON.stringify(fixture(3))});navigator.clipboard={writeText:async()=>{throw new Error('clipboard denied')}}`);
 await b.run('makeShareLink(false)');assert.equal(b.node('#shareSnapshotDialog').modalCount,undefined);assert.equal(b.node('#toast').textContent,'Deellink maken is niet gelukt.');
});
test('new pupil links preserve both custom and linear grading and point-level names',async()=>{
 for(const grading of [{mode:'linear'},{mode:'custom',sixAt:70},{mode:'nterm',n:0},{mode:'nterm',n:1.5},{mode:'nterm',n:2}]) {
  const a=app();const rubric={...fixture(3),version:5,grading,levelNames:['0 punten','1 punt','2 punten']};
  a.run(`importRubricOnly(${JSON.stringify(rubric)});assessment.student='Leerling';assessment.choices={one:1,two:1};saveAssessmentBook()`);
  const grade=a.run('gradeFor(assessmentScore(),maxPoints())');const url=await a.run('createShareUrl(assessment)');
  const b=app();b.context.location.hash='#'+url.split('#')[1];await b.run('loadSharedLink()');
  assert.equal(b.run('state.version'),5);assert.equal(b.run('state.grading.mode'),grading.mode);assert.equal(b.run('gradeFor(assessmentScore(),maxPoints())'),grade);assert.equal(b.run('levelTitle(1,2)'),'2 punten');assert.equal(b.run('state.gradingLocked'),true);assert.equal(b.saved.size,0);
 }
});
test('legacy grades match the original formula across scores and both rounding modes',()=>{
 const a=app();
 assert.equal(a.run(`(()=>{
   state=normalizeState(${JSON.stringify(fixture(3))});
   for(const rounding of ['decimal','half']) {
     state.rounding=rounding;
     const factor=rounding==='half'?2:10;
     for(let max=1;max<=150;max++) for(let score=0;score<=max;score++) {
       const ratio=score/max;
       const old=ratio<=.5?1+ratio*10:6+(ratio-.5)*8;
       const expected=Math.max(1,Math.min(10,Math.round(old*factor)/factor));
       if(gradeFor(score,max)!==expected) return false;
     }
   }
   return true;
 })()`),true);
});
test('conversion save reminder survives reload and only clears after rubric-bearing output',()=>{
 const a=app();a.run(`importRubricOnly(${JSON.stringify(fixture(3))});convertRubric(false)`);
 const b=app(Object.fromEntries(a.saved));assert.equal(b.run('conversionNeedsSave'),true);
 b.run("showSaveToast('download','PDF opgeslagen.')");assert.equal(b.run('conversionNeedsSave'),true);
 b.run("showSaveToast('download','Rubric opgeslagen.')");assert.equal(b.run('conversionNeedsSave'),false);
 const c=app(Object.fromEntries(b.saved));assert.equal(c.run('conversionNeedsSave'),false);
});
test('new linear and custom rubric PDFs contain the grade from their own calculation',()=>{
 const {jsPDF}=require('../vendor/jspdf.umd.min.js');require('../vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
 for(const grading of [{mode:'linear'},{mode:'custom',sixAt:60},{mode:'nterm',n:0.5},{mode:'nterm',n:1.5}]) {
  const a=app();a.context.window.jspdf={jsPDF};
  const rubric={...fixture(3),version:5,levelNames:['0 punten','1 punt','2 punten'],grading};
  a.run(`importRubricOnly(${JSON.stringify(rubric)});assessment.student='Voorbeeld';assessment.choices={one:1,two:1};saveAssessmentBook()`);
  const grade=a.run('gradeFor(assessmentScore(),maxPoints()).toFixed(1).replace(".",",")');
  const pdf=a.run('buildPdf(validCriteria(),maxPoints(),assessment)');assert.ok(pdf.output().includes(`(${grade})`));
 }
});
test('editing criterion text after grading cannot alter the fixed scoring denominator',()=>{
 const a=app();const rubric={...fixture(3),version:5,levelNames:['0 punten','1 punt','2 punten'],grading:{mode:'linear'}};
 rubric.criteria.push({id:'empty',title:'',levels:['','',''],weight:1});
 a.run(`importRubricOnly(${JSON.stringify(rubric)});assessment.student='Voorbeeld';assessment.choices={one:1,two:1};saveAssessmentBook()`);
 const before=a.run('gradeFor(assessmentScore(),maxPoints())');
 a.run("state.criteria[0].title='';state.criteria[0].levels=['','',''];state.criteria[2].title='Later ingevuld';saveAssessmentBook()");
 assert.equal(a.run('maxPoints()'),6);assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),before);assert.equal(a.run('isAssessmentComplete(assessment)'),true);
 const b=app(Object.fromEntries(a.saved));assert.equal(b.run('maxPoints()'),6);
 const exported=a.run('JSON.stringify(assessmentExportData())');b.run(`restoreAssessmentExport(${exported})`);assert.equal(b.run('maxPoints()'),6);assert.equal(b.run('gradeFor(assessmentScore(),maxPoints())'),before);
});
