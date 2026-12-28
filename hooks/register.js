// Large Nonsense Collider. It listens, throws a die, and sometimes says one useless line.
// It never edits files, runs commands, or sends a prompt for you.
import { DAY, SHOW, ask, claim, empty, grudges, overheard, parse, pickLanguage, pickLoud, pickNote, pickVoice, readNotes, record } from './collider.js'

const TEXT = {
  en: {
    says: 'murmur says: ', use: 'use it', like: 'ha', liked: 'kept', close: 'x',
    off: 'Collider off. /nonsense on brings it back.', on: 'Collider on.',
    limit: 'Out of collisions for today. Go do some real work.',
    quiet: 'Nothing came out this time', log: 'Observed events', none: 'No observed events yet. Press "ha" on a line you like.',
    help: '/nonsense now | off | on | log | status',
  },
  'zh-TW': {
    says: 'murmur 說：', use: '貼過去', like: '讚', liked: '收了', close: '×',
    off: '對撞機已關閉，/nonsense on 再打開。', on: '對撞機已啟動。',
    limit: '今天的對撞次數用完了，去做點正經事。',
    quiet: '這次什麼都沒撞出來', log: '觀測紀錄', none: '還沒有觀測紀錄，看到喜歡的按「讚」。',
    help: '/nonsense now | off | on | log | status',
  },
}

// Terminal cells a text takes: Chinese characters and full-width marks take two.
function cells(text) {
  return [...text].reduce((n, c) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(c) ? 2 : 1), 0)
}

let settings
let line
let busy = false
let tongue = 'en'
let trouble = ''

async function load($) {
  return { ...empty(), ...((await $.store.get('ledger')) || {}) }
}

// Reads, changes and writes the ledger. Another session may write in between, so it tries again.
async function change($, edit) {
  for (let i = 0; i < 4; i++) {
    const held = await $.store.get('ledger', { isVersioned: true })
    const next = edit({ ...empty(), ...(held.value || {}) })
    if (next.why) return next
    const done = await $.store.set('ledger', next.ledger, { ifVersion: held.version })
    if (done.isSet) return next
  }
  return { why: 'busy' }
}

async function notes($, lang) {
  if (settings.notes_file) {
    try {
      const own = readNotes(await $.fs.read(settings.notes_file))
      if (own.length) return own
      trouble = 'notes_file is empty'
    } catch {
      trouble = 'could not read notes_file'
    }
  }
  return readNotes(await $.fs.read($.plugin.root + '/notes/' + lang + '.txt'))
}

async function collide($, prompt, forced) {
  if (busy) return
  busy = true
  try {
    const messages = await $.session.messages({ last: 40 })
    const heard = overheard(messages, prompt)
    if (!heard) return
    const typed = prompt || messages.findLast((m) => m.role === 'user' && m.text.trim())?.text || heard
    const lang = pickLanguage(settings.language, typed)
    tongue = lang
    const now = await $.clock.now()
    const before = await load($)
    const old = grudges(before.rows, now, lang)
    const voice = forced ? pickLoud(old.length > 0) : pickVoice(old.length > 0, settings.silence)
    if (!voice) return
    const claimed = await change($, (l) => claim(l, now, { gap: settings.gap_minutes * 60000, limit: settings.daily_limit, forced }))
    if (claimed.why) return claimed.why
    const note = voice === 'tangent' ? pickNote(await notes($, lang), before.notes) : undefined
    const reply = await $.model.complete({
      model: settings.model,
      effort: 'low',
      system: await $.fs.read($.plugin.root + '/persona/' + lang + '.md'),
      prompt: ask({ heard, voice, note, people: before.people, old: voice === 'grudge' ? old : undefined, now }),
      timeoutMs: 25000,
    })
    if (!reply.isAnswered) throw Error(reply.reason === 'aborted' ? 'the model took too long' : 'the model did not answer: ' + reply.reason)
    const said = parse(reply.text, voice, lang, before.people)
    const at = await $.clock.now()
    await change($, (l) => ({ ledger: record(l, said, { note, old, now: at, lang }) }))
    line = { at, lang, text: said.text }
    trouble = ''
    $.ui.invalidate('ui.render')
    $.clock.after(SHOW, () => {
      if (line?.at !== at) return
      line = undefined
      $.ui.invalidate('ui.render')
    })
  } catch (error) {
    trouble = String(error?.message || error)
    return 'quiet'
  } finally {
    busy = false
  }
}

