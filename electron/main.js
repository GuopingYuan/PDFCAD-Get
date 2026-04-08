const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

// ==================== 应用配置 ====================
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const BACKEND_PORT = 8080;
const FRONTEND_DEV_PORT = 5173;

let mainWindow = null;
let backendProcess = null;

// ==================== 创建主窗口 ====================
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    title: 'PDFCAD-Get 智能审图系统',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: !isDev,  // 开发模式下关闭安全限制以便跨域
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    show: false,  // 先隐藏，等页面加载完再显示（避免白屏闪烁）
  });

  // 加载页面
  if (isDev) {
    mainWindow.loadURL(`http://localhost:${FRONTEND_DEV_PORT}`);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // 页面加载完成后显示窗口
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 阻止窗口内跳转到外部链接
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  setupMenu();
}

// ==================== 启动后端服务 ====================
function startBackend() {
  if (isDev) {
    console.log('[Electron] Dev mode: assuming backend is already running');
    return;
  }

  const jarPath = path.join(process.resourcesPath, 'backend', 'pdfcadget-backend.jar');
  const javaCmd = process.platform === 'win32' ? 'java.exe' : 'java';

  console.log('[Electron] Starting backend:', jarPath);

  backendProcess = spawn(javaCmd, [
    '-Xms256m', '-Xmx1g',
    '-jar', jarPath,
    `--server.port=${BACKEND_PORT}`,
    `--spring.profiles.active=electron`,
  ], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  });

  backendProcess.stdout.on('data', (data) => {
    console.log('[Backend]', data.toString().trim());
  });

  backendProcess.stderr.on('data', (data) => {
    console.error('[Backend Error]', data.toString().trim());
  });

  backendProcess.on('close', (code) => {
    console.log(`[Electron] Backend process exited with code ${code}`);
    backendProcess = null;
  });
}

// ==================== 菜单配置 ====================
function setupMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开 PDF...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const result = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile', 'multiSelections'],
              filters: [{ name: 'PDF 文件', extensions: ['pdf'] }],
            });
            if (!result.canceled && result.filePaths.length > 0) {
              mainWindow.webContents.send('menu-open-files', result.filePaths);
            }
          },
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'forceReload', label: '强制刷新' },
        { type: 'separator' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '重置缩放' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
        ...(isDev ? [{ role: 'toggleDevTools', label: '开发者工具' }] : []),
      ],
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于 PDFCAD-Get',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于',
              message: 'PDFCAD-Get 智能审图系统',
              detail: `版本: ${app.getVersion()}\n公路桥梁AI智能审图与工程量提取`,
            });
          },
        },
        {
          label: '查看文档',
          click: () => shell.openExternal('https://github.com/pdfcad-get/docs'),
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ==================== IPC 处理 ====================

ipcMain.handle('open-file-dialog', async (_, options = {}) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'PDF 文件', extensions: ['pdf'] }],
    ...options,
  });
  return result;
});

ipcMain.handle('save-file-dialog', async (_, options = {}) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [
      { name: 'Excel 文件', extensions: ['xlsx'] },
      { name: 'PDF 文件', extensions: ['pdf'] },
      { name: '所有文件', extensions: ['*'] },
    ],
    ...options,
  });
  return result;
});

ipcMain.handle('open-external', async (_, url) => {
  await shell.openExternal(url);
});

ipcMain.handle('show-item-in-folder', async (_, filePath) => {
  shell.showItemInFolder(filePath);
});

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('get-app-path', () => app.getPath('userData'));

// ==================== 应用生命周期 ====================

app.whenReady().then(() => {
  startBackend();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // 关闭后端进程
  if (backendProcess) {
    console.log('[Electron] Stopping backend process...');
    backendProcess.kill('SIGTERM');
    backendProcess = null;
  }
});

// 处理未捕获异常
process.on('uncaughtException', (error) => {
  console.error('[Electron] Uncaught exception:', error);
});
