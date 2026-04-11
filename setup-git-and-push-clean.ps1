# PDFCAD-Get v2.2: Git Setup & GitHub Push Helper (ASCII only)

Write-Host "[+] PDFCAD-Get v2.2 GitHub Push Setup"

# Check git
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    Write-Host "  OK: git is available. Initializing repo..."
} else {
    Write-Host "  ERROR: git not found. Please install Git first."
    Write-Host "  Download: https://github.com/git-for-windows/git/releases/download/v2.45.2.windows.1/Git-2.45.2-64-bit.exe"
    Write-Host "  Install with 'Add Git to PATH' enabled."
    pause
    exit 1
}

# Init and commit
cd "C:\PDFCAD-Get"
git init
git add .
git commit -m "v2.2: PaddleOCR + Structure + Graph"

# Guide to GitHub
Write-Host "[INFO] Next steps:" 
Write-Host "  1. Go to https://github.com/new"
Write-Host "  2. Create a new repository named 'pdfcad-get'"
Write-Host "  3. DO NOT initialize with README (we have our own)"
Write-Host "  4. Copy the HTTPS URL (e.g., https://github.com/username/pdfcad-get.git)"

Write-Host "[COMMANDS] Run these in PowerShell after creating repo:"
Write-Host "  git remote add origin https://github.com/username/pdfcad-get.git"
Write-Host "  git branch -M main"
Write-Host "  git push -u origin main"

Write-Host "[SUCCESS] Your project is ready for GitHub."
pause