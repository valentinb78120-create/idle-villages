@echo off
REM ============================================================================
REM  STOP.bat - Arrete le serveur d'Idle Villages (double-clic)
REM ============================================================================
REM  Methode : on cherche le processus qui ECOUTE sur le port du jeu, et on le
REM  tue lui et ses enfants (/T), de force (/F). npm lance node comme processus
REM  enfant : tuer seulement la fenetre cmd laisserait node tourner en fond.
REM
REM  Cible uniquement le port du jeu : les autres projets Node ne sont PAS
REM  touches (ne jamais faire "taskkill /IM node.exe", ca tuerait tout).
REM ============================================================================

set PORT=5173
set WINTITLE=Idle Villages - serveur

echo ============================================
echo   ARRET D'IDLE VILLAGES
echo ============================================
echo.

set FOUND=0

REM -- Recherche du PID qui ecoute sur le port. La 5e colonne de netstat -ano
REM    contient le PID ; "tokens=5" l'extrait.
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /R /C:"LISTENING" ^| findstr /C:":%PORT% "') do (
  echo Arret du serveur ^(PID %%P^)...
  taskkill /PID %%P /T /F >nul 2>&1
  set FOUND=1
)

REM -- Filet de securite : ferme aussi la fenetre du serveur si elle traine
REM    (cas ou le serveur a plante sans liberer le port).
taskkill /FI "WINDOWTITLE eq %WINTITLE%*" /T /F >nul 2>&1

REM -- Verification : le port est-il bien libre maintenant ?
ping -n 2 127.0.0.1 >nul
netstat -ano | findstr /R /C:"LISTENING" | findstr /C:":%PORT% " >nul
if not errorlevel 1 (
  echo.
  echo ATTENTION : le port %PORT% est toujours occupe.
  echo Ferme manuellement la fenetre "%WINTITLE%".
  pause
  exit /b 1
)

if "%FOUND%"=="0" (
  echo Aucun serveur ne tournait sur le port %PORT%.
) else (
  echo Serveur arrete. Port %PORT% libere.
)

echo.
ping -n 4 127.0.0.1 >nul
exit /b 0
