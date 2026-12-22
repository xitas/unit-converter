/* The app as an installed, offline app: the decisions, without the page.
   Exposes one global, Pwa. No DOM, so it also loads in Node.
   - canUseServiceWorker: only over https or on this computer (localhost).
     Opened from disk (file://) there is none, quietly.
   - isIOS: iPhone and iPad, where installing is Share, Add to Home Screen.
   - launchAction: the manifest's Search units shortcut (?action=search). The
     Length and Temperature shortcuts are share links (#c=length). */
var Pwa = (function () {
  'use strict';

  const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])$/;

  /* Whether to register the service worker, from the page's address and
     the browser's support. */
  function canUseServiceWorker(loc, supported) {
    if (!supported || !loc) return false;
    return loc.protocol === 'https:' || (loc.protocol === 'http:' && LOCAL_HOSTS.test(loc.hostname));
  }

  /* iPhone and iPad (an iPad says it is a Mac, but has a touch screen). */
  function isIOS(userAgent, platform, maxTouchPoints) {
    return /iPad|iPhone|iPod/.test(userAgent || '') || (platform === 'MacIntel' && maxTouchPoints > 1);
  }

  /* The shortcut in an address's query (?action=search), or null. The hash
     is left alone: it can hold a share link. */
  function launchAction(address) {
    if (typeof address !== 'string') return null;
    const hash = address.indexOf('#');
    const before = hash < 0 ? address : address.slice(0, hash);
    const q = before.indexOf('?');
    if (q < 0) return null;
    const action = new URLSearchParams(before.slice(q + 1)).get('action');
    return action === 'search' ? 'search' : null;
  }

  const IOS_TIP = 'Tap Share, then Add to Home Screen.';

  return { canUseServiceWorker, isIOS, launchAction, IOS_TIP };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pwa;
