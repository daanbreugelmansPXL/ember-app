# EMBER — Product Blueprint (Ground-Up Redesign)

Dit document is de enige bron van waarheid voor het productontwerp van **Ember**.  
Alle communicatie en uitleg in dit document is in het Nederlands; alle in-app UI-teksten, conceptnamen, veldnamen en databasestructuren zijn in het Engels.

---

## 1. Productvisie, Missie & V1/V2-Strategie

### De ene scherpe missie
> **De frictieloze actie-motor voor je vrije tijd** — die je helpt om zowel **verplichtingen** (*Tasks & Projects*) als **persoonlijke groei** (*Quests*: gewoontes opbouwen, slechte patronen doorbreken en comfortzone-uitdagingen) concreet, tastbaar en aantrekkelijk te maken, zodat je echt in beweging komt in plaats van uit te stellen.

### Anti-doelen (wat Ember nadrukkelijk NIET is)
- **Geen *Aura*-achtige bloat:** geen slaap-, calorie-, uitgaven- of boeksamenvattingentracker in één overvolle app.
- **Geen klassieke 3-tab to-do app:** geen eindeloze backlogs waar je naar blijft staren zonder te beginnen.
- **Geen fluff-onboardingquiz of cliché-presets:** geen goedkope vragenlijst of generieke lijstjes bij eerste start.
- **Geen AI-afhankelijkheid:** geen LLM-calls of nep-suggesties per taak; de motor werkt volledig deterministisch en razendsnel lokaal/in Firestore.
- **Geen broze streaks of schuldgevoel:** nooit één gemiste dag bestraffen met een reset naar nul.
- **Zero hardcoding:** geen hardcoded tijdzone (`Europe/Brussels`), geen Nederlandse seed-categorieën, geen persoonlijke voorkeuren in code — alles werkt dynamisch voor elke gebruiker.

### V1 vs. V2 Strategie
- **V1 (Nu bouwen & wekenlang in de praktijk testen):**
  - De volledige productiviteitsmotor, definitieve UI/UX-structuur (`Now`, `Plan`, `Quick-Drop`), de gezellige basisversie van `Campfire Check-in` (met `Campfire Insights`), `Quests` (`Week Match` + `Weekly Prune`), en het V2-klare Firestore-datamodel.
  - **Zónder** RPG-visuals (geen XP-balken, levels, avatars, boss fights, kisten of relics).
- **V2 (Later — opnieuw ontworpen na echte V1-praktijktest):**
  - Pas na enkele weken echt gebruik van V1 wordt de visuele RPG-/gamification-laag opnieuw vanaf nul ontworpen (dus niet klakkeloos de oude V2-ideeën erop plakken).
  - Ook geparkeerd voor V2: de begeleide *Goal Starter* (kant-en-klare, psychologisch onderbouwde startplannen per thema zonder fluff-quiz) en een eventuele kleinschalige sociale laag (rekening houdend met EU/BE privacy- en leeftijdsregels).

---

## 2. Wetenschappelijke & Psychologische Spelregels

Gebaseerd op [knowledge_base_gamification_psychology.md](./knowledge_base_gamification_psychology.md) en [knowledge_base_part2_evidence_motivation_teens.md](./Archive/knowledge_base_part2_evidence_motivation_teens.md):

1. **Friction first (`<10s` capture; Fogg `B=MAP`):** Hoe lager de drempel om iets vast te leggen én te starten, hoe groter de kans op actie.
2. **Autonomie & Competentie (*Self-Determination Theory*, Ryan & Deci):** Geef altijd een echte maar afgebakende keuze (*Draw Two*, max 2 kaarten). Dwing nooit een workout of habit op in de werksuggesties overdag.
3. **Implementation Intentions (*If-Then*, $d = 0.65$, Gollwitzer & Sheeran) & MCII/WOOP ($g = 0.34$, Wang et al. 2021):** Koppel gewoontes optioneel aan een concreet moment (*cue*) en leg bij lastige dagen in `Campfire Check-in` de concrete *blocker* bloot.
4. **Vergevingsgezinde consistentie met scherp doel (*Lally et al.* 66 dagen; *Sirois* self-compassion $r = -0.31$; *Michie et al.* 2009 `0.42` vs `0.26`):** Vrijblijvend tracken werkt slecht, broze streaks geven angst. Daarom gebruikt Ember **`Week Match`** (*Best of 7* / *X×/week*): één misser breekt niets, maar verslappen kost je wel de weekronde.
5. **Novelty decay (afname na ~6 maanden):** Gamification blijft een bescheiden booster, nooit de kern (*Sailer & Homner*). **`Weekly Prune`** (2 min/week) en tijdelijke **`Weekly Challenges`** houden de lijst levend en voorkomen een kerkhof van oude doelen.
6. **Eerlijke metrieken:** Meet echte uitkomsten (op tijd afgeronde deadlines, gewonnen weken, daadwerkelijke focusminuten), niet enkel app-opens.

