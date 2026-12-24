// Vercel Web Analytics and Speed Insights, set up as in the other games but without a build step to install packages with.
// No cookies and nothing about who is playing: just which screens get seen, and how quickly the page loads.
const HOSTED = /(^|\.)folkes\.dev$|\.vercel\.app$/;      // the scripts only exist where Vercel serves the page

// The debug links (#replay, #winner and so on) are for working on the game, so they don't count as playing it.
export function startAnalytics(win = window) {
  if (!HOSTED.test(win.location.hostname) || win.location.hash) return false;
  win.va ??= (...a) => { (win.vaq ??= []).push(a); };
  win.si ??= (...a) => { (win.siq ??= []).push(a); };
  for (const kind of ['insights', 'speed-insights']) {
    const s = win.document.createElement('script'); s.src = `/_vercel/${kind}/script.js`; s.defer = true; win.document.head.append(s);
  }
  return true;
}

// The address never changes, so each screen sends its own page view. Otherwise every visit is one page view and counts as
// a bounce, however long somebody plays. The page load has already counted the menu as '/'.
let at = '/';
export function screenView(path, win = window) {
  if (path === at) return;
  at = path; win.va?.('pageview', { route: path, path });
}

// mode: solo, versus, coop or tour. A match started is /play/solo/west4, and one played to the end is /results/solo/west4.
export const screenPath = (screen, mode, court) => (screen === 'menu' ? '/' : `/${screen === 'end' ? 'results' : 'play'}/${mode}/${court}`);
