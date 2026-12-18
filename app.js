const STORAGE_KEY = 'rubricbouwer.v1';
const ASSESSMENT_KEY = 'rubricbouwer.assessment.v1';
const ASSESSMENT_BOOK_KEY = 'rubricbouwer.assessments.v2';
const LINK_LENGTH_WARNING_KEY = 'rubricbouwer.linkLengthWarning.v2';
const THEME_KEY = 'rubricbouwer.theme.v1';
const SHARE_SNAPSHOT_KEY = 'rubricbouwer.shareSnapshot.hidden.v1';
const CONVERSION_SAVE_KEY = 'rubricbouwer.conversionNeedsFileSave.v1';

const pointName = points => `${points} ${points === 1 ? 'punt' : 'punten'}`;
const pointNames = count => Array.from({length:count}, (_,i) => pointName(i));

const blankCriterion = (count = 3) => ({ id: crypto.randomUUID(), title: '', levels: Array(count).fill(''), weight: 1, ...(count === 0 ? {description:''} : {}) });
const defaultState = () => ({
  version: 5,
  rubricType: 'levels',
  rounding: 'decimal',
  grading: {mode:'nterm',n:1},
  gradingLocked: false,
  title: '',
  levelNames: pointNames(3),
  criteria: [blankCriterion()]
});

let theme = loadTheme();
let state = loadState();
let assessmentBook = loadAssessmentBook();
let assessment = activeAssessment();
upgradeSinglePointScale();
lockGradingForAssessments(assessmentBook.assessments);
let conversionNeedsSave = false;
try { conversionNeedsSave = localStorage.getItem(CONVERSION_SAVE_KEY) === '1'; } catch {}
function setConversionNeedsSave(value) {
  conversionNeedsSave = value;
  try { localStorage.setItem(CONVERSION_SAVE_KEY,value?'1':''); } catch {}
}
let sharedLinkMode = false;
let sharedLinkLoadId = 0;
let previewAssessment = null;
let pendingAssessmentImport = null;
let pendingImportReturnView = 'editor';
let pendingMagisterImport = null;
let pendingSubjectTypeImport = null;
let helpReturnView = 'editor';
let linkLengthWarningShown = false;
let studentRenameMode = false;
let pendingShareAssessment = null;
let pendingWeightChange = null;
let classOverviewReturnView = 'editor';
let mobileMenuOpener = null;
let saveTimer;
let toastTimer;
const $ = (selector) => document.querySelector(selector);
const list = $('#criteriaList');

const FILE_SAVE_STATUS_KEY = 'rubricbouwer.fileSaveStatus.v1';
let fileSaveStatus = {revision:0,savedRevision:0,origin:'new'};
let fileObservedContent = null;
let fileProjectGeneration = 0;
function fileProjectContent() {
  return JSON.stringify({rubric:state,subjectType:assessmentBook.subjectType,className:assessmentBook.className,teacherName:assessmentBook.teacherName,
    assessments:assessmentBook.assessments.filter(assessmentHasContent).map(({id,rubricTitle,...item})=>JSON.stringify(item)).sort()});
}
function persistFileSaveStatus() {
  if(sharedLinkMode)return;
  try {localStorage.setItem(FILE_SAVE_STATUS_KEY,JSON.stringify(fileSaveStatus));}catch{}
  renderFileSaveStatus();
}
function renderFileSaveStatus() {
  const dirty=fileSaveStatus.revision!==fileSaveStatus.savedRevision;
  const text=dirty?(fileSaveStatus.origin==='new'?'Nog niet als bestand opgeslagen':'Wijzigingen nog niet als bestand opgeslagen'):
    fileSaveStatus.origin==='opened'?'Opgeslagen bestand geopend':fileSaveStatus.origin==='saved'?'Actuele versie als bestand opgeslagen':fileSaveStatus.origin==='download'?'Download gestart':'';
  for(const id of ['fileSaveStatus','fillFileSaveStatus','resultsFileSaveStatus']){
    const el=$('#'+id);el.textContent=text;el.hidden=!text||sharedLinkMode;el.classList.toggle('file-status-dirty',dirty);el.classList.toggle('file-status-download',!dirty&&fileSaveStatus.origin==='download');
  }
}
function initializeFileSaveStatus() {
  try {const saved=JSON.parse(localStorage.getItem(FILE_SAVE_STATUS_KEY));if(saved&&Number.isSafeInteger(saved.revision)&&Number.isSafeInteger(saved.savedRevision)&&['new','opened','saved','download'].includes(saved.origin))fileSaveStatus=saved;
    else if(state.title||state.criteria.some(c=>c.title||c.description||c.levels.some(Boolean))||assessmentBook.assessments.some(assessmentHasContent))fileSaveStatus.revision=1;
  }catch{}
  if(fileSaveStatus.origin==='download')fileSaveStatus.origin='saved';
  fileObservedContent=fileProjectContent();renderFileSaveStatus();
}
function trackFileEdits() {
  if(sharedLinkMode)return;
  const content=fileProjectContent();
  if(fileObservedContent===null){fileObservedContent=content;return;}
  if(content!==fileObservedContent){fileObservedContent=content;fileSaveStatus.revision++;persistFileSaveStatus();}
}
function setFileBaseline(origin) {
  fileProjectGeneration++;fileObservedContent=fileProjectContent();fileSaveStatus={revision:0,savedRevision:0,origin};persistFileSaveStatus();
}
function markFileSaved(revision,origin='saved') {
  trackFileEdits();fileSaveStatus.savedRevision=revision;fileSaveStatus.origin=origin;persistFileSaveStatus();
  if(origin==='download'){
    const generation=fileProjectGeneration;
    setTimeout(()=>{
      if(generation!==fileProjectGeneration||fileSaveStatus.origin!=='download'||fileSaveStatus.savedRevision!==revision)return;
      trackFileEdits();fileSaveStatus.origin='saved';persistFileSaveStatus();
    },2500);
  }
}
function captureFileRevision(target,complete=true) {
  trackFileEdits();if(complete){target.projectRevision=fileSaveStatus.revision;target.projectGeneration=fileProjectGeneration;}
}


function subjectTerms() {
  const group = assessmentBook?.subjectType === 'group';
  return group
    ? {singular:'groep',plural:'groepen',Singular:'Groep',Plural:'Groepen'}
    : {singular:'leerling',plural:'leerlingen',Singular:'Leerling',Plural:'Leerlingen'};
}

function updateSubjectTerminology() {
  const terms = subjectTerms(), group = assessmentBook.subjectType === 'group';
  $('#previewSubjectNameLabel').textContent = `Naam ${terms.singular}`;
  $('#shareFilledLabel').textContent = `Deellink voor ${terms.singular}`;
  $('#studentCounter').textContent = `${terms.Singular} 1 van 1`;
  $('#studentSelect').setAttribute('aria-label', `Kies een ${terms.singular}`);
  $('#editStudentNameButton').setAttribute('aria-label', `Naam van ${terms.singular} wijzigen`);
  $('#subjectNameLabel').textContent = `Naam ${terms.singular}`;
  $('#studentName').placeholder = group ? 'Bijvoorbeeld: Groep 1' : 'Bijvoorbeeld: Sanne';
  $('#classContextSubjects').textContent = `voor alle ${terms.plural}`;
  $('#teacherContextSubjects').textContent = `voor alle ${terms.plural}`;
  $('.student-tabbar').setAttribute('aria-label', `Beoordeling en ${terms.plural} beheren`);
  $('.student-actions').setAttribute('aria-label', `Klas en ${terms.plural} beheren`);
  $('#addStudentButton').setAttribute('aria-label', `Nieuwe ${terms.singular}`);
  $('#addStudentButton').title = `Nieuwe ${terms.singular}`;
  $('#removeStudentButton').setAttribute('aria-label', `${terms.Singular} verwijderen`);
  $('#removeStudentButton').title = `${terms.Singular} verwijderen`;
  $('#assessmentCommentLabel').textContent = `Opmerking voor ${terms.singular}`;
  $('#assessmentCommentHelpText').textContent = `Zichtbaar voor de ${terms.singular} en opgenomen in de deellink. Houd het kort.`;
  $('#completedSubjectsLabel').textContent = `Alleen volledig beoordeelde ${terms.plural}`;
  $('#subjectsOverviewLabel').textContent = terms.Plural;
  $('#subjectsSortLabel').textContent = group ? 'Alfabetisch op groepsnaam' : 'Alfabetisch op voornaam';
  $('#subjectTableHeading').textContent = terms.Singular;
  $('#sharedSubjectLabel').textContent = terms.Singular;
  $('#sharedSummary').setAttribute('aria-label', `Resultaat van de ${terms.singular}`);
  $('#assessmentDownloadTitle').textContent = `Welke ${terms.plural} wil je downloaden?`;
  $('#assessmentDownloadDialog .import-dialog-content>p:not(.eyebrow)').textContent = `Kies welke ${terms.singular}-PDF’s je wilt downloaden.`;
  $('#downloadCompletedAssessments').childNodes[0].textContent = `Voltooide ${terms.singular}-PDF’s `;
  $('#downloadEveryAssessment').childNodes[0].textContent = `Alle ${terms.singular}-PDF’s `;
  $('#incompleteShareDialog .eyebrow').textContent = `Deellink voor ${terms.singular}`;
  $('#incompleteShareTitle').textContent = `Deze rubric voor de ${terms.singular} is nog niet volledig ingevuld`;
  $('#exportStudentListOnly').textContent = group ? 'Alleen groepenlijst opslaan' : 'Alleen leerlinglijst opslaan';
  $('#rubricExportDescription').childNodes[0].textContent = `Kies of je de rubric, de ${group ? 'groepenlijst' : 'leerlinglijst'} of alles inclusief `;
}

function setSubjectType(subjectType) {
  assessmentBook.subjectType = subjectType === 'group' ? 'group' : 'student';
  saveAssessmentBook();
  updateSubjectTerminology();
  $('#subjectTypeStudent').checked = assessmentBook.subjectType === 'student';
  $('#subjectTypeGroup').checked = assessmentBook.subjectType === 'group';
}

function importWithMatchingSubjectType(subjectType, action) {
  const targetType = subjectType === 'group' ? 'group' : 'student';
  if (assessmentBook.subjectType === targetType) { action(); return; }
  const current = assessmentBook.subjectType === 'group' ? 'groepen' : 'losse leerlingen';
  const incoming = targetType === 'group' ? 'groepen' : 'losse leerlingen';
  pendingSubjectTypeImport = {targetType,action};
  $('#subjectTypeMismatchMessage').textContent = `Deze rubric staat ingesteld op ${current}, maar de gekozen import bevat ${incoming}. Wil je de stand aanpassen en daarna importeren?`;
  $('#subjectTypeMismatchDialog').showModal();
}

function closeSubjectTypeMismatchDialog() {
  pendingSubjectTypeImport = null;
  $('#subjectTypeMismatchDialog').close();
}

function safeIdentifier(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value) ? value : crypto.randomUUID();
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return normalizeState(parsed);
  } catch { return defaultState(); }
}

function loadTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
    const legacyTheme = JSON.parse(localStorage.getItem(STORAGE_KEY))?.theme;
    if (legacyTheme === 'dark' || legacyTheme === 'light') {
      localStorage.setItem(THEME_KEY, legacyTheme);
      return legacyTheme;
    }
  } catch {}
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function blankAssessment(teacher = '') {
  return {id:crypto.randomUUID(),rubricTitle:state?.title || '',student:'',teacher,comment:'',choices:{},feedback:{}};
}

function loadAssessmentBook() {
  try {
    const saved = JSON.parse(localStorage.getItem(ASSESSMENT_BOOK_KEY));
    if (Array.isArray(saved?.assessments) && saved.assessments.length) {
      const activeSaved = saved.assessments.find(item => item.id === saved.activeId);
      const teacherName = String(saved.teacherName ?? activeSaved?.teacher ?? saved.assessments.find(item => item?.teacher)?.teacher ?? '').slice(0,80);
      return {...saved,subjectType:saved.subjectType === 'group' ? 'group' : 'student',className:String(saved.className ?? '').slice(0,60),teacherName,assessments:saved.assessments.map(item => ({...item,teacher:teacherName}))};
    }
    const legacy = JSON.parse(localStorage.getItem(ASSESSMENT_KEY));
    if (legacy) {
      const migrated = {...legacy,id:legacy.id || crypto.randomUUID(),choices:legacy.choices || {}};
      return {rubricTitle:migrated.rubricTitle || '',subjectType:'student',className:'',teacherName:String(migrated.teacher || '').slice(0,80),activeId:migrated.id,assessments:[migrated]};
    }
  } catch {}
  const first = blankAssessment();
  return {rubricTitle:'',subjectType:'student',className:'',teacherName:'',activeId:first.id,assessments:[first]};
}

function activeAssessment() {
  return assessmentBook.assessments.find(item => item.id === assessmentBook.activeId) || assessmentBook.assessments[0];
}

function saveAssessmentBook() {
  lockGradingForAssessments(assessmentBook.assessments);
  if (state.gradingLocked) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  assessmentBook.activeId = assessment.id;
  assessmentBook.teacherName = String(assessmentBook.teacherName || '').slice(0,80);
  assessmentBook.assessments.forEach(item => { item.teacher = assessmentBook.teacherName; });
  localStorage.setItem(ASSESSMENT_BOOK_KEY, JSON.stringify(assessmentBook));
  renderGradingSettings();
  trackFileEdits();
}

function resetAssessmentBook() {
  studentRenameMode = false;
  const first = blankAssessment(); first.rubricTitle = state.title;
  assessmentBook = {rubricTitle:state.title,subjectType:'student',className:'',teacherName:'',activeId:first.id,assessments:[first]};
  assessment = first; saveAssessmentBook();
}

function restoreAssessmentExport(payload) {
  if (!payload?.rubric || !Array.isArray(payload.assessments)) throw new Error('Ongeldig beoordelingenbestand');
  validateRubric(payload.rubric);
  state = normalizeState(payload.rubric);
  setConversionNeedsSave(false);
  const criterionIds = new Set(state.criteria.map(item => item.id)), usedIds = new Set();
  const restored = payload.assessments.map(item => {
    const candidateId = safeIdentifier(item?.id);
    const id = !usedIds.has(candidateId) ? candidateId : crypto.randomUUID();
    usedIds.add(id);
    const choices = {};
    if (item?.choices && typeof item.choices === 'object') Object.entries(item.choices).forEach(([criterionId,level]) => {
      if (criterionIds.has(criterionId) && validChoice(level)) choices[criterionId] = level;
    });
    return {id,rubricTitle:state.title,student:String(item?.student ?? '').slice(0,60),teacher:String(item?.teacher ?? '').slice(0,80),comment:String(item?.comment ?? '').slice(0,160),choices,feedback:sanitizeCriterionFeedback(item?.feedback)};
  });
  const teacherName = String(payload.teacherName ?? restored.find(item => item.teacher)?.teacher ?? '').slice(0,80);
  restored.forEach(item => { item.teacher = teacherName; });
  if (!restored.length) restored.push(blankAssessment(teacherName));
  assessmentBook = {rubricTitle:state.title,subjectType:payload.subjectType === 'group' ? 'group' : 'student',className:String(payload.className ?? '').slice(0,60),teacherName,activeId:restored[0].id,assessments:restored};
  assessment = restored[0]; upgradeSinglePointScale(); studentRenameMode = false; sharedLinkMode = false;
  localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); saveAssessmentBook(); renderEditor(); applyTheme(); setFileBaseline('opened');
}

function importRubricOnly(payload) {
  const subjectType = payload?.subjectType === 'group' ? 'group' : 'student';
  validateRubric(payload.rubric || payload);
  state = normalizeState(payload.rubric || payload); sharedLinkMode = false;
  setConversionNeedsSave(false);
  // This route deliberately starts a fresh assessment book, even for class files.
  state.gradingLocked = false;
  delete state.gradingCriteria;
  resetAssessmentBook(); upgradeSinglePointScale(); setSubjectType(subjectType); renderEditor(); applyTheme(); scheduleSave(); setFileBaseline('opened');
}

function restoreStudentList(payload) {
  const source = payload?.type === 'rubricbouwer-leerlingen' ? payload.students : payload?.assessments;
  if (!Array.isArray(source)) throw new Error('Ongeldige leerlinglijst');
  const students = source.map(item => typeof item === 'string' ? item : item?.student)
    .map(name => String(name ?? '').trim().slice(0,60)).filter(Boolean);
  const defaultTeacher = String(assessmentBook.teacherName || assessment?.teacher || '').slice(0,80);
  const restored = students.map(student => ({...blankAssessment(defaultTeacher),rubricTitle:state.title,student}));
  if (!restored.length) restored.push(blankAssessment(defaultTeacher));
  restored.forEach(item => { item.rubricTitle = state.title; });
  assessmentBook = {
    rubricTitle:state.title,
    subjectType:payload?.subjectType === 'group' ? 'group' : 'student',
    className:String(payload?.className || '').slice(0,60),
    teacherName:defaultTeacher,
    activeId:restored[0].id,
    assessments:restored
  };
  assessment = restored[0]; upgradeSinglePointScale(); studentRenameMode = false; saveAssessmentBook();
  return students.length;
}

function parseCsv(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] || '';
  const delimiters = [',', ';', '\t'];
  const delimiter = delimiters.reduce((best, candidate) => firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best, ',');
  const rows = []; let row = [], field = '', quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') { field += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === delimiter) { row.push(field); field = ''; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field); field = '';
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else field += character;
  }
  row.push(field);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

function normalizeCsvHeader(value) {
  return String(value || '').replace(/^\uFEFF/, '').trim().toLocaleLowerCase('nl-NL').replace(/[^a-z0-9]/g, '');
}