---

## 3. De 2 Kernbouwstenen (Anti-Bloat Model)

Ember gebruikt precies **twee** bouwstenen in plaats van losse sub-systemen (*Trials* vervalt als apart systeem en landt netjes als *Challenge*-variant onder `Quests` of als eenmalige `Task`):

### Bouwsteen 1: `Tasks & Projects` (Eenmalig — af = klaar)
Voor alles wat eindig is: schoolopdrachten, deadlines, projecten, administratie en eenmalige acties.
- **Losse `Task` of `Project`:** Een `Project` is een bovenliggende container (`parentId: null`) met concrete uitvoerbare stappen (`parentId: projectId`). Alleen bladtaken (losse taken en individuele Project-stappen) verschijnen als uitvoerbare kaart in `Draw Two`.
- **Size (verplichte 1-tik zonder default):**
  - Vaste maatbalk: **`XS` (15m), `S` (30m), `M` (60m), `L` (2u)**.
  - **`XL` (3u) wordt definitief geschrapt:** alles boven 2 uur hoort opgesplitst in een `Project` om uitstelgedrag (*Activation Energy*) te voorkomen.
  - **Geen standaardwaarde bij nieuwe invoer:** gebruiker geeft bewust 1 tik (0,5 sec) om gemakzucht (*"alles op M laten staan"*) te voorkomen.
- **Priority (zichtbare 1-tap rij, default `Normal`):**
  - `Low | Normal | High` — drukt het persoonlijke belang (*Importance*) van de gebruiker uit.
  - **Automatische dynamische urgentie:** Zodra een `deadline` is ingevuld, berekent Ember volautomatisch de oplopende tijdsdruk bovenop de vaste prioriteit (laag als de deadline nog weken weg is, steil oplopend naarmate de deadline nadert of de vrije tijd in Google Calendar schaars wordt).
- **Category (verplichte 1-tap pill-rij, default laatst gekozen):**
  - Dynamische gebruikerscategorieën.
  - Engelse standaard-seed voor nieuwe accounts: `Study`, `Projects`, `Health`, `Personal`, `Home` (vrij aanpasbaar in Settings).
- **Deadline (optioneel):** `YYYY-MM-DD` (of `null`).
- **Project-gewicht in de scoremotor:** Stappen van een `Project` wegen automatisch zwaarder naarmate de **totale resterende duur van alle open stappen in dat Project** groter is ten opzichte van de resterende dagen/vrije uren vóór de deadline. Zo krijgen zware projecten vanzelf voorrang op lichte klusjes.

### Bouwsteen 2: `Quests` (Terugkerend gedrag & groei — gescheiden van `Draw Two` in V1)
Voor alles wat niet "af en voorbij" is: fysieke training, studeer-ritme, slechte gewoontes doorbreken of comfortzone-oefeningen.
- **Drie smaken (`kind`):**
  1. **`build`:** Iets opbouwen of oefenen (bv. *Workout*, *Practice parking*, *Talk to 2 new people*). Beginners-default: `3×/week` (aanpasbaar `1–7`).
  2. **`avoid`:** Een slecht patroon doorbreken of beperken (bv. *No adult content*, *No late-night scrolling*). Beginners-default: **`5/7` `Week Match`-drempel**. Wordt per dag **expliciet** als `clean` of `slipped` gelogd in `Campfire Check-in` (de app nooit openen wordt nooit stiekem als "gelukt" beloond).
  3. **`challenge`:** Een tijdelijke, afgebakende comfortzone-uitdaging voor deze week. Beginners-default: `1×/week`, te verversen of af te sluiten bij `Weekly Prune`.
