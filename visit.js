// Visit log for the Cloudflare logger: who opened the tour (device, screen), which rooms, how long, what was tapped.
// Does nothing until LOGGER is set. Sends when the page opens and each time it is left, updating one row per visit.
const LOGGER = 'https://tour-log.woodworkers-nile.workers.dev';

if (LOGGER && location.hostname.endsWith('github.io')) {
  const start = Date.now();
  const nav = navigator;
  const rooms = {}; // room name -> seconds
  const taps = []; // [seconds since start, what, x%, y%]
  let room = 'opening card';
  let since = start;
  let active = 0;

  const count = () => {
    const now = Date.now();
    if (!document.hidden) {
      rooms[room] = (rooms[room] || 0) + (now - since) / 1000;
      active += (now - since) / 1000;
    }
    since = now;
  };

  const send = () => {
    const c = nav.connection || {};
    nav.sendBeacon(LOGGER, JSON.stringify({
      id: `${start}-${id}`,
      screen: `${screen.width}x${screen.height} @${devicePixelRatio}`,
      window: `${innerWidth}x${innerHeight}`,
      language: (nav.languages || [nav.language]).join(', '),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      platform: nav.userAgentData?.platform || nav.platform,
      touch: nav.maxTouchPoints,
      cores: nav.hardwareConcurrency,
      memoryGB: nav.deviceMemory,
      network: [c.effectiveType, c.downlink && `${c.downlink} Mbps`, c.saveData && 'data saver'].filter(Boolean).join(', '),
      dark: matchMedia('(prefers-color-scheme: dark)').matches,
      cameFrom: document.referrer,
      loadSeconds: Math.round(performance.getEntriesByType('navigation')[0]?.duration || 0) / 1000,
      seconds: Math.round(active),
      finished: !document.getElementById('end').classList.contains('gone'),
      rooms: Object.fromEntries(Object.entries(rooms).map(([k, v]) => [k, Math.round(v)])),
      taps,
    }));
  };

  const id = Math.random().toString(36).slice(2, 8);

  new MutationObserver(() => {
    // the caption is drawn as an SVG, so the name is in its label, not its text
    const name = document.querySelector('#caption svg')?.getAttribute('aria-label');
    if (name && name !== room) { count(); room = name; }
  }).observe(document.getElementById('title'), { subtree: true, childList: true, characterData: true });

  addEventListener('pointerdown', (e) => {
    if (taps.length >= 200) return;
    const el = e.target.closest?.('[id]');
    taps.push([Math.round((Date.now() - start) / 1000), el?.id || e.target.tagName,
      Math.round((e.clientX / innerWidth) * 100), Math.round((e.clientY / innerHeight) * 100)]);
  }, { capture: true, passive: true });

  addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // count the time up to leaving, then send
      const now = Date.now();
      rooms[room] = (rooms[room] || 0) + (now - since) / 1000;
      active += (now - since) / 1000;
      since = now;
      send();
    } else since = Date.now();
  });

  send();
}
