const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {jsPDF}=require('../vendor/jspdf.umd.min.js');
require('../vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
const source=fs.readFileSync(path.join(__dirname,'../single-point-pdf.js'),'utf8');
function build(criteria,assessment=null,title='Single-point onderzoek',version=6) {
  function TrackedPDF(options) {
    const pdf=new jsPDF(options);pdf.testDrawing={lines:[],circles:[],fills:[]};
    for(const [method,key] of [['line','lines'],['circle','circles'],['setFillColor','fills']]) {const original=pdf[method];pdf[method]=function(...args){this.testDrawing[key].push(args);return original.apply(this,args);};}
    return pdf;
  }
  const context=vm.createContext({window:{jspdf:{jsPDF:TrackedPDF}},state:{title,version},subjectTerms:()=>({singular:'leerling'})});
  vm.runInContext(source,context);context.criteria=criteria;context.assessment=assessment;
  return vm.runInContext('buildSinglePointPdf(criteria,assessment)',context);
}
const criteria=[{id:'one',title:'Onderzoek',description:'Onderbouwt keuzes met onderzoeksresultaten.',weight:2},{id:'two',title:'Presentatie',description:'Presenteert de resultaten helder.',weight:1}];
test('blank single-point PDF includes expectations, weight, 5.5 markers and blank feedback',()=>{
  const pdf=build(criteria),output=pdf.output();
  assert.ok(output.startsWith('%PDF-'));assert.equal(pdf.lastAutoTable.columns.length,3);
  assert.ok(output.includes('(Dit laat je zien voor een voldoende) Tj'));assert.ok(output.includes('(Weegfactor 2×) Tj'));for(const label of ['Onvoldoende','Voldoende','Uitstekend'])assert.ok(output.includes(`(${label}) Tj`));assert.ok(output.includes('(Beoordeling) Tj'));
  assert.ok(!output.includes('BEHAALDE PUNTEN'));assert.ok(!output.includes('Totaalscore'));assert.ok(!output.includes('N-term'));
});
test('completed PDF displays weighted direct grade, individual decimal grades and feedback',()=>{
  const pdf=build(criteria,{student:'Voorbeeld Leerling',teacher:'AB',choices:{one:7.3,two:5.5},feedback:{one:'Sterke onderbouwing',two:'Werk aan de structuur'},comment:'Duidelijke ontwikkeling'}),output=pdf.output();
  assert.ok(output.includes('(6,7) Tj'));assert.ok(!output.includes('(Cijfer: 7,3) Tj'));assert.ok(!output.includes('(Cijfer: 5,5) Tj'));assert.ok(output.includes('(Sterke onderbouwing) Tj'));assert.ok(output.includes('(Werk aan de structuur) Tj'));assert.ok(output.includes('Voorbeeld Leerling'));assert.equal(pdf.lastAutoTable.columns.length,3);
});
test('zero is a valid direct grade while missing grades leave final grade blank',()=>{
  const zero=build(criteria,{choices:{one:0,two:0},feedback:{}});assert.ok(zero.output().includes('(0,0) Tj'));assert.ok(!zero.output().includes('(Cijfer: 0,0) Tj'));
  const incomplete=build(criteria,{choices:{one:8},feedback:{}}),output=incomplete.output();assert.ok(output.includes('(Nog niet beoordeeld) Tj'));assert.ok(!output.includes('(Cijfer: 8,0) Tj'));assert.ok(!output.includes('(8,0) Tj'));assert.equal(incomplete.lastAutoTable.columns.length,3);
});
test('long descriptions and feedback paginate with repeated headers and all content retained',()=>{
  const many=Array.from({length:16},(_,i)=>({id:`c${i}`,title:`Criterium ${i+1}`,description:('Een concreet beschreven verwachting. ').repeat(26),weight:1}));
  const assessment={student:'Voorbeeld',teacher:'AB',choices:Object.fromEntries(many.map(c=>[c.id,6])),feedback:Object.fromEntries(many.map((c,i)=>[c.id,('Persoonlijke feedback met ontwikkeladvies. ').repeat(22)+` EINDTEKST${i}`]))};
  const pdf=build(many,assessment),output=pdf.output();assert.ok(pdf.getNumberOfPages()>2);assert.ok(output.includes('EINDTEKST15'));assert.ok(output.split('(SINGLE-POINT RUBRIC) Tj').length-1>=pdf.getNumberOfPages());assert.ok(output.includes(`(${pdf.getNumberOfPages()} / ${pdf.getNumberOfPages()}) Tj`));
});

test('weighted means round using the app decimal rule instead of toFixed binary ties',()=>{
  const equal=criteria.map(item=>({...item,weight:1}));
  const pdf=build(equal,{choices:{one:2.5,two:2.6},feedback:{}});
  assert.ok(pdf.output().includes('(2,6) Tj'));
});

test('version 7 uses a 1–10 scale with 5.5 exactly under the central criterion',()=>{
 const one=[criteria[0]];
 const middle=build(one,{choices:{one:5.5},feedback:{one:{improvements:'Onderbouw preciezer',strengths:'Sterk onderzoek'}}},'Nieuwe rubric',7);
 const output=middle.output();assert.ok(output.includes('(Onderbouw preciezer) Tj'));assert.ok(output.includes('(Sterk onderzoek) Tj'));assert.ok(output.includes('(Verbeterpunten) Tj'));assert.ok(output.includes('(Sterke punten) Tj'));
 assert.equal(middle.testDrawing.circles.length,1);assert.ok(Math.abs(middle.testDrawing.circles[0][0]-148.5)<.001);
 assert.ok(middle.testDrawing.lines.some(line=>Math.abs(line[0]-148.5)<.001&&Math.abs(line[2]-148.5)<.001&&line[3]>line[1]));
 const low=build(one,{choices:{one:1}},'Nieuwe rubric',7),high=build(one,{choices:{one:10}},'Nieuwe rubric',7);
 assert.ok(Math.abs(low.testDrawing.circles[0][0]-22)<.001);assert.ok(Math.abs(high.testDrawing.circles[0][0]-275)<.001);
 const invalid=build(one,{choices:{one:0}},'Nieuwe rubric',7);assert.equal(invalid.testDrawing.circles.length,0);assert.ok(invalid.output().includes('(Nog niet beoordeeld) Tj'));
 assert.ok(!output.includes('gewogen gemiddelde'));assert.ok(!output.includes('N-term'));
});
test('legacy strings and object notes retain their neutral previous-feedback meaning',()=>{
 const old=build([criteria[0]],{choices:{one:0},feedback:{one:'Behoud eerdere feedback'}},'Oud',6);
 assert.ok(old.output().includes(String.raw`(Feedback \(eerdere versie\)) Tj`));assert.ok(old.output().includes('(Behoud eerdere feedback) Tj'));assert.ok(!old.output().includes('(Cijfer: 0,0) Tj'));
 const migrated=build([criteria[0]],{choices:{one:6},feedback:{one:{improvements:'Actueel advies',strengths:'Sterk resultaat',note:'Bestaande notitie'}}},'Nieuw',7);
 for(const text of ['Actueel advies','Sterk resultaat','Bestaande notitie']) assert.ok(migrated.output().includes(text));
});
test('version 7 long feedback on both sides paginates without losing final text',()=>{
 const many=Array.from({length:12},(_,i)=>({...criteria[0],id:`new${i}`,description:('Een heldere verwachting met concrete kwaliteit. ').repeat(21)}));
 const assessment={choices:Object.fromEntries(many.map(c=>[c.id,7])),feedback:Object.fromEntries(many.map((c,i)=>[c.id,{improvements:('Werk aan concrete vervolgstappen. ').repeat(25)+` LINKSEINDE${i}`,strengths:('Behoud deze sterke onderbouwing. ').repeat(25)+` RECHTSEINDE${i}`}]))};
 const pdf=build(many,assessment,'Nieuwe lange rubric',7),output=pdf.output();assert.ok(pdf.getNumberOfPages()>2);assert.ok(output.includes('LINKSEINDE11'));assert.ok(output.includes('RECHTSEINDE11'));assert.equal(output.split('(SINGLE-POINT RUBRIC) Tj').length-1,pdf.getNumberOfPages());
});

test('learner-style criterion header and top-aligned 1:1.4:1 reference layout use a solid orange thumb',()=>{
 const pdf=build([criteria[0]],{choices:{one:7.3},feedback:{one:{improvements:'',strengths:''}}},'Leerlingweergave',7);
 const table=pdf.lastAutoTable,header=table.body[0],main=table.body[1],slider=table.body[2];
 assert.equal(header.cells[0].colSpan,3);assert.ok(header.cells[0].text.includes('Onderzoek'));
 assert.ok(!main.cells[1].text.includes('Onderzoek'));assert.ok(!main.cells[1].text.some(text=>text.includes('Weegfactor')));
 assert.equal(main.cells[1].styles.valign,'top');assert.equal(main.cells[1].styles.halign,'center');
 assert.ok(Math.abs(main.cells[1].width/main.cells[0].width-1.4)<.001);assert.ok(Math.abs(main.cells[0].width-main.cells[2].width)<.001);
 assert.equal(slider.cells[0].colSpan,3);assert.equal(pdf.testDrawing.circles[0].at(-1),'F');
 const output=pdf.output();assert.ok(output.includes('(Weegfactor 2×) Tj'));assert.ok(!output.includes('Geen feedback'));
 assert.ok(pdf.testDrawing.fills.some(rgb=>rgb.join(',')==='210,218,221'));assert.ok(pdf.testDrawing.fills.some(rgb=>rgb.join(',')==='235,113,70'));
});
