(() => {
  const toggle = document.querySelector('.options-toggle');
  const options = document.getElementById('instrument-options');
  if (!toggle || !options) return;

  function setOpen(open) {
    options.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', () => setOpen(options.hidden));
  document.addEventListener('pointerdown', event => {
    if (!options.hidden && !event.target.closest('.instrument')) setOpen(false);
  });
  toggle.closest('.instrument').addEventListener('focusout', event => {
    if (!options.hidden && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !options.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
})();
