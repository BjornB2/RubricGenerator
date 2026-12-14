const test = require('node:test');
const assert = require('node:assert/strict');
const {app} = require('./helpers.cjs');

const singlePoint = (version=7) => ({
  version,rubricType:'single-point',rounding:'decimal',grading:{mode:'direct'},
  title:'Ontwerpportfolio',subjectType:'student',levelNames:[],
  criteria:[
    {id:'onderzoek',title:'Onderzoek',description:'Onderbouw ontwerpkeuzes met relevant onderzoek.',weight:2,levels:[]},
    {id:'ontwerp',title:'Ontwerp',description:'Werk het ontwerp uit tot een maakbaar voorstel.',weight:1,levels:[]}
  ]
});
function setup() {
  const a=app();a.run(`importRubricOnly(${JSON.stringify(singlePoint())});assessment.student='Voorbeeld';`);return a;
}
function fullClass(version=6,choices={},feedback={}) {
  return {type:'rubricbouwer-beoordelingen',version:1,subjectType:'student',className:'2B',teacherName:'AB',rubric:singlePoint(version),assessments:[{id:'leerling',student:'Voorbeeld',teacher:'AB',comment:'',choices,feedback}]};
}
function legacyZero() {
  const a=app();a.run(`restoreAssessmentExport(${JSON.stringify(fullClass(6,{onderzoek:0,ontwerp:6}))})`);return a;
}
function plain(a,code) {return JSON.parse(a.run(`JSON.stringify(${code})`));}
async function changeType(a,value,confirm=true) {
  a.context.window.confirm=()=>confirm;
  const pending=a.node('#levelCount').listeners.change({target:{value}});
  const action=a.node(confirm?'#confirmRubricTypeChange':'#cancelRubricTypeChange').listeners.click;
  if(action)action();await pending;
}

test('new single-point import uses version7 scale1–10 and classic default remains three levels',()=>{
  const a=setup();assert.equal(a.run('defaultState().rubricType'),'levels');assert.equal(a.run('defaultState().levelNames.length'),3);
  assert.equal(a.run('state.version'),7);assert.equal(a.run('singlePointMinimum()'),1);
  assert.equal(a.run('state.criteria[0].description'),singlePoint().criteria[0].description);
  assert.equal(a.run('state.levelNames.length'),0);assert.equal(a.run('state.criteria[0].weight'),2);
});

test('opening old rubric without assessments upgrades to version7 without changing descriptions',()=>{
  const a=app();a.run(`importRubricOnly(${JSON.stringify(singlePoint(6))})`);
  assert.equal(a.run('state.version'),7);assert.equal(a.run('singlePointMinimum()'),1);
  assert.equal(a.run('state.criteria[0].description'),singlePoint().criteria[0].description);
  assert.deepEqual(plain(a,'assessment.choices'),{});
});

test('safe legacy class upgrade preserves every assessed grade and feedback',()=>{
  for(const choices of [{},{onderzoek:1,ontwerp:8},{onderzoek:5.5,ontwerp:8}]){
    const a=app();const feedback={onderzoek:{improvements:'Bron toelichten.',strengths:'Gericht onderzoek.'}};
    a.run(`restoreAssessmentExport(${JSON.stringify(fullClass(6,choices,feedback))})`);
    assert.equal(a.run('state.version'),7);assert.deepEqual(plain(a,'assessment.choices'),choices);
    assert.deepEqual(plain(a,'assessment.feedback'),feedback);
    if(Object.keys(choices).length===2){const expected=Math.round(((choices.onderzoek*2+choices.ontwerp)/3)*10)/10;assert.equal(a.run('gradeListData().rows[0].grade'),expected);}
  }
});

test('legacy class with a grade below1 keeps version6 and its original final grade',()=>{
  for(const low of [0,0.1,0.9]){
    const a=app();a.run(`restoreAssessmentExport(${JSON.stringify(fullClass(6,{onderzoek:low,ontwerp:6}))})`);
    assert.equal(a.run('state.version'),6);assert.equal(a.run('singlePointMinimum()'),0);
    assert.equal(a.run('assessment.choices.onderzoek'),low);
    assert.equal(a.run('gradeListData().rows[0].grade'),Math.round(((low*2+6)/3)*10)/10);
  }
});