- **Geen invulpuzzel bij aanmaken:** De gebruiker kiest alleen *titel* + *type* (`build` / `avoid` / `challenge`); Ember vult direct een bewezen, haalbare beginners-default in (plus een optionele *If-Then* `cue`, bv. `"After school"`).
- **`Week Match` (*Best of 7* / *X×/week*):**
  - Elke `Quest` speelt een wekelijkse ronde met een duidelijke win-drempel (`targetPerWeek`, bv. `5/7` dagen of `3/3` sessies).
  - Eén gemiste dag zet niets op nul (*Lally*), maar de weekronde halen blijft spannend en eerlijk. De kaart toont huidige weekvoortgang + totaal gewonnen weken (bv. `3/4 weeks won`).

---

## 4. De 4 Gebruiksmomenten & Schermarchitectuur

De app is opgebouwd rond **4 echte gebruiksmomenten** (*Capture*, *Action*, *Campfire*, *Weekly Prune*), vertaald naar **2 hoofdweergaven + 2 directe overlays**:

### Hoofdweergave 1: `Now` (Standaard startscherm — uitvoeren zonder ruis)
Ontworpen om zonder scrollen op mobiel direct in beweging te komen.
1. **1-regel Tijd- & Contextbalk (bovenaan):**
   - Toont het huidige of eerstvolgende vrije blok uit Google Calendar (read-only, dynamische tijdzone) + compacte statusbadge (`Safe` / `Tight` / `Critical`).
   - Bevat een **1-tap tijd-override** (`15m | 30m | 1h | 2h`), zodat Ember ook werkt zonder gekoppelde agenda of wanneer je werkelijke vrije tijd afwijkt.
   - *(Oude `HorizonStrip` en `Shift Check`-simulator zijn definitief geschrapt.)*
2. **`Draw Two` (Dynamische `1–2` *Session Cards*):**
   - Kiest **uitsluitend uit uitvoerbare `Tasks`** (losse taken of open stappen van een `Project`) die passen binnen de beschikbare tijd.
   - **Dynamisch aantal & `Win-Win Choice` (Draw 1):** Is er maar 1 zinvolle taak/optie beschikbaar, dan toont Ember eerlijk **1 kaart** (nooit geforceerd opvullen). Zijn er meerdere opties, dan toont Ember standaard max **2 serieuze, gelijkwaardige paden** (nooit een makkelijke uitstel-vluchtroute op het hoofdscherm):
     - **Kaart 1 (`Focus` / `Project Push #1`):** Kiest het hoogst scorende werk dat past — óf één grotere topprioriteit-taak (`M`/`L`), óf een **`Project Chain`** van opvolgende stappen uit **hetzelfde Project** (bv. `XS + S` of `XS + S + M` + evt. `XS`-opvulling) om *context-switching* te vermijden en echte projectvoortgang (*Progress Principle*) te boeken.
     - **Kaart 2 (`Alternative Focus` / `Project Push #2`):** Biedt een **tweede volwaardig pad** — bv. een ander belangrijk Project (`Project Chain #2`) of een andere serieuze topprioriteit-taak uit een andere categorie, zodat je echte keuzevrijheid (*SDT*) houdt en altijd relevante progressie boekt.
   - **Doorstroom in bundels:** Bij elke gekozen bundel (`Project Chain` of `Sprint Pack`) schuift Ember na afronden van taak 1 **direct door naar taak 2** zodat je niet terugvalt in een nieuw keuzemoment (*TikTok-val*).
   - **Laatste stap van een Project in `Now`:** Rondt de gebruiker in `Now` de allerlaatste open stap van een Project af, dan biedt dat afrondmoment één optionele 1-tap **`Finish Project`**-knop (terwijl `Plan` altijd de blijvende `Finish Project`-knop houdt zodat niets ooit vastloopt).
   - **Laat doorwerken (`No free slots left today`):** Wanneer er geen vrije agendablokken meer zijn, toont `Now` een behulpzame lege staat met directe 1-tap tijdkeuze (`15m | 30m | 1h | 2h`) gekoppeld aan de tijd-override.
   - **Anti-snooze `Reroll`:** Max **1 `Reroll`** per sessie/tijdblok, mét 1-tap mogelijkheid (`Back to first draw`) om terug te springen naar de oorspronkelijke opties. Pas na een bewuste klik op `Reroll` schuift Ember alternatieven naar voren waaronder een lichtere **`Sprint Pack` (Quick Wins)** voor echte lage-energie momenten (*Fogg*).
