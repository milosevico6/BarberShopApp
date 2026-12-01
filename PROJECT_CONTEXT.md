# Project Context — Aplikacija za zakazivanje šišanja ("BarberBook")

> Ovaj dokument je glavni izvor istine za projekat. Prosleđuje se na početku svake sesije.
> Kad se nešto promeni (odluka, endpoint, tabela), ažurira se OVDE.

---

## 1. Opis projekta

Web aplikacija za frizerski/berberski salon u kojoj klijenti online zakazuju termine kod
izabranog frizera, a salon upravlja frizerima, uslugama, radnim vremenom i rezervacijama.

**Obim (v1):** jedan salon, više frizera. Model podataka treba da dozvoli kasnije proširenje
na više salona (multi-tenant), ali to nije cilj v1.

**Jezik interfejsa:** srpski (latinica). Kod, nazivi u bazi i API su na engleskom.

---

## 2. Podela posla

| Deo | Ko radi |
|---|---|
| Frontend (ceo) | Claude |
| Backend (.NET 10 Web API) | Claude |
| Baza (SQL Server, EF Core migracije) | Claude piše; korisnik pokreće i pregleda u SSMS-u |
| Odluke, testiranje, review | Korisnik |

Pravila saradnje:
- Claude kreira i menja sve fajlove direktno u folderu projekta.
- Svaka feature se radi "vertikalno": migracija → backend endpoint → frontend ekran, pa se testira zajedno.
- Svaka promena API ugovora (novo polje, preimenovanje, novi status) se prvo upiše ovde.
- Korisnik lokalno pokreće backend, frontend i migracije, i javlja greške/izlaz iz terminala.
- Pre većih promena (šema baze, auth, struktura projekta) Claude kratko opiše plan.

---

## 3. Uloge korisnika

| Uloga | Opis |
|---|---|
| `Client` | Registruje se, zakazuje, pregleda i otkazuje svoje termine |
| `Barber` | Vidi svoj raspored, potvrđuje/označava termine, upravlja svojim odsustvima |
| `Admin` | Vlasnik salona: upravlja frizerima, uslugama, radnim vremenom, svim terminima |

Jedan korisnik ima tačno jednu ulogu (v1).

---

## 4. Funkcionalnosti

### MVP (v1)
**Javni deo (bez prijave)**
- Početna strana salona (opis, adresa, radno vreme)
- Lista usluga sa cenom i trajanjem
- Lista frizera
- Pregled slobodnih termina

**Klijent**
- Registracija / prijava / odjava
- Zakazivanje u koracima: usluga → frizer (ili "bilo koji") → datum → slobodan termin → potvrda
- "Moji termini" (predstojeći i prošli)
- Otkazivanje termina (do X sati pre početka — vidi pravila)
- Izmena profila (ime, telefon)

**Frizer**
- Dnevni i nedeljni prikaz rasporeda
- Označavanje termina kao `Completed` ili `NoShow`
- Unos odsustva (godišnji, bolovanje, pauza za određeni dan)

**Admin**
- CRUD usluga (naziv, opis, trajanje, cena, aktivna)
- CRUD frizera (+ koje usluge radi)
- Radno vreme salona i pojedinačnih frizera po danima u nedelji
- Neradni dani salona (praznici)
- Pregled svih termina sa filterima (datum, frizer, status)
- Ručno zakazivanje termina za klijenta (telefonski poziv)
- Osnovna statistika: broj termina, prihod po periodu, po frizeru

### Real-time (v1 ako stigne, inače v1.1)
- SignalR: kad neko zakaže termin, slot nestaje svima koji gledaju isti dan
- Frizer/admin dobija obaveštenje u aplikaciji o novom/otkazanom terminu

### Kasnije (v2+)
- Email/SMS podsetnici (dan pre termina)
- Zakazivanje bez naloga (guest + verifikacija telefona)
- Ocene i recenzije frizera
- Lista čekanja za popunjene dane
- Više salona
- PWA / instalacija na telefon

