/* Desktop navigation enhances the existing controls; mobile keeps its own menu. */
(() => {
  const storageKey = 'onlinerubric.navigation.expanded';
  const sidebar = document.createElement('aside');
  sidebar.className = 'desktop-navigation no-print';
  sidebar.setAttribute('aria-label', 'Hoofdnavigatie');
  let expanded = true;
  try { expanded = localStorage.getItem(storageKey) !== 'false'; } catch {}
  const icons = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    edit: '<path d="m4 20 4-1L20 7l-4-4L4 15v5ZM13 6l4 4"/>',
    fill: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 10 2 2 5-5M8 17h8"/>',
    results: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',
    new: '<path d="M14 3H5v18h14V8l-5-5ZM14 3v5h5M8 14h8m-4-4v8"/>',
    open: '<path d="M3 19V6h7l2 3h7v3M3 19h15l3-7H6Z"/>',
    save: '<path d="M5 3h12l3 3v15H4V4l1-1ZM8 3v6h8V3M8 21v-7h8v7"/>',
    ai: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01"/>',
    theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>'
  };
  function control(label, icon, target, href) {
    const item = document.createElement(href ? 'a' : 'button');
    if (href) item.href = href;
    else item.type = 'button';
    item.className = 'desktop-nav-item';
    item.setAttribute('aria-label', label);
    item.dataset.tooltip = label;
    item.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[icon]}</svg><span class="desktop-nav-label"></span>`;
    item.querySelector('span').textContent = label;
    if (target) item.addEventListener('click', () => document.getElementById(target)?.click());
    return item;
  }
  const toggle = control('Menu uitklappen', 'menu');
  toggle.classList.add('desktop-nav-toggle');
  toggle.setAttribute('aria-controls', 'desktopNavigationItems');
  sidebar.append(toggle);
  const items = document.createElement('div');
  items.id = 'desktopNavigationItems';
  const primary = document.createElement('nav');
  primary.setAttribute('aria-label', 'Hoofdonderdelen');
  const tabs = [
    ['1. Rubric ontwerpen', 'edit', 'fillEditorTab', 'editor'],
    ['2. Rubric invullen', 'fill', 'editorFillTab', 'fill'],
    ['3. Resultatenoverzicht', 'results', 'editorResultsTab', 'results']
  ].map(([label, icon, target, view]) => {
    const item = control(label, icon, target);
    item.dataset.view = view;
    item.addEventListener('click', () => {
      if (document.getElementById('helpScreen')?.classList.contains('active')) document.getElementById('closeHelpButton')?.click();
      if (document.getElementById('preview')?.classList.contains('active')) document.getElementById('backButton')?.click();
    }, {capture: true});
    primary.append(item);
    return item;
  });
  items.append(primary);
  const common = document.createElement('nav');
  common.className = 'desktop-nav-common';
  common.setAttribute('aria-label', 'Rubric en instellingen');
  [
    ['Nieuwe rubric', 'new', 'newRubric'],
    ['Bestand openen', 'open', 'importButton'],
    ['Bestand opslaan', 'save', 'exportButton'],
    ['AI-hulp', 'ai', null, 'ai.html'],
    ['Uitleg', 'help', 'helpButton'],
    ['Thema wisselen', 'theme', 'themeToggle']
  ].forEach(args => {
    const item = control(...args);
    if (args[2] && args[2] !== 'themeToggle') item.addEventListener('click', () => {
      if (document.getElementById('helpScreen')?.classList.contains('active')) document.getElementById('closeHelpButton')?.click();
      if (document.getElementById('preview')?.classList.contains('active')) document.getElementById('backButton')?.click();
    }, {capture: true});
    common.append(item);
  });
  items.append(common);
  sidebar.append(items);
  const mobileRubricSection = document.getElementById('mobileImportRubric')?.closest('section');
  if (mobileRubricSection) {
    const aiLink = document.createElement('a');
    aiLink.className = 'mobile-ai-link';
    aiLink.href = 'ai.html';
    aiLink.textContent = 'AI-hulp';
    mobileRubricSection.append(aiLink);
  }
  document.getElementById('confirmNewRubric')?.addEventListener('click', () => {
    if (document.getElementById('helpScreen')?.classList.contains('active')) document.getElementById('closeHelpButton')?.click();
    if (document.getElementById('preview')?.classList.contains('active')) document.getElementById('backButton')?.click();
    document.getElementById('fillEditorTab')?.click();
  });
  document.body.prepend(sidebar);
  document.body.classList.add('has-desktop-navigation');
  function setExpanded() {
    document.documentElement.dataset.navigationExpanded = String(expanded);
    document.body.classList.toggle('desktop-navigation-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    const label = expanded ? 'Menu inklappen' : 'Menu uitklappen';
    toggle.setAttribute('aria-label', label);
    toggle.dataset.tooltip = label;
    toggle.querySelector('span').textContent = label;
  }
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    setExpanded();
    try { localStorage.setItem(storageKey, String(expanded)); } catch {}
  });
  setExpanded();
  function syncView() {
    const shared = document.getElementById('sharedAssessmentScreen')?.classList.contains('active');
    document.body.classList.toggle('desktop-navigation-shared', Boolean(shared));
    sidebar.hidden = Boolean(shared);
    const view = document.getElementById('aiScreen')?.classList.contains('active') || document.getElementById('helpScreen')?.classList.contains('active') || document.getElementById('preview')?.classList.contains('active')
      ? null : document.getElementById('classOverviewScreen')?.classList.contains('active')
        ? 'results' : document.getElementById('fillScreen')?.classList.contains('active') ? 'fill' : 'editor';
    tabs.forEach(tab => {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
  }
  const observer = new MutationObserver(syncView);
  ['fillScreen', 'classOverviewScreen', 'sharedAssessmentScreen', 'helpScreen', 'aiScreen', 'preview'].forEach(id => {
    const element = document.getElementById(id);
    if (element) observer.observe(element, {attributes: true, attributeFilter: ['class']});
  });
  syncView();
})();
