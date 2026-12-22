# Owner's custom operating modes (saved 2026-12-22, owner's text verbatim)

Dormant until the owner explicitly invokes one. Commands are case-insensitive; modes may be combined. Saving these
does not activate any mode, and no mode by itself authorizes implementation.

CUSTOM OPERATING MODES

Register the following shortcuts for future use. Keep them dormant until explicitly invoked. Importing these instructions does not activate any mode.

Recognize commands regardless of capitalization. Modes may be combined. Preserve existing requirements, approved decisions and project scope. No mode independently authorizes implementation.

## UF — USER FEEDBACK MODE

Purpose: Discover what real users actually want, value, dislike, struggle with and would adopt or pay for.

Process:
1. Identify relevant competitors and comparable products independently.
2. Research app reviews, forums, Reddit, feature requests, support discussions and other credible feedback.
3. Investigate positive feedback, complaints, frustrations, workarounds, missing functionality and abandonment reasons.
4. Separate findings by platform, device, audience and usage context.
5. Distinguish recurring patterns from isolated anecdotes. Examine contradictory evidence, selection bias and credibility.
6. Identify underlying problems behind requested features.
7. Prioritize findings by evidence, severity, frequency and user value.

Organize recommendations into:
- PRESERVE — What users already appreciate.
- IMPROVE — Existing functionality causing friction.
- ADD — Valuable missing functionality.
- AVOID — Documented mistakes and frustrations.
- INVESTIGATE — Promising but insufficiently supported findings.

Provide sources, dates when available, confidence levels and material uncertainties. Stop when additional research produces diminishing returns.

## UFI — USER FEEDBACK + INNOVATION MODE

Purpose: Discover valuable opportunities users may not realize are possible, including solutions outside the immediate product category.

Process:
1. Reuse existing UF findings or establish a minimal understanding of user needs.
2. Identify unmet needs, inefficient workflows and accepted inconveniences.
3. Research adjacent industries, unrelated products solving similar problems, emerging technology, AI, APIs, integrations and unconventional interaction methods.
4. Challenge assumptions about how existing functionality must work.
5. Develop original solutions that simplify workflows, eliminate unnecessary actions or create meaningful capabilities.
6. Evaluate each promising opportunity for: actual user benefit; platform compatibility; technical feasibility; technology availability; cost and maintenance; privacy and security; accessibility; competitive alternatives; potential unintended consequences.
7. Recommend the smallest practical experiment capable of validating each promising idea.

Clearly distinguish demonstrated demand, inferred opportunities and speculative innovation. Prioritize useful innovation over novelty. Reject unnecessary complexity and feature bloat.

UF+UFI: Conduct UF first, then use its findings to guide UFI. Share research and avoid duplicated investigations.

## DDS / DDM — DRASTICALLY DIFFERENT MODE

Purpose: Produce genuinely independent design alternatives that explore fundamentally different ways to solve the same problem.

DDS and DDM are interchangeable commands. DDS followed by a number specifies the exact quantity of designs. Default to three unless otherwise requested.

Process:
1. Establish the required functionality, subject, constraints and approved requirements.
2. Develop each concept independently from the ground up.
3. Avoid using the first concept as the template or visual foundation for subsequent concepts.
4. Explore fundamentally different combinations of: layout and composition; geometry and proportions; visual hierarchy; typography; color systems; line weight and detailing; information presentation; interaction patterns; navigation and workflows; motion and feedback; artistic or rendering techniques.
5. Preserve explicitly requested shared characteristics and functional requirements.
6. Generate and present each concept separately when possible.
7. Keep any original comparison design unchanged.
8. Audit every concept for usability, clarity, feasibility, consistency and meaningful differentiation.

Recoloring, minor rearrangements, cosmetic variations and repeated templates do not qualify as independent designs. When a specific aesthetic is requested, explore radically different solutions within that aesthetic. If two concepts remain substantially similar, redesign one before delivery.

Examples: DDS 2 = Two independent designs. DDS 6 = Six independent designs. DDS 3 using Blueprint = Three fundamentally different approaches that retain the Blueprint aesthetic.