function prepareMagisterImport(csvText, returnView = 'editor') {
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw new Error('Lege CSV');
  const headers = rows[0].map(normalizeCsvHeader);
  const column = name => headers.indexOf(name);
  const groupIndex = column('groep'), firstNameIndex = column('roepnaam'), prefixIndex = column('tussenvoegsel'), lastNameIndex = column('achternaam'), classIndex = column('klas');
  if (groupIndex >= 0) {
    const students = rows.slice(1, 1001).map(row => ({
      firstName:String(row[groupIndex] || '').trim(),prefix:'',lastName:'',
      className:classIndex >= 0 ? String(row[classIndex] || '').trim() : ''
    })).filter(group => group.firstName).sort((left,right) => left.firstName.localeCompare(right.firstName,'nl-NL',{sensitivity:'base',numeric:true}));
    if (!students.length) throw new Error('Geen groepen');
    const classes = [...new Set(students.map(group => group.className).filter(Boolean))];
    pendingMagisterImport = {students,className:classes.length === 1 ? classes[0] : '',returnView};
    if (assessmentBook.assessments.some(assessmentHasContent) && !window.confirm('De huidige namen en beoordelingen worden vervangen door deze groepenlijst. De rubric blijft behouden. Wil je doorgaan?')) { pendingMagisterImport=null; return; }
    importWithMatchingSubjectType('group', () => importMagisterStudents('groups'));
    return;
  }
  if (firstNameIndex < 0 || lastNameIndex < 0) throw new Error('Geen Magister-leerlinglijst');
  const students = rows.slice(1, 1001).map(row => ({
    firstName:String(row[firstNameIndex] || '').trim(),
    prefix:prefixIndex >= 0 ? String(row[prefixIndex] || '').trim() : '',
    lastName:String(row[lastNameIndex] || '').trim(),
    className:classIndex >= 0 ? String(row[classIndex] || '').trim() : ''
  })).filter(student => student.firstName).sort((left, right) => left.firstName.localeCompare(right.firstName, 'nl-NL', {sensitivity:'base',numeric:true}));
  if (!students.length) throw new Error('Geen leerlingen');
  const classes = [...new Set(students.map(student => student.className).filter(Boolean))];
  pendingMagisterImport = {students,className:classes.length === 1 ? classes[0] : '',returnView};
  const classText = classes.length === 1 ? ` voor klas ${classes[0]}` : classes.length > 1 ? ' uit meerdere klassen' : '';
  $('#magisterImportSummary').textContent = `${students.length} leerling${students.length === 1 ? '' : 'en'} gevonden${classText}. Kies hoe de namen worden weergegeven.`;
  $('#magisterImportWarning').hidden = !assessmentBook.assessments.some(assessmentHasContent);
  $('#magisterImportDialog').showModal();
}

function closeMagisterImportDialog() {
  pendingMagisterImport = null;
  $('#magisterImportDialog').close();
}

function formatMagisterNames(students, useFullNames) {
  const firstNameCounts = students.reduce((counts, student) => {
    const key = student.firstName.toLocaleLowerCase('nl-NL');
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());
  return students.map(student => {
    if (useFullNames) return [student.firstName,student.prefix,student.lastName].filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0,60);
    const duplicate = firstNameCounts.get(student.firstName.toLocaleLowerCase('nl-NL')) > 1;
    const initial = student.lastName.match(/[\p{L}\p{N}]/u)?.[0]?.toLocaleUpperCase('nl-NL');
    return `${student.firstName}${duplicate && initial ? ` ${initial}.` : ''}`.slice(0,60);
  });
}

function importMagisterStudents(nameMode) {
  if (!pendingMagisterImport) return;
  const {students,className,returnView} = pendingMagisterImport;
  const names = nameMode === 'groups'
    ? students.map(student => student.firstName.slice(0,60))
    : formatMagisterNames(students, nameMode === 'full');
  const addedCount = restoreStudentList({type:'rubricbouwer-leerlingen',subjectType:nameMode === 'groups' ? 'group' : 'student',className,students:names});
  closeMagisterImportDialog();
  if (returnView === 'fill') renderFill();
  if (returnView === 'overview') renderClassOverview();
  showToast(nameMode === 'groups' ? `${addedCount} groepen geopend.` : `${addedCount} leerlingen uit Magister geopend.`);
}

function closeAssessmentImportDialog() {
  pendingAssessmentImport = null; pendingImportReturnView = 'editor'; $('#assessmentImportDialog').close();
}
function openPendingRubric() {
  if (!pendingAssessmentImport) return;
  const payload = pendingAssessmentImport, returnView = pendingImportReturnView;
  importRubricOnly(payload); closeAssessmentImportDialog();
  if (returnView === 'fill') renderFill();
  if (returnView === 'overview') renderClassOverview();
  showToast(`Rubric geopend. ${gradingImportDescription(state)}`,6000);
  showLegacyFormatDialog();
}

function prepareImport(payload, returnView = 'editor') {
  const isFull = payload?.type === 'rubricbouwer-beoordelingen' && payload?.rubric && Array.isArray(payload.assessments);
  const isStudentList = payload?.type === 'rubricbouwer-leerlingen' && Array.isArray(payload.students);
  const hasRubric = isFull || (!isStudentList && payload && typeof payload === 'object');
  const hasStudentList = isFull || isStudentList;
  if (!hasRubric && !hasStudentList) throw new Error('Ongeldig bestand');
  if (hasRubric) validateRubric(payload.rubric || payload);
  pendingAssessmentImport = payload; pendingImportReturnView = returnView;
  $('#assessmentImportTitle').textContent = !isFull && !isStudentList ? 'Huidige lijst en beoordelingen vervangen?' : 'Wat wil je openen?';
  $('#importRubricOnly').textContent = !isFull && !isStudentList ? 'Rubric openen' : 'Alleen rubric openen';
  $('#assessmentImportDialog .import-dialog-actions').classList.toggle('single-import-actions',!isFull);
  $('#importStudentListOnly').hidden = !hasStudentList;
  $('#importRubricAndAssessments').hidden = !isFull;
  $('#importRubricOnly').disabled = !hasRubric;
  $('#importRubricOnly').hidden = !hasRubric;
  $('#importStudentListOnly').disabled = !hasStudentList;
  $('#importRubricAndAssessments').disabled = !isFull;
  $('#assessmentStudentListWarning').hidden = !assessmentBook.assessments.some(assessmentHasContent);
  $('#assessmentStudentListWarning').textContent = isStudentList
    ? 'Let op: de huidige lijst en beoordelingen worden vervangen. De openstaande rubric blijft behouden.'
    : isFull
      ? 'Let op: de gekozen onderdelen vervangen je huidige werk. Alleen rubric openen wist ook je huidige lijst en beoordelingen. Sla je huidige werk eerst op om het te bewaren.'
      : 'Let op: deze rubric vervangt je huidige ontwerp en wist de huidige lijst en beoordelingen. Sla je huidige werk eerst op om het te bewaren.';
  if (isFull) {
    const count = payload.assessments.length;
    const terms = payload.subjectType === 'group' ? {list:'groepenlijst',subjects:'groepen'} : {list:'leerlinglijst',subjects:'leerlingen'};
    $('#assessmentImportSummary').textContent = `Dit bestand bevat een rubric, een ${terms.list} en ${count} beoordeling${count === 1 ? '' : 'en'}.`;
  } else if (isStudentList) {
    const group = payload.subjectType === 'group';
    $('#assessmentImportSummary').textContent = `Dit bestand bevat een ${group ? 'groepenlijst' : 'leerlinglijst'} met ${payload.students.length} ${group ? (payload.students.length === 1 ? 'groep' : 'groepen') : (payload.students.length === 1 ? 'leerling' : 'leerlingen')}.`;
  } else {
    $('#assessmentImportSummary').textContent = payload.subjectType
      ? `Dit bestand bevat alleen een rubric voor ${payload.subjectType === 'group' ? 'groepen' : 'losse leerlingen'}.`
      : 'Dit bestand bevat alleen een rubric. Omdat geen stand is opgeslagen, wordt uitgegaan van losse leerlingen.';
  }
  if (hasRubric) {
    const rubric = payload.rubric || payload;
    $('#assessmentImportSummary').textContent += ` ${rubric.title || 'Naamloze rubric'}: ${rubric.criteria.length} criteria, ${rubric.rubricType === 'single-point' ? 'single point rubric' : `${rubric.levelNames.length} niveaus (${rubric.levelNames.join(' / ')})` }.`;
    $('#importGradingSummary').textContent = gradingImportDescription(normalizeState(rubric));
  }
  $('#importGradingSummary').hidden = !hasRubric;
  if (hasRubric && !isFull && !isStudentList && !assessmentBook.assessments.some(assessmentHasContent)) {
    openPendingRubric();
    return;
  }
  $('#assessmentImportDialog').showModal();
}

function validCriteria() {
  return state.gradingLocked && Array.isArray(state.gradingCriteria)
    ? state.criteria.filter(item=>state.gradingCriteria.includes(item.id))
    : state.criteria.filter(item => item.title.trim() || (isSinglePoint() ? String(item.description || '').trim() : item.levels.some(x => x.trim())));
}
function lockGradingForAssessments(items) {
  if (!items.some(item=>Object.values(item?.choices || {}).some(validChoice) || (isSinglePoint() && Object.values(item?.feedback || {}).some(hasCriterionFeedback)))) return;
  if (!state.gradingLocked || !Array.isArray(state.gradingCriteria)) state.gradingCriteria=validCriteria().map(item=>item.id);
  state.gradingLocked=true;
}
function levelTitle(index, weight = 1) { return state.version >= 5 ? pointName(index * weight) : state.levelNames[index].trim() || `Niveau ${index+1}`; }
function gradingIsLocked() { return state.gradingLocked === true; }
function preventLockedGrading() { if (!gradingIsLocked()) return false; showToast('Het aantal niveaus, de criteria en de afronding staan vast. Maak een kopie zonder beoordelingen om deze te wijzigen.',6000); return true; }
async function changeCriterionWeight(item, weight) {
  if (!Number.isInteger(weight) || weight < 1 || weight > 3) return false;
  if (weight === item.weight) return true;
  if (gradingIsLocked()) {
    if (pendingWeightChange) return false;
    const previousWeight = item.weight;
    $('#weightChangeSummary').textContent = `${item.title || 'Dit criterium'}: van ${previousWeight}× naar ${weight}× meetellen.`;
    const approved = await new Promise(resolve => {
      pendingWeightChange = {resolve};
      $('#weightChangeDialog').showModal();
    });
    if (!approved || !state.criteria.includes(item) || item.weight !== previousWeight) return false;
  }
  item.weight = weight;
  return true;
}
function finishWeightChange(approved) {
  const pending = pendingWeightChange;
  pendingWeightChange = null;
  $('#weightChangeDialog').close();
  pending?.resolve(approved);
}
function renderGradingTrial() {
  const max = maxPoints(), slider = $('#gradingTrial');
  const oldMax = Number(slider.max) || 20;
  const oldValue = slider.value === '' ? oldMax/2 : Number(slider.value);
  const score = Math.max(0,Math.min(max,Math.round(oldMax === max ? oldValue : oldValue/oldMax*max)));
  slider.max = max || 1; slider.disabled = !max;
  slider.value = score;
  $('#gradingTrialPoints').textContent = `${score} van ${max} punten`;
  $('#gradingTrialGrade').textContent = max ? gradeFor(score,max).toFixed(1).replace('.',',') : '';
  $('#gradingTrialPanel').hidden = !max;
  $('#gradingTrialEmpty').hidden = Boolean(max);
}
function renderGradingSettings() {
  const sp = isSinglePoint();
  document.documentElement.dataset.rubricType = sp ? 'single-point' : 'levels';
  $('#advancedSettings').hidden = sp;
  if (sp) {
    $('#levelCount').innerHTML='<option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="single-point">Single point rubric</option>';
    $('#levelCount').value='single-point';$('#levelCount').disabled=gradingIsLocked();
    $('#levelCountHelp').textContent=`Single point rubric: beschrijf per criterium wat een 5,5 is. Bij het invullen geef je een cijfer van ${singlePointMinimum()} tot 10; de weegfactor bepaalt hoeveel het meetelt.${state.version===6?' Deze oudere rubric behoudt de oorspronkelijke schaal.':''}`;
    $('#levelNamesFields').hidden=true;$('#legacyFormatNotice').hidden=true;
    $('#conversionSaveNotice').hidden=!conversionNeedsSave;$('#copyWithoutAssessments').hidden=!gradingIsLocked();
    return;
  }

  const count = state.levelNames.length, locked = gradingIsLocked(), legacy = state.version < 5;
  $('#levelCount').innerHTML = `${count === 2 ? '<option value="2">2 (oudere rubric)</option>' : ''}<option>3</option><option>4</option><option>5</option><option value="single-point">Single point rubric</option>`;
  $('#levelCount').value = count; $('#levelCount').disabled = locked || legacy;
  const prefixes = {3:'Drie niveaus: een compacte schaal.',4:'Vier niveaus: meer onderscheid in kwaliteit.',5:'Vijf niveaus: fijnere verschillen in kwaliteit.'};
  $('#levelCountHelp').textContent = count === 2 ? 'Deze oudere rubric heeft twee niveaus. De oorspronkelijke beoordeling blijft behouden.' : `${prefixes[count]} Per criterium kies je ${levelIndices().map(i=>i).join(', ').replace(/, ([^,]*)$/, ' of $1')} punten.`;
  $('#levelNamesFields').hidden = !legacy;
  $('#legacyFormatNotice').hidden = !legacy && state.grading.mode === 'nterm';
  $('#openConvertRubric').disabled = count === 2;
  $('#conversionSaveNotice').hidden = !conversionNeedsSave;
  const nterm = state.grading.mode === 'nterm';
  $('#ntermField').hidden = !nterm;
  $('#ntermExplanation').hidden = !nterm;
  $('#gradingNterm').value = nterm ? state.grading.n.toFixed(1) : '1.0';
  $('#gradeRounding').disabled = locked;
  $('#gradingLockedNotice').hidden = !locked;
  $('#gradingLockedNotice').textContent = state.grading.mode === 'nterm' ? 'Er zijn al beoordelingen ingevuld. Het aantal niveaus en de afronding staan vast. De N-term en weegfactoren kun je wijzigen; cijfers worden dan opnieuw berekend. Eerder verstuurde deellinks blijven ongewijzigd. Deel gewijzigde beoordelingen opnieuw.' : 'Er zijn al beoordelingen ingevuld. De oorspronkelijke normering blijft behouden totdat je bewust omzet. Het aantal niveaus en de afronding staan vast. Weegfactoren kun je na bevestiging wijzigen.';
  $('#copyWithoutAssessments').hidden = !locked && count !== 2;
  $('#gradingSummary').textContent = gradingNormDescription(state);
  $('#gradingSummary').hidden = nterm;
  $('#gradingExampleHelp').textContent = nterm ? 'Bij 50% van de punten: een ' + gradeFor(1,2).toFixed(1).replace('.',',') + '.' : 'Oorspronkelijke normering behouden. Omzetten naar N-term 1,0 verandert de cijfers.';
  renderGradingTrial();
}
function ntermGrade(ratio, n) {
  const main = 9 * ratio + n;
  return n > 1 ? Math.min(main,1+18*ratio,5.5+4.5*ratio) : n < 1 ? Math.max(main,1+4.5*ratio,18*ratio-8) : main;
}
function gradingNormDescription(rubric) {
  if (rubric.rubricType === 'single-point') return `Single point rubric: gewogen gemiddelde van de cijfers per criterium (${singlePointMinimum(rubric)}–10), zonder N-term.`;
  const g = rubric.grading;
  return g.mode === 'nterm' ? `N-term ${g.n.toFixed(1).replace('.',',')}: 0 punten geeft een 1; alle punten geeft een 10.` : g.mode === 'linear' ? 'Lineair: 50% van de punten geeft een 5,5.' : `Oorspronkelijke normering: ${String(g.sixAt).replace('.',',')}% van de punten geeft een 6,0.`;
}
function gradingImportDescription(rubric) {
  return `${gradingNormDescription(rubric)} Afronding op ${rubric.rounding === 'half' ? 'halve cijfers' : 'één decimaal'}.`;
}
function showLegacyFormatDialog(force = false) {
  if (isSinglePoint()) return;
  if ((state.version >= 5 && (!force || state.grading.mode === 'nterm')) || sharedLinkMode) return;
  const locked = gradingIsLocked(), unsupported = state.levelNames.length < 3;
  $('#legacyGradingSummary').textContent = `Dit bestand gebruikt: ${gradingImportDescription(state)}`;
  $('#convertRubricLockExplanation').hidden = !locked;
  $('#conversionChangeDescription').textContent = state.grading.mode === 'linear' ? 'N-term 1,0 geeft dezelfde cijfers als deze lineaire normering. Na omzetting kun je de N-term zelf aanpassen.' : `Ook N-term 1,0 wijkt af van de oude normering: bij 50% van de punten wordt een ${gradeFor(1,2).toFixed(1).replace('.',',')} een 5,5. De cijfers worden opnieuw berekend. Na omzetting kun je de N-term zelf aanpassen.`;
  $('#convertUnsupportedNotice').hidden = !unsupported;
  $('#confirmConvertRubric').disabled = unsupported;
  $('#convertRubricDialog').showModal();
}
function convertRubric() {
  if (isSinglePoint()) return;
  if ((state.version >= 5 && state.grading.mode === 'nterm') || state.levelNames.length < 3 || sharedLinkMode) return;
  state.version = 5; state.levelNames = pointNames(state.levelNames.length);
  state.grading = {mode:'nterm',n:1}; state.rounding='decimal';
  setConversionNeedsSave(true);
  renderEditor(); scheduleSave();
  if ($('#fillScreen').classList.contains('active')) renderFill();
  if ($('#classOverviewScreen').classList.contains('active')) renderClassOverview();
  $('#convertRubricDialog').close();
  showToast('Rubric omgezet naar N-term 1,0. Cijfers zijn opnieuw berekend. Sla het bestand opnieuw op en deel gewijzigde beoordelingen opnieuw.',8000);
}
function copyRubricWithoutAssessments() {
  if (!window.confirm('Maak een kopie zonder leerlingen en beoordelingen? Je huidige werk wordt vervangen. Sla eerst alles op als je het wilt bewaren.')) return;
  const original = JSON.parse(JSON.stringify(state)), terms = assessmentBook.subjectType;
  if (isSinglePoint()) {
    state={...original,version:7,title:`${original.title.slice(0,110)} (kopie)`,gradingLocked:false};delete state.gradingCriteria;resetAssessmentBook();setSubjectType(terms);setConversionNeedsSave(true);renderEditor();closeFill();scheduleSave();return;
  }
  const count = Math.max(3, original.levelNames.length);
  state = {...original,version:5,title:`${original.title.slice(0,110)} (kopie)`,levelNames:pointNames(count),grading:{mode:'nterm',n:1},rounding:'decimal',gradingLocked:false,criteria:original.criteria.map(item=>({...item,levels:Array.from({length:count},(_,i)=>item.levels[i] || '')}))};
  delete state.gradingCriteria;
  resetAssessmentBook(); setSubjectType(terms); setConversionNeedsSave(true);
  renderEditor(); closeFill(); scheduleSave();
}
function levelIndices() { return state.levelNames.map((_,index) => index); }
function isSinglePoint() { return state?.rubricType === 'single-point'; }
function singlePointMinimum(rubric=state) {return rubric.version>=7?1:0;}
function singlePointDisplayMinimum(current) {return state.version<7&&validCriteria().some(c=>typeof current?.choices?.[c.id]==='number'&&current.choices[c.id]<1)?0:1;}
function singlePointRatio(value,min=singlePointMinimum()) {return (value-min)/(10-min);}
function upgradeSinglePointScale() {
  if(!isSinglePoint()||state.version>=7)return;
  const hasOldLowGrade=assessmentBook.assessments.some(a=>Object.values(a.choices||{}).some(v=>typeof v==='number'&&v<1));
  if(!hasOldLowGrade)state.version=7;
}
function validChoice(value) { return isSinglePoint() ? Number.isFinite(value) && value >= singlePointMinimum() && value <= 10 && Math.abs(value*10-Math.round(value*10))<1e-8 : Number.isInteger(value) && value >= 0 && value < state.levelNames.length; }
function singlePointFeedbackParts(value) {
  if(typeof value==='string')return {improvements:'',strengths:'',note:value.slice(0,1000)};
  return Object.fromEntries(['improvements','strengths','note'].map(key=>[key,typeof value?.[key]==='string'?value[key].slice(0,1000):'']));
}
function hasCriterionFeedback(value) {return Object.values(singlePointFeedbackParts(value)).some(text=>text.trim());}
function criterionFeedbackText(value) {const f=singlePointFeedbackParts(value);return [f.note,f.improvements?`Verbeterpunten: ${f.improvements}`:'',f.strengths?`Sterke punten: ${f.strengths}`:''].filter(Boolean).join('\n');}
function sanitizeCriterionFeedback(feedback) {
  const result={};if (!feedback || typeof feedback !== 'object' || Array.isArray(feedback)) return result;
  for (const criterion of state.criteria) {
    const value=feedback[criterion.id];
    if(typeof value==='string')result[criterion.id]=value.slice(0,1000);
    else if(value&&typeof value==='object'&&!Array.isArray(value)){const f=singlePointFeedbackParts(value);result[criterion.id]={improvements:f.improvements,strengths:f.strengths,...(f.note?{note:f.note}:{})};}
  }
  return result;
}
function maxPoints(criteria = validCriteria()) { return criteria.reduce((sum, item) => sum + item.weight * (isSinglePoint() ? 10 : state.levelNames.length - 1), 0); }
function assessmentScore(criteria = validCriteria(), current = assessment) { return criteria.reduce((sum,item) => sum + (validChoice(current.choices?.[item.id]) ? current.choices[item.id] * item.weight : 0), 0); }
function isAssessmentComplete(current, criteria = validCriteria()) { return Boolean(criteria.length && current && criteria.every(item => validChoice(current.choices?.[item.id]))); }
function gradeFor(score, max) {
  if (isSinglePoint()) return max ? Math.round(Math.max(singlePointMinimum(),Math.min(10,score/(max/10)))*10)/10 : 0;
  if (!max) return 1;
  const ratio = Math.max(0, Math.min(1, score / max));
  const grading = state.grading || {mode:'custom',sixAt:50};
  const pivot = (grading.sixAt || 50) / 100;
  const grade = grading.mode === 'nterm' ? ntermGrade(ratio,grading.n) : grading.mode === 'linear' ? 1 + 9 * ratio : pivot === .5 ? (ratio <= .5 ? 1 + ratio * 10 : 6 + (ratio - .5) * 8) : ratio <= pivot ? 1 + 5 * ratio / pivot : 6 + 4 * (ratio - pivot) / (1 - pivot);
  return Math.max(1, Math.min(10, Math.round(grade * (state.rounding === 'half' ? 2 : 10)) / (state.rounding === 'half' ? 2 : 10)));
}

