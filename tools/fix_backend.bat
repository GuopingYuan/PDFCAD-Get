@echo off
setlocal enabledelayedexpansion

echo [🔧 正在修复 PDFCAD-Get 后端依赖...]

echo.
:: Step 1: 检查 pipwin
echo [1/4] 检查 pipwin...
python -c "import sys; sys.exit(0 if __import__('pkgutil').find_loader('pipwin') else 1)" >nul 2>&1
if %errorlevel% neq 0 (
    echo   ❌ pipwin 未安装，正在安装...
    python -m pip install pipwin --quiet
) else (
    echo   ✅ pipwin 已安装
)

echo.
:: Step 2: 安装 PyMuPDF
echo [2/4] 安装 PyMuPDF (Windows 二进制)...
pipwin install pymupdf
if %errorlevel% equ 0 (
    echo   ✅ PyMuPDF 安装成功
) else (
    echo   ❌ PyMuPDF 安装失败，请检查网络或手动下载
    pause
    exit /b 1
)

echo.
:: Step 3: 验证 import fitz
echo [3/4] 验证 PyMuPDF 是否可用...
python -c "import fitz; print('   ✅ import fitz 成功！')"
if %errorlevel% neq 0 (
    echo   ❌ import fitz 失败！
    pause
    exit /b 1
)

echo.
:: Step 4: 重启服务
echo [4/4] 重启 uvicorn 服务...
taskkill /f /im uvicorn.exe >nul 2>&1
start /min powershell -Command "cd 'C:\PDFCAD-Get\backend'; uvicorn server:app --host 0.0.0.0 --port 8080 --reload"
echo   ✅ uvicorn 已重启（后台运行）

echo.
echo [✅ 修复完成！]
echo   • 现在可双击 tools\upload_gui.html 上传图纸
echo   • 或访问 http://localhost:8080/docs 查看 API 文档
echo.
pause