@echo off
chcp 936 >nul 2>nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "ROOT=%CD%"
set "PY=%ROOT%\.venv\Scripts\python.exe"
REM 让 Python 控制台输出与网页一致，避免中文显示乱码
set "PYTHONIOENCODING=gbk"

echo ================================================
echo   辰光 Agent 平台 - 一键启动
echo   数据库: SQLite    缓存: fakeredis  (无需 Docker)
echo ================================================
echo.

REM ==================== 1. Python 环境 ====================
echo [1/5] 检查 Python 环境 ...
set "SYS_PY="
where python >nul 2>&1
if not errorlevel 1 set "SYS_PY=python"
if not defined SYS_PY (
    where py >nul 2>&1
    if not errorlevel 1 set "SYS_PY=py -3"
)

if not defined SYS_PY (
    echo.
    echo [错误] 未检测到 Python，请安装 Python 3.10 及以上版本，
    echo        安装时务必勾选 "Add Python to PATH"。
    echo.
    pause
    exit /b 1
)

REM 系统 Python 必须真的能执行，且版本不低于 3.10
%SYS_PY% -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" >nul 2>&1
if errorlevel 1 (
    echo.
    echo [错误] 系统 Python 无法运行或版本低于 3.10，请检查安装。
    echo        当前使用的命令: %SYS_PY%
    echo.
    pause
    exit /b 1
)

REM 虚拟环境必须真的能执行：python.exe 存在不等于可用。
REM 从别的电脑拷来的 .venv 内部指向已不存在的系统 Python，只有在装依赖时才会暴露。
set "VENV_OK=0"
if exist "%PY%" (
    "%PY%" -c "import sys" >nul 2>&1
    if not errorlevel 1 set "VENV_OK=1"
)

if "!VENV_OK!"=="1" (
    echo       虚拟环境已就绪
) else (
    if exist ".venv" (
        echo       虚拟环境已损坏，正在重建 ...
        rmdir /s /q ".venv" >nul 2>&1
        if exist ".venv" (
            echo.
            echo [错误] 无法删除损坏的 .venv，请关闭占用它的程序后手动删除再重试。
            pause
            exit /b 1
        )
    ) else (
        echo       首次运行，正在创建虚拟环境 .venv ...
    )
    %SYS_PY% -m venv .venv
    if errorlevel 1 (
        echo.
        echo [错误] 虚拟环境创建失败，请确认 Python 安装完整且磁盘可写。
        pause
        exit /b 1
    )
    "%PY%" -c "import sys" >nul 2>&1
    if errorlevel 1 (
        echo.
        echo [错误] 虚拟环境创建后仍无法运行，请手动删除 .venv 目录后重试。
        pause
        exit /b 1
    )
    echo       虚拟环境重建完成
)

REM ==================== 2. 后端依赖 ====================
echo [2/5] 检查后端依赖 ...
"%PY%" -c "import fastapi, uvicorn, aiosqlite, fakeredis, alembic, sqlalchemy" >nul 2>&1
if errorlevel 1 (
    set "PIP_OPTS=--disable-pip-version-check --retries 5 --timeout 30"
    echo       正在安装后端依赖，首次运行可能需要几分钟 ...
    "%PY%" -m pip install !PIP_OPTS! -r requirements.txt
    if errorlevel 1 (
        echo       默认源下载失败，改用清华镜像源重试 ...
        "%PY%" -m pip install !PIP_OPTS! -i https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt
    )
    if errorlevel 1 (
        echo.
        echo [错误] 依赖安装失败，请检查网络连接后重新运行本脚本。
        echo        若长期无法访问默认源，可执行：
        echo        "%PY%" -m pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
        echo.
        pause
        exit /b 1
    )
    REM pip 返回成功不代表依赖可用，安装后再校验一次
    "%PY%" -c "import fastapi, uvicorn, aiosqlite, fakeredis, alembic, sqlalchemy" >nul 2>&1
    if errorlevel 1 (
        echo.
        echo [错误] 依赖安装完成后校验仍未通过，请检查上面的 pip 输出。
        pause
        exit /b 1
    )
)
echo       依赖检查通过

REM ==================== 3. 数据库 ====================
echo [3/5] 准备数据库 ...
"%PY%" bootstrap_db.py
if errorlevel 1 (
    echo.
    echo [错误] 数据库初始化失败，请查看上方日志。
    pause
    exit /b 1
)

REM ==================== 4. 前端依赖 ====================
echo [4/5] 检查前端依赖 ...
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo.
    echo [错误] 未检测到 npm，请安装 Node.js 18 及以上版本并加入 PATH。
    pause
    exit /b 1
)
if not exist "%ROOT%\app\node_modules" (
    echo       首次运行，正在安装 npm 依赖，请耐心等待 ...
    pushd "%ROOT%\app"
    call npm.cmd install
    popd
    if errorlevel 1 (
        echo.
        echo [错误] npm 依赖安装失败，请确认已安装 Node.js 18 及以上版本。
        pause
        exit /b 1
    )
) else (
    echo       前端依赖已就绪
)

REM ==================== 5. 启动服务 ====================
echo [5/5] 启动服务 ...

call :port_busy 8080
if "!BUSY!"=="1" (
    echo       端口 8080 已被占用，跳过启动后端（可能已在运行）
) else (
    start "辰光Agent-后端 8080" cmd /k "cd /d ""%ROOT%"" && ""%PY%"" -m uvicorn src.main:app --host 127.0.0.1 --port 8080"
    echo       后端启动中 ...
)

call :port_busy 5173
if "!BUSY!"=="1" (
    echo       端口 5173 已被占用，跳过启动前端（可能已在运行）
) else (
    start "辰光Agent-前端 5173" cmd /k "cd /d ""%ROOT%\app"" && npm.cmd run dev"
    echo       前端启动中 ...
)

echo.
echo       等待服务就绪 ...
"%PY%" wait_ready.py 120
set "READY=!ERRORLEVEL!"

echo.
echo ================================================
echo   后端 API 文档: http://localhost:8080/docs
echo   健康检查:      http://localhost:8080/health
echo   前端界面:      http://localhost:5173
echo   默认账号:      admin / 123456
echo.
if "!READY!"=="0" (
    echo   启动完成，正在打开浏览器 ...
    start "" "http://localhost:5173"
) else (
    echo   服务在等待时间内未就绪，请查看弹出的两个窗口中的报错日志排查。
)
echo.
echo   停止服务：直接关闭对应的两个命令行窗口即可
echo ================================================
echo.
pause
exit /b 0

REM ==================== 子程序：检查端口占用 ====================
:port_busy
set "BUSY=0"
netstat -ano | findstr /R /C:":%~1 .*LISTENING" >nul 2>&1
if not errorlevel 1 set "BUSY=1"
exit /b 0