function validateRubric(input) {
  const fail = message => { throw new Error(message); };
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.criteria)) fail('Dit bestand bevat geen herkenbare rubric met criteria.');
  if (Number(input.version) > 7) fail('Dit rubricbestand gebruikt een nieuwere versie. Open het met een bijgewerkte versie van OnlineRubric.');
  if (input.rubricType === 'single-point') return validateSinglePointRubric(input);
  if (Number(input.version) >= 6) fail('Versie 6 is bedoeld voor single-point rubrics.');
  if (input.gradingLocked !== undefined && typeof input.gradingLocked !== 'boolean') fail('Ongeldige bescherming van de cijferberekening.');
  if (input.grading !== undefined && (!input.grading || !['nterm','linear','custom'].includes(input.grading.mode) || (input.grading.mode === 'nterm' && (!Number.isFinite(input.grading.n) || input.grading.n < 0 || input.grading.n > 2 || Math.abs(input.grading.n*10-Math.round(input.grading.n*10)) > 1e-8)) || (input.grading.mode === 'custom' && (!Number.isFinite(input.grading.sixAt) || input.grading.sixAt <= 0 || input.grading.sixAt >= 100)))) fail('Ongeldige normering. Gebruik een N-term van 0,0 tot 2,0 in stappen van 0,1.');
  if (Number(input.version) === 5 && (!input.grading || input.levelNames?.length < 3)) fail('Een nieuwe rubric heeft 3 tot 5 puntniveaus en een normering nodig.');
  if (input.rubricType !== undefined && input.rubricType !== 'levels') fail('Deze rubricsoort wordt nog niet ondersteund. Gebruik een rubric met niveaus.');
  if (typeof input.title !== 'string' || input.title.length > 120) fail('De projectnaam moet tekst van maximaal 120 tekens zijn.');
  if (!input.criteria.length) fail('Een rubric moet minimaal één criterium bevatten.');
  if (input.rounding !== undefined && !['decimal','half'].includes(input.rounding)) fail('Onbekende cijferafronding. Kies decimal of half.');
  if (!Array.isArray(input.levelNames) || input.levelNames.length < 2 || input.levelNames.length > 5 || input.levelNames.some(x => typeof x !== 'string' || x.length > 40)) fail('Gebruik 2 tot 5 niveaunamen van maximaal 40 tekens.');
  if (Number(input.version) === 5 && input.levelNames.some((name,i) => name !== pointName(i))) fail('Gebruik puntniveaus: 0 punten, 1 punt, 2 punten, enzovoort.');
  const ids = new Set();
  input.criteria.forEach((item,index) => {
    if (!item || typeof item !== 'object' || typeof item.title !== 'string' || item.title.length > 100) fail(`Criterium ${index+1}: geef een titel van maximaal 100 tekens.`);
    if (item.id !== undefined) { if (typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(item.id) || ids.has(item.id)) fail(`Criterium ${index+1}: gebruik een unieke geldige id.`); ids.add(item.id); }
    if (!Array.isArray(item.levels) || item.levels.length !== input.levelNames.length || item.levels.some(x => typeof x !== 'string' || x.length > 400)) fail(`Criterium ${index+1}: geef voor elk niveau een beschrijving van maximaal 400 tekens.`);
    if (item.weight !== undefined && (!Number.isInteger(item.weight) || item.weight < 1 || item.weight > 3)) fail(`Criterium ${index+1}: het gewicht moet 1, 2 of 3 zijn.`);
  });
  if (input.gradingCriteria !== undefined && (!Array.isArray(input.gradingCriteria) || new Set(input.gradingCriteria).size !== input.gradingCriteria.length || input.gradingCriteria.some(id=>typeof id!=='string' || !input.criteria.some(item=>item.id===id)))) fail('Ongeldige lijst met vastgezette beoordelingscriteria.');
  return input;
}

function validateSinglePointRubric(input) {
  const fail=message=>{throw new Error(message);};
  if (![6,7].includes(input.version) || input.rounding !== 'decimal' || input.grading?.mode !== 'direct' || Object.keys(input.grading).length !== 1) fail('Een single-point rubric gebruikt versie 6 of 7 en directe cijfers zonder N-term.');
  if (typeof input.title !== 'string' || input.title.length>120 || !Array.isArray(input.levelNames) || input.levelNames.length) fail('Ongeldige titel of niveaus voor een single-point rubric.');
  if (!input.criteria.length) fail('Voeg minimaal één criterium toe.');
  if (input.gradingLocked !== undefined && typeof input.gradingLocked !== 'boolean') fail('Ongeldige bescherming van de cijferberekening.');
  const ids=new Set();for(const [i,c] of input.criteria.entries()) {
    if (!c || c.id==='__proto__' || typeof c.id!=='string' || !/^[A-Za-z0-9_-]{1,100}$/.test(c.id) || ids.has(c.id)) fail(`Criterium ${i+1}: gebruik een unieke geldige id.`);ids.add(c.id);
    if (typeof c.title!=='string' || c.title.length>100 || typeof c.description!=='string' || c.description.length>1000) fail(`Criterium ${i+1}: geef een korte titel en een beschrijving van maximaal 1000 tekens.`);
    if (!Number.isInteger(c.weight) || c.weight<1 || c.weight>3 || (c.levels!==undefined && (!Array.isArray(c.levels)||c.levels.length))) fail(`Criterium ${i+1}: kies een weegfactor 1, 2 of 3; gebruik geen puntniveaus.`);
  }
  if (input.gradingCriteria !== undefined && (!Array.isArray(input.gradingCriteria) || new Set(input.gradingCriteria).size!==input.gradingCriteria.length || input.gradingCriteria.some(id=>!ids.has(id)))) fail('Ongeldige vastgezette criteria.');
  return input;
}
function normalizeState(input) {
  if (!input || typeof input !== 'object') return defaultState();
  if (input.rubricType === 'single-point') {
    validateRubric(input);
    const criteria=input.criteria.map(c=>({id:c.id,title:c.title,description:c.description,weight:c.weight,levels:[]}));
    const gradingCriteria=input.gradingLocked===true?(Array.isArray(input.gradingCriteria)?[...input.gradingCriteria]:criteria.filter(c=>c.title.trim()||c.description.trim()).map(c=>c.id)):null;
    return {version:input.version,rubricType:'single-point',rounding:'decimal',grading:{mode:'direct'},title:input.title,levelNames:[],criteria,gradingLocked:input.gradingLocked===true,...(gradingCriteria?{gradingCriteria}:{})};
  }
  if (Number(input.version) > 5) throw new Error('Nieuwere rubricversie');
  const inputVersion = Number(input.version) || 1;
  const names = Array.isArray(input.levelNames) && input.levelNames.length >= 2 && input.levelNames.length <= 5 ? [...input.levelNames] : ['Onvoldoende','Voldoende','Goed'];
  const used = new Set();
  const criteria = Array.isArray(input.criteria) ? input.criteria.map(item => {
    let id = safeIdentifier(item.id); if (used.has(id)) id = crypto.randomUUID(); used.add(id);
    return {id,title:String(item.title ?? '').slice(0,100),levels:names.map((_,i) => String(item.levels?.[i] ?? '').slice(0,400)),weight:Math.min(3,Math.max(1,Number(item.weight)||1))};
  }) : [];
  if (inputVersion < 2 && names[0] === 'Nog oefenen') names[0] = 'Onvoldoende';
  let title = String(input.title ?? '').slice(0,120);
  if (inputVersion < 3) title = title.replace(/^Beoordelingsrubric\s+/i,'');
  const gradingCriteria = input.gradingLocked === true ? (Array.isArray(input.gradingCriteria) ? [...input.gradingCriteria] : criteria.filter(item=>item.title.trim() || item.levels.some(x=>x.trim())).map(item=>item.id)) : null;
  return {version:inputVersion >= 5 ? 5 : 4,rubricType:'levels',rounding:input.rounding === 'half' || (inputVersion <= 3 && !input.rounding) ? 'half' : 'decimal',grading:input.grading ? {...input.grading} : {mode:'custom',sixAt:50},gradingLocked:input.gradingLocked === true,...(gradingCriteria?{gradingCriteria}:{}),title,levelNames:inputVersion >= 5 ? pointNames(names.length) : names.map(x=>String(x).slice(0,40)),criteria:criteria.length?criteria:[blankCriterion(names.length)]};
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
}

function criterionTemplate(item, index) {
  const inactive = gradingIsLocked() && Array.isArray(state.gradingCriteria) && !state.gradingCriteria.includes(item.id);
  return `<article class="criterion-card" data-id="${escapeHtml(item.id)}">
    <div class="criterion-top">
      <button class="drag-handle" type="button" draggable="true" title="Versleep criterium" aria-label="Versleep criterium ${index + 1}" aria-roledescription="sleepgreep">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="5" r="1.5"/><circle cx="13" cy="5" r="1.5"/><circle cx="7" cy="10" r="1.5"/><circle cx="13" cy="10" r="1.5"/><circle cx="7" cy="15" r="1.5"/><circle cx="13" cy="15" r="1.5"/></svg>
      </button>
      <input class="criterion-title" data-field="title" value="${escapeHtml(item.title)}" maxlength="100" aria-label="Naam criterium ${index + 1}" placeholder="Criterium ${index + 1}, bijvoorbeeld: Afwerking" ${inactive?'disabled':''}>
      <div class="icon-actions">
        <button class="icon-button duplicate" type="button" title="Dupliceren" aria-label="Criterium dupliceren" ${gradingIsLocked()?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button>
        <button class="icon-button delete" type="button" title="Verwijderen" aria-label="Criterium verwijderen" ${gradingIsLocked()?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg></button>
      </div>
    </div>
    <div class="criterion-body ${isSinglePoint()?'sp-design-body':''}">
      ${isSinglePoint()?`<label class="level-field sp-description-field">Dit laat je zien voor een voldoende<textarea data-field="description" maxlength="1000" placeholder="Beschrijf het verwachte gedrag of resultaat voor een voldoende" ${inactive?'disabled':''}>${escapeHtml(item.description||'')}</textarea></label>`:''}
      ${item.levels.map((level, i) => `<label class="level-field">${escapeHtml(levelTitle(i,item.weight))}<textarea data-level="${i}" maxlength="400" placeholder="Beschrijf zichtbaar gedrag of resultaat" ${inactive?'disabled':''}>${escapeHtml(level)}</textarea></label>`).join('')}
      <div class="weight-box ${isSinglePoint()?'sp-weight-box':''}">
        <div class="weight-head"><span>Weegfactor</span><span class="weight-badge">${item.weight}×</span></div>
        <input type="range" min="1" max="3" step="1" value="${item.weight}" data-field="weight" aria-label="Weegfactor criterium ${index + 1}" ${inactive?'disabled':''}>
        ${isSinglePoint()?'':`<div class="weight-labels"><span>1×</span><span>2×</span><span>3×</span></div><div class="points-preview">Punten: <strong>${levelIndices().map(i => i*item.weight).join(' · ')}</strong></div>`}
        ${inactive?'<p class="grading-explanation">Dit criterium was leeg toen het beoordelen begon en telt niet mee.</p>':''}
      </div>
    </div>
  </article>`;
}

function renderEditor() {
  $('#rubricTitle').value = state.title;
  $('#subjectTypeStudent').checked = assessmentBook.subjectType !== 'group';
  $('#subjectTypeGroup').checked = assessmentBook.subjectType === 'group';
  $('#levelCount').value = state.levelNames.length;
  $('#gradeRounding').value = state.rounding;
  $('#levelNamesFields').innerHTML = state.version < 5 ? state.levelNames.map((name,i) => `<span class="legacy-level-name">Niveau ${i+1}: ${escapeHtml(name)}</span>`).join('') : '';
  list.style.setProperty('--level-count',state.levelNames.length);
  list.innerHTML = state.criteria.map(criterionTemplate).join('');
  $('#addCriterionBottom').disabled = gradingIsLocked();
  renderGradingSettings();
  updateSummary();
}

function updateSummary() {
  const criteria = gradingIsLocked() ? validCriteria() : state.criteria;
  $('#criterionCount').textContent = criteria.length;
  $('#criteriaDescription').textContent=isSinglePoint()?'Beschrijf per criterium het niveau voor een 5,5 en bepaal de weegfactor.':'De score loopt van 0 tot het hoogste niveau, vermenigvuldigd met het gewicht.';
  $('#maxScore').textContent = maxPoints(criteria);
  renderGradingSettings();
}

function scheduleSave() {
  trackFileEdits();
  $('#saveStatus').classList.add('saving');
  $('#saveStatus').lastChild.textContent = ' Opslaan…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('#saveStatus').classList.remove('saving');
    $('#saveStatus').lastChild.textContent = ' Bewaard in deze browser';
  }, 250);
  updateSummary();
}

function addCriterion(afterIndex = state.criteria.length - 1) {
  if (preventLockedGrading()) return;
  state.criteria.splice(afterIndex + 1, 0, blankCriterion(state.levelNames.length));
  renderEditor(); scheduleSave();
  requestAnimationFrame(() => list.children[afterIndex + 1]?.querySelector('.criterion-title').focus());
}

function moveCriterion(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= state.criteria.length) return;
  [state.criteria[index], state.criteria[target]] = [state.criteria[target], state.criteria[index]];
  renderEditor(); scheduleSave();
}

let draggedCriterionId = null;

function reorderCriterion(sourceId, targetId, placeAfter) {
  if (!sourceId || sourceId === targetId) return;
  const sourceIndex = state.criteria.findIndex(item => item.id === sourceId);
  if (sourceIndex < 0) return;
  const [source] = state.criteria.splice(sourceIndex, 1);
  const targetIndex = state.criteria.findIndex(item => item.id === targetId);
  if (targetIndex < 0) { state.criteria.splice(sourceIndex, 0, source); return; }
  state.criteria.splice(targetIndex + (placeAfter ? 1 : 0), 0, source);
  renderEditor(); scheduleSave();
}

list.addEventListener('dragstart', event => {
  const handle = event.target.closest('.drag-handle');
  const card = handle?.closest('.criterion-card');
  if (!card) { event.preventDefault(); return; }
  draggedCriterionId = card.dataset.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedCriterionId);
  requestAnimationFrame(() => card.classList.add('is-dragging'));
});

