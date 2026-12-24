# JurisForge PH — Competitive Research & Product Roadmap

*Prepared: December 2026*  
*Goal: Transform JurisForge PH from a local-first interactive MVP into a launch-ready, monetizable Philippine Bar & Law School exam simulator.*

---

## 1. Competitive Research: Where Current Apps Win & Where They Fall Short

### Philippine Legal-Study Ecosystem
| Platform | Core Strength | Key User Pain Points / Gaps | How JurisForge PH Beats It |
| :--- | :--- | :--- | :--- |
| **Jur.ph** | Modern cloud search for Philippine jurisprudence, statutes, and quick digests | Passive reading only; `r/LawStudentsPH` users flag occasional oversimplifications/errors in third-party digests and caution against trusting unverified AI summaries | **Active timed writing + RAG-verified citations** linked directly to exact codal articles and SC main-opinion doctrines |
| **Digest PH** | Clean UI, Digest AI search, subject outlines & reviewer compilations | Still consumption-focused (reading notes vs. writing under Examplify pressure); no timed essay simulator or rubric-locked grading | **Examplify-accurate split-screen simulator** that trains writing speed, fact spotting, and ALAC structure under exam pressure |
| **eCodal+** | Portable Philippine eCodals, offline PDFs, Pre-Week & Last-Minute Tips (LMTs), PH-friendly pricing | Static PDFs (no grading, analytics, or rewrite loop); manual payment/activation friction (GCash screenshots + manual Gmail verification) | **Instant PayMongo (GCash/Maya/QRPh) activation**, offline-capable PWA, and an integrated **Codal Drawer** inside Practice & Review modes |
| **Legal Edge (BOTS) & Traditional Review Centers** | High-touch mentoring on answering technique, issue spotting, and mock bar drills | Expensive (₱20k–₱35k+), rigid schedules, high burnout, and a **1–2 week wait for human mock-bar essay grading** | **Instant ALAC X-Ray (< 10 sec)** with unlimited rewrite-and-regrade reps + flexible daily sprints that complement review centers |

### Global Best-in-Class Benchmarks (US Bar Prep)
| Benchmark | Signature Feature Worth Adapting | Philippine Adaptation for JurisForge PH |
| :--- | :--- | :--- |
| **Themis + UGrader™** | Closed-rubric AI essay grading eliminating the 1–2 week feedback bottleneck | Strict **4-pillar Philippine ALAC X-Ray** + inline sentence-by-sentence annotation on the student's draft |
| **UWorld Legal** | Visual charts, decision trees, and crystal-clear explanations of *why* rules apply | **Doctrine Decision Trees** on `/review` (e.g., Art. 1544 Double Sale flowchart; Art. 11(1) Self-Defense elements) |
| **AdaptiBar** | Statistical adaptive engine that drills your weakest subtopics automatically | **Adaptive Bar Weakness Queue** weighted by both your lowest ALAC pillar and official SC subject weights |
| **Quimbee** | Bite-sized 5-minute mobile-friendly active recall modules | **5-Minute Commuter Drills** (Spaced-Repetition FSRS rule statements, requisites, and rapid issue-spotting) |

---

## 2. Critical Philippine Domain Alignment (SPJI Modern Bar Format)

Currently, JurisForge PH displays the legacy 8-subject Bar split. Updating to the **official modernized Supreme Court Bar format** immediately boosts credibility with Bar candidates:

| Day & Session | Official SC Bar Subject | Weight | Exam Structure |
| :--- | :--- | :---: | :--- |
| **Day 1 AM** | Political & Public International Law | **15%** | 4 hrs · ~20 essays (~12 min each) |
| **Day 1 PM** | Commercial & Taxation Laws | **20%** | 4 hrs · ~20 essays |
| **Day 2 AM** | Civil Law (incl. Land Titles & Deeds) | **20%** | 4 hrs · ~20 essays |
| **Day 2 PM** | Labor Law & Social Legislation | **10%** | 4 hrs · ~20 essays |
| **Day 3 AM** | Criminal Law | **10%** | 4 hrs · ~20 essays |
| **Day 3 PM** | Remedial Law, Legal & Judicial Ethics *(with Practical Exercises)* | **25%** | 4 hrs · ~20 essays + Legal Forms |

**Additional Official Rules to Bake Into Product Logic:**
- **Passing Threshold:** **75% General Weighted Average (GWA)** across the 6 weighted subjects → power a real **Predicted Bar GWA Meter** on `/progress`.
- **June 30 Cut-Off Badge:** Every question and cited doctrine displays its **SC Bar Cut-Off Compliance** (laws and main-opinion jurisprudence promulgated up to June 30 of the preceding year).
- **Practical Exercises Mode:** Dedicated drafting drills for Judicial Affidavits, Informations, Verification & Certification Against Forum Shopping, and Motions (part of the 25%-weighted Remedial/Ethics exam).

---

## 3. Phased Roadmap to a Fully Functioning Product

### Phase 1 — Authentic Bar Exam Core & Question Engine (2–3 Weeks)
1. **Official 6-Subject SPJI Structure + Sub-Subject Filtering**:
   - Group Commercial+Taxation and Remedial+Ethics under official SC weights while keeping sub-topic drills accessible for 1L–4L law students.
   - Add a **Predicted Bar GWA Calculator** (`75.0%` passing line) weighted by `15 / 20 / 20 / 10 / 10 / 25`.
2. **Multi-Question Exam Modes (Beyond Single Essays)**:
   - **Quick Drill**: 1 question · 12 min
   - **Bar Sprint**: 3 questions · 36 min
   - **Full Mock Bar Session**: 10 or 20 questions · 2 or 4 hrs with an Examplify-style **Question Navigator Grid**, **Flag for Review**, and consolidated session score report.