---

## 5. Poslovna pravila

1. **Vremenska zona salona:** `Europe/Belgrade`. Sva vremena se u bazi čuvaju kao **UTC** (`datetime2`), API šalje i prima **ISO 8601 u UTC** (`2026-10-20T08:30:00Z`). Frontend prikazuje u zoni salona.
2. **Granularnost slotova:** 15 minuta. Termin počinje na :00, :15, :30, :45.
3. **Trajanje termina** = trajanje usluge. v1: jedan termin = jedna usluga.
4. **Slobodan slot** postoji ako je ceo interval [početak, početak + trajanje):
   - unutar radnog vremena frizera za taj dan,
   - unutar radnog vremena salona,
   - nije neradni dan salona,
   - ne preklapa se sa odsustvom frizera,
   - ne preklapa se ni sa jednim terminom frizera u statusu `Pending` ili `Confirmed`,
   - u budućnosti je najmanje `MinBookingNoticeMinutes` (podrazumevano 60).
5. **Horizont zakazivanja:** najviše `MaxBookingDaysAhead` dana unapred (podrazumevano 30).
6. **Preklapanje mora proveriti backend** pri kreiranju, unutar transakcije (zaštita od istovremenog zakazivanja). Ako je slot zauzet u međuvremenu → `409 Conflict`.
7. **Otkazivanje od strane klijenta:** dozvoljeno do `CancellationDeadlineHours` pre početka (podrazumevano 2). Posle toga samo admin/frizer.
8. **Ograničenje:** klijent može imati najviše `MaxActiveAppointmentsPerClient` predstojećih termina (podrazumevano 3).
9. **"Bilo koji frizer":** backend bira slobodnog frizera koji radi tu uslugu (prvi slobodan, pa onaj sa manje termina tog dana).
10. **Statusi termina:**

| Status | Značenje |
|---|---|
| `Pending` | Rezervisan (v1: odmah prelazi u Confirmed — ostavljeno za buduću ručnu potvrdu) |
| `Confirmed` | Potvrđen |
| `Cancelled` | Otkazan (čuva se ko je otkazao) |
| `Completed` | Usluga obavljena |
| `NoShow` | Klijent nije došao |

Dozvoljeni prelazi: `Pending → Confirmed | Cancelled`, `Confirmed → Cancelled | Completed | NoShow`. Ostali su zabranjeni.

11. Podesiva pravila (brojevi iznad) čuvaju se u tabeli `SalonSettings`, ne u kodu.

---

## 6. Tehnologije

### Frontend
| Namena | Izbor |
|---|---|
| Build / dev server | Vite 8 |
| Framework | React 19 + TypeScript (strict) |
| Rutiranje | React Router 8 (`createBrowserRouter`) |
| Server state | TanStack Query |
| Klijentsko stanje (malo) | Zustand (samo auth/UI stanje) |
| Forme i validacija | React Hook Form + Zod |
| UI | Tailwind CSS v4 + komponente u shadcn stilu (ručno u `components/ui`, CLI nema pristup registru) |
| Ikonice | lucide-react |
| Datumi | date-fns + date-fns-tz |
| Kalendar (frizer/admin) | sopstvena lista po danima (dan/nedelja) — bez dodatne biblioteke |
| Grafikoni | Recharts (samo `/admin/statistika`, učitava se kao poseban chunk) |
| Real-time | @microsoft/signalr |
| Mock API | MSW 3 (samo u testovima; `onUnhandledFrame`) |
| Testovi | Vitest + Testing Library; Playwright za e2e (kasnije) |
| Kvalitet koda | oxlint (podrazumevano u Vite šablonu) + Prettier |
| Package manager | npm |

