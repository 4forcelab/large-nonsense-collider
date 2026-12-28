import { expect, mock, test } from 'claude-code/testing'
import { DAY, claim, empty, grudges, overheard, parse, pickLanguage, pickLoud, pickNote, pickVoice, readNotes, record } from '../hooks/collider.js'

const NOW = 1_800_000_000_000
const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const BAND = {
  plugin: 'large-nonsense-collider',
  component: 'AbovePrompt',
  surface: 'terminal',
  viewport: { columns: 100, rows: 30 },
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 10, bodyColumns: 95, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

function world(on: any, { reply = 'Sell the second cup blind. No refunds once the straw goes in.', ledger = undefined as any, draft = '' } = {}) {
  const clock = mock.clock(on, { now: NOW })
  const saved: any = { value: ledger, version: ledger ? 1 : 0 }
  const seen: any = { asked: [], filled: [], sent: [], saved }
  on('store.get', ($: any, e: any) => (e.isVersioned ? { value: saved.value, version: saved.version } : { value: saved.value }))
  on('store.set', ($: any, e: any) => {
    saved.value = e.value
    saved.version++
    return { value: { isSet: true, version: saved.version } }
  })
  on('fs.read', ($: any, e: any) => ({ value: e.path.endsWith('.txt') ? 'Casinos have no clocks.' : 'persona' }))
  on('session.messages', () => ({ value: [{ role: 'user', text: 'Why is revenue flat?', toolUses: [] }, { role: 'assistant', text: 'Reading sales.csv', toolUses: [] }] }))
  on('model.complete', ($: any, e: any) => {
    seen.asked.push(e)
    // The die is real in these tests, so a ghost answers as a ghost.
    const name = !e.prompt.includes('<voice>ghost') ? '' : /\p{Script=Han}/u.test(reply) ? '張三丰會說：' : 'Grace Hopper would say: '
    return { value: { isAnswered: true, text: name + reply, usage } }
  })
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }))
  on('prompt.fill', ($: any, e: any) => {
    seen.filled.push(e)
    return { isFilled: true }
  })
  on('prompt.submit', ($: any, e: any) => {
    seen.sent.push(e.text)
    return { text: e.text }
  })
  return { clock, seen }
}
const loud = { silence: 0, gap_minutes: 6, daily_limit: 40, language: 'en', model: 'opus', notes_file: '' }
const typed = { text: 'Check the promo', wait: false, origin: { kind: 'composer' } } as const

test('a typed prompt goes on untouched and one line shows up above it', { options: loud }, async ($, on) => {
  const { clock, seen } = world(on)
  await $.prompt.submit(typed)
  await clock.advance(5)
  expect(seen.sent).toEqual(['Check the promo'])
  expect(seen.asked).toHaveLength(1)
  expect(seen.asked[0].effort).toBe('low')
  expect(seen.asked[0].prompt).toMatch(/Check the promo/)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /No refunds/ })).toBeDefined()
})

test('using a line keeps the draft, adds the prefix, and never sends', { options: loud }, async ($, on) => {
  const { clock, seen } = world(on, { draft: 'my draft' })
  await $.prompt.submit(typed)
  await clock.advance(5)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'use' })
  expect(seen.filled[0].mode).toBe('append')
  expect(seen.filled[0].text).toMatch(/^\nmurmur says: .*Sell the second cup blind. No refunds once the straw goes in.$/)
  expect(seen.sent).toHaveLength(1)
  expect(await ui.find({ key: 'use' })).toBeUndefined()
  expect(seen.saved.value.rows[0].taken).toBe(true)
})

test('a liked line stays on screen and lands in the log', { options: loud }, async ($, on) => {
  const { clock } = world(on)
  await $.prompt.submit(typed)
  await clock.advance(5)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'like' })
  expect(await ui.find({ type: 'Text', text: 'kept' })).toBeDefined()
  expect((await $.command.run({ command: 'nonsense', args: 'log' })).text).toMatch(/No refunds/)
})

test('a line leaves by itself after three minutes', { options: loud }, async ($, on) => {
  const { clock } = world(on)
  await $.prompt.submit(typed)
  await clock.advance(5)
  const ui = await $.ui.mount(BAND)
  await clock.advance(180001)
  expect(await ui.find({ key: 'use' })).toBeUndefined()
})

