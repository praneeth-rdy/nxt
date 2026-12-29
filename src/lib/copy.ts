// All user-facing voice lives here so it stays on-brand:
// short, warm, lowercase brand lines, max one slang word per screen, never guilt.

export const copy = {
  brandLine: 'just the next thing.',
  campaign: 'one thing. then the next.',

  greeting(now: Date = new Date()): string {
    const h = now.getHours()
    if (h < 5) return 'late one, huh.'
    if (h < 12) return 'morning.'
    if (h < 17) return 'afternoon.'
    if (h < 22) return 'evening.'
    return 'winding down.'
  },

  doneToast: (nextTitle?: string) => (nextTitle ? `done. next up: ${nextTitle}.` : 'done. that was the last one.'),
  laterToast: {
    tonight: 'moved to tonight. no stress.',
    tomorrow: 'moved to tomorrow. no stress.',
    weekend: 'moved to the weekend.',
    nextweek: 'moved to next week.',
    someday: 'parked for someday.',
  },
  deletedToast: 'task deleted.',
  backToast: 'back on today.',

  emptyNext: { title: 'all cleared.', body: 'touch grass. or add the next thing.' },
  emptyToday: { title: 'nothing on today.', body: 'add one thing. that’s it.' },
  emptyLater: { title: 'nothing parked.', body: 'swipe left on anything to save it for later.' },
  emptyList: { title: 'fresh list.', body: 'add the first thing.' },
  emptyDone: { title: 'no streak yet.', body: 'finish one thing today to start one.' },

  emptyHabits: { title: 'no habits yet.', body: 'add one small thing you want to do every day.' },
  habitsKicker: 'small things, every day.',
  habitDeletedToast: 'habit removed.',
  habitDismissedToast: (name: string) => `${name}: let go for today.`,
  habitResetToast: 'history cleared. fresh start from today.',
  habitsNoneToday: 'nothing due today. the rest is coming up below.',
  habitAllDone: 'all habits done today. W.',

  streakLine: (n: number) => (n === 0 ? 'start a streak today.' : n === 1 ? '1 day. it starts here.' : `${n} days straight.`),

  quickAddPlaceholder: 'what’s next? try “gym tmrw 7am #health !”',
} as const