### Backend
- .NET 10, ASP.NET Core Web API sa **kontrolerima** (`[ApiController]`)
- Entity Framework Core 10 + SQL Server LocalDB u razvoju (`(localdb)\MSSQLLocalDB`, baza `BarberBook`)
- **Sopstvena tabela korisnika** (`Users`) + `PasswordHasher<User>` + JWT; refresh tokeni ručno (tabela `RefreshTokens`)
- SignalR hub
- FluentValidation 12 (filter `ValidationFilter` → isti ProblemDetails format kao ugrađena validacija)
- Ugrađeni OpenAPI (`/openapi/v1.json`) + Swagger UI na `/swagger` — frontend iz njega može generisati tipove
- xUnit testovi (`tests/BarberBook.Tests`)

Struktura (jedan projekat, folderi po feature-u):
```
backend/
  BarberBook.slnx
  .config/dotnet-tools.json      # dotnet-ef (dotnet tool restore)
  src/BarberBook.Api/
    Common/      ProblemDetails, AppException, validacija, JSON
    Domain/      entiteti + poslovna pravila
    Data/        AppDbContext, Configurations/, Migrations/, Seed/
    Features/    <Domen>/ kontroler + DTO + validatori (Salons, Auth, ...)
  tests/BarberBook.Tests/
```

---

## 7. Arhitektura i konvencije

### Autentifikacija
- **Access token:** JWT, kratko traje (15 min), vraća se u telu odgovora, frontend ga čuva **samo u memoriji**.
- **Refresh token:** u `HttpOnly; Secure; SameSite=Strict` cookie-ju, traje 7 dana, rotira se pri svakom osvežavanju.
- Frontend na `401` jednom pokuša `POST /api/auth/refresh`, pa ponovi zahtev; ako ne uspe → odjava.
- JWT sadrži claimove: `sub` (userId), `email`, `role`, `name`.
- Zahtevi idu sa `credentials: 'include'` (zbog cookie-ja).
- Cookie: ime `bb_refresh`, `Path=/api/auth` (šalje se samo auth rutama). U bazi se čuva samo SHA-256 hash tokena.
- **Rotacija:** svaki `refresh` opoziva stari token i izdaje novi. Ponovna upotreba već rotiranog tokena posle 30 s se tretira kao krađa → opozivaju se sve sesije korisnika.
- **Frontend mora deduplicirati refresh:** ako više zahteva istovremeno dobije `401`, svi čekaju **isti** `refresh` poziv (jedan promise). Na `401` sa `/api/auth/login` i `/api/auth/refresh` se ne radi refresh.
- Lozinka: najmanje 8 karaktera, bar jedno slovo i jedna cifra. Hash: ASP.NET `PasswordHasher` (PBKDF2).
- Sve rute su po defaultu zaštićene (fallback policy); javne imaju `[AllowAnonymous]`. Uloge: `[Authorize(Roles = Roles.Admin)]` itd.
- Rate limit: login/register/refresh — 10 zahteva/min po IP adresi → `429`.
- Kodovi grešaka (`type` = `https://barberbook/errors/<kod>`): `email-taken` (409), `invalid-credentials` (401), `account-disabled` (403), `invalid-refresh-token` (401), `not-found` (404), `forbidden` (403), `concurrency` (409).

### Format grešaka
Backend vraća **ProblemDetails** (RFC 9457):
```json
{
  "type": "https://barberbook/errors/slot-taken",
  "title": "Termin više nije slobodan",
  "status": 409,
  "detail": "Izabrani termin je u međuvremenu rezervisan.",
  "errors": { "startsAt": ["..."] }
}
```
- `400` validacija — `errors` je mapa polje → poruke (polja u camelCase)
- `401` nije prijavljen, `403` nema pravo, `404` ne postoji, `409` konflikt
- `title`/`detail` su na srpskom jer se mogu prikazati korisniku

