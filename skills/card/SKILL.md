---
name: card
description: "File one card on the shared board at hallelujan.com/me/board, written so a cold session can pick it up. Typed as /card <project> <what it is about>, or /card <what it is about> to file it where it plainly belongs."
argument-hint: "[project] <what the card is about>"
disable-model-invocation: true
---

# /card

File one card on the board for: $ARGUMENTS

A card is a handoff. Whoever picks it up — most likely a session that has never
seen this conversation — gets only what you write on it. That is why this runs
here rather than in a forked agent: the context worth writing down is in this
conversation, and a fork would start without it.

The CLI is `~/homelab/bin/board`. Its rules and the rest of its verbs are in the
`board` skill.

## 1. Which board

If the first word of the arguments is a board's slug, that is the board.
Otherwise file it where it plainly belongs. To see them:

```
~/homelab/bin/board projects
```

If two boards are equally plausible, ask Aaron which in one line rather than
guessing: a card on the wrong board is a card nobody finds. If none fits, say so
and suggest `/new-board`; don't make one from here.

Before writing, glance at `~/homelab/bin/board peek` for a card that already
covers this. If one does, add to it with `board note <id> "..."` instead, and
say that's what you did.

Leave the column out — the card lands in the first column you can enter, which
is Backlog on a fresh board — unless the arguments ask for one ("next up",
"in progress"). Columns marked "Aaron only" refuse new cards.

## 2. Write it

- **title**: the thing to do, in a few words. "Backfill thumbnails for
  pre-12-07 photos", not "Thumbnails".
- **body**, the brief: what a stranger needs to start. What and why, what is
  already known or tried, file paths, commands, links, and what done looks
  like. Markdown. The brief does not change later, so write it to last.
- **summary**: one or two sentences on where it stands right now. This one
  does change, and it is what archiving keeps.
- **labels**: only if the arguments name some.

If the arguments are thin and the conversation has nothing on it, write what
you have. A short, true brief beats an invented one.

## 3. Post it

The brief goes in on stdin, so quotes, dollar signs and backticks need no
escaping:

```
~/homelab/bin/board new "Title" --project <slug> --summary "Where it stands." --body - <<'EOF'
The brief.
EOF
```

Reply in one line: the board, the column, the title and the card's id.
Filing a card is not starting it — don't begin the work unless asked.
