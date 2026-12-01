# BarberBook — backend

.NET 10 Web API (kontroleri) + EF Core + SQL Server LocalDB.

## Prvo pokretanje (PowerShell, iz foldera `backend`)

```powershell
dotnet tool restore                      # instalira dotnet-ef (lokalno za projekat)
dotnet build
dotnet ef migrations add InitialCreate --project src/BarberBook.Api --output-dir Data/Migrations
dotnet ef database update --project src/BarberBook.Api
dotnet run --project src/BarberBook.Api --launch-profile https
```

- Swagger UI: https://localhost:7001/swagger
- OpenAPI JSON: https://localhost:7001/openapi/v1.json
- Smoke test: `GET https://localhost:7001/api/salon`

Ako browser prijavi nevažeći sertifikat: `dotnet dev-certs https --trust`.

Seed se pokreće sam pri startu (samo u Development), kad je baza ažurna i prazna.

## Demo nalozi (samo za razvoj)

| Uloga | Email | Lozinka |
|---|---|---|
| Admin | admin@barberbook.local | Admin123! |
| Frizer | marko@ / nikola@ / stefan@barberbook.local | Barber123! |
| Klijent | klijent@barberbook.local | Klijent123! |

Lozinke se menjaju u `appsettings.Development.json` (sekcija `Seed`) — važi samo pre prvog seed-a.

## Posle faza 3–9

Nema nove migracije (šema je ista kao `InitialCreate`). Dovoljno je:

```powershell
dotnet build
dotnet test
dotnet run --project src/BarberBook.Api --launch-profile https
```

Novi delovi: `Features/Services`, `Barbers`, `Availability`, `Appointments`, `Clients`, `Stats`, `Realtime` (SignalR hub `/hubs/appointments`).
Slobodne slotove računa `Domain/SlotCalculator` (čista funkcija, pokrivena testovima); istovremeno
zakazivanje istog slota sprečava transakcija sa `sp_getapplock` u `AppointmentService`.

## Testiranje auth-a u Swagger-u

1. `POST /api/auth/login` sa `{ "email": "admin@barberbook.local", "password": "Admin123!" }`
2. Iz odgovora kopiraj `accessToken`, klikni **Authorize** (gore desno) i nalepi ga (bez reči "Bearer").
3. `GET /api/auth/me` sada vraća prijavljenog korisnika.
4. `POST /api/auth/refresh` radi bez tela — browser sam šalje `bb_refresh` cookie (HttpOnly, path `/api/auth`).
5. `POST /api/auth/logout` opoziva refresh token i briše cookie.

Sve rute su po defaultu zaštićene; javne su označene sa `[AllowAnonymous]`.
Login/register/refresh: najviše 10 zahteva u minutu po IP adresi (posle toga `429`).

JWT ključ za razvoj je u `appsettings.Development.json` (`Jwt:SigningKey`). U produkciji se zadaje
kroz env varijablu `Jwt__SigningKey` — bez njega aplikacija neće da se pokrene.

## Ponovno kreiranje baze od nule

```powershell
dotnet ef database drop --project src/BarberBook.Api --force
dotnet ef database update --project src/BarberBook.Api
```

## Testovi

```powershell
dotnet test
```

## Struktura

```
src/BarberBook.Api/
  Common/        ProblemDetails, AppException, validacija, JSON podešavanja
  Domain/        entiteti i poslovna pravila (bez zavisnosti od EF-a)
  Data/          AppDbContext, EF konfiguracije, migracije, seed
  Features/      po domenu: kontroler + DTO-i + validatori (Salons, Auth, Services, ...)
tests/BarberBook.Tests/
```
