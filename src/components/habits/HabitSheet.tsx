import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BrandIcon } from "@/components/brand/BrandIcon";
import { Pill } from "@/components/task/TaskSheet";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { deleteHabit } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import { todayKey, WEEK_ORDER, weekdayLabel } from "@/lib/dates";
import {
  cleanRule,
  freqOf,
  ruleFor,
  SLOTS,
  slotsOf,
  slotsSummary,
} from "@/lib/habits";
import { cadenceLabel } from "./status";
import { useData } from "@/store/data";
import type { HabitFreq, HabitSlot } from "@/store/schema";

const field =
  "h-12 w-full rounded-row bg-surface-2 px-4 text-[15px] outline-none ring-tangerine focus:ring-2";

function Label({ children, htmlFor }: { children: string; htmlFor?: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="font-mono text-[11px] tracking-wider text-muted uppercase"
    >
      {children}
    </label>
  );
}

function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <Button
        type="button"
        variant="soft"
        size="icon"
        aria-label={`fewer (${label})`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <span aria-hidden="true" className="text-xl leading-none">
          −
        </span>
      </Button>
      <output
        aria-live="polite"
        className="w-10 text-center font-display text-2xl font-extrabold tabular-nums"
      >
        {value}
      </output>
      <Button
        type="button"
        variant="soft"
        size="icon"
        aria-label={`more (${label})`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <span aria-hidden="true" className="text-xl leading-none">
          +
        </span>
      </Button>
    </div>
  );
}