test('the buttons move below when the line needs the width', { options: loud }, async ($, on) => {
  const { clock } = world(on)
  await $.prompt.submit(typed)
  await clock.advance(5)
  const wide = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 160 } })
  expect((await wide.drawn() as any).props.flexDirection).toBe('row')
  await wide.unmount()
  const narrow = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 60 } })
  expect((await narrow.drawn() as any).props.flexDirection).toBe('column')
  await narrow.press({ key: 'like' })
  expect(await narrow.find({ type: 'Text', text: 'kept' })).toBeDefined()
})

test('/clear takes the line with it', { options: loud }, async ($, on) => {
  const { clock } = world(on)
  on('classic.SessionStart', () => ({}))
  await $.prompt.submit(typed)
  await clock.advance(5)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'use' })).toBeDefined()
  await $.classic.SessionStart({ source: 'clear' } as any)
  expect(await ui.find({ key: 'use' })).toBeUndefined()
})

test('the gap holds, notifications and commands never set it off', { options: loud }, async ($, on) => {
  const { clock, seen } = world(on)
  await $.prompt.submit({ ...typed, origin: { kind: 'task-notification' } } as any)
  await clock.advance(5)
  expect(seen.asked).toHaveLength(0)
  await $.prompt.submit(typed)
  await clock.advance(5)
  await $.prompt.submit(typed)
  await clock.advance(5)
  expect(seen.asked).toHaveLength(1)
  await clock.advance(360001)
  await $.prompt.submit(typed)
  await clock.advance(5)
  expect(seen.asked).toHaveLength(2)
})

test('off means no model calls, now ignores the dice but not the cap', { options: { ...loud, daily_limit: 1 } }, async ($, on) => {
  const { clock, seen } = world(on)
  await $.command.run({ command: 'nonsense', args: 'off' })
  await $.prompt.submit(typed)
  await clock.advance(5)
  expect(seen.asked).toHaveLength(0)
  await $.command.run({ command: 'nonsense', args: 'now' })
  expect(seen.asked).toHaveLength(1)
  expect((await $.command.run({ command: 'nonsense', args: 'now' })).text).toMatch(/Out of collisions/)
  expect(seen.asked).toHaveLength(1)
})

test('silence costs nothing', { options: { ...loud, silence: 100 } }, async ($, on) => {
  const { clock, seen } = world(on)
  await $.prompt.submit(typed)
  await clock.advance(5)
  expect(seen.asked).toHaveLength(0)
})

test('Chinese in, Chinese out', { options: { ...loud, language: 'auto' } }, async ($, on) => {
  const { clock, seen } = world(on, { reply: '第二杯封起來只開一個小窗，加 10 塊切開自己賭。' })
  await $.prompt.submit({ ...typed, text: '幫我查為什麼營收沒變' })
  await clock.advance(5)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'use' })
  expect(seen.filled[0].text).toMatch(/^murmur 說：.*第二杯/)
})

test('rules', async () => {
  expect(pickVoice(true, 100, () => 0.5)).toBeUndefined()
  expect(pickLoud(false, () => 0.99)).toBe('hype')
  expect(pickLoud(true, () => 0.99)).toBe('grudge')
  expect(readNotes('# no\n\n a \nb')).toEqual(['a', 'b'])
  expect(pickNote(['a', 'b'], ['a'], () => 0)).toBe('b')
  expect(pickLanguage('auto', 'fix the 測試')).toBe('en')
  expect(overheard([{ role: 'user', text: 'x ```secret``` y' }] as any, '')).toBe('Person: x (code) y')
  expect(() => parse('Silence.', 'roast', 'en', [])).toThrow()
  expect(() => parse('x'.repeat(200), 'roast', 'en', [])).toThrow()
  expect(() => parse('Ada Lovelace would say: loop it.', 'ghost', 'en', ['ada lovelace'])).toThrow()
  expect(parse('Ada Lovelace would say: loop it.', 'roast', 'en', []).voice).toBe('ghost')
  const row = { at: NOW - 2 * DAY, text: 'count the bins', voice: 'roast', lang: 'en' }
  expect(grudges([row, { ...row, liked: true }, { ...row, at: NOW }], NOW, 'en')).toHaveLength(1)
  const after = record({ ...empty(), rows: [row] } as any, { text: 'told you to count the bins', voice: 'grudge' } as any, { old: [row], now: NOW, lang: 'en' } as any)
  expect(after.rows[0].used).toBe(true)
  expect(claim({ ...empty(), calls: [NOW - DAY - 1] } as any, NOW, { gap: 1000, limit: 1 } as any).ledger!.calls).toEqual([NOW])
})
