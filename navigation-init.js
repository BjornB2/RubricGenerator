// Reserve the saved sidebar width before the first paint.
(() => {
  let expanded=true;
  try {expanded=localStorage.getItem('onlinerubric.navigation.expanded')!=='false';}catch{}
  document.documentElement.dataset.navigationExpanded=String(expanded);
})();
