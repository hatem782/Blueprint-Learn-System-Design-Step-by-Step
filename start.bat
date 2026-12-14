@echo off
REM Blueprint needs no server: it opens straight from disk.
REM Pass "serve" to run it on http://localhost:4000 instead:  start.bat serve
cd /d "%~dp0"
if /i "%1"=="serve" (
  start "" http://localhost:4000/
  python -m http.server 4000 || npx --yes serve -l 4000 .
) else (
  start "" "%~dp0index.html"
)