3. **`2-Minute Ignition` (zonder AI):**
   - Tikken op `Start` bij een kaart opent een rustige focus-status op die taak met een **2-minuten opstart-afteller**: *"Just 2 minutes — stop guilt-free after, or keep going."*
   - Na 2:00 loopt de teller geruisloos omhoog als actieve focustijd totdat je op `Done` (of `Stop`) drukt. Het resultaat (`usedIgnition`, `trackedMinutes`) wordt stil opgeslagen voor V2-eerlijkheid.
4. **`Today's Quests` (compacte strip onder `Draw Two`):**
   - Rustige, overzichtelijke 1-tap check-rij voor actieve `Quests` met directe `Week Match`-voortgang (`2/3`, `4/7`). Overdag optioneel aan te tikken; nooit opgedrongen in `Draw Two`.
5. **`Campfire` Trigger:**
   - Warme, subtiele avondknop die vanaf het door de gebruiker ingestelde `campfireHour` zacht oplicht (maar op elk moment handmatig te openen is).

### Hoofdweergave 2: `Plan` (Beheer, overzicht & wekelijks snoeien)
- **`Weekly Prune` Banner (1× per week, ~2 min):**
  - Verdwijnt zodra afgerond voor de week. Laat je snel verouderde taken opschonen/archiveren, dode `Quests` pauzeren of bijstellen, de vorige `Weekly Challenge` afronden en optioneel een nieuwe kiezen.
- **Projects & Tasks Overzicht:**
  - Gegroepeerde weergave (`Project` → stappen), filterbaar op `Category` en status (`Active` / `Completed`), met inline bewerken en aanmaken van stappen.
- **Quests Overzicht:**
  - Alle actieve (en gearchiveerde) `Quests` met `Week Match`-geschiedenis (`weeks won`) en bewerkopties.

### Overlay 1: `Quick-Drop` (`+` knop / sneltoets `N` op desktop)
Doel: nieuwe taken of een heel project in **`<10` seconden** vastleggen.
- **Smart Multi-line Input:**
  - 1 regel tekst → maakt een losse `Task`.
  - Meerdere regels via `Enter` → regel 1 wordt automatisch het **`Project`**, regels 2..N worden concrete **stappen** (`subtasks`), elk met direct een **1-tap mini-maatpilletje** naast de regel (standaard gelijk aan de gekozen hoofdmaat).
- **Vaste, altijd-zichtbare rijen (geen verborgen accordions):**
  - **Size (`XS | S | M | L`):** verplicht kiezen (geen default).
  - **Priority (`Low | Normal | High`):** standaard `Normal`.
  - **Category:** 1-tap pill-rij (standaard laatst gekozen categorie).
  - **Deadline (optioneel):** snelle chips (`None | Today | Tomorrow | Pick date`).
- **Platformgedrag:** Op mobiel maakt `Enter` een nieuwe regel en bewaart de prominente `Add`-knop; op desktop slaat `Ctrl+Enter` / `Cmd+Enter` **overal binnen het open `Quick-Drop`-venster** direct op (ook nadat focus het tekstveld heeft verlaten via Size/Priority/Category).

### Overlay 2: `Campfire Check-in` (Gezellige avond-overlay, 30–45 sec)
Warme, rustige amber-gloed zonder oordeel of schuldgevoel (*self-compassion framing*).
1. **Stap 1 — `Quick Ledger`:** *"Anything else you finished today?"*
   - Toont open `Quests` van vandaag (`Done` voor `build`/`challenge`; expliciet `Clean` of `Slipped` voor `avoid`) en biedt een compacte snel-check voor open `Tasks` die je vandaag buiten de app om al afrondde.
2. **Stap 2 — 2 Scores:**
   - **`Mood`** (`1–5`) en **`Productivity`** (`1–5`).