test('local legacy books upgrade safely but retain scale0–10 if any grade is below1',()=>{
  for(const low of [0,1,5.5]){
    const r=singlePoint(6),book={rubricTitle:r.title,subjectType:'student',className:'2B',teacherName:'AB',activeId:'leerling',assessments:fullClass(6,{onderzoek:low,ontwerp:6}).assessments};
    const a=app({'rubricbouwer.v1':JSON.stringify(r),'rubricbouwer.assessments.v2':JSON.stringify(book)});
    assert.equal(a.run('state.version'),low<1?6:7);assert.equal(a.run('assessment.choices.onderzoek'),low);
    assert.equal(a.run('gradeListData().rows[0].grade'),Math.round(((low*2+6)/3)*10)/10);
  }
});

test('ungraded rows render midpoint5.5 without becoming assessed',()=>{
  const a=setup();a.run('renderFill();renderFill()');
  assert.deepEqual(plain(a,'assessment.choices'),{});assert.equal(a.run('isAssessmentComplete(assessment)'),false);assert.equal(a.run('gradeListData().rows[0].grade'),null);
  const html=a.run('singlePointAssessmentCard(state.criteria[0],assessment)');assert.ok(html.includes('value="5.5"'));assert.ok(html.includes('min="1"'));assert.ok(html.includes('Nog niet beoordeeld'));
});

test('version7 accepts only tenths from1–10, weights grades and does not apply normering',()=>{
  const a=setup();for(const n of [1,1.1,5.5,9.9,10])assert.equal(a.run(`validChoice(${n})`),true);
  for(const value of ['0','0.9','null','undefined','NaN','-1','10.1','5.55','"5.5"'])assert.equal(a.run(`validChoice(${value})`),false);
  a.run('assessment.choices={onderzoek:1,ontwerp:10};saveAssessmentBook()');assert.equal(a.run('gradeListData().rows[0].grade'),4);
  a.run('assessment.choices={onderzoek:5.5,ontwerp:8};saveAssessmentBook()');assert.equal(a.run('gradeListData().rows[0].grade'),6.3);
  a.run('assessment.choices={onderzoek:1,ontwerp:1};saveAssessmentBook()');assert.equal(a.run('gradeListData().rows[0].grade'),1);
});

test('two feedback fields roundtrip in full class with decimal grades',()=>{
  const a=setup();a.run("assessment.choices={onderzoek:1,ontwerp:7.3};assessment.feedback={onderzoek:{improvements:'Bronnen aanvullen.',strengths:'Heldere vraag.'},ontwerp:{improvements:'Maten opnemen.',strengths:'Sterke tekening. <script>tekst</script>'}};saveAssessmentBook()");
  const payload=plain(a,'assessmentExportData()');assert.equal(payload.assessments[0].grade,3.1);
  assert.deepEqual(payload.assessments[0].feedback,plain(a,'assessment.feedback'));
  const b=app();b.run(`restoreAssessmentExport(${JSON.stringify(payload)})`);assert.equal(b.run('state.version'),7);
  assert.deepEqual(plain(b,'assessment.choices'),{onderzoek:1,ontwerp:7.3});assert.deepEqual(plain(b,'assessment.feedback'),payload.assessments[0].feedback);
});

test('feedback-only work survives export without assigning a grade',()=>{
  const a=setup();a.run("assessment.student='';assessment.feedback={onderzoek:{improvements:'Werk bronnen uit.',strengths:''}};saveAssessmentBook()");
  const payload=plain(a,'assessmentExportData()');assert.equal(payload.assessments.length,1);assert.equal(payload.assessments[0].grade,null);assert.equal(payload.assessments[0].feedback.onderzoek.improvements,'Werk bronnen uit.');
});

