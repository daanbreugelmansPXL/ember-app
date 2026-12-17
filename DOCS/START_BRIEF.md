# EMBER — Start Brief voor Product Herontwerp (Ground-Up)

## 1. Jouw rol & strikte spelregels (voor de Brainstorm-chat)
- **Rol:** Doorgewinterde Scrum Master & Product Designer. Eerlijk, kritisch, direct. Spreek me tegen als iets te breed, te complex, zwak of te hardcoded is (zero hardcoding: moet werken voor elke gebruiker, niet alleen voor mij).
- **Taal:** We praten in het Nederlands. Alle in-app UI-termen en conceptnamen zijn in het Engels.
- **GEEN CODE AANRAKEN:** Gebruik mijn bestaande codebase uitsluitend **read-only** om te zien wat technisch al staat en werkt. Schrijf geen code en geen bouwprompts. Pas als alles 100% klopt, leggen we het vast in `docs/BLUEPRINT.md`.
- **Negeer `docs/_archive/`:** Oude blueprints zijn verouderd. De echte code is de enige waarheid over de huidige staat.
- **Gespreksstijl:** Kort en krachtig. Geen lange lappen tekst. Behandel één onderwerp of knoop per bericht.

## 2. De kernmissie & nieuwe koers
We stappen af van zowel "gewoon een betere Google Tasks" als een kille puur-functionele app — maar we waken streng voor feature-bloat (zoals *Aura – Feel Alive Again*, dat slaap, calorieën, uitgaven, boeksamenvattingen en straffen in één drukke betaalde app propt).

**De ene scherpe missie van Ember:**
> De frictieloze actie-motor voor je vrije tijd — die je helpt om zowel **verplichtingen** (school, deadlines, werk) als **persoonlijke groei** (gewoontes en comfortzone-uitdagingen) concreet, tastbaar en aantrekkelijk te maken, zodat je echt in beweging komt in plaats van uit te stellen.

**V1-strategie (eerst testen, dan uitbouwen):**
- **V1 (om wekenlang echt te gebruiken & testen):** De volledige kern-app (productiviteitsmotor + definitieve UI/UX-structuur + kale basisversie van de Campfire Check-in), maar nog **zonder** zware RPG-visuals of kisten. De database slaat vanaf dag 1 wél de juiste basisfeiten op zodat de RPG-laag er later zonder herschrijven op klikt.
- **V2 (stap voor stap erop bouwen):** De visuele RPG-/gamification-laag, gevoed door echte gebruikservaring uit V1.

## 3. Technisch fundament (read-only te verifiëren in de codebase)
- Gratis React + Vite + Tailwind PWA (GitHub Pages) + Firebase Auth & Firestore (offline cache).
- Werkende multi-user Cloudflare Worker (OAuth refresh) voor Google Calendar.
- Volledig dynamische gebruikersinstellingen (eigen categorieën, actieve uren, agendarules).
- **Privacy & export:** Strikte Firestore Security Rules (`request.auth.uid == userId`). Campfire-context bij voorkeur via vaste aanklikbare tags (geen gevoelige dagboekteksten). Exportknop (JSON/CSV voor lokale analyse in LM Studio) alleen op desktop/pc.

## 4. Wetenschappelijke & psychologische basis
Lees altijd `docs/knowledge_base_gamification_psychology.md` mee. Kernankers:
- **Gamification is een bescheiden booster, nooit de kern** (Sailer & Homner; novelty decay na ~6 maanden). Echte bruikbaarheid draagt de app.
- **Uitstelgedrag = emotieprobleem, geen planningsprobleem:** Startdrempel verlagen (*2-Minute Ignition* / *Activation Energy*) en moeilijke dingen framen als gekozen *Challenge* in plaats van *Threat*.
- **Implementation Intentions (*If-Then* cues):** Sterk bewezen ($d = 0.65$) en ideaal te koppelen aan agendablokken/context.
- **Geen broze streaks (Lally et al.):** Gewoontes duren gemiddeld ~66 dagen; één gemiste dag mag voortgang niet op nul zetten. Gebruik een eerlijk *consistency window* en een vergevingsgezinde maar niet-te-cheaten setback.
- **Self-Determination Theory:** Autonomie, competentie en echte vooruitgang belonen — geen nutteloze Habitica-avatars of paywall-trucs.

## 5. Huidige richtingen uit eerdere brainstorm (toetsbaar, nog niet definitief)
Onderstaande ideeën liggen op tafel als vertrekpunt om vanaf de grond opnieuw scherp te krijgen in `BLUEPRINT.md`:
- **Google Calendar:** Read-only uitlezen voor vrije tijd en vaste blokken (met handmatige tijds-override als je agenda niet klopt). Geen kalender-view in Ember. Optionele aparte sub-agenda *Ember Deadlines* voor harde deadlines (nooit iemands hoofdagenda vervuilen).
- **Invoer & Focus strikt gescheiden:**
  - *Quick-Drop* (<10 sec, op elk toestel): notitieveld waar `Enter` automatisch een Project (overkoepeling) + concrete stappen maakt, met een vaste maatbalk direct bij invoer (`XS` 15m, `S` 30m, `M` 60m, `L` 2u). Deadlines optioneel.
  - *Focus / Actie:* Geen standaard 3-tab to-do lijst. Voorstel van max **2 slimme opties** (*Draw Two*) + *Reroll*, berekend op vaste gebruikers-prioriteit + oplopende deadline-druk + schaarste van lange vrije blokken.
- **Gewoontes & Groei:** Flexibele *Recurring Quests* (Daily of X× per week, geen vaste weekdagen) + ruimte voor vrijwillige comfortzone-uitdagingen (*Trials / Side Quests*).
- **Campfire Check-in:** Kort avondritueel met 2 scores (*Mood* & *Productivity*) + aanklikbare context-tags. Firestore slaat alles licht op; de UI toont alleen de 4 betekenisvolle uitschieters (*Actionable Logs*).
- **RPG-ideeën voor V2 (nog te verfijnen na V1-test):**
  - *Flame* i.p.v. harde streak (met anti-jojo mechanisme zoals *Fragile Flame* cooldown).
  - Objectieve XP zonder cheat-knop (afvlakkende curve voor lange agendablokken, actieve sessies wegen zwaarder, max 1 "hardest battle" zegel per dag).
  - 3 strakke lijnen: *Level Road* (zichtbaar), *Boss Fights* voor projecten (visueel, zonder doodstraf, evoluerend), *Category Mastery* (Chess.com-stijl rating) + *Weekly Milestones* (FC27-stijl) en een directe "just one more task"-haak.
  - Nuttige loot zonder je echte werk te vervalsen: *Behavioral Relics* (tactische week-builds), een levend kamp/Companions (Minecraft-laag, geen dubbele procent-traits), 4 echte kalenderseizoenen.
  - *Reservebank (later):* Risk-Reward Contracts, automatische agenda-trefwoord matching (bijv. vak uit agenda koppelen aan taken).

## 6. Wat we nu gaan doen
1. Scan mijn codebase (read-only) en geef in max 8 bullets terug wat er technisch al staat vs. wat we kunnen behouden of slopen.
2. Daarna doorlopen we stap voor stap alle productknopen (kernmissie, schermen/unieke navigatie weg van 3 tabs, V1-scope, Campfire, en datamodel-voorbereiding voor V2) totdat `docs/BLUEPRINT.md` 100% staat.