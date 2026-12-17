# EMBER — Bouwplan (Build Plan)

Dit bestand is onze gedeelde statuslijst voor de bouw van **Ember** volgens [BLUEPRINT.md](./BLUEPRINT.md).  
Elke fase bouwt voort op de vorige en wordt pas afgevinkt (`[x]`) nadat alle acceptatiecriteria in de echte app zijn geverifieerd.

> **Werkafspraak voor bouwers:**  
> Voer fases in volgorde uit (1.1 → 1.9). Verander niets buiten de scope van V1, houd alle in-app UI-teksten in het Engels en houd je strikt aan *zero hardcoding*.

---

## V1 — Kern-app voor Wekenlange Praktijktest

### Fase 1.1 — Fundament, Privacy Rules, PWA & Dynamische Tijdzone
**Doel:** Hardcoded aannames verwijderen, strikte Firestore-beveiliging vastleggen en de PWA-basis opzetten.  
**Belangrijkste bestanden:** `firestore.rules` (nieuw), `public/manifest.json` + iconen (nieuw), `index.html`, `src/firebase.js`, `src/services/userSettings.js`, `src/utils/schedule.js`, `src/utils/radarEngine.js`.

- [x] `firestore.rules` toegevoegd in de projectroot met strikte isolatie (`request.auth != null && request.auth.uid == userId`) voor `/users/{userId}` en alle subcollecties.
- [x] Alle hardcoded `Europe/Brussels` referenties in `schedule.js`, `radarEngine.js` en `googleCalendar.js` zijn vervangen door dynamische `userSettings.timeZone` (met browser-fallback via `Intl.DateTimeFormat().resolvedOptions().timeZone`).
- [x] `XL` (3u) is geschrapt uit `TASK_SIZES` en `SIZE_DURATIONS`; alleen `XS` (15m), `S` (30m), `M` (60m) en `L` (2u) bestaan nog.
- [x] Standaard-seed in `userSettings.js` gebruikt Engelse categorieën (`Study`, `Projects`, `Health`, `Personal`, `Home`) en ondersteunt `timeZone`, `campfireHour`, `syncDeadlinesToCalendar`, `emberDeadlinesCalendarId` en `devMode`.
- [x] Dummy RPG-velden (`xp`, `hp`, `streak`, `gold`) worden niet meer aangemaakt in `ensureUserProfile`; `public/manifest.json` en `index.html` bieden geldige PWA-metadata.

*Gewijzigd/nieuw:* `firestore.rules`, `public/manifest.json`, `public/icons/*`, `index.html`, `src/firebase.js`, `src/services/userSettings.js`, `src/services/googleCalendar.js`, `src/utils/schedule.js`, `src/utils/radarEngine.js`, `src/utils/questScorer.js`, `src/components/TaskModal.jsx`, `src/App.jsx`.  
*Open aandachtspunt:* Deploy `firestore.rules` naar Firebase (`firebase deploy --only firestore:rules`) voordat je tegen live Firestore test.

---

### Fase 1.2 — Free-Tier Firestore Datamodel, Queries & 90-Dagen Roll-up
**Doel:** De 48-uurs auto-delete schrappen en het compacte Spark-vriendelijke datamodel voor `Tasks`, `Quests`, `Campfire` en `monthlyStats` opzetten.  
**Belangrijkste bestanden:** `src/services/firestoreTasks.js`, `src/services/firestoreQuests.js` (nieuw), `src/services/firestoreCampfire.js` (nieuw), `src/services/statsRollup.js` (nieuw), `src/utils/schedule.js`.

- [x] `getExpiredTaskIdsForCleanup` en automatische 48-uurs verwijdering zijn volledig verwijderd.
- [x] `tasks`-documenten ondersteunen `usedIgnition` (`bool`) en `trackedMinutes` (`number`), en de realtime listener (`subscribeToActiveTasks`) vraagt uitsluitend open taken (`completed == false`) op; recent afgeronde taken (30 dagen) lopen via een aparte begrensde query.
- [x] `firestoreQuests.js` ondersteunt CRUD op `users/{uid}/quests` en gecompacteerde maandlogs in `users/{uid}/questMonths/{YYYY-MM}`.
- [x] `firestoreCampfire.js` leest/schrijft maandlogs in `users/{uid}/campfireMonths/{YYYY-MM}` zonder vrij tekstveld.
- [x] `statsRollup.js` aggregeert afgeronde losse taken en volledig afgeronde projecten ouder dan 90 dagen in `users/{uid}/monthlyStats/{YYYY-MM}` en ruimt de oude losse taakdocs daarna veilig op.

