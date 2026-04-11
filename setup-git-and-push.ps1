# PDFCAD-Get v2.2: Git Setup & GitHub Push Helper
# Auto-installs Git (if missing), initializes repo, and guides you to push

Write-Host "[+] PDFCAD-Get v2.2 GitHub 推送准备工具" -ForegroundColor Green

# Check if git is available
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    Write-Host "  ✅ git 已安装，正在初始化仓库..." -ForegroundColor Green
} else {
    Write-Host "  ❌ git 未安装，正在尝试 winget 安装..." -ForegroundColor Red
    
    # Try winget
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if ($winget) {
        winget install --id Git.Git --silent --accept-package-agreements --accept-source-agreements
        Write-Host "  ✅ Git 已通过 winget 安装。请重启 PowerShell 后重试此脚本。" -ForegroundColor Green
        pause
        exit 0
    } else {
        Write-Host "  ⚠️  winget 不可用，请手动安装 Git：" -ForegroundColor Yellow
        Write-Host "      https://github.com/git-for-windows/git/releases/download/v2.45.2.windows.1/Git-2.45.2-64-bit.exe" -ForegroundColor Cyan
        Write-Host "      下载后双击安装，勾选 'Add Git to PATH'" -ForegroundColor Gray
        pause
        exit 1
    }
}

# Init repo
cd "C:\PDFCAD-Get"
git init
git add .
git commit -m "v2.2: PaddleOCR + Structure + Graph"

# Guide user to GitHub
Write-Host "[💡] 下一步：创建 GitHub 仓库" -ForegroundColor Cyan
Write-Host "  1. 访问 https://github.com/new" -ForegroundColor Cyan
Write-Host "  2. 填写仓库名（如 pdfcad-get）" -ForegroundColor Cyan
Write-Host "  3. 勾选 'Initialize this repository with a README'" -ForegroundColor Cyan
Write-Host "  4. 点击 Create Repository" -ForegroundColor Cyan
Write-Host "  5. 复制 'Quick setup' 中的远程地址（HTTPS 或 SSH）" -ForegroundColor Cyan

Write-Host "[📋] 推送命令（复制粘贴）：" -ForegroundColor Green
Write-Host "  git remote add origin <your-repo-url>" -ForegroundColor Cyan
Write-Host "  git branch -M main" -ForegroundColor Cyan
Write-Host "  git push -u origin main" -ForegroundColor Cyan

Write-Host "[🎉] 你的 PDFCAD-Get v2.2 已准备好推送！" -ForegroundColor Green
pause