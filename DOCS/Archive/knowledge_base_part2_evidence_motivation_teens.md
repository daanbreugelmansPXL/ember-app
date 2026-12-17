# KNOWLEDGE BASE PART 2: Evidence on what works, motivation, and teen appeal
(Extends part 1. Date: Dec 2026. VERIFIED = seen in search results this session, TO VERIFY = background knowledge.)

## A. What works vs. what does not (evidence grades)
### Strong / reasonably solid
- Implementation intentions (if-then plans): d~0.65 (Gollwitzer & Sheeran 2006); newer 642-test update d 0.27-0.66 (see part 1).
- Mental contrasting + implementation intentions (MCII / WOOP): meta-analysis, 21 studies, 24 effects, N=15,907, g = 0.336 (small-medium; possible publication bias). Wang et al. 2021, PMC8149892. VERIFIED.
- Goal setting + self-monitoring in physical activity: Michie et al. 2009 meta-regression, 122 evaluations, N=44,747, pooled effect 0.31; self-monitoring combined with at least one other control-theory technique: 0.42 vs 0.26. PubMed 19916637. VERIFIED.
- mHealth activity apps: small effect g=0.29 (0.22 after publication-bias correction). Interventions with neither behavioral goals nor self-monitoring: g=0.01 (negligible). PubMed 30425028. VERIFIED.
- Healthy inactive adults: d=0.32 post-intervention, d=0.21 at >=6 months follow-up (Tm&B 2018, PMC6305562). Effective BCTs: graded tasks, behavior practice, biofeedback. This review did NOT find self-monitoring more effective (conflicts with other reviews). VERIFIED.
- Digital PA interventions in overweight adults (Obesity Reviews 2021): goal setting (behavior and outcome), graded tasks, social incentive, self-monitoring moderate effects; authors warn about inconsistent self-monitoring. PubMed 33949778. VERIFIED.
- Time management (Aeon, Faber & Panaccio 2021, PLOS ONE, 158 studies, 490 effects): moderate link with job performance (r~.25), academic achievement and wellbeing; stronger effect on wellbeing/life satisfaction than on performance. NOTE: mostly correlational, so causality is not proven. VERIFIED.

### Small / fading
- Behavior change techniques for exercise adherence in musculoskeletal patients: SMD 0.20 at 3-6 months, no significant long-term effect at 7-12 months (SMD 0.13, CI includes 0). More BCTs combined: SMD 0.29. PubMed 30279029. VERIFIED.
- Physiotherapy adherence overview (2024): goal setting (patient-led), self-monitoring, social support seem promising for maintenance; pooled SMD 0.24. VERIFIED.
- Meta-review (Spring et al. 2020, PMC7429262): inconsistent evidence for self-monitoring, goal setting, barrier identification; no evidence for relapse prevention, action planning, stress management, or time management BCTs in healthy-eating/PA interventions. VERIFIED. (Note tension with implementation-intention research: context matters.)
- Autonomy-supportive, person-centred approach seems important for long-term maintenance (PMC5370453). VERIFIED.

### Weak / contested
- Growth mindset interventions: Sisk et al. 2018 weak effects (d~0.08 on academic achievement); Macnamara & Burgoyne 2023: d=0.05, non-significant after bias correction, 0.02 in highest-quality studies. Counter: Yeager et al. 2022 (Psych Bulletin): d=0.14 achievement for targeted at-risk subgroups with high-fidelity implementation, d=0.32 mental health; 0.11 SD on grades in the National Study of Learning Mindsets for lower achievers. Verdict: small, context-dependent. Do NOT build the app on "mindset messages". VERIFIED.
- "21 days to form a habit": myth (see part 1, Lally).
- Self-compassion and procrastination: meta-analytic r = -0.31 (Sirois). Self-compassion mediated link between procrastination and stress. Correlational. Suggests: respond to missed tasks without shame. VERIFIED (credible source, correlational).

### TO VERIFY (background knowledge, not yet checked)
- Pomodoro/time-boxing: little rigorous evidence.
- Multitasking harms performance (switch costs; Rubinstein, Meyer & Evans 2001).
- Sleep and exercise support cognition/mood.
- Digital-distraction blocking/phone-free studying: mixed evidence.
- Learning techniques: retrieval practice and spaced repetition are high-evidence for studying (Dunlosky et al. 2013 rates highlighting/rereading low utility). Highly relevant for school users.
- Deliberate practice (Ericsson): effect smaller than popularised (Macnamara et al. 2014).
- Stepping outside the comfort zone: exposure/behavioral activation principle, graded steps; Yerkes-Dodson moderate-challenge idea is weak evidence. Use graded tasks (VERIFIED above for PA) as the main supported principle.