### Ostale konvencije
- JSON u **camelCase**, enumi kao **stringovi** (`"Confirmed"`, ne `1`)
- ID-jevi: `Guid` (u JSON-u string)
- Novac: `decimal(10,2)` u bazi, u JSON-u broj; valuta RSD
- Paginacija: `?page=1&pageSize=20` → odgovor `{ items, page, pageSize, totalCount }`
- Datumi u query-ju: `?date=2026-10-20` (lokalni datum salona)
- Base URL API-ja: `/api`

### Razvojno okruženje
| | Adresa |
|---|---|
| Frontend (Vite) | `http://localhost:5173` |
| Backend | `https://localhost:7001` (prilagoditi stvarnom portu) |
| SignalR hub | `/hubs/appointments` |

- **Vite proxy:** `/api` i `/hubs` → `https://localhost:7001` (`secure: false`, `ws: true` za SignalR). Frontend zove relativne putanje (`/api/...`), isti origin → nema CORS-a, refresh cookie radi bez komplikacija.
- Backend u razvoju zato nema CORS podešavanja.

---

## 8. API ugovor (v1)

Legenda pristupa: 🌐 javno · 👤 Client · ✂️ Barber · 🛠 Admin

### Auth
| Metod | Putanja | Pristup | Opis |
|---|---|---|---|
| POST | `/api/auth/register` | 🌐 | `{ firstName, lastName, email, phone, password }` → `AuthResponse` |
| POST | `/api/auth/login` | 🌐 | `{ email, password }` → `AuthResponse` |
| POST | `/api/auth/refresh` | 🌐 (cookie) | → `AuthResponse` |
| POST | `/api/auth/logout` | 🌐 (cookie) | opoziva refresh token, briše cookie → `204`. Javno da bi radilo i sa isteklim access tokenom |
| GET | `/api/auth/me` | prijavljen | → `UserDto` |
| PUT | `/api/auth/me` | prijavljen | `{ firstName, lastName, phone }` → `UserDto` (email se ne menja) |

`AuthResponse = { accessToken, expiresAt, user: UserDto }`
`UserDto = { id, firstName, lastName, email, phone, role }`

### Salon
| GET | `/api/salon` | 🌐 | naziv, adresa, telefon, radno vreme, settings bitni za UI |
|---|---|---|---|
| PUT | `/api/salon` | 🛠 | `{ name, address, phone, email, description, workingHours[7], settings }` → `SalonDto` |
| GET/POST/DELETE | `/api/salon/closed-days` | GET 🌐, ostalo 🛠 | neradni dani; GET vraća današnje i buduće (`?includePast=true` za sve); POST `{ date, reason? }`; DELETE `/{id}` |

`ClosedDayDto = { id, date: "YYYY-MM-DD", reason }`

### Usluge
| GET | `/api/services` | 🌐 | samo aktivne (admin: `?includeInactive=true`) |
|---|---|---|---|
| POST / PUT `/{id}` / DELETE `/{id}` | `/api/services` | 🛠 | DELETE = deaktivacija |

`ServiceDto = { id, name, description, durationMinutes, price, isActive }`

### Frizeri
| GET | `/api/barbers` | 🌐 | `?serviceId=` filtrira po usluzi |
|---|---|---|---|
| GET | `/api/barbers/{id}` | 🌐 | detalji + usluge |
| GET | `/api/barbers/me` | ✂️ | frizerski profil prijavljenog frizera |
| POST / PUT `/{id}` / DELETE `/{id}` | `/api/barbers` | 🛠 | POST pravi i nalog (`email`, `password`); DELETE = deaktivacija (`409 barber-has-appointments` ako ima predstojećih termina); admin: `?includeInactive=true` |
| GET / PUT | `/api/barbers/{id}/working-hours` | GET 🌐, PUT 🛠 | nedeljni raspored |
| GET / POST / DELETE | `/api/barbers/{id}/time-off` | ✂️ (svoj) 🛠 | odsustva; POST → `409 time-off-conflict` ako u periodu ima zakazanih termina; DELETE `/{timeOffId}` |