*Gewijzigd/nieuw:* `src/services/firestoreTasks.js`, `src/services/firestoreQuests.js`, `src/services/firestoreCampfire.js`, `src/services/statsRollup.js`, `src/utils/schedule.js`, `src/App.jsx`.  
*Open aandachtspunt:* Quests/Campfire-UI en roll-up worden zichtbaar in app-flows vanaf Fase 1.4–1.8.

---

### Fase 1.3 — Google Calendar Read-Only Engine & Optionele `Ember Deadlines` Sub-agenda
**Doel:** Vrije focusblokken voor vandaag betrouwbaar berekenen en harde deadlines nooit meer naar de hoofdagenda schrijven.  
**Belangrijkste bestanden:** `src/services/googleCalendar.js`, `src/utils/radarEngine.js`.

- [x] `googleCalendar.js` leest via de bestaande OAuth-proxy (`calendarAuth.js`) de geselecteerde agenda's uit met de gebruikersregels (`keywordFilter`, `travelMinutes`, `blockGaps`) in de dynamische tijdzone van de gebruiker.
- [x] `radarEngine.js` berekent nauwkeurig het huidige/eerstvolgende vrije blok van vandaag (`nextFreeSlot`) en de compacte horizonstatus (`Safe` / `Tight` / `Critical`) voor deadline-druk.
- [x] `syncTaskCalendarEvents` schrijft **nooit** meer naar `primary`; wanneer `syncDeadlinesToCalendar === true`, zoekt of maakt Ember een aparte sub-agenda **`Ember Deadlines`** (`emberDeadlinesCalendarId`) en synct deadlines uitsluitend daarheen.
- [x] Bij uitschakelen van deadline-sync of afronden/verwijderen van een taak wordt het bijbehorende event netjes uit `Ember Deadlines` opgeruimd.

*Gewijzigd:* `src/services/googleCalendar.js`, `src/utils/radarEngine.js`, `src/App.jsx`.  
*Open aandachtspunt:* De `syncDeadlinesToCalendar`-schakelaar zelf komt in SettingsModal in Fase 1.9 (staat nu veilig op `false`).

---

### Fase 1.4 — Nieuwe App-Shell (`Now` & `Plan`) + Slopen Oude UI-Ruis
**Doel:** De oude planningszware UI (`HorizonStrip`, `RadarDrawer`, `TaskModal`, `QuestBoard`, `TaskSections`) slopen en vervangen door een rustige shell met 2 hoofdweergaven (`Now` & `Plan`) + 2 directe actieknoppen (`Quick-Drop` & `Campfire`).  
**Belangrijkste bestanden:** `src/App.jsx`, `src/components/Navigation.jsx` (vervangt `Sidebar.jsx` & `CommandDock.jsx`), verwijdering van `HorizonStrip.jsx`, `RadarDrawer.jsx`, `TaskModal.jsx`, `QuestBoard.jsx`.

- [x] `HorizonStrip.jsx` en `RadarDrawer.jsx` (*Shift Check*) zijn volledig uit de codebase verwijderd.
- [x] Navigatie kent exact 2 hoofdweergaven (`Now` en `Plan`) plus directe toegang tot `Quick-Drop` (`+` / sneltoets `N`), `Campfire` en `Settings` — zowel op mobiel (bottom dock) als desktop (compacte sidebar).
- [x] Bovenaan `Now` staat één strakke **Tijd- & Contextbalk** met het huidige vrije blok uit Google Calendar (of "Manual mode" als niet gekoppeld), de statuspil (`Safe`/`Tight`/`Critical`) en een 1-tap tijd-override (`15m | 30m | 1h | 2h`).
- [x] Layout past op mobiel zonder horizontale scroll of drukke dashboardkaarten.

