@echo off
chcp 936 >nul
setlocal
title 晨光智能体平台 - 前端 (Mock 模式)
cd /d "%~dp0"

echo ================================================
echo   晨光智能体平台 - 前端 Mock 一键启动
echo   目录: %cd%
echo ================================================
echo.

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [错误] 未找到 npm.cmd，请先安装 Node.js 并加入 PATH。
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [提示] 未检测到 node_modules，正在安装依赖...
    call npm.cmd install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请检查网络或 npm 配置。
        pause
        exit /b 1
    )
    echo.
)

rem 仅本进程生效，覆盖 .env.local 中的 VITE_USE_MOCK=false
set "VITE_USE_MOCK=true"

echo [信息] 当前模式: MOCK (不依赖后端服务)
echo [信息] 启动 Vite 开发服务器...
echo.

call npm.cmd run dev
set "EXIT_CODE=%errorlevel%"

echo.
echo [信息] 开发服务器已退出，代码: %EXIT_CODE%
pause
exit /b %EXIT_CODE%