`BarberDto = { id, firstName, lastName, bio, photoUrl, serviceIds, isActive, email, phone }` (`email`/`phone` samo za admina i `/me`, javno `null`)
`WorkingHoursDto = { dayOfWeek, startTime: "09:00", endTime: "17:00", isWorking }[]`
`TimeOffDto = { id, startsAt, endsAt, reason }`

### Dostupnost
| GET | `/api/availability` | 🌐 |
|---|---|---|

Query: `serviceId` (obavezno), `date` (obavezno, `YYYY-MM-DD`), `barberId` (opciono; bez njega = svi frizeri koji rade uslugu)

Odgovor:
```json
{
  "date": "2026-10-20",
  "slots": [
    { "startsAt": "2026-10-20T07:00:00Z", "barberIds": ["...", "..."] }
  ]
}
```

| GET | `/api/availability/days` | 🌐 | `serviceId`, `from`, `to`, `barberId?` → `{ dates: ["YYYY-MM-DD"] }` — datumi sa bar jednim slotom (opseg najviše 62 dana) |
|---|---|---|---|

### Termini
| Metod | Putanja | Pristup | Opis |
|---|---|---|---|
| POST | `/api/appointments` | 👤 🛠 | `{ serviceId, barberId \| null, startsAt, note?, clientId? (samo admin) }` → `AppointmentDto`, `409` ako je zauzeto |
| GET | `/api/appointments/my` | 👤 | `?scope=upcoming\|past` |
| GET | `/api/appointments` | ✂️ 🛠 | `?from&to&barberId&status&page&pageSize` (frizer vidi samo svoje) |
| GET | `/api/appointments/{id}` | vlasnik / ✂️ / 🛠 | |
| POST | `/api/appointments/{id}/cancel` | 👤 ✂️ 🛠 | `{ reason? }` |
| POST | `/api/appointments/{id}/complete` | ✂️ 🛠 | |
| POST | `/api/appointments/{id}/no-show` | ✂️ 🛠 | |

```ts
AppointmentDto = {
  id, startsAt, endsAt, status,
  service: { id, name, durationMinutes, price },
  barber: { id, firstName, lastName },
  client: { id, firstName, lastName, phone },
  note, cancelledBy: "Client" | "Barber" | "Admin" | null,
  cancellationReason, createdAt
}
```

### Statistika
| GET | `/api/stats/summary` | 🛠 | `?from&to` (lokalni datumi, podrazumevano poslednjih 30 dana) → `{ from, to, totalAppointments, completed, cancelled, noShow, upcoming, revenue, byBarber: [{ barberId, firstName, lastName, totalAppointments, completed, revenue }], byDay: [{ date, totalAppointments, completed, revenue }] }`. Prihod = zbir `PriceAtBooking` završenih termina |
|---|---|---|---|

### Klijenti (ručno zakazivanje)
| GET | `/api/clients` | 🛠 | `?search=` (ime, prezime, telefon, email) → `ClientDto[]`, najviše 20 |
|---|---|---|---|
| POST | `/api/clients` | 🛠 | `{ firstName, lastName, phone, email? }` → `ClientDto`. Nalog bez lozinke (prijava nije moguća); bez emaila dobija interni placeholder `…@barberbook.invalid` |

`ClientDto = { id, firstName, lastName, phone, email | null }`

### Napomene uz termine
- `POST /api/appointments`: termin je odmah `Confirmed`. Greške `409`: `slot-taken`, `too-many-appointments` (samo klijent), `client-overlap`. Admin nema ograničenje najkraćeg roka najave ni broja termina.
- `cancel`: klijent posle roka → `409 cancellation-too-late`; nedozvoljen prelaz → `409 invalid-status`.
- `complete` / `no-show`: tek kad termin počne (`409 appointment-not-started`).
- Tuđi termin → `404` (ne otkrivamo da postoji).
- `service.price` u `AppointmentDto` je cena u trenutku zakazivanja.
- Zaštita od duplog zakazivanja: transakcija + `sp_getapplock` po klijentu i po frizeru (bez izmene šeme).

