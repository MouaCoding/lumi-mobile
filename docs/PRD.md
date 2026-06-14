# Product Requirements Document (PRD)

## Product Name
**Working Title:** Lumi  
**Type:** AI-powered personalized news digest app  
**Platforms:** iOS, Android, Web

**Document Status:** Revised after PRD review  
**Primary Goal of this Revision:** Make the PRD implementation-ready for an MVP by tightening scope, clarifying requirements, and identifying operational, legal, and technical constraints.

---

## 1. Executive Summary

Lumi is an AI-powered digest product that helps users understand the latest developments in topics they care about without searching across many sources. Users choose topics during a playful, animated onboarding flow, select the tone of an AI "companion," and receive concise topic digests through the app, email, and push notifications.

The MVP is designed to prove that users will build a repeatable habit around curated AI-generated digests and pay for additional control, depth, and frequency. The product intentionally starts with category-level digests and light personalization, rather than fully bespoke per-user briefings, to keep quality, cost, and operational complexity manageable for a small startup team.

---

## 2. Product Vision

Build the most engaging and trusted AI-powered daily digest companion for people who want to feel informed, efficient, and ahead of the curve without noise, doomscrolling, or fragmented information discovery.

---

## 3. Problem Statement

Users who want to stay current on topics like AI, tech, finance, politics, sports, gaming, or science often have to check multiple apps, feeds, newsletters, and social platforms to understand what matters. This process is noisy, time-consuming, emotionally draining, and often biased toward whichever platform they check first.

Lumi solves this by aggregating trusted signals, synthesizing the biggest developments, explaining why they matter, and delivering them in a structured, fast, and enjoyable format.

### Problems to Solve
- Users spend too much time searching for relevant updates.
- Users struggle to separate signal from noise.
- Users want summaries that are fast but still grounded in sources.
- Users want control over format, frequency, and tone.
- Users want a product that becomes part of a daily or weekly routine.

### Non-Problems / Explicit Boundaries
Lumi is **not** trying to be:
- A real-time wire service by default
- A social network
- A long-form journalism platform
- A collaborative team workspace in MVP
- A general-purpose chat assistant in MVP

---

## 4. Product Objectives

### Primary Objectives
1. Help users understand key developments in chosen topics in under 5 minutes for a daily digest.
2. Build habitual engagement via scheduled daily and weekly digests.
3. Establish user trust through transparent sourcing and neutral summarization.
4. Convert engaged free users to paid plans by offering more control and depth.
5. Deliver an MVP that a small startup team can operate with a budget-conscious architecture.

### Business Objectives
1. Validate freemium demand.
2. Achieve repeat engagement strong enough to support low-price consumer subscriptions.
3. Build the foundation for future premium verticals and team/enterprise features.

### Product Principles
- **Fast to consume**
- **Grounded in sources**
- **Delightful to start**
- **Calm, not noisy**
- **Personal enough, not overbuilt**
- **Operationally realistic**

---

## 5. Success Metrics

### North Star Metric
**Weekly Digest Engaged Users (WDEU):** Number of users who open and meaningfully consume at least one digest per week.

### MVP Success Metrics
#### Acquisition
- Signup conversion rate
- Onboarding completion rate
- Cost per activated user

#### Activation
- % of new users who select at least 1 topic
- % of new users who complete onboarding
- % of new users who open their first digest within 24 hours

#### Engagement
- Daily digest open rate
- Weekly deep dive open rate
- Average stories viewed per digest
- Bookmark/share/react rate
- Time to first value from signup

#### Retention
- D7 retention
- D30 retention
- Weekly active rate among onboarded users
- % of users who read at least 3 digests in first 14 days

#### Monetization
- Free-to-paid conversion rate
- Trial-to-paid conversion rate, if trial is offered
- Monthly recurring revenue
- Average revenue per paid user
- Churn rate

#### Trust / Quality
- Source click-through rate
- Content issue report rate
- Moderation override rate
- Hallucination / unsupported-claim incident rate
- User trust score / CSAT

