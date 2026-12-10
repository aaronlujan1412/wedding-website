---
name: board
description: "Work the shared board at hallelujan.com/me/board — the work queue Aaron and Claude share. Use at the start of any session that picks up ongoing work, when asked to 'work the board', 'check the board', take a card, or when you hit a decision only Aaron can make. Covers reading what is waiting, posting findings, asking a question and waiting for the answer, and the two things you are not allowed to do."
---

# The board

A shared work queue at `hallelujan.com/me/board`. The Kanban is the view; the
job is **context handoff** — a session that has been compacted, or a new one
entirely, should pick up a card and act without Aaron re-explaining it.

So: findings go on the card, not in the terminal. Scrollback gets compacted
away; the card does not.

Design and reasoning: `~/Projects/wedding-website/docs/board-design.md`.

## The CLI

`~/homelab/bin/board`. The token is read from `~/.board_token` on each call, so
it never reaches a transcript, a shell history, or `ps`.

```
board work             what is unlocked, plus anything Aaron answered since
                       you last looked. CONSUMES the answers — the cursor
                       moves, so read it properly the first time
board peek             the same without moving the cursor
board projects         every active board: slug, description, column keys
board project new "Name" [--description TEXT]
                       a new board, seeded Backlog / Next up / In progress /
                       Done. Done is Aaron's
board new "Title" --project slug [--column key] [--summary TEXT]
                  [--body TEXT|-] [--label L ...] [--top]
                       a new card. --body - reads the brief from stdin
board card <id>        one card: thread, project context, matching vault notes
board note <id> TEXT   a finding
board ask <id> TEXT [--option id:Label ...]
board flag <id> KIND NOTE      complete | delete | decision
board move <id> <column-id>
board poll [seconds]   block until every open question is answered, then
                       print the answers. Default 1800s
```

Against the local dev copy instead of production:
`BOARD_BASE=http://localhost:3000 BOARD_TOKEN_FILE=/tmp/local-board-token`.

Aaron files work with two slash commands of his own: `/card` (one card,
written from the conversation so a cold session can pick it up) and
`/new-board`. They follow the same rules as everything here; filing a card
or making a board is never a reason to start working it.

## Start a session with `board work`

It answers three things at once: what Aaron decided since last time, what is
unlocked, and what state each card is in. The cursor lives on the server
precisely so a compacted session can still ask.

## The two things you cannot do

**You cannot delete anything.** There is no DELETE route. `board flag <id>
delete "why"` raises a flag; Aaron accepts it or waves it off.

**You cannot declare anything finished.** Moving a card into a column whose
`agent_can_enter` is false is refused. `board flag <id> complete "what was
done"` instead.

Both refuse with a sentence rather than a status code, because the sentence
says what to do next. Read it rather than retrying.

**A locked card or project means leave it entirely alone** — moves, flags and
thread posts all refuse. That is Aaron saying NO TOUCHY, not an error to work
around.

## Keep the summary current

`summary` is where the card stands *now*, and it is what archiving compresses
into the permanent record. Rewrite it when the situation changes:

```
board note <id> "what you found" --summary "where it stands now"
```

The brief (`body`) is background and does not change. The summary does.

## Asking, and waiting

Prefer options. A question with buttons gets answered at a red light; an open
text box sits for a week.

```
board ask <id> "Symlink ~/Emulation, or repoint ES-DE?" \
  --option "symlink:Symlink it" --option "repoint:Repoint ES-DE"
```

Then, if you want to wait rather than move on, run `board poll` as a
**background task** so the conversation continues meanwhile. It peeks while
waiting — it will not consume the answers before you read them — and wakes with
the question and the answer together.

Post questions *before* starting the poll; it exits immediately if nothing is
open.

## Don't flood it

Findings are free and reversible, so err towards writing them down. Questions
are not free — each one is something Aaron has to come back to. Ask when the
answer changes what you do, and make a decision yourself when it does not.
