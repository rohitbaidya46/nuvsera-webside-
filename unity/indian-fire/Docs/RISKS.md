# Legal, IP, cheating and performance risks

Points from the design brief that need a decision. None of them block the current work.

## IP and trademark (decide before any public name, store page or trailer)

| Risk | Why it matters | Recommendation |
|---|---|---|
| The name "Indian Fire" | "Fire" + mobile battle royale + the same market is close to Garena Free Fire. Store reviewers and a trademark examiner may see a likely confusion, and a passing-off claim in India does not need a registered mark. | Pick a name without "Fire". Search it on IP India's trademark search (classes 9 and 41) and in the Play Store before using it. Get a trademark lawyer's clearance before launch. |
| Mode names "Clash Squad" and "Lone Wolf" | These are Free Fire's own mode names. | Use original names, e.g. "Yuddh 4v4" and "Dwandva 1v1" (also need a trademark search). |
| Rank ladder Bronze → Silver → Gold → Platinum → Diamond → **Heroic** → top tier | That sequence, with Heroic, matches Free Fire's ladder almost exactly. | Keep the metal tiers (common in games) but replace Heroic, e.g. Bronze → Silver → Gold → Platinum → Diamond → Veer → Maharathi. |
| 200 HP + 200 EP bars, 1 active + 3 passive character skills, pets with passive buffs | Game mechanics themselves can't be copyrighted, but copying the same set and the same numbers, next to a similar name, strengthens a "copycat" complaint. | Keep the ideas, change the presentation and numbers: e.g. 100 health + 100 "Kavach" shield, a different skill-slot layout. |
| Ghat City temples, festival events | Religious imagery near combat is sensitive in India and can lead to complaints or bans. | The brief already says no idols; also no shooting damage or decals on temple-style structures, and a cultural review of each festival event before release. |

## Pay-to-win

The brief says all purchases are cosmetic, but characters with abilities and pets with buffs are planned. If they can be bought, that is pay-to-win.

Decision needed: characters and pets with gameplay effects are **earned by playing** (premium currency can only buy their cosmetic skins), or every character's abilities are balanced so none is stronger.

## Real-money gaming and loot boxes

- The Promotion and Regulation of Online Gaming Act 2025 bans online money games. No cash prizes, no paid entry to anything that pays out money or items that can be sold for money.
- No trading or selling of items between players (that creates a real-money market).
- Lucky draws: show exact odds (Google Play requires this too), a pity limit, and spending limits for players under 18.

## Privacy (DPDP Act 2023)

- Root/emulator checks and device bans use device identifiers. These are personal data: collect only what anti-cheat needs, say so in the privacy notice, and keep them in India.
- Under-18 players need verifiable parental consent under DPDP, and no tracking-based advertising.

## Cheating (built into the design from the start)

- Movement is already built as "inputs in, position out", so in multiplayer the server computes every position: speed and teleport hacks have no effect.
- Shooting must work the same way: the server validates every hit with lag-compensated hitboxes.
- View angles arrive at the server every tick: that is the data for aimbot detection (inhuman snap speed, perfect tracking).

## Performance (2 GB RAM, 30 FPS)

- On a 2 GB phone Android leaves the game about 700–900 MB. Plan art budgets around that: texture streaming, Addressables, aggressive LODs, and no more than about 20 visible animated characters at once.
- Test every week on the cheapest target phone, not only in the editor.