list.addEventListener('dragover', event => {
  const card = event.target.closest('.criterion-card');
  if (!card || card.dataset.id === draggedCriterionId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  list.querySelectorAll('.drop-before,.drop-after').forEach(item => item.classList.remove('drop-before','drop-after'));
  card.classList.add(event.clientY < card.getBoundingClientRect().top + card.offsetHeight / 2 ? 'drop-before' : 'drop-after');
});

list.addEventListener('drop', event => {
  const card = event.target.closest('.criterion-card');
  if (!card) return;
  event.preventDefault();
  const placeAfter = event.clientY >= card.getBoundingClientRect().top + card.offsetHeight / 2;
  reorderCriterion(draggedCriterionId || event.dataTransfer.getData('text/plain'), card.dataset.id, placeAfter);
});

list.addEventListener('dragend', () => {
  draggedCriterionId = null;
  list.querySelectorAll('.is-dragging,.drop-before,.drop-after').forEach(item => item.classList.remove('is-dragging','drop-before','drop-after'));
});

let touchDrag = null;

list.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse') return;
  const handle = event.target.closest('.drag-handle');
  const card = handle?.closest('.criterion-card');
  if (!card) return;
  touchDrag = {pointerId:event.pointerId,sourceId:card.dataset.id,startY:event.clientY,targetId:null,placeAfter:false,active:false};
  handle.setPointerCapture?.(event.pointerId);
});

list.addEventListener('pointermove', event => {
  if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
  if (!touchDrag.active && Math.abs(event.clientY - touchDrag.startY) < 7) return;
  touchDrag.active = true; event.preventDefault();
  list.querySelector(`[data-id="${touchDrag.sourceId}"]`)?.classList.add('is-dragging');
  const card = document.elementFromPoint(event.clientX,event.clientY)?.closest('.criterion-card');
  list.querySelectorAll('.drop-before,.drop-after').forEach(item => item.classList.remove('drop-before','drop-after'));
  if (!card || card.dataset.id === touchDrag.sourceId) { touchDrag.targetId = null; return; }
  touchDrag.targetId = card.dataset.id;
  touchDrag.placeAfter = event.clientY >= card.getBoundingClientRect().top + card.offsetHeight / 2;
  card.classList.add(touchDrag.placeAfter ? 'drop-after' : 'drop-before');
});

function finishTouchDrag(event) {
  if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
  const current = touchDrag; touchDrag = null;
  list.querySelectorAll('.is-dragging,.drop-before,.drop-after').forEach(item => item.classList.remove('is-dragging','drop-before','drop-after'));
  if (current.active && current.targetId) reorderCriterion(current.sourceId,current.targetId,current.placeAfter);
}

list.addEventListener('pointerup', finishTouchDrag);
list.addEventListener('pointercancel', finishTouchDrag);

list.addEventListener('keydown', event => {
  const handle = event.target.closest('.drag-handle');
  if (!handle || !['ArrowUp','ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const card = handle.closest('.criterion-card');
  const index = state.criteria.findIndex(item => item.id === card.dataset.id);
  const target = index + (event.key === 'ArrowUp' ? -1 : 1);
  if (target < 0 || target >= state.criteria.length) return;
  moveCriterion(index, target - index);
  requestAnimationFrame(() => list.children[target]?.querySelector('.drag-handle').focus());
});

list.addEventListener('input', async event => {
  const card = event.target.closest('.criterion-card');
  if (!card) return;
  const item = state.criteria.find(x => x.id === card.dataset.id);
  if (event.target.dataset.field === 'description') item.description=event.target.value.slice(0,1000);
  if (event.target.dataset.field === 'title') item.title = event.target.value;
  if (event.target.dataset.level !== undefined) item.levels[Number(event.target.dataset.level)] = event.target.value;
  if ((event.target.dataset.field === 'title' && event.target.value.length >= 80) ||
      (event.target.dataset.level !== undefined && event.target.value.length >= 240)) {
    showLinkLengthWarning();
  }
  if (event.target.dataset.field === 'weight') {
    if (gradingIsLocked()) return;
    if (!await changeCriterionWeight(item,Number(event.target.value))) {event.target.value=item.weight;return;}
    card.querySelector('.weight-badge').textContent = `${item.weight}×`;
    card.querySelectorAll('.level-field').forEach((label,i)=>{ label.firstChild.textContent=levelTitle(i,item.weight); });
    if (!isSinglePoint()) card.querySelector('.points-preview strong').textContent = `${levelIndices().map(i => i*item.weight).join(' · ')}`;
  }
  scheduleSave();
});

list.addEventListener('change', async event => {
  if (event.target.dataset.field !== 'weight') return;
  const card = event.target.closest('.criterion-card');
  const item = state.criteria.find(item=>item.id === card?.dataset.id);
  if (!item) return;
  if (!await changeCriterionWeight(item,Number(event.target.value))) {event.target.value=item.weight;return;}
  card.querySelector('.weight-badge').textContent = `${item.weight}×`;
  card.querySelectorAll('.level-field').forEach((label,i)=>{label.firstChild.textContent=levelTitle(i,item.weight);});
  if (!isSinglePoint()) card.querySelector('.points-preview strong').textContent=levelIndices().map(i=>i*item.weight).join(' · ');
  scheduleSave();
});

list.addEventListener('click', event => {
  const button = event.target.closest('button');
  const card = event.target.closest('.criterion-card');
  if (!button || !card) return;
  if ((button.classList.contains('duplicate') || button.classList.contains('delete')) && preventLockedGrading()) return;
  const index = state.criteria.findIndex(x => x.id === card.dataset.id);
  if (button.classList.contains('duplicate')) {
      const source = state.criteria[index];
    state.criteria.splice(index + 1, 0, {...source, id: crypto.randomUUID(), levels: [...source.levels]});
    renderEditor(); scheduleSave();
  }
  if (button.classList.contains('delete')) {
    if (state.criteria.length === 1) { state.criteria[0] = blankCriterion(state.levelNames.length); }
    else state.criteria.splice(index, 1);
    renderEditor(); scheduleSave();
  }
});

$('#rubricTitle').addEventListener('input',event => {
  state.title = event.target.value;
  assessmentBook.rubricTitle = state.title;
  assessmentBook.assessments.forEach(item => { item.rubricTitle = state.title; });
  saveAssessmentBook(); scheduleSave();
});
$('#gradeRounding').addEventListener('change',event => { if (preventLockedGrading()) {event.target.value=state.rounding;return;} state.rounding = event.target.value; scheduleSave(); });
$('#gradingNterm').addEventListener('change',event => {
  if (state.grading.mode !== 'nterm' || sharedLinkMode) {renderGradingSettings();return;}
  const n = Number(event.target.value);
  if (!event.target.value.trim() || !Number.isFinite(n) || n<0 || n>2 || Math.abs(n*10-Math.round(n*10))>1e-8) {
    showToast('Kies een N-term van 0,0 tot 2,0 in stappen van 0,1.');renderGradingSettings();return;
  }
  state.grading={mode:'nterm',n};
  renderGradingSettings(); scheduleSave();
  if ($('#fillScreen').classList.contains('active')) renderFill();
  if ($('#classOverviewScreen').classList.contains('active')) renderClassOverview();
});
$('#ntermHelpButton').addEventListener('click',()=>{
  const dialog=$('#ntermHelpDialog');dialog.showModal();dialog.focus({preventScroll:true});dialog.scrollTop=0;
  requestAnimationFrame(()=>{dialog.scrollTop=0;});
});
$('#closeNtermHelp').addEventListener('click',()=>$('#ntermHelpDialog').close());
$('#ntermHelpDialog').addEventListener('click',event=>{
  const dialog=$('#ntermHelpDialog');
  if(event.target!==dialog)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
});
$('#gradingTrial').addEventListener('input',renderGradingTrial);
$('#openConvertRubric').addEventListener('click',()=>showLegacyFormatDialog(true));
$('#cancelConvertRubric').addEventListener('click',()=>$('#convertRubricDialog').close());
$('#confirmConvertRubric').addEventListener('click',()=>convertRubric());
$('#copyWithoutAssessments').addEventListener('click',copyRubricWithoutAssessments);
$('#levelCount').addEventListener('change',async event => {
  const requested=event.target.value, old=isSinglePoint()?'single-point':state.levelNames.length;
  if(requested===String(old))return;
  if (preventLockedGrading() || state.version<5) {event.target.value=old;return;}
  if (requested === 'single-point' || isSinglePoint()) {
    const single=requested==='single-point',count=Number(requested);
    if (!single && ![3,4,5].includes(count)) {event.target.value=old;return;}
    if (!single && state.criteria.some(c=>(c.description||'').length>400)) {showToast('Verkort de beschrijvingen eerst tot maximaal 400 tekens om naar puntniveaus over te stappen.',7000);event.target.value=old;return;}
    const previousState=state;
    if ((single !== isSinglePoint()) && state.criteria.some(c=>c.title.trim()||c.description?.trim()||c.levels.some(t=>t.trim())) && !await confirmRubricTypeChange()) {event.target.value=old;return;}
    if(state!==previousState)return;

    state.criteria=state.criteria.map(c=>single?{id:c.id,title:c.title,description:c.levels[Math.floor(c.levels.length/2)]||'',weight:c.weight,levels:[]}:{id:c.id,title:c.title,levels:Array.from({length:count},(_,i)=>i===Math.floor(count/2)?c.description||'':''),weight:c.weight});
    state.rubricType=single?'single-point':'levels';state.version=single?7:5;state.levelNames=single?[]:pointNames(count);state.grading=single?{mode:'direct'}:{mode:'nterm',n:1};state.rounding='decimal';
    renderEditor();scheduleSave();return;
  }
  const count=Number(requested);
  if (!Number.isInteger(count)||count<3||count>5){event.target.value=old;return;}
  const lostText=count<old&&state.criteria.some(item=>item.levels.slice(count).some(x=>x.trim()));
  if (lostText&&!window.confirm('Verwijderde niveauteksten vervallen. Wil je doorgaan?')){event.target.value=old;return;}
  state.levelNames=pointNames(count);state.criteria.forEach(item=>{item.levels=Array.from({length:count},(_,i)=>item.levels[i]||'');});
  renderEditor();saveAssessmentBook();scheduleSave();
});

document.querySelectorAll('input[name="subjectType"]').forEach(input => {
  input.addEventListener('change', event => setSubjectType(event.target.value));
});

function gradeBands(max) {
  const grouped = new Map();
  for (let score=0;score<=max;score++) { const grade=gradeFor(score,max); if (!grouped.has(grade)) grouped.set(grade,[]); grouped.get(grade).push(score); }
  return [...grouped].map(([grade,scores])=>({grade:String(grade).replace('.',','),range:scores.length===1?String(scores[0]):`${scores[0]}–${scores.at(-1)}`}));
}
function analysisColors() { return [[235,113,70],[29,88,116],[18,61,85],[81,121,96],[128,91,150]]; }
function gradeScaleDescription() { return gradingImportDescription(state); }

function openPreview(currentAssessment = null) {
  const valid = validCriteria();
  if (!state.title.trim()) { showToast('Vul eerst de naam van het project in.'); return; }
  if (!valid.length) { showToast('Vul eerst minimaal één criterium in.'); return; }
  $('#previewTitle').textContent = state.title.trim();
  $('.rubric-table thead tr').innerHTML = `<th>Criterium</th>${state.levelNames.map((name,i)=>`<th id="previewLevel${i+1}">${escapeHtml(name.trim() || `Niveau ${i+1}`)}</th>`).join('')}<th>Score</th>`;
  $('#previewRows').innerHTML = valid.map(item => `<tr>
    <td>${escapeHtml(item.title.trim() || 'Naamloos criterium')}</td>
    ${item.levels.map(text => `<td>${escapeHtml(text.trim() || '-')}</td>`).join('')}
    <td class="score-options">${levelIndices().map(level => `<span class="${currentAssessment?.choices?.[item.id] === level ? 'selected' : ''}">${level * item.weight}</span>`).join('')}</td>
  </tr>`).join('');
  if (isSinglePoint()) {
    $('.rubric-table thead tr').innerHTML='<th>Criterium</th><th>Verbeterpunten</th><th>Dit laat je zien voor een voldoende</th><th>Sterke punten</th><th>Cijfer</th>';
    $('#previewRows').innerHTML=valid.map(item=>`<tr><td>${escapeHtml(item.title)}<br>Weegfactor ${item.weight}×</td><td>${escapeHtml([singlePointFeedbackParts(currentAssessment?.feedback?.[item.id]).improvements,singlePointFeedbackParts(currentAssessment?.feedback?.[item.id]).note].filter(Boolean).join('\n'))}</td><td>${escapeHtml(item.description)}</td><td>${escapeHtml(singlePointFeedbackParts(currentAssessment?.feedback?.[item.id]).strengths)}</td><td>${validChoice(currentAssessment?.choices?.[item.id])?currentAssessment.choices[item.id].toFixed(1).replace('.',','):''}</td></tr>`).join('');
  }
  const max = maxPoints(valid), total = currentAssessment ? assessmentScore(valid,currentAssessment) : '';
  $('#footerMax').textContent = max;
  $('#previewStudent').textContent = currentAssessment?.student || '';
  $('#previewTeacher').textContent = currentAssessment?.teacher || '';
  const previewComment = String(currentAssessment?.comment || '').trim().replace(/\s+/g, ' ');
  $('#previewCommentText').textContent = previewComment;
  $('#previewComment').hidden = !previewComment;
  $('#previewTotal').textContent = total;
  $('#previewGrade').textContent = isAssessmentComplete(currentAssessment,valid) ? gradeFor(total,max).toFixed(1).replace('.',',') : '';
  previewAssessment = currentAssessment;
  const readOnlySharedAssessment = sharedLinkMode && Boolean(currentAssessment);
  $('#backButton').hidden = readOnlySharedAssessment;
  $('#downloadPackage').textContent = sharedLinkMode ? 'PDF downloaden' : 'Rubricpakket downloaden';
  $('.preview-note').textContent = sharedLinkMode
    ? 'Gedeelde rubric. Gegevens uit deze link worden niet online opgeslagen.'
    : 'Download de PDF en het rubricbestand samen in één rubricpakket.';
  const bands = gradeBands(max);
  $('#gradeScale').style.gridTemplateColumns = `27mm repeat(${bands.length},1fr)`;
  $('#gradeScale').innerHTML = `<div class="scale-label"><b>Behaalde punten</b><span>Cijfer</span></div>${bands.map(x => `<div class="grade-cell"><b>${x.range}</b><span>${x.grade}</span></div>`).join('')}`;
  if (bands.length > 22) { $('#gradeScale').style.gridTemplateColumns='1fr'; $('#gradeScale').textContent=gradeScaleDescription(); }
  $('#editor').style.display = 'none'; $('.app-header').style.display = 'none';
  document.body.classList.add('mobile-actions-hidden');
  $('#preview').classList.add('active'); $('#preview').setAttribute('aria-hidden','false');
  document.title = `${state.title || 'Rubric'} – PDF-preview`; window.scrollTo(0,0);
}

function closePreview() {
  $('#preview').classList.remove('active'); $('#preview').setAttribute('aria-hidden','true');
  $('#editor').style.display = ''; $('.app-header').style.display = '';
  document.body.classList.remove('mobile-actions-hidden');
  document.title = 'OnlineRubric';
}

function openHelp() {
  helpReturnView = $('#classOverviewScreen').classList.contains('active') ? 'overview' : $('#fillScreen').classList.contains('active') ? 'fill' : 'editor';
  $('#closeHelpButton').textContent = '← Terug naar de rubric';
  closeMobileMenu(); document.body.classList.add('mobile-actions-hidden');
  $('#fillScreen').classList.remove('active'); $('#fillScreen').setAttribute('aria-hidden','true');
  $('#classOverviewScreen').classList.remove('active'); $('#classOverviewScreen').setAttribute('aria-hidden','true');
  $('#editor').style.display = 'none'; $('.app-header').style.display = '';
  $('#helpScreen').classList.add('active'); $('#helpScreen').setAttribute('aria-hidden','false');
  document.title = 'Uitleg – OnlineRubric'; window.scrollTo(0,0);
}

function closeHelp() {
  $('#helpScreen').classList.remove('active'); $('#helpScreen').setAttribute('aria-hidden','true');
  if (helpReturnView === 'overview') {
    $('#classOverviewScreen').classList.add('active'); $('#classOverviewScreen').setAttribute('aria-hidden','false');
    document.body.classList.remove('mobile-actions-hidden'); setMobileView('results');
    document.title = `${state.title || 'Rubric'} – Resultaten`;
  } else if (helpReturnView === 'fill') {
    $('#fillScreen').classList.add('active'); $('#fillScreen').setAttribute('aria-hidden','false');
    document.body.classList.remove('mobile-actions-hidden'); setMobileView('fill');
    document.title = `${state.title || 'Rubric'} – Online beoordelen`;
  } else {
    $('#editor').style.display = ''; $('.app-header').style.display = '';
    document.body.classList.remove('mobile-actions-hidden'); setMobileView('editor'); document.title = 'OnlineRubric';
  }
  helpReturnView = 'editor'; window.scrollTo(0,0);
}

function applyTheme() {
  document.documentElement.dataset.theme = theme;
  const themeAction = theme === 'dark' ? 'Lichte modus inschakelen' : 'Donkere modus inschakelen';
  [$('#themeToggle'),$('#fillThemeToggle'),$('#overviewThemeToggle')].forEach(button => {
    button.setAttribute('aria-label',themeAction); button.title = themeAction;
    button.setAttribute('aria-pressed', theme === 'dark');
  });
  $('#mobileThemeToggle span').textContent = theme === 'dark' ? 'Licht thema' : 'Donker thema';
  $('#mobileThemeToggle').setAttribute('aria-pressed', theme === 'dark');
}

const SAVE_FILE_TYPES = {
  rubric: [{description:'OnlineRubric-bestand',accept:{'application/octet-stream':['.rubric']}}],
  pdf: [{description:'PDF-document',accept:{'application/pdf':['.pdf']}}],
  zip: [{description:'ZIP-archief',accept:{'application/zip':['.zip']}}],
  csv: [{description:'CSV-bestand',accept:{'text/csv':['.csv']}}]
};

async function chooseSaveTarget(suggestedName, types) {
  if (typeof window.showSaveFilePicker !== 'function') return {suggestedName};
  try {
    const handle = await window.showSaveFilePicker({suggestedName,types});
    return {handle,suggestedName};
  } catch (error) {
    if (error?.name === 'AbortError') return null;
    console.warn('Opslaglocatie kiezen is niet beschikbaar; gewone download wordt gebruikt.', error);
    return {suggestedName};
  }
}

async function saveBlob(blob, target) {
  if (!target) return null;
  if (target.handle) {
    const writable = await target.handle.createWritable();
    await writable.write(blob);
    await writable.close();
    if(Number.isSafeInteger(target.projectRevision)&&target.projectGeneration===fileProjectGeneration)markFileSaved(target.projectRevision);
    return 'saved';
  }
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), {href:url,download:target.suggestedName});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
  if(Number.isSafeInteger(target.projectRevision)&&target.projectGeneration===fileProjectGeneration)markFileSaved(target.projectRevision,'download');
  return 'download';
}

