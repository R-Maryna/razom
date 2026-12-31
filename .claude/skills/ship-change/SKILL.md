---
name: ship-change
description: Take one Razom change from request to review-ready - scope it, build it, prove it in the real app, then have security, QA and architect agents review it before anything ships. Use for /ship-change, or when asked to build, fix or change something in this app and get it ready to ship.
argument-hint: "[what to change]"
---

# Ship a change

The change: $ARGUMENTS

If that is empty, use the unshipped work on the current branch, and start at step 4.

Merging to `main` puts the site live through Vercel, and people meet strangers in person because of what it shows. So nothing ships until it is proven to work and all three reviewers have looked at the final version. Do the steps in order. If one cannot be done, say so in the report; never skip it quietly.

`CLAUDE.md` holds the owner's rules and wins over this file. It says which docs are the source of truth.

## 1. Agree on the goal

- Say in one or two sentences what the person gets, and the smallest change that gives it to them.
- Read `CLAUDE.md`, the docs it names for the area, and the code you will touch. This Next.js version differs from what you know: read its guide in `node_modules/next/dist/docs/` first.
- If the change belongs to a staged plan (`docs/PROGRESS.md`, `docs/auth/PLAN.md`), do only the current stage.
- Ask only when the answer changes what you build and the code cannot tell you: security, money, legal terms, secrets, a new outside service, or removing data. Otherwise choose the sensible default and mention it.

## 2. For a bug, reproduce it first

Make it fail in a test when a cheap one is possible, otherwise in the running app. Trace it to the first place that went wrong and fix it there, not where it showed up. Look for the same mistake elsewhere.

## 3. Build it

- Make the smallest change that works. Reuse what exists: `src/components/ui`, `design/tokens.css` and `src/styles` for looks, `src/lib/navigation.tsx` for navigation, `src/lib/returnTo.ts` for where to go after sign-in. Do not redesign approved screens. Add no option, layer or package nobody asked for.
- Permissions live in the database. Every write goes through the existing RLS policies and RPC functions; hiding a button is not a check. A `SECURITY DEFINER` function needs a fixed `search_path`, an explicit `auth.uid()` check, and `EXECUTE` granted only to the roles that need it.
- Change the schema only through a new file in `supabase/migrations`; never edit one that is already there. Put nothing after its `commit;`, or a failure there leaves the rest applied. Then run `npm run db:types`. The migration must be safe for the site version that is live when it is applied.
- Add or update tests for what people can observe, not for internals. Access rules get a test in `supabase/tests/integration`.
- Words in the app are Ukrainian, short, plain and polite («ви»). The slogan never changes. Meeting times are Europe/Kyiv. Never invent real events or people.
- Update the docs for behaviour, settings or setup that changed, and add what was done and really checked to `docs/PROGRESS.md`, in Ukrainian.
- When what is collected, stored or shared changes, tell the person the terms and privacy policy may need to change too.

## 4. Look for what else could break

Go beyond the diff and list what depends on the changed code. Always consider:

- who can see emails, phone numbers, participant lists, reports and drafts. Event photos are open to anyone with the link
- each kind of visitor: guest, signed in with an unconfirmed email, confirmed without a profile, member, organiser, blocked user
- coming back to the same action after sign-in, without joining anything automatically
- two people taking the last place at once
- pages opened directly as well as in a window over another page (`src/app/@modal`)
- data already in the live database

Name the one fact that makes the change safe, and prove it by running real code. If you cannot, call it unproven.

## 5. Prove it works

1. Run every check: `bash .claude/skills/ship-change/scripts/checks.sh`. It takes about 3 minutes, so give the command a longer time limit. The database and sign-in tests need Docker and a local Supabase (`npm run db:start`, `npx supabase migration up`, `npm run db:settlements`). Without them the script says `NOT RUN` and does not pass. Report those as not run, never as passed. Never skip, weaken or delete a test to get it green.
2. Never run `npm run db:reset` without asking: it erases the person's local data. Never point anything at the cloud project.
3. Use the changed part in the running app, as a real person would: 320, 390, 768 and 1440 px wide, by keyboard, and in «Аа» large text mode. Look at the screenshots yourself and fix what is wrong. Show them to the person for a visible change.

## 6. Get it reviewed

Commit the work on its branch (never on `main`) so every reviewer sees the same version. Then start all three **in parallel**, in one message:

| Agent | Looks for |
| --- | --- |
| `security-reviewer` | access holes, leaked private data, unsafe input, secrets |
| `qa-reviewer` | behaviour that breaks for real people, accessibility, missing tests |
| `architect-reviewer` | the code line by line: bugs, unclear or repeated code; and the design: needless complexity, poor fit, risky data changes |

This skill is the go-ahead to start them. If an agent type is not available, start a `general-purpose` agent and tell it to read and follow `.claude/agents/<name>.md`.

Give each one the goal, the base commit (`git merge-base origin/main HEAD`), the head commit, and what you already proved. Do not tell them what you expect them to find. Do not edit files while they run.

Then judge every finding yourself:

- Reproduce or trace it. A reviewer can be wrong.
- **Blocker** or **Should fix**, and real: fix it.
- Real, but outside this change: leave it, and put it in the report.
- Wrong: drop it, with the reason in the report.

After a fix, run step 5 again and send the new diff back to each reviewer whose area it touches. Stop when no confirmed blocker is left. After three rounds, stop and ask the person.

A change that is only documentation still gets reviewed. No change is too small for this step.

## 7. Report, then stop

Tell the person, in plain words and in the language they write in:

- what they get
- what was tested, and anything that was not
- each reviewer's verdict, what was fixed, and what is left
- **what must be done by hand before merging**. Nothing applies these automatically: a changed `supabase/functions/delete-account`, Vercel or Supabase settings. New migrations are applied after the merge by the `apply-migrations` job; until its secret is set up it fails, and they need `supabase db push` by hand. Give the steps from `docs/10-deploy.md`. Do not run them yourself unless the person asks.

**Then ask once, before pushing the branch and opening a pull request.** If they already asked for a pull request, that is the yes. In the pull request, repeat the steps to do by hand.

**Never merge it.** Merging puts the change live, so it is a person's decision. After they merge, check that Vercel deployed the commit; if it was blocked, say so. When there was a migration, check that `apply-migrations` passed too.

---

Steps 2 to 5 adapt ideas from [pstack](https://github.com/cursor/plugins/tree/main/pstack), MIT License, Copyright (c) 2026 Lauren Tan.
