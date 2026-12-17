# KNOWLEDGE BASE: Psychology & Gamification for a Task/Habit/Challenge App
Purpose: context file for an AI brainstorming/coding assistant. Treat "VERIFIED" items as found in search results (Dec 2026). Treat "TO VERIFY" items as background knowledge not yet checked against the original paper.

## 0. Product context (the user: Daan, Flanders, BE)
- Goal: PWA (web app, bookmarked on phone, synced via backend DB + login), first for personal use, later for other users. User is a beginner programmer using AI help.
- Problem observed: task and gamification apps (Habitica and clones) get abandoned. Reasons: (1) too much friction entering tasks, (2) avatar/XP rewards have no real value, because the avatar is not socially shared, (3) even sustained use acts mostly as a reminder, not as a real productivity gain.
- Existing prototype idea (school): enter task quickly (title, priority, size, DEADLINE ONLY, no fixed time slot). When user gets home, the app proposes 1-2 options that fit the available time (from Google Calendar or manually entered minutes): either one big task that fits, or a series of small tasks. Deadline proximity + recently attended lessons (from Google Calendar) drive suggestions.
- Design thesis: remove planning friction; let the app decide "what now"; reward real progress, not an avatar.

## 1. Evidence on gamification (VERIFIED)
- Sailer & Homner (2019), "The Gamification of Learning: a Meta-analysis", Educational Psychology Review. Result: significant but SMALL positive effects on cognitive, motivational and behavioral learning outcomes. Mechanisms are linked to self-determination theory (Ryan & Deci).
  Implication: gamification is a modest booster, never the core. The core value must be usefulness.
- Novelty decay: A 2025 meta-analysis of 15 RCTs (5,075 participants) on gamified smoking-cessation programs found effect strongest in first 6 months (RR 1.91), smaller afterwards (RR 1.37, still significant). Reported via a secondary blog (routinery.app). Same source states no study of Habitica long-term users was found.
  Implication: plan for the effect fading; design rewards that evolve, and keep real utility.

## 2. Implementation intentions / if-then planning (VERIFIED, strongest evidence)
- Gollwitzer (1999), American Psychologist: deciding in advance "When situation X arises, I will do Y" lets the situation trigger action, so less reliance on memory or motivation.
- Gollwitzer & Sheeran (2006), Advances in Experimental Social Psychology 38, 69-119: meta-analysis of 94 independent tests (8,000+ participants): medium-to-large effect on goal attainment, d = 0.65.
- Sheeran, Listrom & Gollwitzer (2025), European Review of Social Psychology: 642 tests, effects d = 0.27 to 0.66; larger when plan has genuine if-then (contingent) form, motivation is high, and the plan is rehearsed.
App implications:
- Offer if-then prompts: "When I get home -> I do task X (25 min)". Trigger on context (arrival home, calendar event ended).
- Ask once for the cue, then reuse it.
- Caution: effect shrinks with low motivation. Do not force plans on every task.

## 3. Habit formation (VERIFIED)
- Lally et al. (2010), European Journal of Social Psychology, "How are habits formed: Modelling habit formation in the real world", UCL, 96 volunteers, 12 weeks, self-reported automaticity. Median 66 days to plateau (modeled range 18-254). Based on the 39 people whose data fitted the model. Missing a single day did not undo habit formation. Automaticity rises fast then levels off (asymptotic).
- The "21 days" claim is a myth.
App implications:
- Do NOT reset progress to zero after one missed day (no brittle streaks). Show consistency over a window (e.g. "5 of last 7 days").
- Show a realistic expectation: weeks to months, with individual variation.
- Stable context (same time/place) helps habit formation: tie habits to cues.
- Caveats: self-report, simple behaviors (e.g. drinking water), small sample.