function showSaveToast(result, savedMessage) {
  if ((result === 'saved' || result === 'download') && (savedMessage === 'Rubric opgeslagen.' || savedMessage === 'Klasbestand opgeslagen.' || savedMessage === 'Rubricpakket opgeslagen.' || savedMessage.includes('en het klasbestand'))) { setConversionNeedsSave(false); renderGradingSettings(); }
  showToast(result === 'saved' ? savedMessage : 'Download gestart.');
}

async function exportSettings() {
  const fileName = `${slug(state.title) || 'rubric'}.rubric`;
  const target = await chooseSaveTarget(fileName,SAVE_FILE_TYPES.rubric);
  if (!target) return;
  captureFileRevision(target,!assessmentBook.assessments.some(assessmentHasContent));
  const data = JSON.stringify({...state, subjectType:assessmentBook.subjectType === 'group' ? 'group' : 'student', exportedAt: new Date().toISOString()}, null, 2);
  const blob = new Blob([data], {type:'application/octet-stream'});
  try { showSaveToast(await saveBlob(blob,target),'Rubric opgeslagen.'); }
  catch (error) { console.error(error); showToast('Opslaan is niet gelukt.'); }
}

function studentListExportData() {
  return {
    type:'rubricbouwer-leerlingen',version:1,exportedAt:new Date().toISOString(),
    subjectType:assessmentBook.subjectType === 'group' ? 'group' : 'student',
    className:assessmentBook.className || '',
    students:assessmentBook.assessments.map(item => item.student.trim()).filter(Boolean)
  };
}

function assessmentHasContent(item) {
  return Boolean(item?.student?.trim() || item?.comment?.trim() || Object.keys(item?.choices || {}).length || Object.values(item?.feedback||{}).some(hasCriterionFeedback));
}

async function downloadStudentList() {
  const data = studentListExportData();
  const terms = subjectTerms();
  if (!data.students.length) { showToast(`Vul eerst minimaal één ${terms.singular}naam in.`); return; }
  const className = safeName(data.className) || 'Klas';
  const listName = assessmentBook.subjectType === 'group' ? 'Groepenlijst' : 'Leerlinglijst';
  const fileName = `${listName} ${className}.rubric`;
  const target = await chooseSaveTarget(fileName,SAVE_FILE_TYPES.rubric);
  if (!target) return;
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/octet-stream'});
  try { showSaveToast(await saveBlob(blob,target),`${listName} opgeslagen.`); }
  catch (error) { console.error(error); showToast('Opslaan is niet gelukt.'); }
}

function openRubricExportDialog() {
  updateSubjectTerminology();
  const relevant = assessmentBook.assessments.filter(assessmentHasContent);
  if (!relevant.length) { exportSettings(); return; }
  const studentCount = relevant.filter(item => item.student.trim()).length;
  const completedCount = relevant.filter(item => isAssessmentComplete(item)).length;
  const terms = subjectTerms();
  $('#rubricExportAssessmentCount').textContent = `${studentCount} ${studentCount === 1 ? terms.singular : terms.plural} en ${completedCount} volledige beoordeling${completedCount === 1 ? '' : 'en'}`;
  $('#exportStudentListOnly').disabled = studentCount === 0;
  $('#rubricExportDialog').showModal();
}

function closeRubricExportDialog() {
  $('#rubricExportDialog').close();
}

function buildPdf(valid, max, currentAssessment = null) {
  if (isSinglePoint()) return buildSinglePointPdf(valid,currentAssessment);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const navy = [18, 61, 85], orange = [235, 113, 70];
  pdf.setFont('helvetica', 'bold'); pdf.setTextColor(...orange); pdf.setFontSize(7);
  pdf.text('BEOORDELINGSRUBRIC', 14, 14);
  pdf.setTextColor(...navy); pdf.setFontSize(18);
  pdf.text(state.title.trim(), 14, 22);
  pdf.setDrawColor(...orange); pdf.setLineWidth(.45); pdf.line(14, 26, 283, 26);
  pdf.setFontSize(7.5); pdf.text('Eindcijfer', 241, 14);
  pdf.setDrawColor(...orange); pdf.setLineWidth(.5); pdf.roundedRect(259, 8, 24, 12, 1.4, 1.4);
  if (isAssessmentComplete(currentAssessment,valid)) { pdf.setTextColor(...navy); pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.text(gradeFor(assessmentScore(valid,currentAssessment),max).toFixed(1).replace('.',','),271,15.7,{align:'center'}); }
  const comment = String(currentAssessment?.comment || '').trim().replace(/\s+/g, ' ');
  pdf.setDrawColor(82,101,109); pdf.setLineWidth(.25);
  pdf.text(`Naam ${subjectTerms().singular}`, 14, 35); pdf.line(41, 35, 142, 35);
  pdf.text('Docent', 154, 35); pdf.line(169, 35, 283, 35);
  if (currentAssessment) { pdf.setFont('helvetica','normal'); pdf.setTextColor(...navy); pdf.text(currentAssessment.student || '',43,34); pdf.text(currentAssessment.teacher || '',171,34); }
  if (comment) {
    const commentLabel = 'Toelichting:';
    pdf.setFontSize(8); pdf.setFont('helvetica','bold'); pdf.setTextColor(...orange); pdf.text(commentLabel,14,40);
    const commentX = 14 + pdf.getTextWidth(commentLabel) + 2;
    pdf.setFont('helvetica','normal'); pdf.setTextColor(...navy);
    const commentWidth = pdf.getTextWidth(comment), availableCommentWidth = 283 - commentX;
    if (commentWidth > availableCommentWidth) pdf.setFontSize(8 * availableCommentWidth / commentWidth);
    pdf.text(comment,commentX,40);
  }
  const headers = ['Criterium', ...state.levelNames.map((x, i) => x.trim() || `Niveau ${i + 1}`), 'Score'];
  const rows = valid.map(item => [item.title.trim() || 'Naamloos criterium', ...item.levels.map(x => x.trim() || '-'), '']);
  pdf.autoTable({
    startY: comment ? 44 : 40, head: [headers], body: rows, margin: {left:14,right:14,bottom:35},
    styles: {font:'helvetica',fontSize:7.2,cellPadding:comment ? 1.9 : 2.1,valign:'middle',lineColor:[203,211,214],lineWidth:.2,textColor:[24,48,62]},
    headStyles: {fillColor:navy,textColor:255,fontStyle:'bold',halign:'center'},
    alternateRowStyles: {fillColor:[241,245,246]},
    columnStyles: Object.fromEntries([[0,{cellWidth:43,fontStyle:'bold'}],...levelIndices().map(i=>[i+1,{cellWidth:192/state.levelNames.length}]),[state.levelNames.length+1,{cellWidth:34,halign:'center',fontStyle:'bold'}]]),
    didDrawCell(data) {
      if (data.section !== 'body' || data.column.index !== state.levelNames.length+1) return;
      const item = valid[data.row.index], values = levelIndices().map(i=>i*item.weight);
      const centerY = data.cell.y + data.cell.height / 2, spacing = Math.min(9,28/values.length);
      values.forEach((value, i) => {
        const x = data.cell.x + data.cell.width / 2 + (i - (values.length-1)/2) * spacing;
        const selected = currentAssessment?.choices?.[item.id] === i;
        pdf.setDrawColor(...(selected ? orange : [145,160,165])); pdf.setLineWidth(.25);
        if (selected) pdf.setFillColor(...orange);
        pdf.circle(x,centerY,Math.min(3,spacing/2-.2),selected ? 'FD' : 'S');
        pdf.setTextColor(...(selected ? [255,255,255] : [24,48,62])); pdf.setFont('helvetica','bold'); pdf.setFontSize(6.5);
        pdf.text(String(value),x,centerY+1.1,{align:'center'});
      });
    }
  });
  const totalY = pdf.lastAutoTable.finalY + 5;
  pdf.setTextColor(...navy); pdf.setFont('helvetica','bold'); pdf.setFontSize(7);
  pdf.text('Totaalscore',249,totalY); pdf.setDrawColor(82,101,109); pdf.line(249,totalY+5,271,totalY+5);
  pdf.setFont('helvetica','normal'); pdf.text(`/ ${max}`,274,totalY+5);
  if (currentAssessment) { pdf.setFont('helvetica','bold'); pdf.text(String(assessmentScore(valid,currentAssessment)),260,totalY+4,{align:'center'}); }
  if (gradeBands(max).length > 22) { pdf.setFontSize(7); pdf.text(gradeScaleDescription(),148.5,195,{align:'center'}); } else {
  const bands = gradeBands(max), labelW = 27, scaleW = 230, cellW = (scaleW-labelW) / bands.length, left = (297-scaleW)/2, top = 190;
  pdf.setFillColor(...navy); pdf.rect(left,top,labelW,6,'F'); pdf.setDrawColor(187,199,202); pdf.rect(left,top,labelW,12);
  pdf.setTextColor(255); pdf.setFont('helvetica','bold'); pdf.setFontSize(4.7); pdf.text('BEHAALDE PUNTEN',left+labelW/2,top+3.9,{align:'center'});
  pdf.setTextColor(...navy); pdf.setFontSize(5.5); pdf.text('CIJFER',left+labelW/2,top+10,{align:'center'});
  bands.forEach((band, i) => {
    const x = left + labelW + i * cellW;
    pdf.setFillColor(...navy); pdf.rect(x,top,cellW,6,'F');
    pdf.setDrawColor(187,199,202); pdf.rect(x,top,cellW,12);
    pdf.setTextColor(255); pdf.setFont('helvetica','bold'); pdf.setFontSize(4.5); pdf.text(band.range,x+cellW/2,top+4,{align:'center'});
    pdf.setTextColor(...navy); pdf.setFontSize(5.5); pdf.text(band.grade,x+cellW/2,top+10,{align:'center'});
  });
  }
  pdf.setProperties({title: state.title || 'Rubric', subject:'Printbare beoordelingsrubric', creator:'OnlineRubric'});
  return pdf;
}

async function downloadPackage() {
  const valid = validCriteria();
  if (!valid.length) { showToast('Vul eerst minimaal één criterium in.'); return; }
  const folderName = safeName(state.title) || 'Rubric';
  const target = await chooseSaveTarget(`${folderName}.zip`,SAVE_FILE_TYPES.zip);
  if (!target) return;
  captureFileRevision(target,!assessmentBook.assessments.some(assessmentHasContent));
  const button = $('#downloadPackage'), original = button.textContent;
  button.disabled = true; button.textContent = 'Pakket maken…';
  try {
    const max = maxPoints(valid);
    const zip = new JSZip(), folder = zip.folder(folderName);
    folder.file(`${folderName}.pdf`, buildPdf(valid, max).output('arraybuffer'));
    folder.file(`${folderName}.rubric`, JSON.stringify({...state, subjectType:assessmentBook.subjectType === 'group' ? 'group' : 'student', exportedAt:new Date().toISOString()}, null, 2));
    const blob = await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
    showSaveToast(await saveBlob(blob,target),'Rubricpakket opgeslagen.');
  } catch (error) { console.error(error); showToast('Downloaden is niet gelukt.'); }
  finally { button.disabled = false; button.textContent = original; }
}

async function downloadPreviewPdf() {
  const valid = validCriteria();
  if (!valid.length) { showToast('Deze rubric bevat geen criteria.'); return; }
  const studentSuffix = previewAssessment?.student ? ` - ${safeName(previewAssessment.student)}` : '';
  const fileName = `${safeName(state.title) || 'Rubric'}${studentSuffix}.pdf`;
  const target = await chooseSaveTarget(fileName,SAVE_FILE_TYPES.pdf);
  if (!target) return;
  try {
    showSaveToast(await saveBlob(buildPdf(valid,maxPoints(valid),previewAssessment).output('blob'),target),'PDF opgeslagen.');
  } catch (error) { console.error(error); showToast('Opslaan is niet gelukt.'); }
}

