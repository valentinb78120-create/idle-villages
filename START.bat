@echo off
REM ============================================================================
REM  START.bat - Lance Idle Villages (double-clic)
REM ============================================================================
REM  Ce que fait ce fichier, dans l'ordre :
REM    1. se place dans le dossier du projet (meme si tu le lances d'ailleurs)
REM    2. installe les dependances si node_modules est absent (1re utilisation)
REM    3. si le serveur tourne deja, ouvre juste le navigateur
REM    4. sinon, demarre le serveur Vite dans une fenetre separee
REM    5. attend que le port reponde, puis ouvre le jeu dans le navigateur
REM
REM  Pour arreter : double-clic sur STOP.bat (ou fermer la fenetre du serveur).
REM ============================================================================

REM -- Port utilise par le serveur de dev (doit correspondre a vite.config.js)
set PORT=5173

REM -- Titre de la fenetre du serveur : c'est ce que STOP.bat cherche a fermer
set WINTITLE=Idle Villages - serveur

REM -- %~dp0 = dossier contenant ce .bat, quel que soit le repertoire courant
cd /d "%~dp0"

echo ============================================
echo   IDLE VILLAGES
echo ============================================
echo.

REM -- 1) Dependances installees ? (node_modules absent = premier lancement)
if not exist "node_modules" (
  echo [1/3] Premiere utilisation : installation des dependances...
  echo       ^(ca peut prendre 1 a 2 minutes, une seule fois^)
  call npm install
  if errorlevel 1 (
    echo.
    echo ERREUR : npm install a echoue. Node.js est-il installe ?
    echo Telecharge-le sur https://nodejs.org
    pause
    exit /b 1
  )
) else (
  echo [1/3] Dependances OK.
)

REM -- 2) Le serveur tourne-t-il deja ? netstat + findstr sur le port en ecoute
netstat -ano | findstr /R /C:"LISTENING" | findstr /C:":%PORT% " >nul
if not errorlevel 1 (
  echo [2/3] Serveur deja demarre sur le port %PORT%.
  goto OUVRIR
)

echo [2/3] Demarrage du serveur de developpement...
REM  start "titre" = ouvre une nouvelle fenetre ; /MIN la reduit dans la barre.
REM  Cette fenetre affiche les erreurs de compilation : ne pas la fermer en jouant.
start "%WINTITLE%" /MIN cmd /c "npm run dev"

REM -- Attente active : on teste le port toutes les secondes, 30 fois max.
REM     Plus fiable qu'un "timeout 5" fixe (machine lente = page blanche).
set /a TRIES=0
:ATTENDRE
set /a TRIES+=1
if %TRIES% GTR 30 (
  echo.
  echo ERREUR : le serveur n'a pas repondu apres 30 secondes.
  echo Regarde la fenetre "%WINTITLE%" pour voir le message d'erreur.
  pause
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
netstat -ano | findstr /R /C:"LISTENING" | findstr /C:":%PORT% " >nul
if errorlevel 1 goto ATTENDRE

:OUVRIR
echo [3/3] Ouverture du jeu dans le navigateur...
start "" "http://localhost:%PORT%"

REM -- Adresse IP locale du PC sur le reseau (WiFi/Ethernet), pour le telephone.
REM     On prend la 1re IPv4 privee qui n'est pas la boucle locale ni un VPN
REM     (NordLynx, Tailscale...) : ces adaptateurs ont un poids de routage eleve,
REM     donc on les evite en filtrant les prefixes VPN les plus courants.
set LANIP=
for /f "delims=" %%A in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'NordLynx|Tailscale|VPN|Loopback|vEthernet' } | Select-Object -First 1 -ExpandProperty IPAddress)"') do set LANIP=%%A

echo.
echo ============================================
echo   C'est parti !
echo   Sur ce PC     : http://localhost:%PORT%
if not "%LANIP%"=="" (
  echo   Sur telephone : http://%LANIP%:%PORT%
  echo   ^(telephone sur le MEME WiFi que ce PC^)
) else (
  echo   Adresse reseau non detectee ^(pas de WiFi/Ethernet actif ?^)
)
echo   Pour arreter  : double-clic sur STOP.bat
echo ============================================
REM  Pause plus longue : le temps de lire/noter l'adresse mobile.
ping -n 8 127.0.0.1 >nul
exit /b 0
