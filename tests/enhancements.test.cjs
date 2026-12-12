const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {app} = require('./helpers.cjs');

function enhancedApp() {
  const a = app(), ids = new Map();
  function decorate(n) {
    if (n.enhancementMock) return n;
    n.enhancementMock = true;
    n.events = Object.fromEntries(Object.entries(n.listeners || {}).map(([type,fn])=>[type,[{fn,capture:false}]]));
    n.addEventListener = function(type,fn,options) { (this.events[type] ||= []).push({fn,capture:!!options?.capture}); };
    n.append = n.prepend = n.before = n.after = n.insertBefore = function() {};
    n.querySelector = selector => get('mock ' + selector);
    n.closest = () => get('mock closest');
    const classes = new Set();
    n.classList = {add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c),toggle(c,force){if(force) classes.add(c); else classes.delete(c);}};
    n.dispatch = function(type,extra={}) {
      let stopped = false;
      const event = {target:this,stopImmediatePropagation(){stopped=true;},preventDefault(){},...extra};
      const listeners = [...(this.events[type] || [])].sort((x,y)=>Number(y.capture)-Number(x.capture));
      for (const listener of listeners) { listener.fn(event); if(stopped) break; }
    };
    return n;
  }
  function get(selector) { return decorate(ids.get(selector.replace(/^#/,'')) || a.node(selector)); }
  a.context.document.querySelector = get;
  a.context.document.getElementById = id => get('#'+id);
  let count = 0;
  a.context.document.createElement = () => {
    const n = get('created '+(++count));
    Object.defineProperty(n,'id',{set(value){this._id=value;ids.set(value,this);},get(){return this._id;}});
    return n;
  };
  decorate(a.context.document.body);
  a.context.window.matchMedia = () => ({matches:true,addEventListener(){}});
  a.context.MutationObserver = class {observe(){}};
  // Retain actual save/cancel handlers; replace rendering with its relevant DOM contract.
  a.run(`renderFill = function(){ $('#studentName').value=assessment.student || ''; $('#studentEditMode').hidden=!studentRenameMode; $('#studentSelectMode').hidden=studentRenameMode; saveAssessmentBook(); };
    renderClassOverview = function(){globalThis.resultsRenders=(globalThis.resultsRenders||0)+1;};`);
  // Enhance the pre-existing nodes before new event listeners are registered.
  ['studentName','saveStudentNameButton','cancelStudentNameButton','editStudentNameButton'].forEach(id=>get('#'+id));
  vm.runInContext(fs.readFileSync(require.resolve('../enhancements.js'),'utf8'),a.context);
  return {...a,get};
}

test('first name autosaves but later pencil edits can be cancelled after returning', () => {
  const a=enhancedApp();
  a.run('studentRenameMode=false;renderFill()');
  a.get('#studentName').value='Sanne'; a.get('#studentName').dispatch('input');
  assert.equal(a.run('assessment.student'),'Sanne');
  // openFill resets rename mode when returning from another view.
  a.run('studentRenameMode=false;renderFill()');
  a.get('#editStudentNameButton').dispatch('click');
  a.get('#studentName').value='Sara'; a.get('#studentName').dispatch('input');
  a.get('#cancelStudentNameButton').dispatch('click');
  assert.equal(a.run('assessment.student'),'Sanne');
  assert.equal(a.get('#studentName').value,'Sanne');
});

test('regular rename draft survives a criterion re-render and remains cancellable', () => {
  const a=enhancedApp(); a.run("assessment.student='Sanne';studentRenameMode=false;renderFill()");
  a.get('#editStudentNameButton').dispatch('click');
  a.get('#studentName').value='Sara'; a.get('#studentName').dispatch('input');
  a.run('renderFill()');
  assert.equal(a.get('#studentName').value,'Sara');
  assert.equal(a.run('assessment.student'),'Sanne');
  a.get('#cancelStudentNameButton').dispatch('click');
  assert.equal(a.get('#studentName').value,'Sanne');
});

test('regular rename draft can be saved after a criterion re-render', () => {
  const a=enhancedApp(); a.run("assessment.student='Sanne';studentRenameMode=false;renderFill()");
  a.get('#editStudentNameButton').dispatch('click');
  a.get('#studentName').value='Sara'; a.run('renderFill()');
  a.get('#saveStudentNameButton').dispatch('click');
  assert.equal(a.run('assessment.student'),'Sara');
});

test('undo from Results refreshes Results without changing active view', () => {
  const a=enhancedApp();
  a.run("assessment.student='Sanne'; const other=blankAssessment();other.student='Sara';assessmentBook.assessments.push(other);removeStudentAssessment(assessment.id)");
  assert.equal(a.run('assessmentBook.assessments.length'),1);
  a.get('#classOverviewScreen').classList.add('active');
  a.get('#undoRemoveLearner').dispatch('click');
  assert.equal(a.run('assessmentBook.assessments.length'),2);
  assert.equal(a.run('resultsRenders'),1);
  assert.equal(a.get('#classOverviewScreen').classList.contains('active'),true);
});

test('undo from editor does not navigate or render Results', () => {
  const a=enhancedApp();
  a.run("const other=blankAssessment();other.student='Sara';assessmentBook.assessments.push(other);removeStudentAssessment(assessment.id)");
  a.get('#undoRemoveLearner').dispatch('click');
  assert.equal(a.run('assessmentBook.assessments.length'),2);
  assert.equal(a.run('typeof resultsRenders'),'undefined');
});

test('first-name autosave survives criterion rendering and explicit confirmation', () => {
  const a=enhancedApp(); a.run('studentRenameMode=false;renderFill()');
  a.get('#studentName').value='Sanne'; a.get('#studentName').dispatch('input');
  a.run('renderFill()');
  assert.equal(a.get('#studentName').value,'Sanne');
  a.get('#saveStudentNameButton').dispatch('click');
  a.get('#editStudentNameButton').dispatch('click');
  a.get('#studentName').value='Sara'; a.get('#studentName').dispatch('input');
  a.get('#studentName').dispatch('keydown',{key:'Escape'});
  assert.equal(a.run('assessment.student'),'Sanne');
  assert.equal(a.get('#studentName').value,'Sanne');
});
