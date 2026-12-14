const test = require('node:test');
const assert = require('node:assert/strict');
const {app} = require('./helpers.cjs');

const singlePoint = () => ({
  version:6,rubricType:'single-point',rounding:'decimal',grading:{mode:'direct'},
  title:'Ontwerpportfolio',subjectType:'student',levelNames:[],
  criteria:[
    {id:'onderzoek',title:'Onderzoek',description:'Onderbouw ontwerpkeuzes met relevant onderzoek.',weight:2,levels:[]},
    {id:'ontwerp',title:'Ontwerp',description:'Werk het ontwerp uit tot een maakbaar voorstel.',weight:1,levels:[]}
  ]
});
function setup() {
  const a=app();
  a.run(`importRubricOnly(${JSON.stringify(singlePoint())});assessment.student='Voorbeeld';`);
  return a;
}
function plain(a,code) {return JSON.parse(a.run(`JSON.stringify(${code})`));}

test('single-point import preserves descriptions and does not change the default classic rubric',()=>{
  const a=app();
  assert.equal(a.run('defaultState().rubricType'),'levels');
  assert.equal(a.run('defaultState().levelNames.length'),3);
  a.run(`importRubricOnly(${JSON.stringify(singlePoint())})`);
  assert.equal(a.run('state.version'),6);
  assert.equal(a.run('state.rubricType'),'single-point');
  assert.equal(a.run('state.criteria[0].description'),singlePoint().criteria[0].description);
  assert.equal(a.run('state.levelNames.length'),0);
  assert.equal(a.run('state.criteria[0].weight'),2);
});

test('ungraded single-point rows stay incomplete after rendering and 5.5 needs explicit assignment',()=>{
  const a=setup();
  a.run('renderFill();renderFill()');
  assert.deepEqual(plain(a,'assessment.choices'),{});
  assert.equal(a.run('isAssessmentComplete(assessment)'),false);
  assert.equal(a.run('gradeListData().rows[0].grade'),null);
  a.run('assessment.choices.onderzoek=5.5;saveAssessmentBook();renderFill()');
  assert.equal(a.run('assessment.choices.onderzoek'),5.5);
  assert.equal(a.run('isAssessmentComplete(assessment)'),false);
});

test('single-point accepts zero and decimals, excludes missing grades and uses criterion weights',()=>{
  const a=setup();
  for(const grade of [0,0.1,5.5,9.9,10]) assert.equal(a.run(`validChoice(${grade})`),true);
  for(const value of ['null','undefined','NaN','-0.1','10.1','"5.5"']) assert.equal(a.run(`validChoice(${value})`),false);
  a.run('assessment.choices={onderzoek:0,ontwerp:9};saveAssessmentBook()');
  assert.equal(a.run('isAssessmentComplete(assessment)'),true);
  assert.equal(a.run('maxPoints()'),30);
  assert.equal(a.run('assessmentScore()'),9);
  assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),3);
  a.run('assessment.choices={onderzoek:5.5,ontwerp:8};saveAssessmentBook()');
  assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),6.3);
  a.run('assessment.choices={onderzoek:0,ontwerp:0};saveAssessmentBook()');
  assert.equal(a.run('gradeListData().rows[0].grade'),0);
});

test('single-point full-class round trip preserves grade zero, decimals and per-criterion feedback',()=>{
  const a=setup();
  a.run(`assessment.choices={onderzoek:0,ontwerp:7.3};assessment.feedback={onderzoek:'Bronnen ontbreken.',ontwerp:'Sterke tekening. <script>tekst</script>'};saveAssessmentBook()`);
  const payload=plain(a,'assessmentExportData()');
  assert.equal(payload.assessments[0].grade,2.4);
  assert.deepEqual(payload.assessments[0].feedback,{onderzoek:'Bronnen ontbreken.',ontwerp:'Sterke tekening. <script>tekst</script>'});
  const b=app();b.run(`restoreAssessmentExport(${JSON.stringify(payload)})`);
  assert.equal(b.run('state.rubricType'),'single-point');
  assert.deepEqual(plain(b,'assessment.choices'),{onderzoek:0,ontwerp:7.3});
  assert.deepEqual(plain(b,'assessment.feedback'),payload.assessments[0].feedback);
  assert.equal(b.run('gradeListData().rows[0].grade'),2.4);
});

test('feedback-only work survives class export without marking a criterion assessed',()=>{
  const a=setup();
  a.run("assessment.student='';assessment.feedback={onderzoek:'Werk je bronnen verder uit.'};saveAssessmentBook()");
  const payload=plain(a,'assessmentExportData()');
  assert.equal(payload.assessments.length,1);
  assert.equal(payload.assessments[0].grade,null);
  assert.equal(payload.assessments[0].feedback.onderzoek,'Werk je bronnen verder uit.');
});