function safeName(value) { return String(value).trim().replace(/[<>:"/\\|?*\x00-\x1F]/g,'-').replace(/[. ]+$/,'').slice(0,80); }

function assessmentFileBase() {
  const title = safeName(state.title) || 'Rubric';
  const className = safeName(assessmentBook.className);
  return className ? `${title} - ${className}` : title;
}

function openFill() {
  const valid = validCriteria();
  if (!state.title.trim() || !valid.length) { showToast('Vul eerst de projectnaam en minimaal één criterium in.'); return; }
  assessmentBook.rubricTitle = state.title;
  studentRenameMode = false; closeMobileMenu(); document.body.classList.remove('mobile-actions-hidden'); setMobileView('fill');
  $('#editor').style.display = 'none'; $('.app-header').style.display = 'none'; $('#preview').classList.remove('active');
  $('#classOverviewScreen').classList.remove('active'); $('#classOverviewScreen').setAttribute('aria-hidden','true');
  $('#fillScreen').classList.add('active'); $('#fillScreen').setAttribute('aria-hidden','false');
  renderFill(); window.scrollTo(0,0);
}

function closeFill() {
  renderEditor();
  $('#fillScreen').classList.remove('active'); $('#fillScreen').setAttribute('aria-hidden','true');
  $('#classOverviewScreen').classList.remove('active'); $('#classOverviewScreen').setAttribute('aria-hidden','true');
  $('#editor').style.display = ''; $('.app-header').style.display = ''; document.body.classList.remove('mobile-actions-hidden'); setMobileView('editor'); document.title = 'OnlineRubric';
}

function openClassOverview() {
  assessmentBook.rubricTitle = state.title;
  classOverviewReturnView = $('#fillScreen').classList.contains('active') ? 'fill' : 'editor';
  closeMobileMenu(); saveAssessmentBook(); document.body.classList.remove('mobile-actions-hidden'); setMobileView('results');
  $('#editor').style.display = 'none'; $('.app-header').style.display = 'none'; $('#preview').classList.remove('active');
  $('#fillScreen').classList.remove('active'); $('#fillScreen').setAttribute('aria-hidden','true');
  $('#classOverviewScreen').classList.add('active'); $('#classOverviewScreen').setAttribute('aria-hidden','false');
  renderClassOverview(); document.title = `${state.title || 'Rubric'} – Resultaten`; window.scrollTo(0,0);
}

function closeClassOverview() {
  if (classOverviewReturnView === 'fill') openFill();
  else closeFill();
}

function sortAssessmentsByStudentName() {
  assessmentBook.assessments.sort((left, right) => {
    const leftName = String(left.student || '').trim();
    const rightName = String(right.student || '').trim();
    if (!leftName) return rightName ? 1 : 0;
    if (!rightName) return -1;
    return leftName.localeCompare(rightName, 'nl-NL', {sensitivity:'base',numeric:true});
  });
}

let pendingRubricTypeChange=null;
function confirmRubricTypeChange() {
  return new Promise(resolve=>{pendingRubricTypeChange=resolve;$('#rubricTypeChangeDialog').showModal();});
}
function finishRubricTypeChange(approved) {
  const resolve=pendingRubricTypeChange;pendingRubricTypeChange=null;$('#rubricTypeChangeDialog').close();resolve?.(approved);
}
function singlePointWeightBadge(item) {
  return `<div class="weight-box sp-weight-box sp-weight-fixed"><div class="weight-head"><span>Weegfactor</span><span class="weight-badge">${item.weight}×</span></div></div>`;
}
function singlePointAssessmentCard(item,current,readOnly=false) {
  const value=current.choices?.[item.id],graded=validChoice(value),feedback=singlePointFeedbackParts(current.feedback?.[item.id]);
  const min=singlePointDisplayMinimum(current),id=`sp-${readOnly?'shared':'fill'}-${item.id}`,shown=graded?value.toFixed(1).replace('.',','):'Nog niet beoordeeld';
  const field=(part,title,placeholder)=>`<div class="sp-feedback-field sp-${part}">${readOnly?`<div class="sp-field-label">${title}</div><div class="sp-feedback-text">${escapeHtml(feedback[part])}</div>`:`<label class="sp-field-label" for="${escapeHtml(id)}-${part}">${title} <small>(optioneel)</small></label><textarea id="${escapeHtml(id)}-${part}" data-sp-feedback="${part}" maxlength="1000" placeholder="${placeholder}">${escapeHtml(feedback[part])}</textarea>`}</div>`;
  return `<article class="sp-assessment-card ${min===0?'sp-legacy-scale':''}" data-sp-id="${escapeHtml(item.id)}" data-sp-min="${min}"><header class="sp-card-heading"><h3>${escapeHtml(item.title||'Naamloos criterium')}</h3>${singlePointWeightBadge(item)}</header><div class="sp-card-content"><div class="sp-assessment-fields">${field('improvements','Verbeterpunten','Wat kan nog beter?')}<div class="sp-center-criterion"><div class="sp-field-label">Dit laat je zien voor een voldoende</div><div class="sp-reference-text">${escapeHtml(item.description||'-')}</div>${feedback.note?`<div class="sp-legacy-note"><strong>Feedback (eerdere versie)</strong><p>${escapeHtml(feedback.note)}</p></div>`:''}</div>${field('strengths','Sterke punten','Wat gaat al goed?')}</div><div class="sp-score-area"><div class="sp-score-heading">${readOnly?'<span>Beoordeling</span>':`<label for="${escapeHtml(id)}-score">Beoordeling</label>`}${readOnly?'':`<output class="sp-score-value" aria-live="polite">${shown}</output>`}</div>${readOnly?`<div class="sp-fixed-range" role="img" aria-label="${graded?`Cijfer ${shown} op een schaal van ${min} tot 10`:'Nog niet beoordeeld'}"><span class="sp-anchor-mark" aria-hidden="true"></span><div class="sp-fixed-track">${graded?'<span class="sp-fixed-fill"></span>':''}</div>${graded?'<span class="sp-fixed-thumb"></span>':''}</div>`:`<div class="sp-range-wrap"><span class="sp-anchor-mark" aria-hidden="true"></span><input id="${escapeHtml(id)}-score" type="range" data-sp-score min="${min}" max="10" step="0.1" value="${graded?value:5.5}" aria-label="Cijfer voor ${escapeHtml(item.title||'dit criterium')}" aria-valuetext="${shown}"></div>`}<div class="sp-score-scale" aria-hidden="true"><span>${readOnly?'Onvoldoende':min}</span><span>${readOnly?'Voldoende':'5,5'}</span><span>${readOnly?'Uitstekend':'10'}</span></div>${readOnly?'':`<div class="sp-score-actions"><button type="button" class="button button-ghost" data-sp-baseline ${graded?'hidden':''}>5,5 toekennen</button><button type="button" class="button button-ghost" data-sp-clear ${graded?'':'hidden'}>Beoordeling wissen</button></div>`}</div></div></article>`;
}
function applySinglePointSliderPositions(container,current) {
  container.querySelectorAll('[data-sp-id]').forEach(card=>{const value=current.choices?.[card.dataset.spId];if(!validChoice(value))return;const min=Number(card.dataset.spMin);const input=card.querySelector('[data-sp-score]');if(input)input.style.setProperty('--sp-ratio',String(singlePointRatio(value,min)));const fill=card.querySelector('.sp-fixed-fill'),thumb=card.querySelector('.sp-fixed-thumb');if(fill)fill.style.width=`${singlePointRatio(value,min)*100}%`;if(thumb)thumb.style.left=`${singlePointRatio(value,min)*100}%`;});
}
function updateSinglePointLiveResult() {
  const valid=validCriteria(),answered=valid.filter(c=>validChoice(assessment.choices?.[c.id])).length;
  $('#fillGrade').textContent=valid.length&&answered===valid.length?gradeFor(assessmentScore(valid),maxPoints(valid)).toFixed(1).replace('.',','):'-';
  const progress=$('#assessmentProgress');if(progress)progress.textContent=`${answered} van ${valid.length} ${valid.length===1?'criterium':'criteria'} beoordeeld`;
  const select=$('#studentSelect');
  const selected=select.selectedOptions?.[0];if(selected){const index=assessmentBook.assessments.findIndex(a=>a.id===assessment.id);selected.textContent=`${valid.length&&answered===valid.length?'✓':'○'} ${index+1}. ${assessment.student||'Naam nog invullen'}`;}
}
function setSinglePointChoice(id,value) {
  if (!isSinglePoint() || sharedLinkMode || !validCriteria().some(c=>c.id===id) || (value!==undefined&&!validChoice(value))) return false;
  assessment.choices ||= {};
  if (value===undefined)delete assessment.choices[id];else assessment.choices[id]=value;
  saveAssessmentBook();updateSinglePointLiveResult();return true;
}
function refreshSinglePointCard(card) {
  const value=assessment.choices?.[card.dataset.spId],graded=validChoice(value),text=graded?value.toFixed(1).replace('.',','):'Nog niet beoordeeld';
  card.querySelector('.sp-score-value').textContent=text;
  card.querySelector('[data-sp-score]').setAttribute('aria-valuetext',text);
  card.querySelector('[data-sp-score]').style.setProperty('--sp-ratio',String(singlePointRatio(graded?value:5.5,Number(card.dataset.spMin))));
  card.querySelector('[data-sp-baseline]').hidden=graded;card.querySelector('[data-sp-clear]').hidden=!graded;
}
function singlePointAnalysisMarkup(valid,named) {
  return valid.map(c=>{
    const grades=named.map(a=>a.choices?.[c.id]).filter(validChoice),mean=grades.length?grades.reduce((s,n)=>s+n,0)/grades.length:null;
    return `<div class="sp-analysis-row"><strong>${escapeHtml(c.title||'Naamloos criterium')}</strong><span>${mean===null?'Nog niet beoordeeld':`${mean.toFixed(1).replace('.',',')} gemiddeld · ${grades.length} beoordeeld`}</span></div>`;
  }).join('') || '<p class="overview-empty">Deze rubric bevat nog geen criteria.</p>';
}

function renderFill() {
  const valid = validCriteria();
  updateSubjectTerminology();
  $('#fillPageTitle').textContent = state.title || 'Naamloze rubric';
  sortAssessmentsByStudentName();
  const activeIndex = assessmentBook.assessments.findIndex(item => item.id === assessment.id);
  $('#studentSelect').innerHTML = assessmentBook.assessments.map((item,index) => {
    const complete = valid.length && valid.every(criterion => validChoice(item.choices?.[criterion.id]));
    return `<option value="${escapeHtml(item.id)}" ${item.id === assessment.id ? 'selected' : ''}>${complete ? '✓' : '○'} ${index + 1}. ${escapeHtml(item.student || 'Naam nog invullen')}</option>`;
  }).join('');
  $('#studentCounter').textContent = `${subjectTerms().Singular} ${activeIndex + 1} van ${assessmentBook.assessments.length}`;
  $('#removeStudentButton').disabled = assessmentBook.assessments.length === 1;
  $('#className').value = assessmentBook.className || '';
  $('#teacherName').value = assessmentBook.teacherName || '';
  $('#studentName').value = assessment.student || '';
  $('#studentSelectMode').hidden = studentRenameMode;
  $('#studentEditMode').hidden = !studentRenameMode;
  $('#assessmentComment').value = assessment.comment || '';
  $('#assessmentCommentCount').textContent = `${(assessment.comment || '').length}/160`;
  $('#fillCriteria').innerHTML = isSinglePoint() ? valid.map(item=>singlePointAssessmentCard(item,assessment,false)).join('') : valid.map(item => `<article class="fill-row" data-id="${escapeHtml(item.id)}"><div class="fill-row-title">${escapeHtml(item.title || 'Naamloos criterium')}</div>${item.levels.map((text,i) => `<button class="level-choice ${assessment.choices?.[item.id] === i ? 'selected' : ''}" data-level="${i}"><small>${escapeHtml(levelTitle(i,item.weight))}</small>${escapeHtml(text || '-')}<b>${i*item.weight}</b></button>`).join('')}</article>`).join('');
  const answered = valid.filter(item => validChoice(assessment.choices?.[item.id])).length, max = maxPoints(valid), total = assessmentScore(valid);
  $('#fillTotal').textContent = `${total}/${max}`;
  $('#fillGrade').textContent = valid.length && answered === valid.length ? gradeFor(total,max).toFixed(1).replace('.',',') : '-';
  $('#fillCriteria').style.setProperty('--level-count',state.levelNames.length);
  if(isSinglePoint())applySinglePointSliderPositions($('#fillCriteria'),assessment);
  saveAssessmentBook();
}

function beginStudentRename() {
  studentRenameMode = true;
  $('#studentName').value = assessment.student || '';
  $('#studentSelectMode').hidden = true;
  $('#studentEditMode').hidden = false;
  $('#studentName').focus();
  $('#studentName').select();
}

function cancelStudentRename() {
  studentRenameMode = false;
  $('#studentName').value = assessment.student || '';
  $('#studentEditMode').hidden = true;
  $('#studentSelectMode').hidden = false;
  $('#editStudentNameButton').focus();
}

function saveStudentRename() {
  assessment.student = $('#studentName').value.trim().slice(0,60);
  studentRenameMode = false;
  renderFill();
  $('#editStudentNameButton').focus();
}

function openSharedAssessment(currentAssessment) {
  updateSubjectTerminology();
  const valid = validCriteria();
  const complete = isAssessmentComplete(currentAssessment, valid);
  const answered = valid.filter(item => validChoice(currentAssessment.choices?.[item.id])).length;
  const hasPersonalDetails = Boolean(String(currentAssessment.student || '').trim() || String(currentAssessment.teacher || '').trim() || String(currentAssessment.comment || '').trim());
  const showSummary = complete || answered > 0 || hasPersonalDetails;
  previewAssessment = currentAssessment;
  document.documentElement.dataset.theme = 'light';
  document.body.classList.add('mobile-actions-hidden');
  $('#editor').style.display = 'none';
  $('.app-header').style.display = 'none';
  $('#preview').classList.remove('active');
  $('#fillScreen').classList.remove('active');
  $('#sharedProjectTitle').textContent = state.title;
  $('#sharedViewLabel').textContent = complete ? 'Gedeelde beoordeling' : 'Gedeelde rubric';
  $('#sharedSummary').hidden = !showSummary;
  $('#sharedLiveResult').hidden = !complete && answered === 0;
  $('#sharedStudentName').textContent = currentAssessment.student || '-';
  $('#sharedTeacherName').textContent = currentAssessment.teacher || '-';
  const comment = String(currentAssessment.comment || '').trim();
  $('#sharedCommentText').textContent = comment;
  $('#sharedComment').hidden = !comment;
  $('#sharedCriteria').innerHTML = isSinglePoint() ? valid.map(item=>singlePointAssessmentCard(item,currentAssessment,true)).join('') : valid.map(item => `<article class="fill-row" data-id="${escapeHtml(item.id)}">
    <div class="fill-row-title">${escapeHtml(item.title || 'Naamloos criterium')}</div>
    ${item.levels.map((text, i) => {
      const selected = currentAssessment.choices?.[item.id] === i;
      const levelName = levelTitle(i,item.weight);
      const points = i * item.weight;
      const label = `${levelName}: ${text || '-'}; ${points} ${points === 1 ? 'punt' : 'punten'}${selected ? '; geselecteerd' : ''}`;
      return `<div class="level-choice ${selected ? 'selected' : ''}" role="group" aria-label="${escapeHtml(label)}">
        <small>${escapeHtml(levelName)}</small>${escapeHtml(text || '-')}<b>${points}</b>
      </div>`;
    }).join('')}
  </article>`).join('');
  const max = maxPoints(valid), total = assessmentScore(valid, currentAssessment);
  if(isSinglePoint())applySinglePointSliderPositions($('#sharedCriteria'),currentAssessment);
  $('#sharedTotal').textContent = `${total}/${max}`;
  $('#sharedGrade').textContent = complete ? gradeFor(total, max).toFixed(1).replace('.', ',') : '-';
  $('#sharedCriteria').style.setProperty('--level-count',state.levelNames.length);
  $('#sharedAssessmentScreen').classList.add('active');
  $('#sharedAssessmentScreen').setAttribute('aria-hidden', 'false');
  document.title = `${state.title || 'Rubric'} – ${complete ? 'Gedeelde beoordeling' : 'Gedeelde rubric'}`;
  window.scrollTo(0, 0);
}

function addStudentAssessment() {
  const next = blankAssessment(assessmentBook.teacherName || '');
  next.rubricTitle = state.title;
  assessmentBook.assessments.push(next); assessmentBook.activeId = next.id; assessment = next;
  renderFill(); beginStudentRename();
}

function selectStudentAssessment(id) {
  const selected = assessmentBook.assessments.find(item => item.id === id); if (!selected) return;
  studentRenameMode = false; assessmentBook.activeId = id; assessment = selected; renderFill();
}

function removeStudentAssessment(id) {
  if (assessmentBook.assessments.length === 1) return;
  const index = assessmentBook.assessments.findIndex(item => item.id === id); if (index < 0) return;
  assessmentBook.assessments.splice(index,1);
  assessment = assessmentBook.assessments[Math.min(index, assessmentBook.assessments.length - 1)];
  studentRenameMode = false; assessmentBook.activeId = assessment.id; renderFill();
}

function namedAssessments() {
  return assessmentBook.assessments.filter(item => item.student.trim()).slice().sort((left,right) => left.student.localeCompare(right.student,'nl-NL',{sensitivity:'base',numeric:true}));
}

function openAssessmentDownloadDialog() {
  updateSubjectTerminology();
  const valid = validCriteria(), named = namedAssessments();
  const completed = named.filter(item => isAssessmentComplete(item,valid));
  $('#completedAssessmentDownloadCount').textContent = `(${completed.length})`;
  $('#allAssessmentDownloadCount').textContent = `(${named.length})`;
  $('#downloadCompletedAssessments').disabled = completed.length === 0;
  $('#downloadEveryAssessment').disabled = named.length === 0;
  $('#assessmentDownloadDialog').showModal();
}

function closeAssessmentDownloadDialog() {
  $('#assessmentDownloadDialog').close();
}

function openResultsPdfDialog() {
  const hasStudents = namedAssessments().length > 0;
  $('#downloadResultsListOnly').disabled = !hasStudents;
  $('#downloadResultsWithStats').disabled = !hasStudents;
  $('#resultsPdfDialog').showModal();
}

function closeResultsPdfDialog() { $('#resultsPdfDialog').close(); }

function openResultsCsvDialog() {
  $('#csvIncludePoints').checked = !isSinglePoint();$('#csvIncludePoints').disabled=isSinglePoint();
  $('#csvIncludeComments').checked = true;
  $('#csvIncludeShareLinks').checked = true;
  $('#resultsCsvDialog').showModal();
}

function closeResultsCsvDialog() { $('#resultsCsvDialog').close(); }

async function downloadAssessmentPdfs(includeIncomplete) {
  const valid = validCriteria(), named = namedAssessments();
  const completed = named.filter(item => isAssessmentComplete(item,valid));
  const selected = includeIncomplete ? named : completed;
  const terms = subjectTerms();
  if (!selected.length) { showToast(includeIncomplete ? `Vul eerst minimaal één ${terms.singular}naam in.` : `Rond eerst minimaal één beoordeling van een ${terms.singular} volledig af.`); return; }
  const folderName = assessmentFileBase();
  const suffix = includeIncomplete ? `alle ${terms.singular}-PDF’s` : `voltooide ${terms.singular}-PDF’s`;
  const target = await chooseSaveTarget(`${folderName} - ${suffix}.zip`,SAVE_FILE_TYPES.zip);
  if (!target) return;
  captureFileRevision(target);
  const button = $('#downloadAllButton');
  button.disabled = true; button.setAttribute('aria-busy','true');
  try {
    const zip = new JSZip(), folder = zip.folder(folderName);
    selected.forEach((item,index) => {
      const order = String(index + 1).padStart(2,'0');
      folder.file(`${order} - ${safeName(item.student) || `${terms.Singular} ${index + 1}`}.pdf`, buildPdf(valid,maxPoints(valid),item).output('arraybuffer'));
    });
    folder.file(`${folderName} - beoordelingen.rubric`, JSON.stringify(assessmentExportData(), null, 2));
    const blob = await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
    const result = await saveBlob(blob,target);
    showSaveToast(result,`${selected.length} ${terms.singular}-PDF${selected.length === 1 ? '' : '’s'} en het klasbestand opgeslagen.`);
  } catch (error) { console.error(error); showToast('De gezamenlijke download is niet gelukt.'); }
  finally { button.disabled = false; button.removeAttribute('aria-busy'); }
}

async function downloadSingleAssessmentPdf(targetAssessment, requireComplete = false) {
  const valid = validCriteria();
  if (!targetAssessment?.student?.trim()) { showToast(`Vul eerst de naam van de ${subjectTerms().singular} in.`); return; }
  if (requireComplete && !isAssessmentComplete(targetAssessment,valid)) { showToast(`Vul eerst alle criteria voor deze ${subjectTerms().singular} in.`); return; }
  const fileName = `${assessmentFileBase()} - ${safeName(targetAssessment.student)}.pdf`;
  const target = await chooseSaveTarget(fileName,SAVE_FILE_TYPES.pdf);
  if (!target) return;
  try { showSaveToast(await saveBlob(buildPdf(valid,maxPoints(valid),targetAssessment).output('blob'),target),'PDF opgeslagen.'); }
  catch (error) { console.error(error); showToast('Opslaan is niet gelukt.'); }
}

function gradeListData() {
  const valid = validCriteria(), max = maxPoints(valid);
  const rows = namedAssessments().map(item => {
    const total = assessmentScore(valid,item), complete = isAssessmentComplete(item,valid);
    return {id:item.id,student:item.student,total,max,complete,grade:complete ? gradeFor(total,max) : null,comment:String(item.comment || '').trim(),assessment:item};
  });
  const completed = rows.filter(item => item.complete);
  const sufficient = completed.filter(item => item.grade >= 5.5).length;
  const sortedGrades = completed.map(item => item.grade).sort((left,right) => left-right);
  const middle = Math.floor(sortedGrades.length / 2);
  const median = sortedGrades.length ? (sortedGrades.length % 2 ? sortedGrades[middle] : (sortedGrades[middle - 1] + sortedGrades[middle]) / 2) : null;
  return {
    rows,completedCount:completed.length,
    average:completed.length ? completed.reduce((sum,item) => sum + item.grade,0) / completed.length : null,
    median,sufficient,insufficient:completed.length - sufficient
  };
}

function renderClassOverview() {
  updateSubjectTerminology();
  const data = gradeListData(), valid = validCriteria(), named = namedAssessments();
  $('#resultsPageTitle').textContent = state.title || 'Naamloze rubric';
  const percentage = value => data.completedCount ? Math.round(value / data.completedCount * 100) : 0;
  $('#overviewCompleted').textContent = `${data.completedCount} van ${data.rows.length}`;
  $('#overviewAverage').textContent = data.average === null ? '-' : data.average.toFixed(1).replace('.',',');
  $('#overviewMedian').textContent = data.median === null ? '-' : data.median.toFixed(1).replace('.',',');
  $('#overviewSufficient').textContent = `${data.sufficient} · ${percentage(data.sufficient)}%`;
  $('#overviewInsufficient').textContent = `${data.insufficient} · ${percentage(data.insufficient)}%`;

  const gradeCounts = data.rows.filter(item => item.complete).reduce((counts,item) => {
    const label = item.grade.toFixed(1).replace('.',','); counts.set(label,(counts.get(label) || 0) + 1); return counts;
  },new Map());
  const gradeEntries = [...gradeCounts.entries()].sort((left,right) => Number(left[0].replace(',','.')) - Number(right[0].replace(',','.')));
  const largestGradeCount = Math.max(0,...gradeEntries.map(([,count]) => count));
  $('#gradeDistribution').innerHTML = gradeEntries.length ? gradeEntries.map(([grade,count]) => `<div class="distribution-row"><span>${escapeHtml(grade)}</span><div class="distribution-track"><div class="distribution-bar" data-width="${count/largestGradeCount*100}"></div></div><b>${count}</b></div>`).join('') : `<p class="overview-empty">Er zijn nog geen volledig beoordeelde ${subjectTerms().plural}.</p>`;
  $('#gradeDistribution').querySelectorAll('[data-width]').forEach(bar => { bar.style.width = `${bar.dataset.width}%`; });

  $('#criteriaAnalysisHeading').textContent=isSinglePoint()?'Gemiddeld cijfer per criterium':'Verdeling per criterium';
  $('#criteriaAnalysisLegend').innerHTML = state.levelNames.map((name,index) => `<span><i class="analysis-level-${index}"></i>${escapeHtml(name.trim() || `Niveau ${index + 1}`)}</span>`).join('');
  $('#criteriaAnalysis').innerHTML = isSinglePoint() ? singlePointAnalysisMarkup(valid,named) : valid.length ? valid.map(criterion => {
    const counts = Array(state.levelNames.length).fill(0);
    named.forEach(item => { const choice = item.choices?.[criterion.id]; if (Number.isInteger(choice) && validChoice(choice)) counts[choice] += 1; });
    const answered = counts.reduce((sum,count) => sum + count,0);
    const segments = counts.map((count,index) => {
      if (!count || !answered) return '';
      const share = count / answered * 100;
      return `<span class="criterion-analysis-segment analysis-level-${index}" data-width="${share}" title="${escapeHtml(state.levelNames[index] || `Niveau ${index + 1}`)}: ${count}">${share >= 13 ? `${Math.round(share)}%` : ''}</span>`;
    }).join('');
    return `<div class="criterion-analysis-row"><strong title="${escapeHtml(criterion.title)}">${escapeHtml(criterion.title || 'Naamloos criterium')}</strong><div class="criterion-analysis-track">${segments}</div></div>`;
  }).join('') : '<p class="overview-empty">Deze rubric bevat nog geen criteria.</p>';
  $('#criteriaAnalysis').querySelectorAll('[data-width]').forEach(segment => { segment.style.width = `${segment.dataset.width}%`; });

  $('#webGradeListBody').innerHTML = data.rows.length ? data.rows.map(item => {
    const id = item.id || '';
    const grade = item.grade === null ? '' : item.grade.toFixed(1).replace('.',',');
    return `<tr><td><button class="student-row-link" type="button" data-action="open" data-id="${escapeHtml(id)}">${escapeHtml(item.student)}</button></td><td>${item.total}/${item.max}</td><td>${grade}</td><td>${escapeHtml(item.comment)}</td><td><div class="grade-row-actions"><button type="button" data-action="pdf" data-id="${escapeHtml(id)}" aria-label="PDF van ${escapeHtml(item.student)} downloaden" title="PDF downloaden"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg></button><button type="button" data-action="share" data-id="${escapeHtml(id)}" aria-label="Deellink voor ${escapeHtml(item.student)} kopiëren" title="Deellink kopiëren"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg></button></div></td></tr>`;
  }).join('') : `<tr><td colspan="5"><p class="overview-empty">Voeg eerst ${subjectTerms().plural} toe bij Invullen.</p></td></tr>`;
}

function gradeListFileBase() {
  const className = safeName(assessmentBook.className), title = safeName(state.title) || 'Rubric';
  return ['Cijferlijst',className,title].filter(Boolean).join(' - ');
}

function pdfContext() {
  return [assessmentBook.className && `Klas: ${assessmentBook.className}`,assessmentBook.teacherName && `Docent: ${assessmentBook.teacherName}`].filter(Boolean).join('   ·   ');
}

function drawResultsPdfHeader(pdf, label) {
  const navy = [18,61,85], orange = [235,113,70], muted = [97,114,123];
  pdf.setFont('helvetica','bold'); pdf.setTextColor(...orange); pdf.setFontSize(7); pdf.text(label.toUpperCase(),14,13);
  pdf.setTextColor(...navy); pdf.setFontSize(17); pdf.text(state.title.trim() || 'Rubric',14,21);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(8); pdf.setTextColor(...muted);
  const context = pdfContext(); if (context) pdf.text(context,14,27);
}

function addStatisticsPdfPage(pdf, addPage = false) {
  if (addPage) pdf.addPage('a4','landscape');
  const data = gradeListData(), valid = validCriteria(), named = namedAssessments();
  const navy = [18,61,85], navy2 = [29,88,116], orange = [235,113,70], sky = [220,235,240], canvas = [238,242,242], muted = [97,114,123], white = [255,255,255];
  drawResultsPdfHeader(pdf,'Klasresultaten');
  const percentage = value => data.completedCount ? Math.round(value / data.completedCount * 100) : 0;
  const stats = [
    ['Beoordeeld',`${data.completedCount} van ${data.rows.length}`],
    ['Gemiddeld',data.average === null ? '-' : data.average.toFixed(1).replace('.',',')],
    ['Mediaan',data.median === null ? '-' : data.median.toFixed(1).replace('.',',')],
    ['Voldoende',`${data.sufficient} · ${percentage(data.sufficient)}%`],
    ['Onvoldoende',`${data.insufficient} · ${percentage(data.insufficient)}%`]
  ];
  const cardY = 33, cardGap = 3, cardWidth = (269 - cardGap * 4) / 5;
  stats.forEach(([label,value],index) => {
    const x = 14 + index * (cardWidth + cardGap);
    pdf.setFillColor(...sky); pdf.roundedRect(x,cardY,cardWidth,16,1.5,1.5,'F');
    pdf.setFont('helvetica','normal'); pdf.setFontSize(6.2); pdf.setTextColor(...muted); pdf.text(label.toUpperCase(),x+4,cardY+5);
    pdf.setFont('helvetica','bold'); pdf.setFontSize(10.5); pdf.setTextColor(...navy); pdf.text(value,x+4,cardY+12);
  });

  const panelY = 55, panelH = 137, gradeX = 14, gradeW = 88, criteriaX = 106, criteriaW = 177;
  pdf.setDrawColor(203,214,217); pdf.setFillColor(...white); pdf.roundedRect(gradeX,panelY,gradeW,panelH,2,2,'FD'); pdf.roundedRect(criteriaX,panelY,criteriaW,panelH,2,2,'FD');
  pdf.setFont('helvetica','bold'); pdf.setFontSize(6.5); pdf.setTextColor(...orange); pdf.text('CIJFERS',gradeX+5,panelY+8); pdf.text('CRITERIA',criteriaX+5,panelY+8);
  pdf.setTextColor(...navy); pdf.setFontSize(11); pdf.text('Cijferverdeling',gradeX+5,panelY+15); pdf.text('Verdeling per criterium',criteriaX+5,panelY+15);

  const gradeCounts = data.rows.filter(item => item.complete).reduce((counts,item) => { const key=item.grade.toFixed(1); counts.set(key,(counts.get(key)||0)+1); return counts; },new Map());
  const gradeEntries = [...gradeCounts.entries()].sort((a,b)=>Number(a[0])-Number(b[0]));
  if (!gradeEntries.length) { pdf.setFont('helvetica','normal'); pdf.setFontSize(8); pdf.setTextColor(...muted); pdf.text('Nog geen volledige beoordelingen.',gradeX+5,panelY+26); }
  else {
    const maxCount = Math.max(...gradeEntries.map(([,count])=>count)), availableH = panelH - 25, rowH = Math.min(8,availableH / gradeEntries.length);
    gradeEntries.forEach(([grade,count],index) => {
      const y = panelY + 23 + index * rowH;
      pdf.setFont('helvetica','bold'); pdf.setFontSize(6.8); pdf.setTextColor(...navy); pdf.text(Number(grade).toFixed(1).replace('.',','),gradeX+5,y+3.5);
      const trackX=gradeX+17, trackW=gradeW-28; pdf.setFillColor(...canvas); pdf.roundedRect(trackX,y,trackW,4.5,1,1,'F');
      pdf.setFillColor(...navy); pdf.roundedRect(trackX,y,Math.max(1,trackW*count/maxCount),4.5,1,1,'F'); pdf.text(String(count),gradeX+gradeW-6,y+3.5,{align:'right'});
    });
  }

  if (isSinglePoint()) {
    pdf.setFillColor(...white);pdf.rect(criteriaX+3,panelY+10,criteriaW-6,9,'F');pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.setTextColor(...navy);pdf.text('Gemiddeld cijfer per criterium',criteriaX+5,panelY+15);
    const rows=valid.map(c=>{const grades=named.map(a=>a.choices?.[c.id]).filter(validChoice);return [c.title,grades.length?(grades.reduce((s,n)=>s+n,0)/grades.length).toFixed(1).replace('.',','):'-',String(grades.length)];});
    pdf.autoTable({startY:panelY+22,margin:{left:criteriaX+5,right:19,bottom:15},tableWidth:criteriaW-10,head:[['Criterium','Gemiddeld','Beoordeeld']],body:rows,styles:{fontSize:7,cellPadding:2},headStyles:{fillColor:navy,textColor:255}});return;
  }
  const legendY=panelY+22; state.levelNames.forEach((name,index)=>{ const x=criteriaX+5+index*(167/state.levelNames.length); pdf.setFillColor(...analysisColors()[index]); pdf.roundedRect(x,legendY,3,3,.5,.5,'F'); pdf.setFont('helvetica','normal'); pdf.setFontSize(6.2); pdf.setTextColor(...muted); pdf.text(String(name||`Niveau ${index+1}`).slice(0,state.levelNames.length>3?12:16),x+5,legendY+2.7); });
  const availableH = panelH - 37, rowH = valid.length ? Math.min(8.2,availableH / valid.length) : 8;
  valid.forEach((criterion,index) => {
    const counts=Array(state.levelNames.length).fill(0); named.forEach(item=>{ const choice=item.choices?.[criterion.id]; if(Number.isInteger(choice)&&validChoice(choice)) counts[choice]+=1; });
    const answered=counts.reduce((sum,count)=>sum+count,0), y=panelY+32+index*rowH;
    const label=String(criterion.title||'Naamloos criterium'), shown=label.length>30?`${label.slice(0,29)}…`:label;
    pdf.setFont('helvetica','bold'); pdf.setFontSize(6.5); pdf.setTextColor(...navy); pdf.text(shown,criteriaX+5,y+3.8);
    const trackX=criteriaX+65, trackW=criteriaW-70; pdf.setFillColor(...canvas); pdf.roundedRect(trackX,y,trackW,5,1,1,'F');
    const visibleLevels = counts.map((count,level) => ({count,level})).filter(item => item.count > 0);
    let cursor=trackX; visibleLevels.forEach((item,visibleIndex)=>{
      const width=trackW*item.count/answered, first=visibleIndex===0, last=visibleIndex===visibleLevels.length-1;
      pdf.setFillColor(...analysisColors()[item.level]);
      if (first || last) {
        const radius=Math.min(1,width/2);
        pdf.roundedRect(cursor,y,width,5,radius,radius,'F');
        if (!last) pdf.rect(cursor+Math.max(0,width-1),y,Math.min(1,width),5,'F');
        if (!first) pdf.rect(cursor,y,Math.min(1,width),5,'F');
      } else pdf.rect(cursor,y,width,5,'F');
      if(width>11){pdf.setFont('helvetica','bold');pdf.setFontSize(5.8);pdf.setTextColor(...white);pdf.text(`${Math.round(item.count/answered*100)}%`,cursor+width/2,y+3.6,{align:'center'});}
      cursor+=width;
    });
  });
}

function addGradeListPdfPage(pdf, addPage = false) {
  if (addPage) pdf.addPage('a4','landscape');
  const data = gradeListData(), navy = [18,61,85];
  drawResultsPdfHeader(pdf,'Cijferlijst');
  pdf.autoTable({
    startY:33,head:[[subjectTerms().Singular,...(isSinglePoint()?[]:['Punten']),'Cijfer','Opmerking']],
    body:data.rows.map(item => [item.student,...(isSinglePoint()?[]:[`${item.total}/${item.max}`]),item.grade === null ? '' : item.grade.toFixed(1).replace('.',','),item.comment]),
    margin:{left:14,right:14,bottom:12},
    styles:{font:'helvetica',fontSize:8,cellPadding:2.5,valign:'middle',lineColor:[203,211,214],lineWidth:.2,textColor:[24,48,62],overflow:'hidden'},
    headStyles:{fillColor:navy,textColor:255,fontStyle:'bold'},
    alternateRowStyles:{fillColor:[241,245,246]},
    columnStyles:isSinglePoint()?{0:{cellWidth:48,fontStyle:'bold'},1:{cellWidth:25,halign:'center',fontStyle:'bold'},2:{cellWidth:196}}:{0:{cellWidth:48,fontStyle:'bold'},1:{cellWidth:25,halign:'center'},2:{cellWidth:22,halign:'center',fontStyle:'bold'},3:{cellWidth:174}},
    didParseCell(cellData) {
      if (cellData.section !== 'body' || cellData.column.index !== (isSinglePoint()?2:3) || !cellData.cell.raw) return;
      pdf.setFont('helvetica','normal'); pdf.setFontSize(8);
      const available = 169, textWidth = pdf.getTextWidth(String(cellData.cell.raw));
      if (textWidth > available) cellData.cell.styles.fontSize = Math.max(3.2,8 * available / textWidth);
    }
  });
}

function buildGradeListPdf(mode = 'list') {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  if (mode === 'stats') addStatisticsPdfPage(pdf);
  else if (mode === 'both') { addStatisticsPdfPage(pdf); addGradeListPdfPage(pdf,true); }
  else addGradeListPdfPage(pdf);
  const documentName = mode === 'stats' ? 'Statistieken' : mode === 'both' ? 'Resultaten' : 'Cijferlijst';
  pdf.setProperties({title:`${documentName} ${state.title || 'Rubric'}`,subject:documentName,creator:'OnlineRubric'});
  return pdf;
}

async function downloadGradeListPdf(mode = 'list') {
  const prefix = mode === 'stats' ? 'Statistieken' : mode === 'both' ? 'Resultaten' : 'Cijferlijst';
  const target = await chooseSaveTarget(`${gradeListFileBase().replace(/^Cijferlijst/,prefix)}.pdf`,SAVE_FILE_TYPES.pdf);
  if (!target) return;
  try { showSaveToast(await saveBlob(buildGradeListPdf(mode).output('blob'),target),'Resultaten als PDF opgeslagen.'); }
  catch (error) { console.error(error); showToast('De resultaten konden niet worden opgeslagen.'); }
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g,'""')}"`;
}

async function downloadGradeListCsv(options = {}) {
  const {includePoints = true,includeComments = true,includeShareLinks = true} = options;
  const data = gradeListData();
  const columns = [
    {heading:subjectTerms().Singular,value:item => item.student},
    ...(includePoints && !isSinglePoint() ? [{heading:'Punten',value:item => `${item.total}/${item.max}`}] : []),
    {heading:'Cijfer',value:item => item.grade === null ? '' : item.grade.toFixed(1).replace('.',',')},
    ...(includeComments ? [{heading:'Opmerking',value:item => item.comment},...(isSinglePoint()?validCriteria().flatMap(c=>[{heading:`Verbeterpunten: ${c.title}`,value:item=>singlePointFeedbackParts(item.assessment.feedback?.[c.id]).improvements},{heading:`Sterke punten: ${c.title}`,value:item=>singlePointFeedbackParts(item.assessment.feedback?.[c.id]).strengths},...(data.rows.some(item=>singlePointFeedbackParts(item.assessment.feedback?.[c.id]).note)?[{heading:`Feedback (eerdere versie): ${c.title}`,value:item=>singlePointFeedbackParts(item.assessment.feedback?.[c.id]).note}]:[])]):[])] : []),
    ...(includeShareLinks ? [{heading:'Deellink',value:item => createShareUrl(item.assessment)}] : [])
  ];
  const lines = [columns.map(column => column.heading)];
  for (const item of data.rows) lines.push(await Promise.all(columns.map(column => column.value(item))));
  const blob = new Blob([`\uFEFF${lines.map(row => row.map(csvCell).join(';')).join('\r\n')}`],{type:'text/csv;charset=utf-8'});
  const target = await chooseSaveTarget(`${gradeListFileBase()}.csv`,SAVE_FILE_TYPES.csv);
  if (!target) return;
  try { showSaveToast(await saveBlob(blob,target),'Cijferlijst als CSV opgeslagen.'); }
  catch (error) { console.error(error); showToast('De cijferlijst kon niet worden opgeslagen.'); }
}

function assessmentExportData() {
  const valid = validCriteria(), max = maxPoints(valid);
  return {
    type:'rubricbouwer-beoordelingen',version:1,exportedAt:new Date().toISOString(),subjectType:assessmentBook.subjectType === 'group' ? 'group' : 'student',className:assessmentBook.className || '',teacherName:assessmentBook.teacherName || '',
    rubric:{...state},
    assessments:assessmentBook.assessments.filter(assessmentHasContent).map(item => {
      const answered = valid.filter(criterion => validChoice(item.choices?.[criterion.id])).length;
      const total = assessmentScore(valid,item), complete = valid.length > 0 && answered === valid.length;
      return {id:item.id,student:item.student,teacher:item.teacher,comment:String(item.comment || '').slice(0,160),choices:item.choices,...(isSinglePoint()?{feedback:sanitizeCriterionFeedback(item.feedback)}:{}),answered,criteriaCount:valid.length,total,max,complete,grade:complete ? gradeFor(total,max) : null};
    })
  };
}

async function downloadAssessmentsJson() {
  const folderName = assessmentFileBase();
  const fileName = `${folderName} - beoordelingen.rubric`;
  const target = await chooseSaveTarget(fileName,SAVE_FILE_TYPES.rubric);
  if (!target) return;
  captureFileRevision(target);
  const blob = new Blob([JSON.stringify(assessmentExportData(),null,2)],{type:'application/octet-stream'});
  try { showSaveToast(await saveBlob(blob,target),'Klasbestand opgeslagen.'); }
  catch (error) { console.error(error); showToast('Opslaan is niet gelukt.'); }
}

async function gzipEncode(value) {
  const stream = new Blob([value]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

async function gzipDecode(value) {
  const padded = value.replace(/-/g,'+').replace(/_/g,'/') + '='.repeat((4-value.length%4)%4);
  const binary = atob(padded), bytes = Uint8Array.from(binary,c=>c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

async function makeShareLink(includeAssessment, allowIncomplete = false, targetAssessment = assessment) {
  try {
    if (includeAssessment && !allowIncomplete && !targetAssessment.student.trim()) { showToast(`Vul eerst de naam van de ${subjectTerms().singular} in.`); return; }
    if (includeAssessment && !allowIncomplete && !isAssessmentComplete(targetAssessment)) { showToast(`Vul eerst alle criteria voor deze ${subjectTerms().singular} in.`); return; }
    const url = await createShareUrl(includeAssessment ? targetAssessment : null);
    await navigator.clipboard.writeText(url);
    showToast('Deellink gekopieerd — momentopname van deze beoordeling.');
    if (!localStorage.getItem(SHARE_SNAPSHOT_KEY)) { $('#hideShareSnapshot').checked=false; $('#shareSnapshotDialog').showModal(); }
  } catch (error) { console.error(error); showToast('Deellink maken is niet gelukt.'); }
}

async function createShareUrl(targetAssessment = null) {
  const sharedState = {...state};
  const payload = {v:1,r:sharedState,s:assessmentBook.subjectType === 'group' ? 'group' : 'student',...(targetAssessment ? {a:targetAssessment} : {})};
  const encoded = await gzipEncode(JSON.stringify(payload));
  return `${location.origin}${location.pathname}#rubric=v1.${encoded}`;
}

function requestStudentShareLink(targetAssessment = assessment) {
  if (isAssessmentComplete(targetAssessment)) {
    makeShareLink(true,false,targetAssessment);
    return;
  }
  pendingShareAssessment = targetAssessment;
  $('#incompleteShareDialog').showModal();
}

function closeIncompleteShareDialog() { pendingShareAssessment = null; $('#incompleteShareDialog').close(); }

async function loadSharedLink() {
  const loadId = ++sharedLinkLoadId;
  const match = location.hash.match(/^#rubric=v1\.([A-Za-z0-9_-]+)$/); if (!match) return;
  try {
    const payload = JSON.parse(await gzipDecode(match[1]));
    if (loadId !== sharedLinkLoadId) return;
    validateRubric(payload.r);
    state = normalizeState(payload.r); conversionNeedsSave=false;
    if (payload.a) {
      sharedLinkMode = true;
      assessment = {...payload.a,comment:String(payload.a.comment || '').slice(0,160),choices:payload.a.choices || {},feedback:sanitizeCriterionFeedback(payload.a.feedback)};
      lockGradingForAssessments([assessment]);
      assessmentBook = {subjectType:payload.s === 'group'?'group':'student',assessments:[assessment],activeId:assessment.id,teacherName:assessment.teacher||'',className:''};
      renderEditor(); renderFileSaveStatus(); openSharedAssessment(assessment);
    }
    else {
      sharedLinkMode=false;setConversionNeedsSave(false);resetAssessmentBook();setSubjectType(payload.s);renderEditor();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      history.replaceState(null, '', `${location.pathname}${location.search}`);
      showToast('Gedeelde rubric geopend in de editor.');
      showLegacyFormatDialog();
    }
  } catch (error) { console.error(error); showToast('Deze deellink kan niet worden gelezen.'); }
}

function slug(value) { return String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
function showToast(message, duration = 4000) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
}
function showLinkLengthWarning() {
  if (linkLengthWarningShown || localStorage.getItem(LINK_LENGTH_WARNING_KEY)) return;
  linkLengthWarningShown = true;
  $('#linkLengthWarning').hidden = false;
}

function startNewRubric() {
  $('#newRubricDialog').showModal();
}

function confirmNewRubric() {
  $('#newRubricDialog').close();
  state = defaultState(); setConversionNeedsSave(false); sharedLinkMode = false; resetAssessmentBook(); renderEditor(); applyTheme(); scheduleSave(); setFileBaseline('new');
}

function setMobileView(view) {
  document.body.classList.toggle('mobile-fill-active', view === 'fill');
  document.body.classList.toggle('mobile-results-active', view === 'results');
  [
    [$('#mobileEditorButton'), 'editor'],
    [$('#mobileMenuFillButton'), 'fill'],
    [$('#mobileResultsButton'), 'results']
  ].forEach(([button, buttonView]) => {
    if (buttonView === view) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
}

function openMobileMenu() {
  const menu = $('#mobileMenu');
  mobileMenuOpener = document.activeElement?.classList?.contains('mobile-menu-toggle') ? document.activeElement : null;
  menu.hidden = false; document.body.classList.add('mobile-menu-open');
  document.querySelectorAll('.mobile-menu-toggle').forEach(button => button.setAttribute('aria-expanded', button === mobileMenuOpener ? 'true' : 'false'));
  requestAnimationFrame(() => $('#mobileMenuClose').focus());
}

function closeMobileMenu() {
  const menu = $('#mobileMenu');
  if (!menu || menu.hidden) return;
  menu.hidden = true; document.body.classList.remove('mobile-menu-open');
  document.querySelectorAll('.mobile-menu-toggle').forEach(button => button.setAttribute('aria-expanded','false'));
}

function toggleTheme() {
  theme = theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, theme);
  applyTheme();
}

$('#importFile').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('Bestand te groot');
    const text = await file.text();
    const returnView = $('#classOverviewScreen').classList.contains('active') ? 'overview' : $('#fillScreen').classList.contains('active') ? 'fill' : 'editor';
    if (file.name.toLocaleLowerCase('nl-NL').endsWith('.csv') || file.type === 'text/csv') prepareMagisterImport(text, returnView);
    else prepareImport(JSON.parse(text), returnView);
  }
  catch (error) { showToast(error instanceof SyntaxError ? 'Dit bestand bevat geen geldige JSON. Controleer het rubricbestand.' : error.message || 'Dit bestand is geen geldige rubric of lijst.',8000); }
  event.target.value = '';
});

$('#newRubric').addEventListener('click', startNewRubric);
$('#cancelNewRubric').addEventListener('click', () => $('#newRubricDialog').close());
$('#newRubricDialog').addEventListener('cancel', () => $('#newRubricDialog').close());
$('#confirmNewRubric').addEventListener('click', confirmNewRubric);
$('#importButton').addEventListener('click', () => $('#importFile').click());
$('#cancelAssessmentImport').addEventListener('click', closeAssessmentImportDialog);
$('#assessmentImportDialog').addEventListener('cancel', () => { pendingAssessmentImport = null; pendingImportReturnView = 'editor'; });
$('#cancelMagisterImport').addEventListener('click', closeMagisterImportDialog);
$('#magisterImportDialog').addEventListener('cancel', closeMagisterImportDialog);
$('#importMagisterFirstNames').addEventListener('click', () => importWithMatchingSubjectType('student', () => importMagisterStudents('first')));
$('#importMagisterFullNames').addEventListener('click', () => importWithMatchingSubjectType('student', () => importMagisterStudents('full')));
$('#cancelSubjectTypeMismatch').addEventListener('click', closeSubjectTypeMismatchDialog);
$('#subjectTypeMismatchDialog').addEventListener('cancel', closeSubjectTypeMismatchDialog);
$('#confirmSubjectTypeMismatch').addEventListener('click', () => {
  if (!pendingSubjectTypeImport) return;
  const {targetType,action} = pendingSubjectTypeImport;
  pendingSubjectTypeImport = null;
  $('#subjectTypeMismatchDialog').close();
  setSubjectType(targetType);
  action();
});
$('#importRubricOnly').addEventListener('click', openPendingRubric);
$('#importStudentListOnly').addEventListener('click', () => {
  if (!pendingAssessmentImport) return;
  const payload = pendingAssessmentImport;
  importWithMatchingSubjectType(payload.subjectType, () => {
    const returnView = pendingImportReturnView;
    const addedCount = restoreStudentList(payload); closeAssessmentImportDialog();
    if (returnView === 'fill') renderFill();
    if (returnView === 'overview') renderClassOverview();
    const terms = subjectTerms();
    showToast(`${addedCount} ${addedCount === 1 ? terms.singular : terms.plural} geopend. De rubric is behouden.`);
  });
});
$('#importRubricAndAssessments').addEventListener('click', () => {
  if (!pendingAssessmentImport) return;
  const payload = pendingAssessmentImport;
  importWithMatchingSubjectType(payload.subjectType, () => {
    const returnView = pendingImportReturnView;
    restoreAssessmentExport(payload); closeAssessmentImportDialog();
    if (returnView === 'fill') renderFill();
    if (returnView === 'overview') renderClassOverview();
    showToast(`${assessmentBook.assessments.length} beoordelingen geopend.`);
    showLegacyFormatDialog();
  });
});
$('#helpButton').addEventListener('click', openHelp);
$('#closeHelpButton').addEventListener('click', closeHelp);
$('#themeToggle').addEventListener('click', toggleTheme);
$('#exportButton').addEventListener('click', openRubricExportDialog);
$('#cancelRubricExport').addEventListener('click', closeRubricExportDialog);
$('#rubricExportDialog').addEventListener('cancel', closeRubricExportDialog);
$('#exportRubricOnly').addEventListener('click', () => { closeRubricExportDialog(); exportSettings(); });
$('#exportStudentListOnly').addEventListener('click', () => { closeRubricExportDialog(); downloadStudentList(); });
$('#exportRubricAndAssessments').addEventListener('click', () => { closeRubricExportDialog(); downloadAssessmentsJson(); });
$('#editorFillTab').addEventListener('click', openFill);
$('#editorResultsTab').addEventListener('click', openClassOverview);
$('#addCriterionBottom').addEventListener('click', () => addCriterion());
$('#previewButton').addEventListener('click', () => openPreview());
$('#backButton').addEventListener('click', closePreview);
$('#downloadPackage').addEventListener('click', () => sharedLinkMode ? downloadPreviewPdf() : downloadPackage());
$('#fillEditorTab').addEventListener('click', closeFill);
$('#fillResultsTab').addEventListener('click', openClassOverview);
$('#overviewEditorTab').addEventListener('click', closeFill);
$('#overviewFillTab').addEventListener('click', openFill);
$('#mobileCloseFillButton').addEventListener('click', closeFill);
$('#mobileCloseClassOverviewButton').addEventListener('click', closeClassOverview);
$('#classOverviewButton').addEventListener('click', openClassOverview);
$('#classOverviewPdfButton').addEventListener('click', openResultsPdfDialog);
$('#classOverviewCsvButton').addEventListener('click', openResultsCsvDialog);
$('#overviewHelpButton').addEventListener('click', openHelp);
$('#overviewThemeToggle').addEventListener('click', toggleTheme);
$('#overviewImportButton').addEventListener('click', () => $('#importFile').click());
$('#overviewExportButton').addEventListener('click', openRubricExportDialog);
$('#fillHelpButton').addEventListener('click', openHelp);
$('#fillThemeToggle').addEventListener('click', toggleTheme);
$('#fillImportButton').addEventListener('click', () => $('#importFile').click());
$('#fillExportButton').addEventListener('click', openRubricExportDialog);
$('#shareFilledButton').addEventListener('click', () => requestStudentShareLink());
$('#cancelIncompleteShare').addEventListener('click', closeIncompleteShareDialog);
$('#incompleteShareDialog').addEventListener('cancel', closeIncompleteShareDialog);
$('#confirmIncompleteShare').addEventListener('click', () => {
  const targetAssessment = pendingShareAssessment || assessment;
  closeIncompleteShareDialog();
  makeShareLink(true, true, targetAssessment);
});
function saveSnapshotPreference() { if ($('#hideShareSnapshot').checked) localStorage.setItem(SHARE_SNAPSHOT_KEY,'1'); }
$('#confirmShareSnapshot').addEventListener('click',()=>{saveSnapshotPreference();$('#shareSnapshotDialog').close();});
$('#shareSnapshotDialog').addEventListener('cancel',saveSnapshotPreference);
$('#cancelWeightChange').addEventListener('click',()=>finishWeightChange(false));
$('#confirmWeightChange').addEventListener('click',()=>finishWeightChange(true));
$('#weightChangeDialog').addEventListener('cancel',event=>{event.preventDefault();finishWeightChange(false);});
$('#addStudentButton').addEventListener('click', addStudentAssessment);
$('#removeStudentButton').addEventListener('click', () => removeStudentAssessment(assessment.id));
$('#studentSelect').addEventListener('change', event => selectStudentAssessment(event.target.value));
$('#editStudentNameButton').addEventListener('click', beginStudentRename);
$('#saveStudentNameButton').addEventListener('click', saveStudentRename);
$('#cancelStudentNameButton').addEventListener('click', cancelStudentRename);
$('#studentName').addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); saveStudentRename(); }
  if (event.key === 'Escape') { event.preventDefault(); cancelStudentRename(); }
});
$('#downloadAllButton').addEventListener('click', openAssessmentDownloadDialog);
$('#cancelAssessmentDownload').addEventListener('click', closeAssessmentDownloadDialog);
$('#assessmentDownloadDialog').addEventListener('cancel', closeAssessmentDownloadDialog);
$('#downloadCompletedAssessments').addEventListener('click', () => { closeAssessmentDownloadDialog(); downloadAssessmentPdfs(false); });
$('#downloadEveryAssessment').addEventListener('click', () => { closeAssessmentDownloadDialog(); downloadAssessmentPdfs(true); });
$('#cancelResultsPdf').addEventListener('click', closeResultsPdfDialog);
$('#resultsPdfDialog').addEventListener('cancel', closeResultsPdfDialog);
$('#downloadResultsListOnly').addEventListener('click', () => { closeResultsPdfDialog(); downloadGradeListPdf('list'); });
$('#downloadResultsWithStats').addEventListener('click', () => { closeResultsPdfDialog(); downloadGradeListPdf('both'); });
$('#downloadResultsStatsOnly').addEventListener('click', () => { closeResultsPdfDialog(); downloadGradeListPdf('stats'); });
$('#cancelResultsCsv').addEventListener('click', closeResultsCsvDialog);
$('#resultsCsvDialog').addEventListener('cancel', closeResultsCsvDialog);
$('#resultsCsvForm').addEventListener('submit', event => {
  event.preventDefault();
  const options = {includePoints:$('#csvIncludePoints').checked,includeComments:$('#csvIncludeComments').checked,includeShareLinks:$('#csvIncludeShareLinks').checked};
  closeResultsCsvDialog();
  downloadGradeListCsv(options);
});
$('#filledPdfButton').addEventListener('click', () => downloadSingleAssessmentPdf(assessment,true));
$('#webGradeListBody').addEventListener('click', event => {
  const button = event.target.closest('button[data-action][data-id]'); if (!button) return;
  const targetAssessment = assessmentBook.assessments.find(item => item.id === button.dataset.id); if (!targetAssessment) return;
  if (button.dataset.action === 'open') { selectStudentAssessment(targetAssessment.id); openFill(); }
  if (button.dataset.action === 'pdf') downloadSingleAssessmentPdf(targetAssessment,false);
  if (button.dataset.action === 'share') requestStudentShareLink(targetAssessment);
});
$('#sharedPdfButton').addEventListener('click', downloadPreviewPdf);