### Initial Target Benchmarks
Targets are placeholders and must be finalized before launch planning:
- Onboarding completion: **>60%**
- First digest open within 24h: **>50%**
- D30 retention: **>20%** for activated users
- Free-to-paid conversion: **3–8%** in early cohorts

---

## 6. Target Users and Personas

### Primary Personas
#### 1. Busy Professional
Needs a reliable 5-minute scan before work or between meetings. Values efficiency, clarity, and control.

#### 2. Student
Wants to stay informed without spending a lot of time or money. Values summaries, explanations, and trustworthy links.

#### 3. Tech Enthusiast
Tracks fast-moving topics and wants strong signal, trend context, and cleaner synthesis than social feeds.

#### 4. Investor / Market Watcher
Wants concise updates plus "what this means," especially across finance, startups, crypto, and policy.

#### 5. Casual Reader
Wants a lightweight way to stay informed without doomscrolling or manually curating sources.

### User Needs
- Understand what happened quickly
- Know why it matters
- See where the information came from
- Avoid irrelevant or low-quality content
- Control timing, format, and tone
- Access a consistent experience across devices

### Jobs to Be Done
- "Help me understand the latest news in topics I care about without searching multiple sources."
- "Give me a quick daily scan I can trust."
- "Let me feel informed before email, Slack, X, or news apps."

---

## 7. Scope

### In Scope for MVP
- iOS, Android, and Web clients
- Authentication and account management
- Interactive animated onboarding
- Topic/category selection
- Companion tone/personality selection
- Category-based digest generation
- Light personalization
- In-app digest feed
- Email delivery
- Push notifications
- Daily quick check
- Weekly deep dive
- Save/bookmark stories
- Share stories
- React to stories
- Free and paid plans
- Payments via Stripe
- Push via Supabase
- Analytics
- Admin moderation/CMS
- Source transparency and trust controls

### Out of Scope for MVP
- Slack delivery
- Browser extension
- Audio/podcast summaries
- Team collaboration / B2B features
- Default real-time alerting
- Conversational follow-up AI as core UX
- Enterprise/API/white-label
- Sponsored summaries
- Affiliate monetization
- Data products

### Deferred / Nice to Have
- Ask follow-up AI question on story
- Alert mode for breaking news
- Source-level user controls
- Advanced cross-topic insight engine

### Scope Guardrails
Because the team is small, the MVP must prefer:
- Shared category-level generation over fully custom per-user generation
- Approved source lists over unconstrained web crawling
- Operational quality over category count expansion
- Phased rollout of social logins if needed

---

## 8. Category Strategy

### Planned Category Set
- AI
- Technology
- Finance
- Startups
- Politics
- Sports
- Gaming
- Crypto
- Science
- Business
- World News
- Health
- Climate & Energy
- Entertainment
- Productivity & Work
- Developer / Engineering Trends

### MVP Launch Recommendation
Start with **6–9 categories** rather than the full list. Recommended launch set:
- AI
- Technology
- Finance
- Startups
- Politics
- Sports
- Gaming
- Science
- Business

### Reason for Phasing
Each category increases:
- Source QA burden
- Moderation risk
- Ranking complexity
- Summarization costs
- Editorial edge-case volume

---

## 9. User Experience Overview

### Core Flow
1. User downloads app or opens web app.
2. User signs up.
3. User completes animated onboarding.
4. User selects topics.
5. User selects tone/personality.
6. User selects delivery channels and schedule.
7. User receives digest.
8. User reads, saves, shares, and reacts.
9. Future digests are lightly personalized.

### UX Principles
- First value within onboarding or immediately after
- Friendly but not childish visual tone
- Simple reading flow with layered depth
- High readability for fast scanning
- Obvious citation/source affordances

---

## 10. Functional Requirements

## 10.1 Authentication and Identity

### Requirements
- Support signup/login with:
  - Email
  - Google
  - Apple
- Additional providers such as Facebook, Instagram, and X are **post-MVP unless implementation cost is confirmed acceptable**.
- Support logout
- Support password reset for email auth
- Support account deletion
- Support preference management

### Rationale
Social login breadth is attractive, but Apple, Google, and email cover most MVP needs with lower operational risk.