*Gewijzigd/nieuw/verwijderd:* `src/components/Navigation.jsx`, `src/components/TimeContextBar.jsx`, `src/utils/timeContext.js`, `src/App.jsx`, `src/index.css`; verwijderd: `HorizonStrip.jsx`, `RadarDrawer.jsx`, `TaskModal.jsx`, `QuestBoard.jsx`, `TaskSections.jsx`, `Sidebar.jsx`, `CommandDock.jsx`, `Header.jsx`.  
*Open aandachtspunt:* `Quick-Drop`, `Plan`-beheer, `Draw Two` en `Campfire` draaien nu als lichte shell/placeholders en worden ingevuld in Fase 1.5–1.8.

---

### Fase 1.5 — `Quick-Drop` (`<10s` Invoer) & Project/Task Beheer in `Plan`
**Doel:** Razendsnelle taak- en projectinvoer via één licht overlay-paneel, plus helder overzicht en bewerking in `Plan`.  
**Belangrijkste bestanden:** `src/components/QuickDropModal.jsx` (nieuw), `src/components/PlanView.jsx` (nieuw), `src/components/TaskEditModal.jsx` (klein bewerkmodal voor bestaande taken).

- [x] `Quick-Drop` opent met automatische focus op het tekstveld; 1 regel = losse `Task`, meerdere regels via `Enter` = regel 1 wordt `Project` en regels 2..N worden concrete stappen (`subtasks`).
- [x] Elke stap in de multi-line lijst krijgt direct naast de regel een 1-tap mini-maatpilletje (`XS/S/M/L`).
- [x] **Size (`XS | S | M | L`)** heeft **geen** standaardwaarde bij nieuwe invoer en toont een subtiele highlight/validatie als nog geen maat is gekozen; **Priority** (`Low | Normal | High`) start op `Normal`; **Category** toont alle dynamische categorieën op 1 rij (laatst gekozen voorgeselecteerd); **Deadline** is optioneel (`None | Today | Tomorrow | Date`).
- [x] Op mobiel voegt `Enter` een nieuwe regel toe en bewaart de `Add`-knop; op desktop slaat `Ctrl+Enter` direct op. Invoer van een taak kost aantoonbaar minder dan 10 seconden.
- [x] `Plan` toont alle open `Projects` (inklapbaar met voortgangsindicator en resterende minuten) en losse `Tasks`, filterbaar op `Category` en status (`Active` / `Completed`), met optie om stappen toe te voegen, te bewerken of te verwijderen.

*Gewijzigd/nieuw:* `src/utils/quickDrop.js`, `src/components/QuickDropModal.jsx`, `src/components/PlanView.jsx`, `src/components/TaskEditModal.jsx`, `src/services/firestoreTasks.js`, `src/App.jsx`.  
*Open aandachtspunt:* Quests-overzicht en `Weekly Prune` in `Plan` komen erbij in Fase 1.7.

---

### Fase 1.5B — Tijd-precisie & Project/Toast UX Fixes
**Doel:** Kleine praktijk-fricties uit de test van Fase 1.4–1.5 oplossen voordat `Draw Two` (Fase 1.6) op de vrije-tijd berekening bouwt.  
**Belangrijkste bestanden:** `src/utils/radarEngine.js`, `src/utils/timeContext.js`, `src/components/PlanView.jsx`, `src/components/UndoToast.jsx`, `src/App.jsx`.

- [x] `radarEngine.js` rondt de starttijd van *vandaag* niet langer naar boven af op hele kwartieren (`ceilToQuarterHour`), maar gebruikt de actuele minuut (`Math.floor(nowExactMinutes)`) en ververst automatisch elke minuut zodat `Free now` exact overeenkomt met de klok (bv. `21:03–22:00`, `57m`).
- [x] In `PlanView.jsx` kan een `Project` altijd direct op de Project-kaart zelf worden afgevinkt (met een duidelijke 1-tap **`Finish Project`**-knop zodra alle stappen zijn afgerond, plus een eigen afvink-optie), zodat je nooit afhankelijk bent van een verdwijnende toast.
- [x] Toasts zijn strikt voor feedback + `Undo` (nooit de enige manier om een actie uit te voeren): alle `Complete`- en `Delete`-acties op taken en projecten geven consistent een `Undo`-toast (~6s zichtbaar, zonder vertragende *hold-to-delete*; bestaande 2-tik bevestiging bij Delete blijft behouden).
- [x] `npm run build` slaagt zonder fouten.

