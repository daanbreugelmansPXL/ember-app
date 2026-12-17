# Project Rules — Ember
- Communicatie met mij is altijd in het Nederlands. Alle in-app UI-teksten en conceptnamen zijn in het Engels.
- Negeer alles in `docs/_archive/` volledig; die bestanden zijn verouderd.
- De actuele broncode, `docs/BLUEPRINT.md` en `docs/BUILD_PLAN.md` zijn de enige bron van waarheid.
- Zero hardcoding: elke functie moet dynamisch werken voor elke gebruiker, niet alleen voor mijn eigen setup.
- Privacy & Security: respecteer strikte Firestore Security Rules (`request.auth.uid == userId`) en sla geen gevoelige vrije dagboekteksten op