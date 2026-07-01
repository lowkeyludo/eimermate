const { app, BrowserWindow, session, Menu, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow;

function safeName(value) {
  return String(value || "file")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 180);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function tableMateRoot() {
  return ensureDir(path.join(app.getPath("documents"), "TableMate"));
}

function folderForFilename(filename) {
  const lower = String(filename || "").toLowerCase();

  if (lower.includes("selfie")) {
    return path.join(tableMateRoot(), "Selfies");
  }

  if (lower.includes("eisbein")) {
    return path.join(tableMateRoot(), "Reports", "Kitchen Eisbein Lists");
  }

  if (
    lower.includes("day_end") ||
    lower.includes("day-end") ||
    lower.includes("dayend") ||
    lower.includes("day end")
  ) {
    return path.join(tableMateRoot(), "Reports", "Day End Reports");
  }

  if (
    lower.includes("booking_sheet") ||
    lower.includes("booking-sheet") ||
    lower.includes("date_booking") ||
    lower.includes("bookings")
  ) {
    return path.join(tableMateRoot(), "Reports", "Date Booking Sheets");
  }

  if (lower.endsWith(".csv")) {
    return path.join(tableMateRoot(), "Reports", "CSV Exports");
  }

  if (lower.endsWith(".pdf")) {
    return path.join(tableMateRoot(), "Reports", "PDF Reports");
  }

  return path.join(tableMateRoot(), "Downloads");
}

function uniquePath(dir, filename) {
  ensureDir(dir);

  const parsed = path.parse(safeName(filename || "TableMate_File"));
  const base = parsed.name || "TableMate_File";
  const ext = parsed.ext || "";

  let candidate = path.join(dir, `${base}${ext}`);
  let counter = 2;

  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${base}_${counter}${ext}`);
    counter++;
  }

  return candidate;
}

function createAllTableMateFolders() {
  const folders = [
    path.join(tableMateRoot(), "Selfies"),
    path.join(tableMateRoot(), "Reports", "Date Booking Sheets"),
    path.join(tableMateRoot(), "Reports", "Kitchen Eisbein Lists"),
    path.join(tableMateRoot(), "Reports", "Day End Reports"),
    path.join(tableMateRoot(), "Reports", "CSV Exports"),
    path.join(tableMateRoot(), "Reports", "PDF Reports"),
    path.join(tableMateRoot(), "Downloads")
  ];

  folders.forEach(ensureDir);
}

function createWindow() {
  createAllTableMateFolders();

  mainWindow = new BrowserWindow({
    width: 1600,
    height: 950,
    minWidth: 1200,
    minHeight: 720,
    backgroundColor: "#f2eee5",
    fullscreenable: true,
    autoHideMenuBar: true,
    title: "TableMate Bookings",
    icon: path.join(__dirname, "assets", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "app", "index.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

function setupTrueAutoSave() {
  session.defaultSession.on("will-download", (event, item) => {
    const filename = safeName(item.getFilename() || "TableMate_File");
    const folder = folderForFilename(filename);
    const savePath = uniquePath(folder, filename);

    item.setSavePath(savePath);

    item.once("done", (_event, state) => {
      if (state === "completed" && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("tablemate:auto-saved", savePath);
      }
    });
  });
}

ipcMain.handle("tablemate:open-folder", async () => {
  createAllTableMateFolders();
  const root = tableMateRoot();
  await shell.openPath(root);
  return { ok: true, folder: root };
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === "media" || permission === "camera") return callback(true);
    callback(false);
  });

  setupTrueAutoSave();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
