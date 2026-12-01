@echo off
rem Pokrece deploy verziju backenda (kopira je CI u C:\BarberBook-deploy).
title BarberBook API (deploy) - https://localhost:7101
set RUNNER_TRACKING_ID=
set ASPNETCORE_ENVIRONMENT=Development
set ASPNETCORE_URLS=https://localhost:7101
set "ConnectionStrings__Default=Server=(localdb)\MSSQLLocalDB;Database=BarberBook_Deploy;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
cd /d "%~dp0api"
BarberBook.Api.exe
