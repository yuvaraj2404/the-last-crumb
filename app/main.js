// A window around the live game, so the app and the link always run the same version.
import { app, BrowserWindow, shell } from 'electron';
import { readFileSync } from 'node:fs';

const GAME = process.env.LAST_CRUMB_URL || JSON.parse(readFileSync(new URL('./game-url.json', import.meta.url), 'utf8')).url;
const ORIGIN = new URL(GAME).origin;
const ALLOWED = ['pointerLock', 'fullscreen', 'clipboard-sanitized-write'];

function open() {
  const win = new BrowserWindow({ width: 1360, height: 850, minWidth: 720, minHeight: 480, backgroundColor: '#121631', title: 'The Last Crumb', autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const { webContents: page } = win;
  const ours = (url) => URL.canParse(url) && new URL(url).origin === ORIGIN;
  page.session.setPermissionRequestHandler((_, name, done) => done(ALLOWED.includes(name)));
  // Only the game itself opens in this window; web links go to the normal browser.
  page.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (e) => {
    if (!ours(e.url)) e.preventDefault();
  });
  page.on('did-fail-load', (_, code, __, url, mainFrame) => {
    if (!mainFrame || code === -3 || !ours(url)) return; // -3 = replaced by another page load
    win.loadFile('offline.html');
    setTimeout(() => win.isDestroyed() || win.loadURL(GAME), 5000);
  });
  win.loadURL(GAME);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(open);
}