### SignalR — `/hubs/appointments`
Hub je javan (gosti prate slotove); token ide kao `?access_token=` pa server frizera/admina dodaje u njihove grupe.
Klijent šalje: `JoinDay(date)`, `LeaveDay(date)` (lokalni datum `YYYY-MM-DD`)
Server šalje:
- `SlotsChanged { date, barberId }` → frontend invalidira query za dostupnost
- `AppointmentCreated(AppointmentDto)` / `AppointmentCancelled(AppointmentDto)` → frizeru i adminu

---

## 9. Model podataka (predlog za SQL Server)

```
Users            (Id PK, FirstName, LastName, Email UQ, Phone, PasswordHash, Role, CreatedAt, IsActive)
RefreshTokens    (Id PK, UserId FK, TokenHash, ExpiresAt, RevokedAt, ReplacedByTokenId, CreatedAt)
Salon            (Id PK, Name, Address, Phone, Email, Description, TimeZone)
SalonSettings    (SalonId PK/FK, SlotIntervalMinutes, MinBookingNoticeMinutes, MaxBookingDaysAhead,
                  CancellationDeadlineHours, MaxActiveAppointmentsPerClient)
SalonWorkingHours(Id PK, SalonId FK, DayOfWeek, StartTime, EndTime, IsOpen)
SalonClosedDays  (Id PK, SalonId FK, Date, Reason)
Barbers          (Id PK, UserId FK UQ, Bio, PhotoUrl, IsActive)
Services         (Id PK, Name, Description, DurationMinutes, Price decimal(10,2), IsActive)
BarberServices   (BarberId FK, ServiceId FK, PK(BarberId, ServiceId))
BarberWorkingHours(Id PK, BarberId FK, DayOfWeek, StartTime, EndTime, IsWorking)
BarberTimeOff    (Id PK, BarberId FK, StartsAt, EndsAt, Reason)
Appointments     (Id PK, ClientId FK→Users, BarberId FK, ServiceId FK, StartsAt, EndsAt, Status,
                  PriceAtBooking decimal(10,2), Note, CancelledBy, CancellationReason,
                  CreatedAt, UpdatedAt, RowVersion)
```

Napomene:
- `Appointments` indeks na `(BarberId, StartsAt)`; `PriceAtBooking` čuva cenu u trenutku zakazivanja.
- `StartTime`/`EndTime` radnog vremena su `time` (lokalno vreme salona); `StartsAt`/`EndsAt` termina su `datetime2` u UTC.
- `RowVersion` za optimističku konkurentnost.
- Enumi (`Role`, `Status`, `CancelledBy`, `DayOfWeek`) se u bazi čuvaju kao **stringovi** (čitljivo u SSMS-u).
- Sva `DateTime` polja se pri čitanju označavaju kao UTC (value converter) → JSON uvek ima `Z`.
- Brisanje: termini imaju `Restrict` ka korisniku/frizeru/usluzi (istorija se ne briše); ostalo kaskadno.
- Seed (samo Development, kad je baza ažurna i prazna): salon „Barbershop Simba“ (demo), 3 frizera, 5 usluga, admin `admin@barberbook.local`, klijent `klijent@barberbook.local`. Lozinke u `appsettings.Development.json` → `Seed`.

---

## 10. Struktura frontend projekta

```
src/
  app/            # router, providers (QueryClient, Theme), layout-i
  pages/          # po ruti: public/, client/, barber/, admin/
  features/       # po domenu: auth/, booking/, appointments/, services/, barbers/, schedule/, stats/
    <feature>/
      api.ts        # funkcije za pozive + TanStack Query hookovi
      components/
      schemas.ts    # Zod šeme
      types.ts
  components/ui/  # shadcn komponente
  components/     # deljene komponente
  lib/            # http klijent, auth, datumi (zona salona), signalr
  mocks/          # MSW handleri
```

