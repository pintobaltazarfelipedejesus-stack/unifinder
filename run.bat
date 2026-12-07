@echo off
title UniFinder - Flask
cd /d "%~dp0"
echo ==========================================
echo             UNIFINDER - FLASK
echo ==========================================
where py >nul 2>nul
if %errorlevel%==0 (
    py -m pip install -r requirements.txt
    py app.py
) else (
    python -m pip install -r requirements.txt
    python app.py
)
pause
