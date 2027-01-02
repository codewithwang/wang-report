'use strict';

(() => {
  const tabs = [...document.querySelectorAll('.tabs a')];
  const panels = [...document.querySelectorAll('[data-panel]')];
  const races = [...document.querySelectorAll('.race-detail')];

  // Hashes route between views. The panels have no matching anchor IDs.
  history.scrollRestoration = 'manual';

  function navigate(scroll) {
    const hash = location.hash.slice(1);
    const requested = races.find(race => race.dataset.raceRoute === hash);
    const selected = requested || races.find(race => race.dataset.raceRoute === document.body.dataset.focus) || races[0];
    const tab = requested ? 'next' : panels.some(panel => panel.dataset.panel === hash) ? hash : 'tldr';
    for (const panel of panels) panel.hidden = panel.dataset.panel !== tab;
    for (const item of tabs) {
      if (item.hash === '#' + (tab === 'next' ? 'tldr' : tab)) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    for (const race of races) race.hidden = race !== selected;
    for (const pill of document.querySelectorAll('.pills a')) {
      if (pill.hash === '#' + selected?.dataset.raceRoute) pill.setAttribute('aria-current', 'location');
      else pill.removeAttribute('aria-current');
    }
    if (scroll) window.scrollTo(0, 0);
  }

  const scheduled = [...document.querySelectorAll('[data-race-off]')];
  let nextRace = document.body.dataset.focus;
  function refreshClock() {
    const now = Date.now();
    const next = scheduled.find(card => Number(card.dataset.raceOff) > now);
    for (const card of scheduled) {
      card.hidden = Number(card.dataset.raceOff) <= now;
      const marker = card.querySelector('.next-off');
      marker.hidden = card !== next;
      marker.textContent = card === next ? 'NEXT OFF' : '';
    }
    const rows = [...document.querySelectorAll('.settled-race')];
    for (const row of rows.filter(row => row.dataset.resultOff)) row.hidden = Number(row.dataset.resultOff) > now;
    document.querySelector('#earlier-table').hidden = !rows.some(row => !row.hidden);
    const focus = 'race-' + (next || scheduled.at(-1)).dataset.raceNo;
    if (focus !== nextRace) {
      nextRace = focus;
      document.body.dataset.focus = focus;
      navigate(false);
    }
  }

  if (scheduled.length) {
    refreshClock();
    window.setInterval(refreshClock, 15000);
  }
  window.addEventListener('hashchange', () => navigate(true));
  navigate(Boolean(location.hash));
})();
