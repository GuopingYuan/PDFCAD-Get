const { contextBridge, ipcRenderer } = require('electron');

/**
 * Electron 预加载脚本
 *
 * 通过 contextBridge 安全地将 Electron API 暴露给渲染进程，
 * 前端可通过 window.electronAPI 访问这些功能。
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // 标识当前是否运行在 Electron 环境
  isElectron: true,

  // 文件对话框
  openFileDialog: (options) => ipcRenderer.invoke('open-file-dialog', options),
  saveFileDialog: (options) => ipcRenderer.invoke('save-file-dialog', options),

  // 文件系统操作
  showItemInFolder: (filePath) => ipcRenderer.invoke('show-item-in-folder', filePath),

  // 外部链接
  openExternal: (url) => ipcRenderer.invoke('open-external', url),

  // 应用信息
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getAppPath: () => ipcRenderer.invoke('get-app-path'),

  // 监听菜单事件（主进程 → 渲染进程）
  onMenuOpenFiles: (callback) => {
    ipcRenderer.on('menu-open-files', (_, filePaths) => callback(filePaths));
    // 返回取消订阅函数
    return () => ipcRenderer.removeAllListeners('menu-open-files');
  },
});

// 控制台确认预加载成功
console.log('[Preload] electronAPI exposed successfully');