### Acceptance Criteria
- User can create account in under 2 minutes
- User can recover account via email flow
- User can delete account and associated personal data request can be processed

---

## 10.2 Onboarding

### Requirements
- Multi-step onboarding flow
- Animated transitions and progress bar
- Topic selection
- Swipe-style preference interaction
- Companion personality/tone selection
- Delivery setup for push/email/in-app
- Frequency selection:
  - Daily quick check
  - Weekly deep dive
- Digest preview before completion

### Functional Notes
- Onboarding should collect only information that drives digest value
- Avoid more than 6–8 steps unless testing supports it

### Acceptance Criteria
- User can complete onboarding in under 3 minutes
- At least one topic is selected before onboarding completion
- User sees first digest preview or sample before exiting onboarding

---

## 10.3 Content Ingestion

### Requirement
The system must ingest content from public sources in a way that is reliable, policy-compliant, and operationally maintainable.

### Allowed Source Types for MVP
- RSS feeds
- Public APIs
- Approved publisher websites where legally and technically appropriate
- Selected social accounts/posts as signal inputs, not sole truth sources

### Not Recommended for MVP Default
- Broad uncontrolled scraping across the web
- Heavy dependence on social media as primary source of facts
- Paywalled content summarization without explicit legal/product review

### Source Policy Requirements
- Maintain an approved source registry by category
- Track source type, reliability tier, and allowed usage pattern
- Allow internal disabling of sources
- Record source metadata used in each digest

### Acceptance Criteria
- Every generated story in a digest has at least one associated source citation
- Sensitive categories require at least two corroborating sources when possible
- Low-confidence source clusters are suppressible through admin tools

---

## 10.4 Ranking and Story Selection

### Requirements
- Select top stories per category based on recency, relevance, and source confidence
- Deduplicate overlapping coverage across sources
- Avoid overwhelming users with too many similar stories
- Support category-level story packages for efficient generation

### Story Selection Constraints
- Daily digest target: 5–10 story items per topic bundle
- Weekly deep dive target: 5–7 higher-depth story items plus synthesis section
- Politics and finance categories require stricter ranking confidence checks

### Acceptance Criteria
- Duplicate stories from multiple publishers are merged
- Low-confidence or thin-signal topics are suppressed
- Each digest includes a clear "top summary" section

---

## 10.5 AI Summarization and Synthesis

### Requirements
For each included story, the system should generate:
- 3–5 sentence medium summary
- Bullet summary
- Optional deeper-dive section
- "Why it matters" / action items
- Trend explanation when applicable
- Sentiment summary when appropriate
- Opposing views when applicable and supportable

### Generation Requirements
- Output must be grounded in retrieved source material
- Unsupported claims are prohibited
- Interpretation must be clearly distinguished from fact
- Political and sensitive-topic summaries must use neutral language
- Model prompt templates must be versioned

### Acceptance Criteria
- Summary includes linked source attribution
- No unsupported factual claims in QA sampling beyond acceptable threshold
- Generated output passes moderation rules for profanity and neutrality

---

## 10.6 Personalization

### MVP Personalization Definition
Personalization in v1 means:
- Reordering stories based on selected interests
- Slightly adapting summary framing to preferred tone
- Remembering topic preferences
- Using engagement signals from bookmarks/shares/reactions to improve ordering

### Explicit Non-Goals
- Fully custom digest generated independently for every user
- Deep personal profiling
- Behavioral targeting for ad optimization

### Acceptance Criteria
- Two users with the same category can receive largely similar digest content but different story order and tone
- Personalization changes are observable in story order, not core facts

---

## 10.7 Digest Delivery

### Channels
- In-app feed
- Push notification
- Email

### Frequency Options
- Daily quick check
- Weekly deep dive
- No default real-time mode in MVP

### Tier Logic
#### Free
- 1 topic
- 1 delivery time
- Basic summaries
- Limited sources
- Branding footer

#### Premium
- Multiple topics
- Multiple delivery times
- Priority sources
- Custom tone
- Deeper synthesis
- Cross-topic insights (basic version)

