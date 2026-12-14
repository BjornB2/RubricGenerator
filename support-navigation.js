/* AI guidance shares the editor shell and its existing navigation. */
(() => {
 let aiReturnView='editor';
 function closeAi(){
  const screen=document.getElementById('aiScreen');if(!screen.classList.contains('active'))return;
  screen.classList.remove('active');screen.setAttribute('aria-hidden','true');
  document.getElementById(aiReturnView==='fill'?'editorFillTab':aiReturnView==='results'?'editorResultsTab':'fillEditorTab').click();
 }
 function openAi(){
  closeMobileMenu();
  if(document.getElementById('helpScreen').classList.contains('active'))closeHelp();
  if(document.getElementById('preview').classList.contains('active'))closePreview();
  aiReturnView=document.getElementById('fillScreen').classList.contains('active')?'fill':document.getElementById('classOverviewScreen').classList.contains('active')?'results':'editor';
  document.getElementById('editor').style.display='none';
  for(const id of ['fillScreen','classOverviewScreen']){const el=document.getElementById(id);el.classList.remove('active');el.setAttribute('aria-hidden','true');}
  document.querySelector('.app-header').style.display='';
  const screen=document.getElementById('aiScreen');screen.classList.add('active');screen.setAttribute('aria-hidden','false');
  document.title='AI-hulp – OnlineRubric';window.scrollTo(0,0);
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href="ai.html"]');
  if(link){event.preventDefault();openAi();return;}
  const home=event.target.closest('a[href="#editor"],a[href="index.html#editor"]');
  if(home){event.preventDefault();closeAi();if(document.getElementById('helpScreen').classList.contains('active'))closeHelp();document.getElementById('fillEditorTab').click();return;}
  const button=event.target.closest('button');
  if(button && ['fillEditorTab','editorFillTab','editorResultsTab','helpButton','newRubric','previewButton','mobileHelpButton'].includes(button.id))closeAi();
 },true);
 if(location.hash==='#ai'){history.replaceState(null,'',location.pathname);openAi();}
})();