3. **Stap 3 — 2 klikbare tag-rijen (géén vrij tekstveld voor privacy):**
   - **`Context Tags` (altijd):** vaste + zelf aanpasbare tags (bv. `Good sleep`, `Low sleep`, `Active`, `Busy`, `Social`, `School`, `Work`).
   - **`Blocker Tags` (WOOP — alleen getoond bij lage score `Mood ≤ 3` of `Productivity ≤ 3`):** `Phone/Scroll`, `Low energy`, `Overwhelmed`, `No clear start`, `Unexpected plans`.
4. **`Campfire Insights` (in-app, vanaf ≥7 check-ins):**
   - Verwerkt alle lichte logs zonder dagboektekst tot heldere, bruikbare patronen:
     - Top *blocker* op moeilijke dagen (*"Top blocker on Tough days: Phone/Scroll"*).
     - Gemiddelde `Productivity` & `Mood` per `Context Tag`.
     - De **4 betekenisvolle uitschieters (*Actionable Logs*)**: **`Peak`** (hoge mood + hoge productiviteit), **`Grind`** (lage mood + hoge productiviteit), **`Recharge`** (hoge mood + lage productiviteit) en **`Tough`** (lage mood + lage productiviteit) — met hun bijbehorende tags.

### `Settings` Modal (Opgeschoond)
- **Profile & Schedule:** `timeZone` (automatisch uit browser, aanpasbaar), `activeStart` / `activeEnd`, `minFocusSlotMinutes`, `maxFocusCapMinutes`, `restBlocks`, `onlineKeywords`, `campfireHour`.
- **Categories:** eigen categorieën toevoegen, hernoemen of verwijderen.
- **Google Calendar:**
  - Read-only agenda-selectie met per-agenda regels (`enabled`, `keywordFilter`, `travelMinutes`, `blockGaps`).
  - Opt-in schakelaar: **`Sync hard deadlines to "Ember Deadlines" calendar`** (maakt of beheert een aparte sub-agenda; schrijft nooit naar `primary`).
- **`Developer Mode` (standaard `false`):**
  - Verbergt experimentele tools uit de normale gebruikersweergave.
  - Wanneer ingeschakeld, verschijnt uitsluitend op **desktop** (`lg+`) de **JSON/CSV-export** voor lokale analyse in o.a. LM Studio.

---

## 5. Google Calendar & Zero-Hardcoding Regels

- **Dynamische tijdzone:** Elke datum-, slot-, en RFC3339-berekening gebruikt `userSettings.timeZone` (met browser-fallback via `Intl.DateTimeFormat().resolvedOptions().timeZone`), nooit hardcoded `Europe/Brussels`.
- **Read-only primaire flow:** De bestaande Cloudflare Worker OAuth-proxy (`src/services/calendarAuth.js`) en multi-calendar filterlogica (`src/services/googleCalendar.js`) worden hergebruikt om vrije focus-blokken voor *vandaag* te berekenen.
- **Schone scheiding bij deadlines:** Deadlines worden **nooit** in iemands hoofdagenda (`primary`) gezet. Alleen als de gebruiker dit expliciet aanzet in `Settings`, synchroniseert Ember taken met een deadline naar de aparte sub-agenda **`Ember Deadlines`** (`emberDeadlinesCalendarId`).

---

## 6. Firestore Datamodel, Privacy & Free-Tier (Spark) Strategie

### Privacy & Security (`firestore.rules` in de repo)
- Strikte gebruikersisolatie op alle paden onder `/users/{userId}`:
  ```
  allow read, write: if request.auth != null && request.auth.uid == userId;
  ```
- Geen vrije dagboekteksten of gevoelige reflecties in Firestore; `Campfire Check-in` slaat uitsluitend cijfers en klikbare tag-ID's/labels op.

### Spark Free-Tier Optimalisatie (Minimale reads & compacte opslag)
De oude 48-uurs auto-delete (`getExpiredTaskIdsForCleanup`) wordt **definitief geschrapt** zodat historie niet verloren gaat, maar zonder dat de gratis database volloopt of reads exploderen:

1. **`users/{uid}`** (1 doc per gebruiker)
   - `displayName`, `email`, `createdAt`, `lastPruneWeekKey`
   - `settings`: `{ timeZone, activeStart, activeEnd, minFocusSlotMinutes, maxFocusCapMinutes, restBlocks, onlineKeywords, categories, calendarRules, syncDeadlinesToCalendar, emberDeadlinesCalendarId, campfireHour, devMode }`
   - *(Oude dummy-velden `xp`, `hp`, `streak`, `gold` worden in V1 niet meer geschreven of getoond.)*