### Delivery Requirements
- User can change delivery preferences in settings
- Historical digests should be available in-app for at least 30 days for free users, 90+ days for premium users
- Delivery job status should be logged

### Acceptance Criteria
- Scheduled digest arrives within acceptable delivery window (target ±15 min)
- In-app digest is available even if push/email delivery fails

---

## 10.8 Story Interactions

### Requirements
- Read story details
- Save/bookmark story
- Share story
- React to story

### Interaction Goals
- Help users build a reading habit
- Collect explicit preference signals

### Acceptance Criteria
- Bookmarked items are viewable in a saved section
- Shared items preserve source link context
- Reaction events are captured for analytics/personalization

---

## 10.9 Monetization and Billing

### Billing Requirements
- Stripe integration for subscriptions
- Monthly and annual plans
- Entitlement sync across mobile and web
- Restore purchases where applicable
- Support free-to-paid upgrade flows

### Pricing (Tentative)
- Solo users: $5–7/month
- Power users: $10–15/month
- Annual discount: ~20%

### Open Billing Questions
- Will mobile native app-store billing be required alongside Stripe for iOS/Android?
- What trial structure, if any, will be offered?
- Will there be one premium tier or two?

### Acceptance Criteria
- User upgrade changes entitlements within minutes
- Billing failures are surfaced and recoverable

---

## 10.10 Admin, CMS, and Moderation

### Requirements
- Admin can manage source registry
- Admin can review flagged stories and generated outputs
- Admin can suppress stories, categories, or sources
- Admin can review digest generation failures
- Admin can view audit trail of moderation actions

### Required Moderation Features
- Sensitive content flagging
- Low-confidence output review
- Source blocklist
- Category-level kill switch

### Acceptance Criteria
- Admin can remove problematic story from future digests without redeploy
- Moderation actions are timestamped and attributable

---

## 10.11 Analytics

### Requirements
Track:
- Signups
- Onboarding steps and completion
- First digest open
- Digest opens by channel
- Story expands
- Bookmarks
- Shares
- Reactions
- Subscription upgrades
- Churn
- Retention cohorts

### Analytics Constraints
- Event taxonomy must be defined before implementation
- Privacy policy must cover analytics collection

---

## 11. User Stories

### Onboarding
- As a new user, I want to select my interests quickly so that my digest feels relevant immediately.
- As a new user, I want a preview of the product before finishing onboarding so I know what I'm signing up for.

### Daily Use
- As a busy professional, I want a concise digest in under 5 minutes so I can stay informed without browsing multiple sites.
- As a casual reader, I want a friendly format and clear source links so I can trust what I read.

### Personalization
- As a user, I want to choose the AI companion tone so the digest feels more natural to me.
- As a user, I want my saved and reacted stories to improve future ordering so I get more relevant updates.

### Monetization
- As a free user, I want enough value to build a habit before deciding to pay.
- As a premium user, I want more topics and more delivery control so the subscription feels worthwhile.

---

## 12. Non-Functional Requirements

## 12.1 Performance
- App home/feed should become usable on modern devices within 2–3 seconds on standard mobile networks.
- Digest detail views should render smoothly with minimal perceived lag.
- Digest generation must complete before scheduled send windows.

## 12.2 Scalability
- Architecture should support growth in users, digest jobs, categories, and delivery events.
- Generation pipeline should support batching and caching of category outputs.
- Notification and email systems should handle peak morning delivery windows.

## 12.3 Reliability
- Content pipeline failures must be logged and retryable.
- Delivery failures must have fallback behavior.
- There should be graceful degradation if a category has insufficient trusted content.

## 12.4 Security
- Secure auth/token handling
- Encrypted storage for sensitive account and integration secrets
- Role-based admin access
- Rate limiting for account abuse and bot signup attempts
- Secure webhook handling for Stripe and delivery providers

## 12.5 Privacy
- User preference data stored securely
- Data minimization for personalization
- Account deletion flow and data retention policy required
- Compliance review needed for privacy policy and consent flows

## 12.6 Trust and Safety
- Politics neutrality
- Misinformation safeguards
- Source transparency
- Bias mitigation
- Profanity limits
- AI interpretations clearly labeled when applicable