async function mark($, at, what) {
  await change($, (l) => ({ ledger: { ...l, rows: l.rows.map((r) => (r.at === at ? { ...r, ...what } : r)) } }))
}

async function take($, held) {
  const box = await $.prompt.read()
  const gap = box.text && !box.text.endsWith('\n') ? '\n' : ''
  const put = await $.prompt.fill({ text: gap + TEXT[held.lang].says + held.text, mode: 'append' })
  if (!put.isFilled) return
  if (line?.at === held.at) line = undefined
  $.ui.invalidate('ui.render')
  await mark($, held.at, { taken: true })
}

async function like($, held) {
  if (line?.at === held.at) line = { ...line, liked: true }
  $.ui.invalidate('ui.render')
  await mark($, held.at, { liked: true })
}

export function register(on, options) {
  settings = options

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'nonsense',
      description: 'Large Nonsense Collider: now, off, on, log, status',
      argumentHint: '[now|off|on|log|status]',
      immediate: true,
    })
    return next(e)
  })

  // A line about the last conversation has no business in the next one.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear' || e.source === 'resume') {
      line = undefined
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  // Only what a person typed sets it off. The prompt itself goes on untouched.
  on('prompt.submit', async ($, e, next) => {
    const typed = ['composer', 'bridge', 'unclassified'].includes(e.origin.kind)
    if (typed && !e.command && !e.isMeta) $.clock.after(1, () => collide($, e.text, false))
    return next(e)
  })

  on('command.run', { command: 'nonsense' }, async ($, e) => {
    const word = (e.args || '').trim().toLowerCase()
    const held = await load($)
    if (settings.language !== 'auto') tongue = settings.language
    const t = TEXT[tongue]
    if (word === 'off' || word === 'on') {
      await change($, (l) => ({ ledger: { ...l, off: word === 'off' } }))
      if (word === 'off') line = undefined
      $.ui.invalidate('ui.render')
      return { text: t[word] }
    }
    if (word === 'now') {
      const why = await collide($, '', true)
      if (why === 'limit') return { text: t.limit }
      return why ? { text: t.quiet + (trouble ? ' (' + trouble + ')' : '') } : {}
    }
    if (word === 'log') {
      const rows = held.rows.filter((r) => r.liked)
      return { text: rows.length ? t.log + '\n' + rows.map((r) => '- ' + r.text).join('\n') : t.none }
    }
    if (word === 'status') {
      const now = await $.clock.now()
      const used = held.calls.filter((c) => now - c < DAY).length
      return { text: [held.off ? 'off' : 'on', used + '/' + settings.daily_limit + ' in 24h', settings.model + ' (low effort)', trouble].filter(Boolean).join(' · ') }
    }
    return { text: t.help }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (!line || e.props.hasSurvey || e.props.view.agentId) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const held = line
    const t = TEXT[held.lang]
    const text = Text({ dimColor: true, children: ['″ ' + held.text] })
    const buttons = Box({
      flexDirection: 'row',
      columnGap: 2,
      children: [
        Button({ key: 'use', label: t.use, hotkey: 'u', plain: true, dimColor: true, onPress: () => take($, held) }),
        held.liked
          ? Text({ dimColor: true, children: [t.liked] })
          : Button({ key: 'like', label: t.like, hotkey: 'l', plain: true, dimColor: true, onPress: () => like($, held) }),
        Button({
          key: 'close', label: t.close, hotkey: 'x', plain: true, dimColor: true, role: 'dismiss',
          onPress: () => {
            line = undefined
            $.ui.invalidate('ui.render')
          },
        }),
      ],
    })
    // Side by side when it fits on one row, otherwise the line gets the whole width.
    const fits = cells(held.text) + 34 <= e.props.bodyColumns
    return Box({ flexDirection: fits ? 'row' : 'column', columnGap: 2, children: [text, buttons] })
  })
}