3. **Dynamic Syllabus Question Generator (`/api/exam/generate`)**:
   - Generate fresh hypotheticals on demand via Gemini 2.5 Flash grounded on official SC Bar Bulletin sub-topics, with difficulty tiers (`1L Foundation`, `Bar Standard`, `Curveball / Multi-Issue`).
4. **Practical Exercises / Legal Forms Lab**:
   - Guided + blind drafting templates for pleadings, motions, verifications, and notarized jurats/acknowledgments with automated completeness checks.

### Phase 2 — High-Trust AI & Active Retention Loops (3–4 Weeks)
1. **Verified Philippine Codal & Jurisprudence RAG (`pgvector`)**:
   - Seed `legal_codals` in Supabase (1987 Constitution, Civil Code, RPC, Labor Code, Rules of Court, Revised Corporation Code, NIRC, CPRA).
   - Inject retrieved exact statutory text into `/api/exam/grade` so AI never hallucinates article numbers.
   - Add a **Slide-Over Codal Reference Drawer** (available during Practice Mode & Review, locked during Bar Mode).
2. **Inline Sentence-Level Essay X-Ray**:
   - Instead of only block feedback, highlight the student's actual draft sentences in color:
     - Green = solid rule / fact-to-law link
     - Amber = conclusory or missing element
     - Red = doctrinally inaccurate citation
3. **Visual Doctrine Decision Trees**:
   - Structured flowchart cards on `/review` breaking down the exact statutory test tested in the hypothetical.
4. **5-Minute Spaced-Repetition Micro-Drills (FSRS)**:
   - Mobile-first daily flash drills for **Codal Requisites**, **Landmark Case Doctrines**, and **60-Second Issue Spotting** (turn missed material facts from essays into automatic review cards!).
5. **Personal "Mistake Bank" & Pre-Week PDF Export**:
   - Automatically collects every missed material fact, wrong citation, and bookmarked Examiner Rewrite into a clean downloadable **Pre-Week Study Sheet (PDF)**.

### Phase 3 — Real Backend, Offline Resilience & Security (2–3 Weeks)
1. **Supabase Auth & Database Sync**:
   - Google OAuth + Email Magic Link; complete RLS policies on `exam_attempts`, `profiles`, `bookmarks`, `study_plans`, and `flashcards`.
   - **Local-First Offline Sync**: Keep instant `localStorage` / IndexedDB persistence for brownouts or spotty PH Wi-Fi, syncing automatically to Supabase once reconnected (PWA installable on Mac/iPad/mobile).
2. **AI Reliability, Latency & Cost Controls**:
   - Streamed or staged grading responses, per-user rate limiting, prompt-injection hardening, and rubric caching per question ID to keep Gemini API costs sustainable at scale.
3. **Automated E2E Test Suite (Playwright)**:
   - Cover Auth → Start Exam → Text Highlighting → Timer Expiry → Submit → ALAC X-Ray → Rewrite & Re-grade → History/Progress sync.

### Phase 4 — Study Planner, Accountability & Institutional Growth (3–4 Weeks)
1. **Countdown Bar Study Planner**:
   - User enters their Bar Exam / Finals date and available hours/day → auto-generates a weighted daily checklist prioritizing weakest subjects and highest Bar weights.
2. **Study Buddy Challenges ("Share a Timed Hypo")**:
   - Generate a shareable link for any hypothetical or 3-question sprint so classmates/study groups can write the same exam and compare anonymized ALAC scores.
3. **B2B Law School & BarOps Portal**:
   - Let Law School Professors and **BarOps Committees** upload custom hypotheticals/mock bars, assign cohorts, and inspect class-wide ALAC weakness heatmaps (strong institutional revenue channel in PH!).

### Phase 5 — Philippine Monetization & Launch Readiness (2 Weeks)
1. **PH-Native Payments (PayMongo / Xendit)**:
   - Instant automated checkout via **GCash, Maya, QRPh, and Credit/Debit Cards** with webhooks updating Supabase subscription tiers immediately (eliminating manual screenshot verification).
2. **Suggested Pricing Architecture**:
   - **Free Tier**: 3 AI-graded essays/week, full eCodal search, 1L–4L syllabus browser.
   - **Bar Pro (₱449/mo or ₱2,499 Bar Season Pass)**: Unlimited ALAC X-Ray + Rewrites, Full 20-Question Mock Bars, Adaptive Study Planner, Mistake Bank PDF Export, Practical Exercises Lab.
   - **BarOps / Law School Seat License**: Bulk discounted seats + cohort analytics dashboard.
3. **Trust, Compliance & Analytics**:
   - Clear non-affiliation disclaimer regarding the Supreme Court of the Philippines, Data Privacy Act (RA 10173) privacy notice, PostHog funnel analytics, and Sentry error monitoring.

---

## 4. Recommended Immediate Build Order (Next Sprint)

If we move straight into implementation next, here is the highest-leverage sequence:
1. **Upgrade Syllabus to Official 6-Subject SPJI Bar Format + Predicted Bar GWA Meter (`75%` target)**
2. **Add Multi-Question Exam Sprint / Mock Bar Mode** (Question Navigator + Flagging + Session Report)
3. **Build `/api/exam/generate`** (on-demand syllabus-grounded Philippine hypotheticals) + **Slide-Over Codal Reference Drawer**
4. **Wire Live Supabase Auth + Attempt Persistence + Live Gemini 2.5 Flash Key**
