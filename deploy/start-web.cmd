@echo off
rem Pokrece deploy verziju frontenda (vite preview, proxy /api i /hubs ka backendu na 7101).
title BarberBook Web (deploy) - http://localhost:4173
set RUNNER_TRACKING_ID=
set BACKEND_URL=https://localhost:7101
cd /d "%~dp0web"
call node_modules\.bin\vite.cmd preview --port 4173 --strictPort
