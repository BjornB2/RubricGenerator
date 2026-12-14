const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {jsPDF}=require('../vendor/jspdf.umd.min.js');
require('../vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
const source=fs.readFileSync(path.join(__dirname,'../single-point-pdf.js'),'utf8');
function build(criteria,assessment=null,title='Single-point onderzoek') {
  const context=vm.createContext({window:{jspdf:{jsPDF}},state:{title},subjectTerms:()=>({singular:'leerling'})});
  vm.runInContext(source,context);context.criteria=criteria;context.assessment=assessment;
  return vm.runInContext('buildSinglePointPdf(criteria,assessment)',context);
}
const criteria=[{id:'one',title:'Onderzoek',description:'Onderbouwt keuzes met onderzoeksresultaten.',weight:2},{id:'two',title:'Presentatie',description:'Presenteert de resultaten helder.',weight:1}];
test('blank single-point PDF includes expectations, weight, 5.5 markers and blank feedback',()=>{
  const pdf=build(criteria),output=pdf.output();
  assert.ok(output.startsWith('%PDF-'));assert.equal(pdf.lastAutoTable.columns.length,4);
  assert.ok(output.includes(String.raw`(Verwachting \(5,5\)) Tj`));assert.ok(output.includes('(Gewicht: 2x) Tj'));assert.ok(output.includes('(5,5) Tj'));assert.ok(output.includes('(Cijfer: ______) Tj'));
  assert.ok(!output.includes('BEHAALDE PUNTEN'));assert.ok(!output.includes('Totaalscore'));assert.ok(!output.includes('N-term'));
});
test('completed PDF displays weighted direct grade, individual decimal grades and feedback',()=>{
  const pdf=build(criteria,{student:'Voorbeeld Leerling',teacher:'AB',choices:{one:7.3,two:5.5},feedback:{one:'Sterke onderbouwing',two:'Werk aan de structuur'},comment:'Duidelijke ontwikkeling'}),output=pdf.output();
  assert.ok(output.includes('(6,7) Tj'));assert.ok(output.includes('(Cijfer: 7,3) Tj'));assert.ok(output.includes('(Cijfer: 5,5) Tj'));assert.ok(output.includes('(Sterke onderbouwing) Tj'));assert.ok(output.includes('(Werk aan de structuur) Tj'));assert.ok(output.includes('Voorbeeld Leerling'));assert.equal(pdf.lastAutoTable.columns.length,4);
});
test('zero is a valid direct grade while missing grades leave final grade blank',()=>{
  const zero=build(criteria,{choices:{one:0,two:0},feedback:{}});assert.ok(zero.output().includes('(0,0) Tj'));assert.ok(zero.output().includes('(Cijfer: 0,0) Tj'));
  const incomplete=build(criteria,{choices:{one:8},feedback:{}}),output=incomplete.output();assert.ok(output.includes('(Nog niet beoordeeld) Tj'));assert.ok(output.includes('(Cijfer: 8,0) Tj'));assert.ok(!output.includes('(8,0) Tj'));assert.equal(incomplete.lastAutoTable.columns.length,3);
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