test('legacy string feedback survives export/import as an independent neutral note',()=>{
  const a=legacyZero();a.run("assessment.feedback={onderzoek:'Oude algemene feedback <script>tekst</script>'};saveAssessmentBook()");
  const payload=plain(a,'assessmentExportData()');assert.equal(payload.assessments[0].feedback.onderzoek,'Oude algemene feedback <script>tekst</script>');
  const b=app();b.run(`restoreAssessmentExport(${JSON.stringify(payload)})`);assert.equal(b.run('assessment.feedback.onderzoek'),payload.assessments[0].feedback.onderzoek);
  const html=b.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');assert.ok(html.includes('Oude algemene feedback &lt;script&gt;tekst&lt;/script&gt;'));assert.equal(html.includes('<script>'),false);
});

test('legacy snapshot stays version6 and immutable even when all grades would allow upgrade',async()=>{
  for(const score of [0,5.5]){
    const a=legacyZero();a.run(`assessment.choices={onderzoek:${score},ontwerp:6};assessment.feedback={onderzoek:{improvements:'Vermeld bron.',strengths:'Gerichte keuze.'}};const other=blankAssessment();other.student='Andere leerling';assessmentBook.assessments.push(other);saveAssessmentBook()`);
    const url=await a.run('createShareUrl(assessment)'),encoded=url.split('#rubric=v1.')[1];
    const payload=JSON.parse(await a.run(`gzipDecode(${JSON.stringify(encoded)})`));assert.equal(payload.r.version,6);assert.equal(JSON.stringify(payload).includes('Andere leerling'),false);
    a.run("assessment.choices.ontwerp=10;assessment.feedback.onderzoek.improvements='Gewijzigd'");assert.equal(payload.a.choices.ontwerp,6);assert.equal(payload.a.feedback.onderzoek.improvements,'Vermeld bron.');
    const b=app();b.context.location.hash='#rubric=v1.'+encoded;await b.run('loadSharedLink()');
    assert.equal(b.run('state.version'),6);assert.equal(b.run('singlePointMinimum()'),0);assert.equal(b.run('assessment.choices.onderzoek'),score);
    assert.equal(b.node('#sharedGrade').textContent,((Math.round(((score*2+6)/3)*10)/10).toFixed(1)).replace('.',','));
  }
});

test('single-point copy without assessments uses version7 and preserves descriptions and weights',()=>{
  const a=legacyZero();a.run('copyRubricWithoutAssessments()');assert.equal(a.run('state.version'),7);assert.equal(a.run('state.rubricType'),'single-point');assert.equal(a.run('state.grading.mode'),'direct');assert.equal(a.run('state.criteria[0].description'),singlePoint().criteria[0].description);assert.equal(a.run('state.criteria[0].weight'),2);assert.equal(a.run('state.gradingLocked'),false);assert.deepEqual(plain(a,'assessment.choices'),{});
});

test('selector creates version7, transfers middle text and restores classic controls',async()=>{
  const a=app();a.run("state=defaultState();state.title='Wisselen';state.criteria[0].title='Onderzoek';state.criteria[0].weight=3;state.criteria[0].levels=['Laag','Verwacht niveau','Hoog'];renderEditor()");
  await changeType(a,'single-point');assert.equal(a.run('state.version'),7);assert.equal(a.run('state.criteria[0].description'),'Verwacht niveau');assert.equal(a.node('#advancedSettings').hidden,true);
  await changeType(a,'4');assert.equal(a.run('state.version'),5);assert.deepEqual(plain(a,'state.criteria[0].levels'),['','','Verwacht niveau','']);assert.equal(a.node('#advancedSettings').hidden,false);assert.doesNotThrow(()=>a.run('validateRubric(state)'));
});

test('cancelled switch and overlong description leave complete state intact',async()=>{
  const a=setup();let before=a.run('JSON.stringify({state,assessmentBook})');await changeType(a,'3',false);assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);
  a.run("state.criteria[0].description='Lang '.repeat(140)");before=a.run('JSON.stringify({state,assessmentBook})');await a.node('#levelCount').listeners.change({target:{value:'3'}});assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);assert.doesNotThrow(()=>a.run('validateRubric(state)'));
});