test('single-point share snapshot includes only the selected learner and retains feedback and original grade',async()=>{
  const a=setup();
  a.run("assessment.student='Sanne';assessment.choices={onderzoek:0,ontwerp:6};assessment.feedback={onderzoek:'Vermeld de bron.'};const other=blankAssessment();other.student='Andere leerling';assessmentBook.assessments.push(other);saveAssessmentBook()");
  const url=await a.run('createShareUrl(assessment)');
  const encoded=url.split('#rubric=v1.')[1];
  const payload=JSON.parse(await a.run(`gzipDecode(${JSON.stringify(encoded)})`));
  assert.equal(payload.r.rubricType,'single-point');
  assert.equal(payload.a.student,'Sanne');
  assert.equal(payload.a.choices.onderzoek,0);
  assert.equal(payload.a.feedback.onderzoek,'Vermeld de bron.');
  assert.equal(JSON.stringify(payload).includes('Andere leerling'),false);
  a.run("assessment.choices.ontwerp=10;assessment.feedback.onderzoek='Gewijzigd'");
  assert.equal(payload.a.choices.ontwerp,6);
  assert.equal(payload.a.feedback.onderzoek,'Vermeld de bron.');
  const b=app();b.context.location.hash='#rubric=v1.'+encoded;
  await b.run('loadSharedLink()');
  assert.equal(b.run('state.rubricType'),'single-point');
  assert.equal(b.run('assessment.choices.onderzoek'),0);
  assert.equal(b.run('assessment.feedback.onderzoek'),'Vermeld de bron.');
  assert.equal(b.node('#sharedGrade').textContent,'2,0');
});

test('classic rubric still rejects fractional choices and keeps its existing grade formula',()=>{
  const a=app();
  a.run("state=defaultState();state.title='Klassiek';state.criteria[0].title='Criterium';assessment=blankAssessment();assessment.choices[state.criteria[0].id]=1");
  assert.equal(a.run('validChoice(0)'),true);
  assert.equal(a.run('validChoice(1.5)'),false);
  assert.equal(a.run('validChoice(3)'),false);
  assert.equal(a.run('gradeFor(assessmentScore(),maxPoints())'),5.5);
});

test('invalid single-point import leaves current rubric and learners intact',()=>{
  const a=setup();const before=a.run('JSON.stringify({state,assessmentBook})');
  for(const change of [r=>r.criteria[0].description='x'.repeat(1001),r=>r.criteria[0].weight=0,r=>r.criteria[0].weight=4,r=>r.grading={mode:'linear'}]){
    const invalid=singlePoint();change(invalid);
    assert.throws(()=>a.run(`importRubricOnly(${JSON.stringify(invalid)})`));
    assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);
  }
});

test('single-point copy without assessments preserves the rubric type and descriptions',()=>{
  const a=setup();a.run('assessment.choices={onderzoek:5.5};saveAssessmentBook();copyRubricWithoutAssessments()');
  assert.equal(a.run('state.rubricType'),'single-point');
  assert.equal(a.run('state.version'),6);
  assert.equal(a.run('state.levelNames.length'),0);
  assert.equal(a.run('state.grading.mode'),'direct');
  assert.equal(a.run('state.criteria[0].description'),singlePoint().criteria[0].description);
  assert.equal(a.run('state.criteria[0].weight'),2);
  assert.equal(a.run('state.gradingLocked'),false);
  assert.deepEqual(plain(a,'assessment.choices'),{});
  assert.equal(a.run('assessment.student'),'');
});

async function changeType(a,value,confirm=true) {
  a.context.window.confirm=()=>confirm;
  const pending=a.node('#levelCount').listeners.change({target:{value}});
  const modalAction=a.node(confirm?'#confirmRubricTypeChange':'#cancelRubricTypeChange').listeners.click;
  if (modalAction) modalAction();
  await pending;
}

test('type selector converts the middle classic description and restores classic controls',async()=>{
  const a=app();a.run("state=defaultState();state.title='Wisselen';state.criteria[0].title='Onderzoek';state.criteria[0].weight=3;state.criteria[0].levels=['Laag','Verwacht niveau','Hoog'];renderEditor()");
  await changeType(a,'single-point');
  assert.equal(a.run('state.rubricType'),'single-point');
  assert.equal(a.run('state.criteria[0].description'),'Verwacht niveau');
  assert.equal(a.run('state.criteria[0].weight'),3);
  assert.equal(a.node('#advancedSettings').hidden,true);
  await changeType(a,'4');
  assert.equal(a.run('state.rubricType'),'levels');
  assert.equal(a.run('state.version'),5);
  assert.deepEqual(plain(a,'state.criteria[0].levels'),['','','Verwacht niveau','']);
  assert.equal(a.run('state.grading.mode'),'nterm');
  assert.equal(a.node('#advancedSettings').hidden,false);
  assert.doesNotThrow(()=>a.run('validateRubric(state)'));
});

