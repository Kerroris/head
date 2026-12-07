@echo off
cd /d "%~dp0"
node share.js
if errorlevel 1 pause
