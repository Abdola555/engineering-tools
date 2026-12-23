// Desktop wrapper: shows the built site (dist/) in its own window.
// Links to sources and lookup sites open in the normal browser, not inside the app.
const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

// The packaged .exe carries its own icon. This one is for `npm run app`.
const devIcon = path.join(__dirname, "..", "build", "icon.png");

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 850,
    title: "What does my product need?",
    autoHideMenuBar: true,
    ...(fs.existsSync(devIcon) ? { icon: devIcon } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file:")) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
}

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