### Rute
| Ruta | Pristup |
|---|---|
| `/` | početna salona |
| `/usluge`, `/frizeri` | javno |
| `/zakazi` | wizard (prijava se traži na poslednjem koraku) |
| `/prijava`, `/registracija` | javno |
| `/moji-termini`, `/profil` | Client |
| `/raspored` | Barber |
| `/admin/termini`, `/admin/usluge`, `/admin/frizeri`, `/admin/radno-vreme`, `/admin/statistika` | Admin |

UI zahtevi: mobile-first (većina klijenata zakazuje sa telefona), svetla i tamna tema, pristupačnost (tastatura, labele, kontrast).

### Dizajn sistem (`src/index.css`)
| Token | Svetla | Tamna | Namena |
|---|---|---|---|
| `tile` (pločica) | `#F4F6F6` | `#10161B` | pozadina |
| `ink` (grafit) | `#1B232B` | `#E6ECEF` | tekst |
| `ink-muted` | `#55636E` | `#9AA8B2` | sporedni tekst |
| `chrome` (hrom) | `#C5CDD3` | `#2F3C46` | ivice, linije |
| `accent` (Barbicid) | `#08799C` | `#4CB8DA` | primarna akcija, izabrano, danas |
| `foam` (pena) | `#DCEFF4` | `#15323D` | pozadina izabranog |
| `leather` (koža) | `#8C2F2B` | `#E58A82` | greške |

- Pismo: **Big Shoulders Display** (naslovi, natpis salona), **Public Sans** (sve ostalo). Self-hosted preko `@fontsource-variable`.
- Radijus: 6px kontrole, 10px paneli. Bez senki i gradijenata; struktura linijama.
- Jedan upečatljiv element po ekranu (početna: ime salona kao natpis + radno vreme kao lenjir sa podeocima od 15 min).
- Tekst: obraćanje sa „Vi“, kao u porukama backenda. Dugmad kažu šta rade („Prijavite se“, „Zakažite termin“).
- Tema: dugme u zaglavlju (uređaj → svetla → tamna), čuva se u `localStorage` (`bb-theme`).

---

## 11. Plan rada (faze)

1. **Setup:** Vite projekat, Tailwind, shadcn, ESLint/Prettier, MSW, layout i rute. Backend: projekat, EF Core, migracije, seed (1 salon, 3 frizera, 5 usluga, admin nalog).
2. **Auth:** register/login/refresh/me + zaštita ruta po ulogama.
3. **Javni deo:** usluge, frizeri, info o salonu.
4. **Zakazivanje:** dostupnost + wizard + kreiranje termina (uklj. 409 slučaj).
5. **Moji termini:** lista + otkazivanje.
6. **Frizer:** raspored, statusi, odsustva.
7. **Admin:** usluge, frizeri, radno vreme, neradni dani, svi termini, ručno zakazivanje.
8. **Statistika.**
9. **SignalR** real-time.
10. Testovi, sređivanje, deploy.

---

## 12. Otvorena pitanja

- [ ] Naziv salona i stvarni podaci (ili izmišljeni za demo)? — trenutno demo „Barbershop Simba“, Novi Sad
- [x] Kontroleri ili Minimal API na backendu? → **kontroleri**
- [x] Identity ili sopstvena tabela korisnika? → **sopstvena tabela**
- [x] Vite proxy ili CORS u razvoju? → **Vite proxy**
- [ ] Da li frizer može da ima pauzu za ručak kao deo redovnog radnog vremena (više intervala po danu)? — trenutno: jedan interval po danu + odsustva.
- [ ] Gde će aplikacija biti hostovana? — nije odlučeno; ništa nije deploy-ovano i nema plaćenih servisa. Za produkciju treba: `Jwt__SigningKey`, connection string, i isti origin za frontend i API (ili CORS + `SameSite` podešavanje cookie-ja).
- [ ] Reset lozinke (zahteva slanje emaila) — nije u v1.