$('#mobileMenuToggle').addEventListener('click', openMobileMenu);
$('#fillMobileMenuToggle').addEventListener('click', openMobileMenu);
$('#resultsMobileMenuToggle').addEventListener('click', openMobileMenu);
$('#mobileMenuClose').addEventListener('click', closeMobileMenu);
$('.mobile-menu-backdrop').addEventListener('click', closeMobileMenu);
$('#mobileEditorButton').addEventListener('click', () => { closeMobileMenu(); closeFill(); });
$('#mobileMenuFillButton').addEventListener('click', () => { closeMobileMenu(); openFill(); });
$('#mobileNewRubric').addEventListener('click', () => { closeMobileMenu(); closeFill(); startNewRubric(); });
$('#mobileImportRubric').addEventListener('click', () => { closeMobileMenu(); $('#importFile').click(); });
$('#mobileExportRubric').addEventListener('click', () => { closeMobileMenu(); openRubricExportDialog(); });
$('#mobileResultsButton').addEventListener('click', () => { closeMobileMenu(); openClassOverview(); });
$('#mobileThemeToggle').addEventListener('click', () => { toggleTheme(); closeMobileMenu(); });
$('#mobileHelpButton').addEventListener('click', () => { closeMobileMenu(); openHelp(); });
$('#mobileGoToFillButton').addEventListener('click', openFill);
$('#mobilePreviewButton').addEventListener('click', () => openPreview());
$('#mobileShareFilledButton').addEventListener('click', () => requestStudentShareLink());
$('#mobileFilledPdfButton').addEventListener('click', () => downloadSingleAssessmentPdf(assessment,true));
$('#mobileCsvButton').addEventListener('click', openResultsCsvDialog);
$('#mobileResultsPdfButton').addEventListener('click', openResultsPdfDialog);
$('#dismissLinkLengthWarning').addEventListener('click', () => {
  if ($('#hideLinkLengthWarning').checked) localStorage.setItem(LINK_LENGTH_WARNING_KEY, 'hidden');
  $('#linkLengthWarning').hidden = true;
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('#mobileMenu').hidden) { closeMobileMenu(); (mobileMenuOpener || $('#mobileMenuToggle')).focus(); }
});

