// Pure rules: dice, context, parsing. Nothing here touches Claude Code.
export const DAY = 86400000
export const SHOW = 180000
export const WEIGHTS = { tangent: 35, ghost: 30, roast: 15, hype: 10, grudge: 10 }
const LIMIT = { en: 170, 'zh-TW': 60 }
const PEOPLE = 30
const NOTES = 15
const ROWS = 200

export const empty = () => ({ off: false, calls: [], rows: [], notes: [], people: [] })

export function pickLanguage(option, text) {
  if (option === 'en' || option === 'zh-TW') return option
  const han = (text.match(/\p{Script=Han}/gu) || []).length
  return han >= 4 ? 'zh-TW' : 'en'
}

export function pickVoice(hasGrudge, silence, random = Math.random) {
  if (random() * 100 < silence) return
  return pickLoud(hasGrudge, random)
}

export function pickLoud(hasGrudge, random = Math.random) {
  const choices = Object.entries(WEIGHTS).filter(([k]) => hasGrudge || k !== 'grudge')
  let n = random() * choices.reduce((s, [, w]) => s + w, 0)
  for (const [k, w] of choices) if ((n -= w) < 0) return k
  return 'tangent'
}

export function readNotes(text) {
  return text.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))
}

export function pickNote(all, recent, random = Math.random) {
  const fresh = all.filter((n) => !recent.includes(n))
  const from = fresh.length ? fresh : all
  return from[Math.floor(random() * from.length)]
}

// Lines the person never answered, a day or older. They come back only once.
export function grudges(rows, now, lang) {
  return rows
    .filter((r) => r.lang === lang && !r.taken && !r.liked && !r.used && ['tangent', 'roast'].includes(r.voice) && now - r.at >= DAY)
    .slice(-5)
}

// The last three things the person said and what was answered. Code is left out.
export function overheard(messages, prompt) {
  const rows = messages.filter((m) => m.text && m.text.trim())
  const last = rows.findLast((m) => m.role === 'user')
  if (prompt && prompt.trim() && last?.text.trim() !== prompt.trim()) rows.push({ role: 'user', text: prompt })
  const out = []
  let left = 6000
  let turns = 0
  for (const m of rows.reverse()) {
    if (m.role === 'user' && ++turns > 3) break
    const text = m.text.replace(/(?:```|~~~)[\s\S]*?(?:```|~~~|$)/g, '(code)')
    const line = ((m.role === 'user' ? 'Person: ' : 'AI: ') + text).slice(0, Math.min(1200, left))
    out.unshift(line)
    left -= line.length + 1
    if (left <= 0) break
  }
  return out.join('\n')
}

export function ask({ heard, voice, note, people, old, now }) {
  const ago = (t) => Math.max(1, Math.round((now - t) / DAY)) + 'd'
  return [
    '<front_seat>\n' + heard + '\n</front_seat>',
    note ? '<note>\n' + note + '\n</note>' : '',
    old?.length ? '<old_lines>\n' + old.map((r) => ago(r.at) + ': ' + r.text).join('\n') + '\n</old_lines>' : '',
    '<recent_guests>' + (people.join(', ') || '-') + '</recent_guests>',
    '<voice>' + voice + '</voice>',
  ].filter(Boolean).join('\n')
}

export function parse(raw, voice, lang, people) {
  const text = raw.trim().replace(/\s*\n+\s*/g, ' ')
  if (!text || /^(silence|沉默)[.。]?$/i.test(text)) throw Error('it chose to stay quiet')
  if ([...text].length > LIMIT[lang]) throw Error('the line was too long')
  const who = (lang === 'en' ? text.match(/^([^:]{2,40}?) would say: ./) : text.match(/^([^：:]{1,20}?)會說：./u))?.[1]?.trim()
  if (voice === 'ghost' && !who) throw Error('nobody showed up')
  if (who && people.some((p) => p.toLowerCase() === who.toLowerCase())) throw Error('that guest was here recently')
  return { text, who, voice: who ? 'ghost' : voice }
}

const pairs = (s) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)))

export function record(ledger, line, { note, old, now, lang }) {
  let rows = ledger.rows
  if (line.voice === 'grudge' && old?.length) {
    const said = pairs(line.text)
    const score = (r) => [...pairs(r.text)].filter((p) => said.has(p)).length
    const hit = old.reduce((a, b) => (score(b) > score(a) ? b : a))
    rows = rows.map((r) => (r.at === hit.at ? { ...r, used: true } : r))
  }
  return {
    ...ledger,
    rows: [...rows, { at: now, text: line.text, voice: line.voice, lang }].slice(-ROWS),
    notes: note ? [...ledger.notes, note].slice(-NOTES) : ledger.notes,
    people: line.who ? [...ledger.people, line.who].slice(-PEOPLE) : ledger.people,
  }
}

// One call is claimed before the model is asked, so two sessions cannot both spend it.
export function claim(ledger, now, { gap, limit, forced }) {
  const calls = ledger.calls.filter((t) => now - t < DAY)
  if (!forced && ledger.off) return { why: 'off' }
  if (calls.length >= limit) return { why: 'limit' }
  if (!forced && calls.length && now - calls.at(-1) < gap) return { why: 'gap' }
  return { ledger: { ...ledger, calls: [...calls, now] } }
}
