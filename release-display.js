// A data-only release can update its public version without rewriting the app entry point.
(() => {
  const footer = document.getElementById('footer-version');
  const release = document.documentElement.dataset.releaseVersion;
  if (!footer || !/^\d+\.\d+\.\d+$/.test(release || '')) return;
  const sync = () => {
    const current = footer.textContent;
    const next = current.replace(/\b\d+\.\d+\.\d+\b/, release);
    if (next !== current) footer.textContent = next;
  };
  sync();
  new MutationObserver(sync).observe(footer, { childList: true, characterData: true, subtree: true });
})();