document.addEventListener('click', event => {
  document.querySelectorAll('.action-menu[open]').forEach(menu => {
    if (!menu.contains(event.target) || event.target.closest('.action-menu-panel button')) menu.removeAttribute('open');
  });
});
$('#teacherName').addEventListener('input', event => {
  assessmentBook.teacherName = event.target.value.slice(0,80);
  assessmentBook.assessments.forEach(item => { item.teacher = assessmentBook.teacherName; });
  saveAssessmentBook();
});
$('#assessmentComment').addEventListener('input', event => {
  assessment.comment = event.target.value.slice(0,160);
  $('#assessmentCommentCount').textContent = `${assessment.comment.length}/160`;
  saveAssessmentBook();
});
$('#className').addEventListener('input', event => { assessmentBook.className=event.target.value; saveAssessmentBook(); });
$('#cancelRubricTypeChange').addEventListener('click',()=>finishRubricTypeChange(false));
$('#confirmRubricTypeChange').addEventListener('click',()=>finishRubricTypeChange(true));
$('#rubricTypeChangeDialog').addEventListener('cancel',()=>finishRubricTypeChange(false));
$('#fillCriteria').addEventListener('input',event=>{
  const row=event.target.closest('[data-sp-id]');if(!row||!isSinglePoint()||sharedLinkMode)return;
  if(event.target.matches('[data-sp-score]')){if(setSinglePointChoice(row.dataset.spId,Number(event.target.value)))refreshSinglePointCard(row);}
  if(event.target.matches('[data-sp-feedback]')){assessment.feedback||={};const part=event.target.dataset.spFeedback;if(!['improvements','strengths'].includes(part))return;const feedback=singlePointFeedbackParts(assessment.feedback[row.dataset.spId]);feedback[part]=event.target.value.slice(0,1000);assessment.feedback[row.dataset.spId]=feedback;saveAssessmentBook();}
});
$('#fillCriteria').addEventListener('click',event=>{
  const row=event.target.closest('[data-sp-id]');if(!row||!isSinglePoint()||sharedLinkMode)return;
  if(event.target.closest('[data-sp-baseline]')){setSinglePointChoice(row.dataset.spId,5.5);refreshSinglePointCard(row);}
  if(event.target.closest('[data-sp-clear]')){setSinglePointChoice(row.dataset.spId,undefined);row.querySelector('[data-sp-score]').value=5.5;refreshSinglePointCard(row);}
});
$('#fillCriteria').addEventListener('click', event => {
  const button=event.target.closest('.level-choice'), row=event.target.closest('.fill-row'); if(!button||!row)return;
  assessment.choices[row.dataset.id]=Number(button.dataset.level); renderFill();
});

window.addEventListener('hashchange',loadSharedLink);
initializeFileSaveStatus();
applyTheme();
setMobileView('editor');
renderEditor();
loadSharedLink();