## 12.7 Accessibility
- Support readable type sizes
- Sufficient contrast ratios
- Keyboard navigation on web
- Screen-reader-friendly structure for core reading flows

## 12.8 Maintainability
- Modular ingestion pipeline
- Versioned prompts and output templates
- Clear observability for jobs, failures, and moderation events

---

## 13. Technical Architecture Constraints

### Confirmed Constraints
- Small startup team
- Budget-conscious architecture
- Use OpenAI API; no custom model training in MVP
- Prefer existing APIs and managed services

### Recommended Architecture Pattern
- Shared backend service for ingestion, ranking, generation, and delivery orchestration
- Managed database/auth service
- Managed push/email providers
- Web and mobile clients consuming shared APIs
- Job queue / scheduler for digest generation and delivery

### Required Infrastructure Components
- Auth service
- User/profile/preferences store
- Source registry database
- Ingestion pipeline
- Retrieval/cache layer
- AI summarization service wrapper
- Digest scheduler/job queue
- Email delivery provider
- Push provider via Supabase
- Analytics pipeline
- Admin/CMS app
- Monitoring/alerting stack

### Third-Party Dependencies
- OpenAI API
- Stripe
- Supabase
- Email service provider
- Analytics provider
- Source APIs / RSS providers

---

## 14. Compliance, Legal, and Policy Requirements

### High-Priority Requirements
- Terms of service and privacy policy before launch
- Review of content aggregation, scraping, and summarization rights
- Review of use of social media content as source material
- Billing compliance across platforms
- Data retention and deletion policy

### Regulatory/Policy Areas to Review
- GDPR/CCPA or applicable privacy rules depending on launch region
- App store billing and policy rules
- Content rights/licensing for aggregation and summary generation
- Email compliance requirements (unsubscribe, sender identity, consent)

### Important Note
Broad "web scraping + summarization" is a major legal and operational risk. MVP should default to approved sources and explicit ingestion rules.

---

## 15. Dependencies and Team Requirements

### External Dependencies
- OpenAI availability and pricing
- Stripe billing flows
- Supabase push support and reliability
- Email provider deliverability
- Source API stability / RSS quality
- App store approvals

### Internal Team Capabilities Needed
- Product management
- Mobile engineering
- Web/frontend engineering
- Backend/platform engineering
- Design / motion design
- Data/analytics instrumentation
- QA / release management
- Content operations / moderation support

### Skills Needed
- API integration
- Prompt design and evaluation
- Background jobs / schedulers
- Content moderation workflows
- Mobile notification systems
- Payments and entitlement logic

---

## 16. User Journeys

### 16.1 New User Activation
1. Download app / open web
2. Sign up
3. Select topics
4. Pick companion tone
5. Pick frequency/channels
6. View digest preview
7. Complete onboarding
8. Open first digest

### 16.2 Daily Quick Check
1. User receives push/email
2. Opens digest
3. Scans top summary
4. Opens 1–3 stories
5. Saves or shares story
6. Exits feeling informed in under 5 minutes

### 16.3 Weekly Deep Dive
1. User opens weekly digest
2. Reads longer synthesis and implications
3. Saves or shares key items
4. Returns later to historical digest if needed

### 16.4 Upgrade Journey
1. Free user reaches topic or schedule limit
2. Paywall explains benefits
3. User upgrades
4. Features unlock across platforms

### 16.5 Moderation Journey
1. System flags risky output or admin detects issue
2. Admin reviews source and generated content
3. Admin suppresses story/source/category if needed
4. Future digests exclude problematic content

---

## 17. MoSCoW Prioritization

### Must Have
- Email/Google/Apple auth
- Animated onboarding
- Topic selection
- Companion tone selection
- Category-based digests
- In-app feed
- Push + email delivery
- Daily quick check
- Weekly deep dive
- Bookmark/share/react
- Stripe billing
- Admin moderation basics
- Analytics
- Source citations
- Neutrality and misinformation safeguards