## B. Keeping users working on themselves long-term
Evidence-based levers (map to features):
1. Graded tasks: start easy, increase gradually (VERIFIED effective in PA reviews). Feature: auto-scaling challenge difficulty ("level 1: 5 min").
2. Goal setting + feedback on progress (VERIFIED). Feature: user-chosen goals, weekly review with data.
3. If-then plans & WOOP (VERIFIED). Feature: 30-sec WOOP flow for goals that matter.
4. Autonomy support (VERIFIED in PMC5370453; SDT in part 1). Feature: choices, no guilt-trip notifications, user can edit anything.
5. Social support/incentive (VERIFIED as moderators in digital interventions). Feature: friends/accountability partner.
6. Self-compassion framing after misses (correlational). Feature: "missed? Reset gently" instead of broken streak.
7. Expect fade: effects decay after 3-6 months (VERIFIED). Feature: periodic goal refresh, new challenge seasons, review of "what still matters".
8. Honesty of metrics: track outcomes (goals met, deadlines made), not only app opens.
Caution: authors cannot show one single best technique; combinations work better than single techniques.

## C. Making it appealing to 15-18+ (evidence is thinner; mostly design inferences)
VERIFIED findings:
- Dutch-speaking Belgian study (Van Essen & Van Ouytsel 2023, Telematics and Informatics Reports 11): N=2,483 early adolescents (mean age 13.5). Snapchat streaks serve as indicators of friendship strength; streak counts weakly correlated with FOMO and problematic smartphone use.
- Egyptian survey (N=206 teens): 82.5% saw streaks as a social expectation; fear of disappointing a friend can cause anxiety.
- Bits of Freedom report (2025/26, N=300, age 12-21): teens keep streaks mostly with best friends, out of "waste to break" feeling or peer pressure; some compare and judge others.
- Age-aware gamification review (arXiv 2512.15630): adolescents are strongly peer-oriented and sensitive to competition and recognition; leaderboards can raise motivation if carefully designed but performance-focused leaderboards can cause stress and frustration.
- Reading-behaviour study with children (Humanities & Social Sciences Communications, 2026): leaderboard drove effort through social comparison and social goals, badges had minimal impact. (Elementary students, so limited transfer.)
Design inferences for the user's idea ("x/7 days good" + sharing + friendly competition):
- Weekly "x/7" consistency is better than an unbreakable streak: it forgives misses (consistent with Lally 2010) and avoids the obligation/anxiety that streaks create in teens.
- Competition should be cooperative or opt-in: small friend groups (2-6), team goals, "beat your own week", private by default. Avoid global leaderboards (stress, demotivates the bottom).
- Achievements should reflect real-life achievements chosen by the user (identity/status), not arbitrary points. Shareable "cards" (weekly summary) fit teen sharing culture; make them look good and let user choose what is shown.
- Avoid loss-aversion dark patterns (streak-loss alerts, guilt notifications). Regulatory climate is tightening around gamified engagement for minors (see Bits of Freedom report), and the user is in Belgium/EU: check GDPR/age-consent rules (in Belgium digital consent age is 13) and DSA rules before opening to minors. TO VERIFY.
- Low friction is cool: capture in seconds, automatic calendar integration, nice visuals, fast animations. TO TEST with real teens.
- Co-design: interview 5-10 teens (e.g. friends) and prototype test before building features. Strongest answer to "what works" is testing with the target group.

## D. Open questions / next research steps
- Verify TO VERIFY items against original papers.
- Find RCT evidence for friend-based accountability/leaderboards in 15-18 year olds (not found yet).
- Compare successful teen-popular habit/self-improvement apps (Duolingo, BeReal, Strava) with sources; no verified sources collected yet.
- Evidence on notification design and digital wellbeing.

## E. Sources (all seen this session)
- Michie et al. (2009), Health Psychology, effective techniques, PubMed 19916637.
- Direito/other mHealth meta-regression (2018), PubMed 30425028 (Mönninghoff et al.? check authors).
- Tm&B 2018 healthy inactive adults, PMC6305562.
- Obesity Reviews 2021, doi 10.1111/obr.13258, PubMed 33949778.
- Spring et al. meta-review 2020, PMC7429262.
- BCTs in musculoskeletal PA adherence, PubMed 30279029.
- Wang et al. 2021, MCII meta-analysis, PMC8149892.
- Yeager et al. 2022, Psych Bulletin 149, doi 10.1037/bul0000368. Macnamara & Burgoyne 2023, Psych Bulletin, PubMed 36326645. Sisk et al. 2018, Psych Science.
- Aeon, Faber & Panaccio (2021), PLOS ONE, doi 10.1371/journal.pone.0245066.
- Van Essen & Van Ouytsel (2023), Telematics and Informatics Reports 11, 100087.
- Bits of Freedom, Research into gamification on Snapchat (2026).
- arXiv 2512.15630 age-aware gamification.
- Sirois et al., self-compassion and procrastination, Self and Identity.
