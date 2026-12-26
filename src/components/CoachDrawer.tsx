"use client";

import { useEffect, useState } from "react";
import { Dumbbell, Flame, Plus, Trash2 } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useKaldor } from "@/lib/kaldor-store";
import type { MemberProgram, TrainingSetItem } from "@/types/kaldor";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function CoachDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, deductPtCredit, saveProgram } = useKaldor();

  const [coachMemberId, setCoachMemberId] = useState(state.members[0]?.id ?? "mem-1");
  const [notice, setNotice] = useState<string | null>(null);
  const [draftProgram, setDraftProgram] = useState<MemberProgram>(() => {
    return (
      state.programs.find((p) => p.memberId === (state.members[0]?.id ?? "mem-1")) ??
      state.programs[0]
    );
  });

  useEffect(() => {
    const found = state.programs.find((p) => p.memberId === coachMemberId);
    if (found) {
      setDraftProgram({
        ...found,
        exercises: found.exercises.map((e) => ({ ...e })),
        diet: found.diet.map((d) => ({ ...d })),
        macros: { ...found.macros },
        weeklySplit: { ...found.weeklySplit },
      });
    }
  }, [coachMemberId, state.programs]);

  const coachMember = state.members.find((m) => m.id === coachMemberId) ?? state.members[0];
  const draftKcal =
    draftProgram.macros.protein * 4 +
    draftProgram.macros.carbs * 4 +
    draftProgram.macros.fats * 9;

  const updateExerciseField = (id: string, field: keyof TrainingSetItem, value: string | number) => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex)),
    }));
  };

  const addExercise = () => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        { id: `ex-${Date.now()}`, name: "New Exercise", prescription: "3 × 10", restSec: 90, done: false },
      ],
    }));
  };

  const removeExercise = (id: string) => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => ex.id !== id),
    }));
  };

  const handleSaveProgram = () => {
    saveProgram(draftProgram);
    setNotice(`Synced workout, macros & weekly split to ${coachMember.name}'s Member Pass.`);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Coach Studio"
      subtitle="Dedicated programming view"
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-col gap-5">
        {notice ? (
          <div
            data-testid="coach-notice"
            className="rounded-xl border border-[var(--ok)]/25 bg-[var(--ok)]/8 px-4 py-2.5 text-xs text-[var(--ok)]"
          >
            {notice}
          </div>
        ) : null}

        {/* Client Selector */}
        <div className="flex flex-wrap gap-2">
          {state.members.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`coach-client-${m.code}`}
              onClick={() => {
                setCoachMemberId(m.id);
                setNotice(null);
              }}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                m.id === coachMember.id
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                  : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <span>{m.name}</span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] opacity-80">
                <Flame className="size-3" /> {m.complianceStreak}d
              </span>
            </button>
          ))}
        </div>

        {/* Client Summary & 1-Click -1 PT */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 p-4">
          <div>
            <p className="font-display text-2xl font-medium text-[var(--ink)]">{coachMember.name}</p>
            <p className="tabular-nums-mono text-xs text-[var(--ink-muted)]">
              {coachMember.code} · {coachMember.planName} · {coachMember.complianceStreak}d streak
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                PT Credits
              </p>
              <p data-testid="coach-pt-count" className="tabular-nums-mono text-xl font-semibold text-[var(--ink)]">
                {coachMember.ptCreditsRemaining}
              </p>
            </div>
            <button
              type="button"
              data-testid="coach-deduct-pt"
              disabled={coachMember.ptCreditsRemaining <= 0}
              onClick={() => {
                deductPtCredit(coachMember.id);
                setNotice(`Deducted 1 PT credit for ${coachMember.name}.`);
              }}
              className="cursor-pointer rounded-full bg-[var(--ink)] px-3.5 py-2 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)] disabled:opacity-40"
            >
              -1 PT
            </button>
          </div>
        </div>

        {/* Exercises */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <Dumbbell className="size-3.5 text-[var(--accent)]" /> Today&apos;s Exercises
            </p>
            <button
              type="button"
              onClick={addExercise}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium"
            >
              <Plus className="size-3" /> Add Exercise
            </button>
          </div>

          <input
            value={draftProgram.title}
            onChange={(e) => setDraftProgram((p) => ({ ...p, title: e.target.value }))}
            placeholder="Session title..."
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-medium outline-none focus:border-[var(--accent)]"
          />

          <div className="flex flex-col gap-2.5">
            {draftProgram.exercises.map((ex) => (
              <div
                key={ex.id}
                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:gap-1.5 sm:border-0 sm:bg-transparent sm:p-0"
              >
                <input
                  value={ex.name}
                  onChange={(e) => updateExerciseField(ex.id, "name", e.target.value)}
                  placeholder="Movement"
                  className="col-span-12 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-xs sm:col-span-5 sm:bg-[var(--surface)] sm:py-1.5"
                />
                <input
                  value={ex.prescription}
                  onChange={(e) => updateExerciseField(ex.id, "prescription", e.target.value)}
                  placeholder="Sets × reps"
                  className="col-span-7 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-xs sm:col-span-4 sm:bg-[var(--surface)] sm:py-1.5"
                />
                <input
                  type="number"
                  min={15}
                  value={ex.restSec}
                  onChange={(e) => updateExerciseField(ex.id, "restSec", Number(e.target.value) || 60)}
                  aria-label="Rest seconds"
                  className="tabular-nums-mono col-span-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2 text-xs sm:col-span-2 sm:bg-[var(--surface)] sm:py-1.5"
                />
                <button
                  type="button"
                  aria-label="Remove exercise"
                  onClick={() => removeExercise(ex.id)}
                  className="col-span-2 flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-[var(--alert)] sm:col-span-1"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Macros */}
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Daily Macros (g)
            </span>
            <span className="tabular-nums-mono font-semibold text-[var(--ink)]">
              {draftKcal.toLocaleString("en-IN")} kcal
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {(["protein", "carbs", "fats"] as const).map((macro) => (
              <label key={macro} className="flex flex-col gap-1 text-[11px] capitalize text-[var(--ink-muted)]">
                {macro}
                <input
                  type="number"
                  min={0}
                  value={draftProgram.macros[macro]}
                  onChange={(e) =>
                    setDraftProgram((p) => ({
                      ...p,
                      macros: { ...p.macros, [macro]: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Mon–Sun Split */}
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Mon–Sun Split
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WEEK_DAYS.map((day) => (
              <label key={day} className="flex flex-col gap-1 font-mono text-[10px] uppercase text-[var(--brass)]">
                {day}
                <input
                  value={draftProgram.weeklySplit[day] ?? ""}
                  onChange={(e) =>
                    setDraftProgram((p) => ({
                      ...p,
                      weeklySplit: { ...p.weeklySplit, [day]: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 font-sans text-xs normal-case text-[var(--ink)]"
                />
              </label>
            ))}
          </div>
        </div>

        <button
          type="button"
          data-testid="coach-save-program"
          onClick={handleSaveProgram}
          className="cursor-pointer rounded-full bg-[var(--ink)] py-3 text-xs font-semibold text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
        >
          Save &amp; Sync to Member Pass
        </button>
      </div>
    </Drawer>
  );
}