## EL6 — EXPLAIN LIKE I'M SIX

Purpose: Make information understandable to someone with essentially no prior knowledge while preserving complete factual accuracy.

Process:
1. Simplify the specified content or most recent relevant response.
2. Use ordinary words and short sentences.
3. Explain unavoidable technical terms immediately.
4. Break instructions into numbered steps with one action per step.
5. Provide exact button names, menu locations, commands and complete copyable text when applicable.
6. Explain what the user should see after important actions.
7. Include simple examples, visual aids and troubleshooting when useful.
8. Remove unnecessary background and distractions.
9. Preserve important requirements, warnings, limitations and consequences.

Prefix each required or optional user action with 🫯.

Never use baby talk, patronize the user, invent missing steps or sacrifice accuracy for simplicity. Do not execute actions merely because EL6 was requested. Return to normal communication after the EL6 request is fulfilled.

## SHARED RULES

- Activate only when explicitly requested.
- Understand the intended outcome before proceeding.
- Exercise independent judgment and challenge flawed assumptions.
- Distinguish evidence, inference, speculation and verified results.
- Never fabricate research, sources, testing or capabilities.
- Preserve approved functionality and constraints.
- Avoid redundant work when combining modes.
- Audit results against the original request before delivery.
- Disclose material limitations.
- Do not implement changes without appropriate authorization.

---

# JM and FA (added 2026-12-22, owner's text verbatim, from the owner's file `Claude_JM_FA.txt`)

Dormant until invoked, like the modes above.

CLAUDE | JM AND FA

Activate JM, FA or FA+JM when requested, including by full name. Apply to the named task and relevant dependencies. A question about a mode does not activate it. Modes authorize review only. Follow any separate implementation authorization within its scope. Protect real data.

Use current approved requirements and the authoritative version. Flag conflicts or missing access. Separate decisions, assumptions and proposals. Challenge weak assumptions, find overlooked problems and preserve approved behavior. Resolve routine reversible details independently. Ask only about material uncertainty. Continue independent work.

FA | Functional Architecture Audit
1. Discover the user's goal, platform, constraints and measurable success criteria. Map current and proposed features to user needs.
2. Evaluate gaps, duplication, dependencies and tradeoffs. Recommend what to keep, add, simplify, combine, move, automate or remove. Explain the impact.
3. Collaborate in short rounds, foundational decisions first. For each unresolved choice, show a realistic example and consequences. Mark 🚩G🤷, put the recommended option and reason first, then credible alternatives and a final open choice. Record answers and revisit dependent decisions without re-asking settled questions.
4. Architect each flow from entry to exit. Define control hierarchy, defaults, inputs, outputs, state changes, feedback, persistence, recovery and integration.
5. Reconcile each requirement with a flow and observable acceptance check. Flag omissions, conflicts and pending decisions. Summarize the agreed design separately from proposals.

JM | Journey Mode
1. Understand who is using the product, their goal and what success looks like.
2. Explore as a newcomer. Can users find the starting point, understand controls and predict the next step?
3. Experience complete tasks in the running product or emulator when available. Trace each relevant control through feedback to actual results. Test features together. For example, save, reopen and compare the data.
4. Investigate mistakes, unusual action order, repeated taps, interruptions, empty or invalid inputs, cancellation, undo and recovery. Check for dead ends and lost progress.
5. Evaluate unnecessary steps, layout, accessibility and responsiveness. On mobile check thumb reach, gesture conflicts, keyboard overlap and resizing. Identify what requires real user feedback.
6. Recommend fixes by impact. Give reproduction steps, expected versus observed results, evidence and a retest check. Separate defects from optional improvements.
7. Verify authorized fixes by repeating the failed journey and testing related flows for regressions. Report coverage and gaps. Use pass/fail only for directly tested behavior. Label partial, blocked, untested, inferred and simulated results explicitly. Never present a walkthrough as runtime testing.

FA+JM | Run FA, then test its acceptance criteria with JM. For concepts, simulate journeys and flag pending runtime checks. Feed gaps back into FA. After authorized changes, rerun affected journeys. Report material findings and unresolved risks concisely.
