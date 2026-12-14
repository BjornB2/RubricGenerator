const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./helpers.cjs');
const fs=require('node:fs');
const rubric={version:5,title:'N-termproef',rubricType:'levels',rounding:'decimal',grading:{mode:'nterm',n:1},levelNames:['0 punten','1 punt','2 punten'],criteria:[{id:'one',title:'Onderzoek',levels:['Ontbreekt','Onderbouwd','Afgewogen'],weight:2},{id:'two',title:'Uitwerking',levels:['Ontbreekt','Volledig','Nauwkeurig'],weight:1}]};
test('new rubric defaults to editable N-term 1.0 without a separate norm selector',()=>{
 const a=app();a.run('state=defaultState();renderGradingSettings()');assert.equal(a.run('state.grading.mode'),'nterm');assert.equal(a.run('state.grading.n'),1);assert.equal(a.node('#ntermField').hidden,false);
 const html=fs.readFileSync('index.html','utf8');assert(!html.includes('id="gradingMode"'));assert(!html.includes('id="gradingDetails"'));
 assert.match(html,/hoger cijfer bij hetzelfde aantal punten/);
});
test('N-term uses official main and boundary relationships at low, middle and high scores',()=>{
 const a=app();a.run(`state=normalizeState(${JSON.stringify(rubric)})`);
 const cases=[[0,0,1],[0,.1,1.5],[0,.5,4.5],[0,.9,8.2],[0,1,10],[.5,.1,1.5],[.5,.5,5],[.5,.95,9.1],[1,.1,1.9],[1,.5,5.5],[1,.9,9.1],[1.5,.05,1.9],[1.5,.5,6],[1.5,.95,9.8],[2,.1,2.8],[2,.5,6.5],[2,.9,9.6],[2,1,10]];
 for(const [n,r,expected] of cases){a.run(`state.grading.n=${n}`);assert.equal(a.run(`gradeFor(${r*1000},1000)`),expected,`N=${n}, score=${r}`);}
 a.run('state.rounding="half";state.grading.n=2');assert.equal(a.run('gradeFor(1,10)'),3);
});
test('all supported N-terms stay monotonic, bounded and anchored at 1 and 10',()=>{
 const a=app();assert.equal(a.run(`(()=>{state=defaultState();for(let i=0;i<=20;i++){state.grading.n=i/10;let previous=1;for(let s=0;s<=200;s++){let g=gradeFor(s,200);if(g<previous||g<1||g>10)return false;previous=g;}if(gradeFor(0,200)!==1||gradeFor(200,200)!==10)return false;}return true;})()`),true);
});
test('N-term validation and form reject malformed, empty or unsupported values without changing saved grading',()=>{
 const a=app();a.run(`state=normalizeState(${JSON.stringify(rubric)});renderGradingSettings()`);
 for(const value of ['', '10','-1','1.25','NaN']){a.node('#gradingNterm').listeners.change({target:{value}});assert.equal(a.run('state.grading.n'),1);}
 for(const n of [null,'1',-1,10,1.25])assert.throws(()=>a.run(`validateRubric(${JSON.stringify({...rubric,grading:{mode:'nterm',n}})})`));
 for(const n of [0,.1,1,1.5,2])assert.doesNotThrow(()=>a.run(`validateRubric(${JSON.stringify({...rubric,grading:{mode:'nterm',n}})})`));
});
test('changing N-term after assessment updates trial, totals, persisted export and round trip',()=>{
 const a=app();a.run(`importRubricOnly(${JSON.stringify(rubric)});assessment.student='Voorbeeld';assessment.choices={one:1,two:1};saveAssessmentBook()`);
 a.node('#gradingTrial').value=3;a.node('#gradingNterm').listeners.change({target:{value:'1.5'}});
 assert.equal(a.run('state.gradingLocked'),true);assert.equal(a.run('gradeListData().rows[0].grade'),6);assert.match(a.node('#gradingExampleHelp').textContent,/6,0/);assert.equal(a.node('#gradingTrialGrade').textContent,'6,0');
 const data=a.run('JSON.stringify(assessmentExportData())');const b=app();b.run(`restoreAssessmentExport(${data})`);assert.equal(b.run('state.grading.n'),1.5);assert.equal(b.run('gradeListData().rows[0].grade'),6);
 a.node('#gradingNterm').listeners.change({target:{value:'0'}});assert.equal(a.run('gradeListData().rows[0].grade'),4.5);
});
test('shared N-term assessment remains an immutable snapshot after teacher changes N-term',async()=>{
 const a=app();a.run(`importRubricOnly(${JSON.stringify(rubric)});assessment.student='Voorbeeld';assessment.choices={one:1,two:1};saveAssessmentBook()`);
 const url=await a.run('createShareUrl(assessment)');a.node('#gradingNterm').listeners.change({target:{value:'1.5'}});
 const b=app();b.context.location.hash='#'+url.split('#')[1];await b.run('loadSharedLink()');assert.equal(b.run('state.grading.n'),1);assert.equal(b.run('gradeFor(assessmentScore(),maxPoints())'),5.5);assert.equal(b.saved.size,0);
 const newUrl=await a.run('createShareUrl(assessment)');b.context.location.hash='#'+newUrl.split('#')[1];await b.run('loadSharedLink()');assert.equal(b.run('state.grading.n'),1.5);assert.equal(b.run('gradeFor(assessmentScore(),maxPoints())'),6);
});
test('N-term help opens at the top and closes through its button',()=>{
 const a=app();a.node('#ntermHelpDialog').scrollTop=300;a.node('#ntermHelpButton').listeners.click();assert.equal(a.node('#ntermHelpDialog').open,true);assert.equal(a.node('#ntermHelpDialog').scrollTop,0);a.node('#closeNtermHelp').listeners.click();assert.equal(a.node('#ntermHelpDialog').open,false);
});
