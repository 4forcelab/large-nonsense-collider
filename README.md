# Large Nonsense Collider

![A note about betting on jade and a sales report collide. Words fly into a wormhole and land as one grey line above the prompt.](docs/demo-en.webp)

▶ [Watch the full 37 seconds, with sound](https://youtu.be/h3O-KidVtR0). Half of the joke is the machine going quiet.

**English** · [繁體中文](README.zh-TW.md)

> Safety notice: we have assessed the risk of this facility producing a black hole and found it very low. The risk of it producing nonsense is very high.

You send Claude a prompt. Claude starts working. You wait.

![An old note meets your work. Words go everywhere, mostly junk. One grey line is left. Take it or leave it.](docs/how-en.jpg)

While you wait, this mod sometimes takes an old note about something completely unrelated, smashes it into whatever you are working on, and shows the debris as one grey line above your prompt:

```text
″ Make the free cup a blind one, wrapped solid except for a tiny window
  showing three pearls. No refunds once the straw goes in.   u: use it  l: ha  x: x
```

![A real session. The grey line sits above the prompt while Claude works.](docs/first-words.png)

A real first try, in Chinese. The prompt was "testing the nonsense machine". The note was about airlines padding their schedules. What came out: "Announce three minutes of nonsense, stop after one, and everyone will praise it for being concise."

Most collisions produce nothing worth keeping. Once in a while one does. That is also how the big one near Geneva works.

It does not make you more productive. It keeps you company.

## Install

You need Claude Code 2.1.323 or later. Check with `claude --version`.

In Claude Code, run these two lines:

```text
/plugin marketplace add 4forcelab/large-nonsense-collider
/plugin install large-nonsense-collider@4forcelab
```

Then run `/reload-plugins`, and check that it is alive:

```text
/nonsense status
```

You should see something like `on · 0/40 in 24h · opus (low effort)`.

To see a line right away, chat with Claude for a turn, then run `/nonsense now`.

## Use it

A line stays for three minutes and leaves by itself. Ignoring it is a perfectly good way to use it.

To press a button, click it (in fullscreen rendering), or press `Ctrl+X` then `Tab` to move up to the line, and then:

| Key | What happens |
| :- | :- |
| `u` | Puts the line in your prompt box, after whatever you already typed, starting with `murmur says:`. It is never sent for you. |
| `l` | Keeps the line in your log. |
| `x` | Makes it go away. |
| `Esc` | Back to your prompt. |

| Command | What it does |
| :- | :- |
| `/nonsense now` | Collide right now. Skips the dice, still counts toward the daily limit. |
| `/nonsense off` | Shut up. Stays off in every session until you turn it back on. |
| `/nonsense on` | Come back. |
| `/nonsense log` | The lines you liked. |
| `/nonsense status` | On or off, how many calls today, and the last problem, if there was one. |

## Make it yours

This is the part worth your time. The built-in notes are ours. Yours will be funnier.

1. Make a text file with one note per line. Lines starting with `#` are skipped.
2. Set **Your own notes** in `/config` to the full path of that file.
3. Save the file whenever you like. The next collision reads it fresh.

Good notes are concrete: a method, a number, how a thing works. "Casinos have no clocks" collides well. "Be creative" does not.

Other things you can set in `/config`:

| Setting | Default | |
| :- | :- | :- |
| Language | `auto` | Follows the language you type in. English and Traditional Chinese. |
| Silence % | 55 | How often it says nothing. |
| Minutes between collisions | 6 | |
| Model calls per 24 hours | 40 | Hard cap, `/nonsense now` included. |
| Model | `opus` | Always at low effort. Smaller models are cheaper and a lot less funny. |

To change its personality, edit `persona/en.md` in your own copy of this repository.

## What it costs and what it sees

- **Cost.** Each line is one short model call on your own Claude account, and it counts toward your usage. Silence costs nothing, because the dice are thrown before the model is called.
- **What it reads.** Your last three prompts and Claude's replies to them, at most 6,000 characters. Code blocks are cut out first. That text goes to the model through your current Claude Code session, and nowhere else.
- **What it keeps.** The lines it said, which ones you liked, which notes it used, and when it made calls, in a file on your computer under `~/.claude/plugins/store/`. It does not save your conversation, though a line may mention what you were working on.
- **What it can't do.** It has no code for running commands, editing your files, or sending a prompt. Claude never sees a line unless you put it in the prompt yourself.

"Somebody would say" lines are made up. They are not quotes. Please don't put them on a poster.

## Remove it

```text
/plugin uninstall large-nonsense-collider@4forcelab
```

To delete its log as well, remove the file whose name starts with `large-nonsense-collider` in `~/.claude/plugins/store/`.

## If nothing happens

- It is quiet more than half the time on purpose. Try `/nonsense now`.
- `/nonsense status` shows the last problem it ran into.
- It ignores scheduled prompts, notifications, and slash commands. Only what you type sets it off.
- Mods don't load in `--safe-mode`, with `disableAllHooks`, or where your organization blocks them.

## Come say hi

Got a line too good to keep to yourself? A note that collides beautifully? Something broken?

- Post it in [Issues](https://github.com/4forcelab/large-nonsense-collider/issues). Pure nonsense is welcome there.
- Or write to [info@4force.com.tw](mailto:info@4force.com.tw). English, Chinese, whatever you've got. A human reads it.

## Where it came from

A chat app once guessed, in grey, what I might ask next. It guessed wrong, and the wrong guess was better than what I had in mind, so I asked it. Then I built something whose whole job is to guess wrong.

Made by [4Force Lab](https://www.4force.com.tw) in Taiwan, by someone who also sells hot pot. Not affiliated with CERN or Anthropic. MIT license.