### Should Have
- Historical digest archive
- Digest preview in onboarding
- Audit trail for moderation
- Light personalization using engagement signals
- Category-level fallback behavior

### Could Have
- Additional social logins
- More tone presets
- Better opposing-views synthesis
- Cross-topic insight cards
- More category launches

### Won't Have (MVP)
- Slack delivery
- Browser extension
- Audio summaries
- Team features
- Full conversational AI follow-up
- Enterprise/API/white-label

---

## 18. Critical Path for MVP

1. Finalize source policy and allowed ingestion methods
2. Finalize billing/platform policy decision (Stripe vs app-store requirements)
3. Implement auth and onboarding
4. Build source registry + ingestion + ranking pipeline
5. Build summarization and QA/moderation workflow
6. Build in-app digest reader and archive
7. Build scheduling + push/email delivery
8. Add analytics + subscription entitlements
9. Run internal quality and trust testing
10. Beta launch

---

## 19. Testing and Release Requirements

### Testing Requirements
- Unit tests for ranking, entitlement, and scheduling logic
- Integration tests for auth, billing, and delivery flows
- Content QA sampling for summary accuracy and neutrality
- Moderation workflow testing
- Cross-platform client QA
- Load testing around scheduled delivery peaks
- Accessibility QA for core reading paths

### Release Requirements
- Staging environment
- Production monitoring and alerts
- Rollback plan
- Feature flags for categories and premium features
- Beta cohort release before general availability

### QA Acceptance Checklist
- First-run onboarding works end-to-end
- Digest generated and delivered for selected topic
- Billing unlock works reliably
- Admin can suppress problematic content
- Citations present on generated stories

---

## 20. Risks and Mitigations

### 1. Summary Quality / Hallucinations
**Risk:** Users lose trust if summaries are wrong or unsupported.  
**Mitigation:** Retrieval-grounded prompts, citations, QA sampling, admin overrides, confidence thresholds.

### 2. Legal Risk from Scraping / Rights
**Risk:** Source ingestion practices create legal exposure.  
**Mitigation:** Default to approved feeds/APIs, legal review, explicit source policy.

### 3. Scope Overreach Across 3 Platforms
**Risk:** Small team struggles to deliver web + iOS + Android simultaneously.  
**Mitigation:** Shared backend, phased UI parity, strict Must/Should/Could prioritization.

### 4. Cost Inflation from AI Calls
**Risk:** High generation costs reduce margin.  
**Mitigation:** Category-level generation, caching, bounded digest sizes, prompt optimization.

### 5. Moderation Burden in Sensitive Categories
**Risk:** Politics/finance misinformation or bias incidents.  
**Mitigation:** Stricter source rules, multi-source corroboration, moderation tooling, launch with limited category set.

---

## 21. Open Questions

1. Exact launch category count: 6, 8, or more?
2. Will web have full parity at launch or a lighter reading experience?
3. Are weekly deep dives free, premium, or tier-limited?
4. Which mobile payment flows are required by app-store policy?
5. Which additional social logins are worth implementing after MVP?
6. What are the exact companion tones/personas?
7. What confidence thresholds trigger moderation review?
8. What level of history archive should each tier get?
9. Which geographies launch first, and what privacy/compliance obligations follow?
10. What content licensing agreements, if any, are needed for premium sources?

---

## 22. Recommended MVP Definition

A successful MVP lets a user:
- create an account,
- choose at least one topic,
- choose a digest tone,
- receive a digest by app/email/push,
- quickly understand the most important stories with citations,
- bookmark/share/react to content,
- and upgrade for more control and depth.

The MVP is successful if it proves:
- users repeatedly return,
- users trust the summaries,
- delivery timing supports habit formation,
- and a paid tier can convert engaged users.

---

## 23. Appendix: Tier Summary

### Free
- 1 topic
- 1 daily send time
- Basic summaries
- Limited sources
- Branding footer

### Premium
- Multiple topics
- Multiple delivery times
- Priority sources
- Custom tone
- Deeper synthesis
- Cross-topic insight layer

### Later
- Add-ons
- Vertical-specific digests
- Team plans
- Enterprise/API
- White-label
- Data insights products
