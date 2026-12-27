@echo off
title Welmox International - Finance & Accounts
cd /d "%~dp0"
echo Starting Welmox International Finance & Accounts Server...
start "" http://localhost:3000
node local-server.mjs
pause
