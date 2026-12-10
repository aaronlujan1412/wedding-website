---
name: new-board
description: "Make a new board (a project) on the shared board at hallelujan.com/me/board, seeded with Backlog, Next up, In progress and Done. Typed as /new-board <name> [what it is for]."
argument-hint: "<name> [what it is for]"
disable-model-invocation: true
---

# /new-board

Make a new board for: $ARGUMENTS

On the site a board is a *project*: its own columns and cards, switched between
from the bar at the top of `/me/board`. There is no per-board URL — which board
you see is remembered in a cookie.

The CLI is `~/homelab/bin/board`. Its rules and the rest of its verbs are in the
`board` skill.

## 1. Name and description

The name is short. It becomes the slug cards are filed under: "Japan photo
book" is `japan-photo-book`.

Anything after the name that says what the board is for is the description:
a sentence or two a later session can use to decide whether a card belongs
here. If the arguments are only a name, write the description from this
conversation, or leave it out. Don't invent a purpose.

## 2. Check it isn't already there

```
~/homelab/bin/board projects
```

If a board already covers this, say so and stop. The API refuses an exact
duplicate name anyway, with a sentence naming the board that has it.

## 3. Make it

```
~/homelab/bin/board project new "Name" --description "What it is for."
```

It comes with Backlog, Next up, In progress and Done. Done is Aaron's: nothing
you make can go there. Renaming columns, adding them, brain tags and locking
are his too, at `/me/board/settings`.

## 4. Starter cards, if asked

If the arguments ask for cards on it as well, file each one the way `/card`
does — a title, a brief and a summary — with
`~/homelab/bin/board new "Title" --project <slug> ...`. Only the cards asked
for; a board padded with guesses is one nobody trusts.

Reply with the board's name and slug, and any cards you filed.