*Gewijzigd:* `src/utils/radarEngine.js`, `src/components/PlanView.jsx`, `src/components/UndoToast.jsx`, `src/App.jsx`.  
*Open aandachtspunt:* Vite-build geverifieerd via `node ./node_modules/vite/bin/vite.js build` (`npm.ps1` geblokkeerd in sandbox).

---

### Fase 1.6 — `Draw Two`, `Project Chain` / `Sprint Pack`, Anti-Snooze Reroll & `2-Minute Ignition`
**Doel:** De beslissingsmotor bouwen die `what now?` oplost met dynamisch `1–2` *Session Cards*, Project-gewicht, vloeiende bundel-doorstroom en de 2-minuten opstarttimer (plus de `Quick-Drop` `Ctrl+Enter`-fix).  
**Belangrijkste bestanden:** `src/utils/drawEngine.js` (vervangt `questScorer.js`), `src/components/DrawTwoBoard.jsx` (nieuw), `src/components/IgnitionFocusView.jsx` (nieuw), `src/components/QuickDropModal.jsx`, `src/App.jsx`.

- [ ] `drawEngine.js` scoort uitsluitend uitvoerbare `Tasks` (geen `Quests`) op vaste `priority` + dynamische `deadline`-urgentie + schaarste van lange vrije blokken + **Project-gewicht** (totaal resterend projectwerk t.o.v. deadline).
- [ ] **Dynamische `1–2` *Session Cards* (`Win-Win Choice`):** toont 1 kaart als er maar 1 zinvolle optie is en max **2 gelijkwaardige, serieuze paden** op Draw 1 (**Kaart 1**: top-prioriteit taak of `Project Chain #1` binnen hetzelfde Project; **Kaart 2**: tweede volwaardig pad zoals `Project Chain #2` of andere serieuze taak — geen standaard "luie" vluchtroute).
- [ ] Bij elke gekozen bundel (`Project Chain` of `Sprint Pack`) schuift Ember na afronden van taak 1 automatisch door naar taak 2; bij het afronden van de **allerlaatste stap van een Project** in `Now` verschijnt een directe optionele 1-tap **`Finish Project`**-actie (naast de blijvende knop in `Plan`).
- [ ] **`Reroll`** is gelimiteerd tot max **1× per sessie/blok** met `Back to first draw` en mag pas bij deze bewuste reroll een lichtere **`Sprint Pack` (Quick Wins)** naar voren schuiven voor lage-energie momenten; bij `No free slots left today` toont `Now` een directe 1-tap tijdkeuze (`15m | 30m | 1h | 2h`).
- [ ] **`2-Minute Ignition`** (2:00 opstart-afteller → geruisloos doorlopende focustijd, slaat `usedIgnition` en `trackedMinutes` op bij `Done`) én **`QuickDropModal.jsx` fix:** `Ctrl+Enter` / `Cmd+Enter` werkt overal binnen het open modal-venster (ook nadat je op Size/Category/Priority hebt geklikt).

---

### Fase 1.7 — `Quests` (`Build` / `Avoid` / `Challenge`), `Week Match` & `Weekly Prune`
**Doel:** De tweede bouwsteen (`Quests`) integreren met vergevingsgezinde maar scherpe weekrondes en een kort wekelijks snoeimoment tegen *novelty decay*.  
**Belangrijkste bestanden:** `src/utils/questStats.js` (nieuw), `src/components/QuestStrip.jsx` (nieuw), `src/components/QuestModal.jsx` (nieuw), `src/components/WeeklyPruneModal.jsx` (nieuw).

- [ ] Gebruiker kan met minimale frictie een `Quest` aanmaken (`title` + type `Build` / `Avoid` / `Challenge` + optionele *If-Then* `cue`); Ember vult direct de haalbare beginners-default in (`Build`: `3×/week`, `Avoid`: `5/7`, `Challenge`: `1×/week`).
- [ ] `questStats.js` berekent per `Quest` uit `questMonths` de actuele **`Week Match`**-voortgang (`X / target` deze week) en het totaal gewonnen weken (`weeks won`) zonder dat één gemiste dag historische voortgang wist.
- [ ] Op `Now` staat onder `Draw Two` de compacte **`Today's Quests`**-strip met 1-tap logging voor `Build`/`Challenge`; op `Plan` staat het volledige `Quests`-overzicht.
- [ ] **`Weekly Prune`** verschijnt 1× per week (wanneer `lastPruneWeekKey` achterloopt) als korte banner/flow in `Plan` (~2 min) om verlopen `Weekly Challenges` af te ronden, dode `Quests` of taken te archiveren en optioneel één nieuwe uitdaging te zetten.