---

## 13. Dnevnik odluka

| Datum | Odluka |
|---|---|
| 2026-10-13 | Tema: zakazivanje šišanja, jedan salon, više frizera |
| 2026-10-13 | Frontend: React + TS + Vite; Backend: .NET 10 + EF Core + SQL Server |
| 2026-10-13 | Auth: JWT u memoriji + refresh token u HttpOnly cookie-ju |
| 2026-10-13 | Vremena u UTC, zona salona Europe/Belgrade |
| 2026-10-13 | Claude radi ceo projekat (frontend + backend + baza) direktno u folderu korisnika |
| 2026-10-13 | Backend: kontroleri, sopstvena tabela korisnika, jedan projekat (folderi po feature-u) + xUnit |
| 2026-10-13 | Razvoj: Vite proxy umesto CORS-a |
| 2026-10-13 | OpenAPI: ugrađeni generator (.NET 10) + Swagger UI na `/swagger` |
| 2026-10-13 | Faza 1 backend: skelet, entiteti, DbContext, seed, `GET /api/salon` ✅ |
| 2026-10-13 | `Microsoft.OpenApi` se NE ažurira ručno (mora ostati 2.x uz `Microsoft.AspNetCore.OpenApi` 10.0.0) |
| 2026-10-13 | Faza 2 backend: auth (register/login/refresh/logout/me), fallback policy, rate limit; logout javan ✅ |
| 2026-10-13 | Faza 1+2 frontend: Vite projekat, dizajn sistem, layout, sve rute (placeholderi), prijava/registracija, obnavljanje sesije, zaštita ruta po ulozi |
| 2026-10-13 | Frontend: oxlint umesto ESLint-a; Vite proxy `/api`, `/hubs` → `https://localhost:7001` (`BACKEND_URL` env za drugi port) |
| 2026-11-15 | Faze 3–9 završene (backend + frontend): javni deo, zakazivanje, moji termini, profil, raspored frizera, admin ekrani, statistika, SignalR |
| 2026-11-15 | Bez nove migracije — šema baze je ostala `InitialCreate` |
| 2026-11-15 | Dodato u ugovor: `PUT /api/auth/me`, `GET /api/barbers/me`, `/api/clients`, `byDay`/`upcoming` u statistici; `JoinDay/LeaveDay` primaju samo datum |
| 2026-11-15 | Frontend: novi paketi `@microsoft/signalr`, `recharts` (oba MIT, besplatni) → posle povlačenja pokrenuti `npm install` |
| 2026-11-15 | Backend kod iz faza 3–9 nije kompajliran u Claude okruženju (nema .NET SDK/NuGet) — prvo `dotnet build` i `dotnet test` lokalno |
| 2026-12-01 | Faze 3–9 lokalno kompajlirane i ručno testirane (korisnik) ✅ |
| 2026-12-01 | CI/CD: GitHub Actions (`.github/workflows/ci.yml`, privatni repo `milosevico6/BarberShopApp`). CI na `ubuntu-latest`: backend restore/build/test, frontend `npm ci`/lint/test/build. Deploy (samo push na `main`, posle uspešnog CI-ja) na self-hosted Windows runner (korisnikov računar, `C:\actions-runner`, pokreće se ručno `run.cmd`, ne kao servis zbog LocalDB-a) → `C:\BarberBook-deploy`: frontend `http://localhost:4173` (vite preview), backend `https://localhost:7101`, baza `BarberBook_Deploy`. Skripte `deploy/start-api.cmd`, `deploy/start-web.cmd` |
| 2026-12-01 | Demo salon preimenovan u „Barbershop Simba“: seed + migracija `RenameDemoSalon` (samo podaci, šema nepromenjena) |
