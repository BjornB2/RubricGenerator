/* Task-specific controls, using the same import and assessment actions as the app. */
(() => {
  function button(id, text, action) {
    const element = document.createElement('button');
    element.type = 'button'; element.id = id;
    element.className = 'button button-ghost'; element.textContent = text;
    element.addEventListener('click', action);
    return element;
  }

  const taskbar = document.createElement('div');
  taskbar.className = 'learner-taskbar';
  const importInput = document.createElement('input');
  importInput.type = 'file'; importInput.id = 'learnerImportFile';
  importInput.accept = '.rubric,.json,.csv,application/json,text/csv'; importInput.hidden = true;
  const importButton = button('importLearnersButton', 'Leerlingen importeren', () => importInput.click());
  const previous = button('previousLearnerButton', '← Vorige', () => moveStudent(-1));
  const next = button('nextLearnerButton', 'Volgende →', () => moveStudent(1));
  const progress = document.createElement('span'); progress.id = 'assessmentProgress';
  progress.setAttribute('role', 'status');
  taskbar.append(importButton, importInput, previous, next, progress);
  const learnerActions = $('.student-actions');
  const addLearner = $('#addStudentButton'), removeLearner = $('#removeStudentButton'), downloadLearners = $('#downloadAllButton');
  const inlineLearnerActions = document.createElement('div');
  inlineLearnerActions.className = 'management-icons student-inline-actions';
  inlineLearnerActions.setAttribute('aria-label','Leerlingen beheren en downloaden');
  $('#studentSelectMode').append(inlineLearnerActions);
  taskbar.insertBefore(learnerActions,previous);
  const desktopLayout = window.matchMedia('(min-width:901px)');
  function placeLearnerActions() {
    inlineLearnerActions.hidden = !desktopLayout.matches;
    learnerActions.hidden = desktopLayout.matches;
    if (desktopLayout.matches) inlineLearnerActions.append(addLearner,removeLearner,downloadLearners);
    else {
      learnerActions.prepend(addLearner,removeLearner,downloadLearners);
    }
  }
  placeLearnerActions();
  desktopLayout.addEventListener('change', placeLearnerActions);
  $('.student-tabbar').before(taskbar);
  const importNote = document.createElement('p');
  importNote.className = 'learner-import-note';
  importNote.textContent = 'Importeer een Magister-CSV of een eerder opgeslagen leerlinglijst. Je rubric blijft behouden.';
  taskbar.after(importNote);

  function moveStudent(delta) {
    const index = assessmentBook.assessments.findIndex(item => item.id === assessment.id);
    const target = assessmentBook.assessments[index + delta];
    if (target) selectStudentAssessment(target.id);
  }

  const listDialog = $('#assessmentImportDialog');
  const listSummary = $('#assessmentImportSummary');
  const rubricOnly = $('#importRubricOnly');
  const fullImport = $('#importRubricAndAssessments');
  const originalListImportLabel = $('#importStudentListOnly').textContent;
  let listRoute = false;
  function showListConfirmation(payload) {
    if (payload?.type !== 'rubricbouwer-leerlingen' && payload?.type !== 'rubricbouwer-beoordelingen') {
      throw new Error('Dit bestand bevat geen leerling- of groepenlijst. Gebruik Bestand openen om een rubric te openen.');
    }
    const source = payload.type === 'rubricbouwer-leerlingen' ? payload.students : payload.assessments;
    if (!Array.isArray(source)) throw new Error('Dit bestand bevat geen geldige lijst.');
    const names = source.map(item => typeof item === 'string' ? item : item?.student)
      .map(value => String(value ?? '').trim()).filter(Boolean);
    if (!names.length) throw new Error('Er zijn geen namen gevonden in dit bestand.');
    if (names.some(name => name.length > 60)) throw new Error('Een naam is langer dan 60 tekens. Kort deze naam eerst in.');
    const list = {type:'rubricbouwer-leerlingen', subjectType:payload.subjectType === 'group' ? 'group' : 'student', className:payload.className || '', students:names};
    prepareImport(list, 'fill');
    listRoute = true;
    rubricOnly.hidden = true; fullImport.hidden = true;
    $('#importStudentListOnly').textContent = 'Deze lijst importeren';
    const noun = list.subjectType === 'group' ? 'groepen' : 'leerlingen';
    listSummary.textContent = `${names.length} ${noun} gevonden${list.className ? ` voor ${list.className}` : ''}: ${names.slice(0,5).join(', ')}${names.length > 5 ? ', …' : ''}. Je huidige rubric blijft behouden. De huidige lijst en eventuele beoordelingen worden vervangen.`;
  }
  listDialog.addEventListener('close', () => {
    if (!listRoute) return;
    listRoute = false; rubricOnly.hidden = false; fullImport.hidden = false;
    $('#importStudentListOnly').textContent = originalListImportLabel;
  });
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0]; if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Het bestand is groter dan 2 MB.');
      const contents = await file.text();
      if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
        const rows = parseCsv(contents), headers = rows[0]?.map(normalizeCsvHeader) || [];
        const groupIndex = headers.indexOf('groep'), classIndex = headers.indexOf('klas');
        if (groupIndex >= 0) {
          const names = rows.slice(1,1001).map(row => String(row[groupIndex] || '').trim()).filter(Boolean);
          const classes = [...new Set(rows.slice(1,1001).map(row => String(row[classIndex] || '').trim()).filter(Boolean))];
          showListConfirmation({type:'rubricbouwer-leerlingen',subjectType:'group',className:classes.length === 1 ? classes[0] : '',students:names});
        } else prepareMagisterImport(contents, 'fill');
      } else showListConfirmation(JSON.parse(contents));
    } catch (error) {
      showToast(error instanceof SyntaxError ? 'Dit bestand kan niet worden gelezen. Kies een opgeslagen lijst, een groepsbestand of een Magister-leerlinglijst.' : error.message, 7000);
    } finally { importInput.value = ''; }
  });

  // Keep the first name directly editable instead of hiding it behind a pencil.
  let firstNameEntryId = null;
  let renameDraft = null;
  const baseRenderFill = renderFill;
  renderFill = function () {
    // openFill/selectStudentAssessment end the previous editing session.
    if (!studentRenameMode || (renameDraft && renameDraft.item !== assessment)) {
      firstNameEntryId = null;
      renameDraft = null;
    }
    if (renameDraft && renameDraft.item === assessment && studentRenameMode) renameDraft.value = $('#studentName').value;
    if (!assessment.student.trim()) {
      studentRenameMode = true; firstNameEntryId = assessment.id;
    }
    baseRenderFill();
    if (renameDraft && renameDraft.item === assessment && studentRenameMode) $('#studentName').value = renameDraft.value;
    $('#cancelStudentNameButton').hidden = firstNameEntryId === assessment.id && studentRenameMode;
    const terms = subjectTerms();
    importButton.textContent = `${terms.Plural} importeren`;
    importNote.textContent = terms.singular === 'groep' ? 'Importeer een groepsbestand of een eerder opgeslagen groepenlijst. Je rubric blijft behouden.' : 'Importeer een Magister-CSV of een eerder opgeslagen leerlinglijst. Je rubric blijft behouden.';
    const index = assessmentBook.assessments.findIndex(item => item.id === assessment.id);
    previous.disabled = index <= 0; next.disabled = index >= assessmentBook.assessments.length - 1;
    previous.setAttribute('aria-label', `Vorige ${terms.singular}`);
    next.setAttribute('aria-label', `Volgende ${terms.singular}`);
    const criteria = validCriteria();
    const answered = criteria.filter(item => Number.isInteger(assessment.choices?.[item.id])).length;
    progress.textContent = `${answered} van ${criteria.length} ${criteria.length === 1 ? 'criterium' : 'criteria'} beoordeeld`;
  };
  $('#editStudentNameButton').addEventListener('click', () => {
    firstNameEntryId = null;
    renameDraft = {item: assessment, value: assessment.student || ''};
    $('#cancelStudentNameButton').hidden = false;
  }, {capture:true});
  $('#cancelStudentNameButton').addEventListener('click', () => {
    firstNameEntryId = null; renameDraft = null;
  }, {capture:true});
  $('#studentName').addEventListener('input', event => {
    if (firstNameEntryId !== assessment.id) return;
    assessment.student = event.target.value.trim().slice(0,60);
    saveAssessmentBook();
  });
  $('#saveStudentNameButton').addEventListener('click', event => {
    if (!$('#studentName').value.trim()) {
      event.stopImmediatePropagation();
      $('#studentName').focus();
      showToast(`Vul een naam voor deze ${subjectTerms().singular} in.`);
    } else { firstNameEntryId = null; renameDraft = null; }
  }, {capture:true});
  $('#studentName').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.target.value.trim()) {
      event.preventDefault(); event.stopImmediatePropagation();
      showToast(`Vul een naam voor deze ${subjectTerms().singular} in.`);
    } else if (event.key === 'Enter' || event.key === 'Escape') { firstNameEntryId = null; renameDraft = null; }
  }, {capture:true});

  // Visible labels on controls whose purpose is otherwise only in a tooltip.
  [['addStudentButton','Toevoegen'], ['removeStudentButton','Verwijderen'], ['downloadAllButton','PDF’s downloaden']].forEach(([id,label]) => {
    const control = document.getElementById(id);
    const text = document.createElement('span'); text.textContent = label;
    control.append(text); control.classList.add('labeled-management-action');
  });
  const saveNotice = document.createElement('p');
  saveNotice.className = 'browser-storage-note';
  saveNotice.textContent = 'Je werk blijft in deze browser. Kies Bestand opslaan voor een reservekopie of om op een andere computer verder te werken.';
  $('.intro-panel > div:first-child').append(saveNotice);
  const welcome = document.createElement('div'); welcome.className = 'welcome-actions';
  const aiLink = document.createElement('a'); aiLink.href = 'ai.html'; aiLink.className = 'button button-ghost';
  aiLink.textContent = 'Rubric maken met AI';
  const example = {
    version:5, rubricType:'levels', rounding:'decimal', grading:{mode:'nterm',n:1}, subjectType:'student', title:'Ontwerp een duurzame lamp',
    levelNames:['0 punten','1 punt','2 punten'],
    criteria:[
      {id:'onderzoek',title:'Onderzoek gebruiken',weight:1,levels:['Ontwerpkeuzes zijn nog niet verbonden aan het onderzoek.','Ontwerpkeuzes zijn onderbouwd met relevante onderzoeksresultaten.','Onderzoeksresultaten zijn afgewogen en leiden aantoonbaar tot ontwerpkeuzes.']},
      {id:'ontwerp',title:'Ontwerp uitwerken',weight:1,levels:['De tekening mist maten of uitleg om de lamp te kunnen maken.','De tekening bevat maten en materiaalkeuzes waarmee de lamp te maken is.','De tekening bevat ook verbindingsdetails en motiveert de materiaalkeuzes.']},
      {id:'testen',title:'Testen en verbeteren',weight:1,levels:['Er is nog niet onderzocht of de lamp aan de eisen voldoet.','De lamp is aan de eisen getoetst en een verbetering is beschreven.','De lamp is systematisch getest en een verbetering is uitgevoerd en opnieuw getoetst.']}
    ]
  };
  const exampleDialog = document.createElement('dialog');
  exampleDialog.className = 'import-dialog example-dialog';
  exampleDialog.setAttribute('aria-labelledby','exampleHeading');
  exampleDialog.innerHTML = `<div class="import-dialog-content"><p class="eyebrow">Zo werkt een rubric</p><h2 id="exampleHeading">${escapeHtml(example.title)}</h2><p>Beschrijf per criterium wat je op elk niveau verwacht. Selecteer tijdens het beoordelen één niveau per criterium; OnlineRubric berekent de punten en het cijfer.</p><div class="example-table-scroll"><table><thead><tr><th>Criterium</th>${example.levelNames.map(name=>`<th>${escapeHtml(name)}</th>`).join('')}</tr></thead><tbody>${example.criteria.map(item=>`<tr><th>${escapeHtml(item.title)}</th>${item.levels.map(text=>`<td>${escapeHtml(text)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p id="exampleReplacementWarning">Als je dit voorbeeld gebruikt, vervangt het je huidige rubric, lijst en beoordelingen. Sla je huidige werk eerst op om het te bewaren.</p><div class="import-dialog-actions"></div></div>`;
  exampleDialog.querySelector('.import-dialog-actions').append(
    button('closeExample','Sluiten',()=>exampleDialog.close()),
    button('saveBeforeExample','Huidig werk opslaan',()=>openRubricExportDialog()),
    button('useExample','Vervangen door dit voorbeeld',()=>{importRubricOnly(example); exampleDialog.close(); closeFill(); showToast('Voorbeeld geopend. Pas het aan of ga naar Invullen.');})
  );
  document.body.append(exampleDialog);
  welcome.append(button('viewExample','Voorbeeld bekijken',()=>exampleDialog.showModal()),aiLink);
  saveNotice.before(welcome);
  const newWarning = $('#newRubricDialog .import-dialog-content > p:not(.eyebrow)');
  newWarning.textContent = 'Je huidige rubric, leerling- of groepenlijst en beoordelingen worden vervangen. Sla eerst alles op als je later verder wilt werken.';

  // Restore a removed learner without replacing any subsequent edits to other learners.
  const undoPanel = document.createElement('div');
  undoPanel.className = 'undo-panel no-print'; undoPanel.hidden = true;
  undoPanel.setAttribute('role', 'status');
  const undoText = document.createElement('span');
  let undoRemoval = null;
  const undoButton = button('undoRemoveLearner', 'Ongedaan maken', () => {
    if (!undoRemoval || undoRemoval.book !== assessmentBook) { undoPanel.hidden = true; return; }
    assessmentBook.assessments.splice(Math.min(undoRemoval.index, assessmentBook.assessments.length),0,undoRemoval.item);
    assessment = undoRemoval.item; assessmentBook.activeId = assessment.id;
    undoRemoval = null; undoPanel.hidden = true; renderFill();
    if ($('#classOverviewScreen').classList.contains('active')) renderClassOverview();
  });
  undoPanel.append(undoText,undoButton,button('dismissUndo','Sluiten', () => { undoPanel.hidden = true; undoRemoval = null; }));
  document.body.append(undoPanel);
  const baseRemove = removeStudentAssessment;
  removeStudentAssessment = function (id) {
    const index = assessmentBook.assessments.findIndex(item => item.id === id);
    if (index < 0 || assessmentBook.assessments.length === 1) return;
    const item = assessmentBook.assessments[index];
    const book = assessmentBook;
    baseRemove(id);
    undoRemoval = {book,index,item};
    undoText.textContent = `${item.student || subjectTerms().Singular} verwijderd.`;
    undoPanel.hidden = false;
  };
  // Hide restoration once a different list/rubric is opened.
  const undoObserver = new MutationObserver(() => {
    if (undoRemoval && undoRemoval.book !== assessmentBook) { undoPanel.hidden = true; undoRemoval = null; }
  });
  undoObserver.observe($('#studentSelect'), {childList:true});
})();