---

### Fase 1.8 — Gezellige `Campfire Check-in` & In-App `Campfire Insights`
**Doel:** Het warme avondanker bouwen waar `Tasks`, `Quests` en persoonlijke patronen samenkomen zonder vrije dagboekteksten of schuldgevoel.  
**Belangrijkste bestanden:** `src/components/CampfireModal.jsx` (nieuw), `src/utils/campfireInsights.js` (nieuw), `src/components/CampfireInsightsPanel.jsx` (nieuw).

- [ ] `Campfire Check-in` heeft een warme, rustige amber-uitstraling en een vaste 3-staps flow van `<45` seconden:
  1. **Quick Ledger:** Open `Quests` van vandaag snel afwerken (`Done` voor `build`/`challenge`; **expliciet** `Clean` of `Slipped` voor `avoid`) + 1-tap snelcheck voor vandaag alsnog afgeronde `Tasks`.
  2. **2 Scores:** `Mood` (`1–5`) en `Productivity` (`1–5`).
  3. **Klikbare Tags (géén vrij tekstveld):** `Context Tags` altijd + WOOP `Blocker Tags` zodra `Mood ≤ 3` of `Productivity ≤ 3`.
- [ ] `Campfire` toont geen straffende teksten bij gemiste doelen (*self-compassion framing*).
- [ ] `campfireInsights.js` berekent vanaf **≥7 gelogde check-ins** de 4 betekenisvolle uitschieters (**`Peak`**, **`Grind`**, **`Recharge`**, **`Tough`**) plus heldere patronen (*top blocker on Tough days* en gemiddelde scores per `Context Tag`) en toont deze overzichtelijk in-app.

---

### Fase 1.9 — Opgeschoonde Settings, `Developer Mode` Desktop Export & V1 Eindverificatie
**Doel:** Instellingen afronden, LM Studio JSON/CSV-export netjes achter `Developer Mode` op desktop plaatsen en de volledige V1-build eind-tot-eind verifiëren.  
**Belangrijkste bestanden:** `src/components/SettingsModal.jsx`, `src/utils/exportData.js` (nieuw), volledige projectverificatie.

- [ ] `SettingsModal.jsx` biedt dynamisch beheer van `timeZone`, `activeStart`/`activeEnd`, `restBlocks`, `onlineKeywords`, `categories`, `campfireHour`, Google Calendar koppeling (incl. `Ember Deadlines` toggle) en `Developer Mode` toggle (standaard `false`).
- [ ] Wanneer `Developer Mode === true` én op desktop (`lg+`), is een werkende **Export JSON / Export CSV** knop zichtbaar die taken, maandstats, quests en campfire-logs schoon exporteert voor lokale analyse in LM Studio.
- [ ] Volledige regressiecheck geslaagd: `npm run build` zonder fouten, alle kernflows werken offline (`persistentLocalCache`) én met live Firestore, en geen enkele hardcoded persoonlijke waarde blijft achter in `src/`.

---

## V2 — Geparkeerd tot na V1-Praktijktest

### Fase 2.x — Nieuwe Ground-Up V2 Brainstorm & Bouw (Nog niet starten)
- [ ] Eerst minimaal 2–4 weken V1 dagelijks gebruiken en inzichten verzamelen.
- [ ] Opnieuw vanaf nul ontwerpen van de RPG-/gamification-laag op basis van echte V1-data (`usedIgnition`, `trackedMinutes`, `Week Match`, `Campfire Insights`).
- [ ] Evalueren en ontwerpen van een begeleide *Goal Starter* (persoonlijke startplannen op basis van thema zonder fluff-quiz) en eventuele opt-in vriendengroepen (getoetst aan EU/BE privacy- en leeftijdsregels).
- [ ] Na goedkeuring van het V2-ontwerp een apart bouwplan opstellen in een volgende sessie.