2. **`users/{uid}/tasks/{taskId}`**
   - Velden: `title`, `notes`, `category`, `size` (`XS|S|M|L`), `priority` (`low|normal|high`), `deadline` (`YYYY-MM-DD | null`), `parentId` (`string | null`), `completed` (`bool`), `completedAt`, `createdAt`, **`usedIgnition`** (`bool`), **`trackedMinutes`** (`number`), `calendarDeadlineEventId` (`string | null`).
   - **Query-optimalisatie:** De realtime `onSnapshot` listener laadt **uitsluitend open taken** (`where("completed", "==", false)`). Recent afgeronde taken (laatste 30 dagen) worden met een begrensde eenmalige/gecachte query opgehaald.
   - **90-dagen Roll-up:** Afgeronde losse taken én volledig afgeronde projecten ouder dan **90 dagen** worden automatisch geaggregeerd in `monthlyStats/{YYYY-MM}` (totaal afgerond, per categorie, per size, op tijd vs. te laat, aantal `usedIgnition`, totaal `trackedMinutes`) en daarna als losse taakdocumenten verwijderd. Zo blijft de volledige *big picture* voor `Campfire Insights` en V2 intact tegen minimale opslag en reads.
3. **`users/{uid}/quests/{questId}`**
   - Velden: `title`, `kind` (`build|avoid|challenge`), `targetPerWeek` (`1..7`), `cue` (`string`), `category` (`string`), `active` (`bool`), `archivedAt`, `createdAt`.
4. **`users/{uid}/questMonths/{YYYY-MM}`** *(max 12 documenten per jaar!)*
   - Map `days`: `{ "YYYY-MM-DD": { [questId]: "done" | "clean" | "slipped" } }`.
5. **`users/{uid}/campfireMonths/{YYYY-MM}`** *(max 12 documenten per jaar!)*
   - Map `days`: `{ "YYYY-MM-DD": { mood, productivity, contextTags: [], blockerTags: [], tasksDoneCount, questsDoneCount, updatedAt } }`.
6. **`users/{uid}/monthlyStats/{YYYY-MM}`** *(max 12 documenten per jaar!)*
   - Geaggregeerde historische taakstatistieken uit de 90-dagen roll-up (`totalDone`, `byCategory`, `bySize`, `onTimeCount`, `lateCount`, `ignitionCount`, `trackedMinutes`).

### PWA-basis in V1
- `public/manifest.json` met app-naam `Ember`, `display: "standalone"`, donker thema (`#07090e`) en iconen voor mobiel (*Add to Home Screen* op iOS/Android).

---

## 7. Codebase Migratiekaart (Huidige Code → V1)

| Status | Bestanden | Actie in V1 |
| :--- | :--- | :--- |
| **Behouden** | `src/firebase.js`, `src/config.js`, `src/services/calendarAuth.js`, `src/components/LoginScreen.jsx`, `src/components/StatusToast.jsx`, `src/components/UndoToast.jsx` | Behouden als fundament; in `firebase.js` dummy RPG-velden opschonen. |
| **Refactoren** | `src/utils/schedule.js`, `src/utils/radarEngine.js`, `src/services/userSettings.js`, `src/services/firestoreTasks.js`, `src/services/googleCalendar.js`, `src/components/SettingsModal.jsx`, `src/App.jsx` | Dynamische `timeZone`, `XL` en 48u-delete schrappen, Project-gewicht + `Ember Deadlines` sub-agenda + `Developer Mode` + nieuwe navigatie (`Now`/`Plan`). |
| **Slopen** | `src/components/HorizonStrip.jsx`, `src/components/RadarDrawer.jsx`, `src/components/TaskModal.jsx`, `src/components/QuestBoard.jsx`, `src/components/TaskSections.jsx`, `src/utils/questScorer.js`, oude `Sidebar.jsx`/`CommandDock.jsx` | Verwijderen of volledig vervangen door `Now`, `Plan`, `Quick-Drop`, `DrawTwo` (met `Sprint Pack` & `2-Minute Ignition`), `QuestStrip`, `CampfireOverlay` en `drawEngine.js`. |