test('cancelling type conversion leaves the entire rubric and learners intact',async()=>{
  const a=setup(),before=a.run('JSON.stringify({state,assessmentBook})');
  await changeType(a,'3',false);
  assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);
});

test('converting a long single-point description preserves the complete valid single-point rubric',async()=>{
  const a=setup();a.run("state.criteria[0].description='Lang '.repeat(140)");
  const before=a.run('JSON.stringify({state,assessmentBook})');
  await a.node('#levelCount').listeners.change({target:{value:'3'}});
  assert.equal(a.run('JSON.stringify({state,assessmentBook})'),before);
  assert.equal(a.run('state.rubricType'),'single-point');
  assert.doesNotThrow(()=>a.run('validateRubric(state)'));
});

test('explicit grade assignment accepts zero and baseline, rejects invalid grades and can ungrade',()=>{
  const a=setup();
  assert.equal(a.run("setSinglePointChoice('onderzoek',0)"),true);
  assert.equal(a.run('assessment.choices.onderzoek'),0);
  assert.equal(a.run('state.gradingLocked'),true);
  assert.equal(a.run("setSinglePointChoice('ontwerp',5.5)"),true);
  assert.equal(a.run('isAssessmentComplete(assessment)'),true);
  for(const grade of [-1,10.1,5.55]) assert.equal(a.run(`setSinglePointChoice('onderzoek',${grade})`),false);
  assert.equal(a.run('assessment.choices.onderzoek'),0);
  assert.equal(a.run("setSinglePointChoice('missing',6)"),false);
  assert.equal(a.run("setSinglePointChoice('onderzoek',undefined)"),true);
  assert.equal(a.run("Object.hasOwn(assessment.choices,'onderzoek')"),false);
  assert.equal(a.run('isAssessmentComplete(assessment)'),false);
  assert.equal(a.run('state.gradingLocked'),true);
  a.run('sharedLinkMode=true');
  assert.equal(a.run("setSinglePointChoice('onderzoek',6)"),false);
});

test('single-point schema rejects N-term and sub-decimal grades do not become valid choices',()=>{
  const a=setup(),r=singlePoint();r.grading={mode:'nterm',n:1};
  assert.throws(()=>a.run(`validateRubric(${JSON.stringify(r)})`));
  assert.equal(a.run('validChoice(5.55)'),false);
  assert.equal(a.run('validChoice(0.01)'),false);
  assert.equal(a.run('validChoice(5.500000000000001)'),true);
});

test('single-point cards escape reference and feedback and shared cards contain no editable controls',()=>{
  const a=setup();a.run("state.criteria[0].description='<img src=x onerror=alert(1)>';assessment.feedback={onderzoek:'</textarea><script>alert(1)</script>'}");
  const editable=a.run('singlePointAssessmentCard(state.criteria[0],assessment)');
  assert.ok(editable.includes('&lt;img'));
  assert.ok(editable.includes('&lt;/textarea&gt;&lt;script&gt;'));
  assert.equal(editable.includes('<script>'),false);
  assert.ok(editable.includes('data-sp-baseline'));
  assert.ok(editable.includes('Nog niet beoordeeld'));
  assert.deepEqual(plain(a,'assessment.choices'),{});
  const shared=a.run('singlePointAssessmentCard(state.criteria[0],assessment,true)');
  assert.equal(/<(input|textarea|button)\b/.test(shared),false);
  assert.ok(shared.includes('sp-fixed-range'));
  assert.ok(shared.includes('Nog niet beoordeeld'));
  assert.ok(shared.includes('&lt;/textarea&gt;&lt;script&gt;'));
});

 test('feedback without a grade protects the rubric type and preserves the criterion set',async()=>{
 const a=setup();a.run("assessment.feedback={onderzoek:'Vermeld je bronnen.'};saveAssessmentBook()");assert.equal(a.run('state.gradingLocked'),true);await a.node('#levelCount').listeners.change({target:{value:'3'}});assert.equal(a.run('state.rubricType'),'single-point');assert.equal(a.run('assessment.feedback.onderzoek'),'Vermeld je bronnen.');assert.equal(a.run('isAssessmentComplete(assessment)'),false);
});