## 4. Self-determination theory (SDT) (TO VERIFY with original, partly verified via Sailer & Homner)
- Ryan & Deci (2000), "Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being", American Psychologist.
- Three basic needs: autonomy, competence, relatedness. Satisfying them supports intrinsic motivation.
- Known concern (TO VERIFY): Deci, Koestner & Ryan (1999) meta-analysis found tangible/expected rewards can undermine intrinsic motivation (overjustification effect).
App implications: give choices (autonomy), visible mastery/progress (competence), optional light social features (relatedness). Avoid rewards that feel controlling.

## 5. Other sources worth adding (TO VERIFY, not yet checked)
- Fogg, B.J. - Behavior Model (B=MAP: motivation, ability, prompt); "Tiny Habits". Relevant: reduce ability barrier (friction).
- Locke & Latham (2002), goal-setting theory: specific, challenging goals improve performance.
- Amabile & Kramer (2011), "The Progress Principle": perceived progress in meaningful work boosts motivation.
- Kahneman & Tversky, loss aversion (use carefully; can feel punishing).
- Csikszentmihalyi, flow: match challenge to skill (fits "one big task vs several small tasks" matching).
- Deterding et al. (2011), definition of gamification (game elements in non-game contexts).
- Hamari, Koivisto & Sarsa (2014), "Does gamification work?" literature review: effects depend on context and user.
- Zeigarnik effect / Ovsiankina: unfinished tasks stay in mind (mixed replication, TO VERIFY).
- Self-efficacy: Bandura (1977).
- Procrastination: Steel (2007) meta-analysis; temporal motivation theory (deadline proximity raises urgency).

## 6. Design principles derived (hypotheses, to test with real users)
1. Friction first: capture a task in < 10 seconds (title, priority, size, deadline).
2. Deadline-only scheduling; the app proposes "what now" for the time available (2 options max, autonomy kept).
3. If-then cues for recurring habits and challenges.
4. Reward real progress (deadline buffer, tasks done, consistency window), not an avatar.
5. Forgiving consistency metrics; no hard streak resets.
6. Plan for novelty decay: vary challenges, review weekly, prune.
7. Optional social layer only once other users exist.
8. Measure honestly: track whether tasks are completed before deadlines, not just app opens.

## 7. Productivity, Meaning and Youth
V1 — Geen mindset-quotes: focus op concrete actie en kleine, opbouwende stappen (graded tasks).

V1 — Geen schaamte bij missers: self-compassion en een wekelijkse x/7-consistentie in plaats van angst-streaks.

V1 — Optioneel (grote doelen): heel licht WOOP-moment (Wens / Obstakel / If-Then), nooit verplicht per taak.

V2 / Later — Sociaal: nooit globale leaderboards; alleen kleine opt-in vriendengroepen (2–6) en zelfgekozen deelbare weekkaartjes.

V2 / Later — Compliance (BE/EU): voor publieke launch GDPR, 13+-toestemming (België) en verbod op manipulatieve dark patterns checken.

## 8. Open questions
- Does a "what now" suggestion engine improve on-time completion versus a plain list? (Test on yourself, A/B over weeks.)
- Which reward type keeps motivation beyond 6 months?
- How to keep capture friction near zero for non-school tasks?

## 9. Source list
- Gollwitzer & Sheeran (2006). Implementation intentions and goal achievement: A meta-analysis of effects and processes. Adv. Exp. Soc. Psychol. 38, 69-119.
- Gollwitzer (1999). Implementation intentions: Strong effects of simple plans. American Psychologist.
- Sheeran, Listrom & Gollwitzer (2025). The when and how of planning: Meta-analysis of 642 tests. Eur. Rev. Soc. Psychol.
- Lally et al. (2010). How are habits formed. Eur. J. Soc. Psychol.
- Sailer & Homner (2019). The Gamification of Learning: a Meta-analysis. Educ. Psychol. Rev. https://link.springer.com/article/10.1007/s10648-019-09498-w
- Ryan & Deci (2000). SDT. American Psychologist.