test('explicit assignments, clearing and readonly protection obey version7 range',()=>{
  const a=setup();assert.equal(a.run("setSinglePointChoice('onderzoek',0)"),false);assert.equal(a.run("setSinglePointChoice('onderzoek',1)"),true);assert.equal(a.run("setSinglePointChoice('ontwerp',5.5)"),true);assert.equal(a.run('isAssessmentComplete(assessment)'),true);
  for(const n of [-1,0.9,10.1,5.55])assert.equal(a.run(`setSinglePointChoice('onderzoek',${n})`),false);
  assert.equal(a.run("setSinglePointChoice('onderzoek',undefined)"),true);assert.equal(a.run("Object.hasOwn(assessment.choices,'onderzoek')"),false);assert.equal(a.run('state.gradingLocked'),true);a.run('sharedLinkMode=true');assert.equal(a.run("setSinglePointChoice('onderzoek',6)"),false);
});

test('reference, improvement and strength strings are escaped; readonly cards have no editable controls',()=>{
  const a=setup();a.run("state.criteria[0].description='<img src=x onerror=alert(1)>';assessment.feedback={onderzoek:{improvements:'</textarea><script>bad</script>',strengths:'<b>sterk</b>'}}");
  const editable=a.run('singlePointAssessmentCard(state.criteria[0],assessment)');assert.ok(editable.includes('&lt;img'));assert.ok(editable.includes('&lt;/textarea&gt;&lt;script&gt;bad&lt;/script&gt;'));assert.ok(editable.includes('&lt;b&gt;sterk&lt;/b&gt;'));assert.equal(editable.includes('<script>'),false);
  const shared=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');assert.equal(/<(input|textarea|button)\b/.test(shared),false);assert.ok(shared.includes('sp-fixed-range'));assert.ok(shared.includes('&lt;b&gt;sterk&lt;/b&gt;'));
});

test('invalid models are rejected atomically; classic scoring remains unchanged',()=>{
  const a=setup(),before=a.run('JSON.stringify({state,assessmentBook})');
  for(const change of [r=>r.criteria[0].description='x'.repeat(1001),r=>r.criteria[0].weight=0,r=>r.grading={mode:'nterm',n:1},r=>r.grading={mode:'linear'}]){const r=singlePoint();change(r);assert.throws(()=>a.run(`importRubricOnly(${JSON.stringify(r)})`));assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);}
  const b=app();b.run("state=defaultState();state.title='Klassiek';state.criteria[0].title='Criterium';assessment=blankAssessment();assessment.choices[state.criteria[0].id]=1");assert.equal(b.run('validChoice(0)'),true);assert.equal(b.run('validChoice(1.5)'),false);assert.equal(b.run('gradeFor(assessmentScore(),maxPoints())'),5.5);
});

test('earlier pupil links with grades from 1 show the centered new scale and connector',()=>{
 const a=app();const rubric={...singlePoint(),version:6};
 a.run(`state=normalizeState(${JSON.stringify(rubric)});assessment=blankAssessment();assessment.choices={onderzoek:5.5,ontwerp:8};`);
 const html=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');
 assert.ok(html.includes('data-sp-min="1"'));assert.ok(!html.includes('sp-legacy-scale'));
 assert.ok(html.includes('op een schaal van 1 tot 10'));assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6.3);
 a.run('assessment.choices.onderzoek=0');
 const old=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');assert.ok(old.includes('data-sp-min="0"'));assert.equal(a.run('assessment.choices.onderzoek'),0);
});

test('learner cards hide the separate criterion number while keeping the fixed slider and teacher number',()=>{
 const a=setup();a.run('assessment.choices={onderzoek:6.7,ontwerp:8}');
 const pupil=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');
 const teacher=a.run('singlePointAssessmentCard(state.criteria[0],assessment,false)');
 assert.ok(!pupil.includes('class="sp-score-value"'));assert.ok(pupil.includes('sp-fixed-range'));
 assert.ok(teacher.includes('class="sp-score-value"'));assert.ok(teacher.includes('6,7'));
});

test('learner scale uses qualitative labels while assessment scale retains numeric labels',()=>{
 const a=setup();const pupil=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');const teacher=a.run('singlePointAssessmentCard(state.criteria[0],assessment,false)');
 for(const label of ['Onvoldoende','Voldoende','Uitstekend'])assert.ok(pupil.includes(`<span>${label}</span>`));
 assert.ok(teacher.includes('<span>1</span><span>5,5</span><span>10</span>'));
});