/** Add a habit (`id` undefined) or edit one. Rules changed here apply from today on. */
export function HabitSheet({
  open,
  id,
  onClose,
}: {
  open: boolean;
  id?: string;
  onClose: () => void;
}) {
  const habit = useData((s) =>
    id ? s.habits.find((h) => h.id === id) : undefined,
  );
  const addHabit = useData((s) => s.addHabit);
  const renameHabit = useData((s) => s.renameHabit);
  const updateHabitRule = useData((s) => s.updateHabitRule);
  const setHabitSlots = useData((s) => s.setHabitSlots);

  const [name, setName] = useState("");
  const [target, setTarget] = useState(1);
  const [offDays, setOffDays] = useState<number[]>([]);
  const [offMin, setOffMin] = useState(0);
  const [freq, setFreq] = useState<HabitFreq>("daily");
  const [weekDays, setWeekDays] = useState<number[]>([]);
  const [monthDay, setMonthDay] = useState(1);
  // Time of day per repetition; kept longer than `target` while editing so lowering then raising it loses nothing.
  const [slotList, setSlotList] = useState<(HabitSlot | null)[]>([]);
  const [more, setMore] = useState(false);
  const [ask, setAsk] = useState<null | "rename" | "reset">(null);

  useEffect(() => {
    if (!open) return;
    const rule = habit ? ruleFor(habit, todayKey()) : undefined;
    setName(habit?.name ?? "");
    setTarget(rule?.target ?? 1);
    setOffDays(rule?.offDays ?? []);
    setOffMin(rule?.offMin ?? 0);
    const now = new Date();
    setFreq(rule ? freqOf(rule) : "daily");
    setWeekDays(rule?.weekDays ?? [now.getDay()]);
    setMonthDay(rule?.monthDay ?? now.getDate());
    const initial = habit && rule ? slotsOf(habit, rule.target) : [];
    setSlotList(initial);
    // Simple by default: the extra options open by themselves only when this habit already uses them.
    setMore(
      !!rule &&
        (!!rule.freq ||
          rule.target > 1 ||
          rule.offDays.length > 0 ||
          initial.some(Boolean)),
    );
    setAsk(null);
    // Only when the sheet opens; edits elsewhere shouldn't reset the form mid-typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);

  // Weekly and monthly are one check on their day: repeats and exceptions are daily-only.
  const daily = freq === "daily";
  const reps = daily ? target : 1;
  const slots = slotsOf({ slots: slotList }, reps);
  const setSlotAt = (i: number, x: HabitSlot | null) =>
    setSlotList((xs) => {
      const next = [...slotsOf({ slots: xs }, Math.max(xs.length, target))];
      next[i] = x;
      return next;
    });
  const setAllSlots = (x: HabitSlot | null) =>
    setSlotList(Array.from({ length: reps }, () => x));
  const allSame = slots.every((x) => x === slots[0]);

  const trimmed = name.trim();
  const rule = daily
    ? { target, offDays, offMin: Math.min(offMin, target) }
    : freq === "weekly"
      ? { target: 1, offDays: [], offMin: 0, freq, weekDays }
      : { target: 1, offDays: [], offMin: 0, freq, monthDay };
  const current = habit ? ruleFor(habit, todayKey()) : undefined;
  const comparable = (r: Omit<typeof rule, never>) =>
    JSON.stringify({ ...cleanRule(r, todayKey()), from: "" });
  const ruleChanged = !!current && comparable(current) !== comparable(rule);
  const canSave = !!trimmed && (freq !== "weekly" || weekDays.length > 0);
  const renamed = !!habit && trimmed !== habit.name;

  const save = (resetHistory = false) => {
    if (!trimmed) return;
    if (!habit) {
      addHabit(trimmed, rule, slots);
      toast(`added: ${trimmed}.`);
    } else {
      if (ruleChanged) updateHabitRule(habit.id, rule);
      setHabitSlots(habit.id, slots);
      if (renamed || resetHistory)
        renameHabit(habit.id, trimmed, { resetHistory });
      if (resetHistory) toast(copy.habitResetToast);
    }
    onClose();
  };

  const submit = () => {
    if (!canSave) return;
    if (renamed) setAsk("rename");
    else save();
  };

  const summary = [
    !daily
      ? cadenceLabel(cleanRule(rule, todayKey()))
      : target === 1
        ? "once a day"
        : `${target} times a day`,
    daily && offDays.length
      ? `${offDays.length} exception day${offDays.length > 1 ? "s" : ""}`
      : null,
    slotsSummary(slots),
  ]
    .filter(Boolean)
    .join(" · ");

  const toggleDay = (d: number) =>
    setOffDays((xs) =>
      xs.includes(d) ? xs.filter((x) => x !== d) : [...xs, d],
    );

  return (
    <>
      <Sheet
        open={open && ask === null}
        onOpenChange={(o) => !o && onClose()}
        title={habit ? "edit habit" : "new habit"}
      >
        <form
          className="grid gap-6 overflow-y-auto px-6 pt-4 pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="habit-name">name</Label>
            <input
              id="habit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="drink water, read, stretch…"
              maxLength={80}
              autoFocus
              autoComplete="off"
              className={field}
            />
          </div>

          <div className="grid gap-4">
            <button
              type="button"
              aria-expanded={more}
              aria-controls="habit-more"
              onClick={() => setMore((v) => !v)}
              className="-my-2 flex h-10 w-fit items-center gap-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-fg"
            >
              <motion.span
                animate={{ rotate: more ? 90 : 0 }}
                transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
              >
                <BrandIcon name="next" className="size-3.5" />
              </motion.span>
              more options
              {!more && (
                <span className="font-sans text-[13px] tracking-normal normal-case">
                  · {summary}
                </span>
              )}
            </button>
            <AnimatePresence initial={false}>
              {more && (
                <motion.div
                  id="habit-more"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.2, 0.8, 0.3, 1] }}
                  className="-mx-1 overflow-hidden px-1"
                >
                  <div className="grid gap-6 pt-1 pb-1">
                    <div className="grid gap-2">
                      <Label>how often</Label>
                      <div className="flex flex-wrap gap-2">
                        {(["daily", "weekly", "monthly"] as HabitFreq[]).map(
                          (f) => (
                            <Pill
                              key={f}
                              active={freq === f}
                              onClick={() => setFreq(f)}
                            >
                              {f}
                            </Pill>
                          ),
                        )}
                      </div>
                    </div>

                    {freq === "weekly" && (
                      <div className="grid gap-2">
                        <Label>on these days</Label>
                        <div className="flex flex-wrap gap-2">
                          {WEEK_ORDER.map((d) => (
                            <Pill
                              key={d}
                              active={weekDays.includes(d)}
                              onClick={() =>
                                setWeekDays((xs) =>
                                  xs.includes(d)
                                    ? xs.filter((x) => x !== d)
                                    : [...xs, d],
                                )
                              }
                            >
                              {weekdayLabel(d)}
                            </Pill>
                          ))}
                        </div>
                        {weekDays.length === 0 && (
                          <span className="text-sm text-accent">
                            Pick at least one day.
                          </span>
                        )}
                      </div>
                    )}

                    {freq === "monthly" && (
                      <div className="grid gap-2">
                        <Label>on this date</Label>
                        <div
                          className="grid w-fit grid-cols-7 gap-1.5"
                          role="radiogroup"
                          aria-label="day of the month"
                        >
                          {Array.from({ length: 31 }, (_, i) => i + 1).map(
                            (d) => (
                              <button
                                key={d}
                                type="button"
                                role="radio"
                                aria-checked={monthDay === d}
                                onClick={() => setMonthDay(d)}
                                className={cn(
                                  "grid size-9 place-items-center rounded-full font-mono text-sm transition-colors duration-100",
                                  monthDay === d
                                    ? "bg-ink text-oat dark:bg-night-text dark:text-ink"
                                    : "bg-surface-2 hover:bg-line-strong",
                                )}
                              >
                                {d}
                              </button>
                            ),
                          )}
                        </div>
                        {monthDay > 28 && (
                          <span className="text-sm text-muted">
                            In months without the {ordinal(monthDay)}, it’s on
                            the last day.
                          </span>
                        )}
                      </div>
                    )}

                    {daily && (
                      <>
                        <div className="grid gap-2">
                          <Label>times a day</Label>
                          <Stepper
                            label="times a day"
                            value={target}
                            min={1}
                            max={20}
                            onChange={(n) => {
                              setTarget(n);
                              setOffMin((m) => Math.min(m, n));
                            }}
                          />
                        </div>

                        <div className="grid gap-2">
                          <Label>exception days</Label>
                          <div className="flex flex-wrap gap-2">
                            {WEEK_ORDER.map((d) => (
                              <Pill
                                key={d}
                                active={offDays.includes(d)}
                                onClick={() => toggleDay(d)}
                              >
                                {weekdayLabel(d)}
                              </Pill>
                            ))}
                          </div>
                          {offDays.length > 0 && (
                            <div className="grid gap-2 pt-2">
                              <Label>minimum on those days</Label>
                              <div className="flex flex-wrap items-center gap-4">
                                <Stepper
                                  label="minimum on exception days"
                                  value={Math.min(offMin, target)}
                                  min={0}
                                  max={target}
                                  onChange={setOffMin}
                                />
                                <span className="text-sm text-muted">
                                  {offMin === 0
                                    ? "rest day. always counts as done."
                                    : `${offMin} of ${target} counts as done.`}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    <div className="grid gap-2">
                      <Label>time of day</Label>
                      <div className="flex flex-wrap gap-2">
                        <Pill
                          active={allSame && !slots[0]}
                          onClick={() => setAllSlots(null)}
                        >
                          anytime
                        </Pill>
                        {SLOTS.map((x) => (
                          <Pill
                            key={x}
                            active={allSame && slots[0] === x}
                            onClick={() => setAllSlots(x)}
                          >
                            {x}
                          </Pill>
                        ))}
                      </div>
                      {reps > 1 && (
                        <div className="grid gap-2 pt-1">
                          <span className="text-sm text-muted">
                            Or pick a time for each one:
                          </span>
                          <ol className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
                            {slots.map((x, i) => (
                              <li key={i} className="flex items-center gap-2">
                                <span className="w-8 shrink-0 text-sm text-muted tabular-nums">
                                  {ordinal(i + 1)}
                                </span>
                                <select
                                  aria-label={`time of day for the ${ordinal(i + 1)} one`}
                                  value={x ?? ""}
                                  onChange={(e) =>
                                    setSlotAt(
                                      i,
                                      (e.target.value ||
                                        null) as HabitSlot | null,
                                    )
                                  }
                                  className="h-10 min-w-0 flex-1 rounded-full bg-surface-2 px-3 text-sm outline-none focus:ring-2 focus:ring-tangerine"
                                >
                                  <option value="">anytime</option>
                                  {SLOTS.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      <span className="text-sm text-muted">
                        Only changes the order of today’s list. Missed times are
                        never marked.
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {habit && ruleChanged && (
            <p className="text-sm text-muted">
              New targets apply from today. Past days keep theirs.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {habit && (
              <>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    onClose();
                    deleteHabit(habit.id);
                  }}
                >
                  remove
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setAsk("reset")}
                >
                  reset history
                </Button>
              </>
            )}
            <span className="flex-1" />
            <Button type="submit" variant="primary" disabled={!canSave}>
              {habit ? "save" : "add habit"}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Renaming asks whether the history still belongs to it. */}
      <Sheet
        open={open && ask === "rename"}
        onOpenChange={(o) => !o && setAsk(null)}
        title="Keep the history?"
        description={`“${habit?.name}” becomes “${trimmed}”. Keep its past days, or start fresh from today?`}
      >
        <div className="flex flex-wrap justify-end gap-2 p-6">
          <Button variant="soft" onClick={() => setAsk(null)}>
            Back
          </Button>
          <Button variant="outline" onClick={() => setAsk("reset")}>
            Rename and reset history
          </Button>
          <Button variant="primary" onClick={() => save(false)}>
            Just rename
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={open && ask === "reset"}
        onOpenChange={(o) => !o && setAsk(null)}
        title="Reset history?"
        description={`This clears every past day of “${trimmed || habit?.name}” and starts it again from today. It cannot be undone.`}
      >
        <div className="flex justify-end gap-2 p-6">
          <Button variant="soft" onClick={() => setAsk(null)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => save(true)}>
            Reset history
          </Button>
        </div>
      </Sheet>
    </>
  );
}

const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
