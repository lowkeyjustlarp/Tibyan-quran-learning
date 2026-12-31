"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserData } from "@/lib/data/UserDataProvider";
import { isStepDone, learningPaths, levelLabel, pathProgress, type LearningPath, type PathStep } from "@/lib/paths";
import { computeStats, goalMetricText, goalValue, GOAL_METRICS } from "@/lib/stats";
import { useMessages } from "@/lib/useMessages";
import { pathsMessages } from "@/messages/paths";
import { uid, type CustomPath, type CustomPathStep, type Goal, type GoalMetric, type PathProgress } from "@/lib/data/types";
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, LinkButton, Notice, PageHeader, ProgressBar, SectionTitle, Select, Textarea, cx } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Splash } from "@/components/RequireLearner";
import { useToast } from "@/components/Toast";

const APP_LINKS = [
  { href: "/quran", label: "linkQuran" },
  { href: "/memorize", label: "linkMemorize" },
  { href: "/revision", label: "linkRevision" },
  { href: "/understand", label: "linkUnderstand" },
  { href: "/vocabulary", label: "linkVocab" },
  { href: "/journal?new=1", label: "linkJournal" },
  { href: "/tutor", label: "linkTutor" },
] as const;

export default function PathsPage() {
  const t = useMessages(pathsMessages);
  return (
    <Suspense fallback={<Splash label={t("loading")} />}>
      <PathsInner />
    </Suspense>
  );
}

/** Custom paths share the built-in shape so progress logic can be reused. */
const asLearningPath = (c: CustomPath): LearningPath => ({
  id: `custom:${c.id}`,
  title: c.title,
  summary: c.description,
  level: "All levels",
  steps: c.steps.map((s) => ({ id: s.id, title: s.title, description: "", minutes: s.minutes, href: s.href })),
});

function PathsInner() {
  const params = useSearchParams();
  const selected = params.get("path");
  const { data } = useUserData();
  const t = useMessages(pathsMessages);
  const all = [...learningPaths(t.lang), ...data.customPaths.map(asLearningPath)];
  const current = selected ? all.find((p) => p.id === selected) : null;
  if (selected && !current)
    return (
      <EmptyState title={t("notFoundTitle")} action={<LinkButton href="/paths" variant="secondary">{t("allPaths")}</LinkButton>}>
        {t("notFoundBody")}
      </EmptyState>
    );
  return current ? <PathDetail path={current} /> : <PathsOverview />;
}

function useProgress() {
  const { data, put } = useUserData();
  const get = (id: string) => data.pathProgress.find((p) => p.id === id);
  const save = (id: string, patch: Partial<PathProgress>) => {
    const now = new Date().toISOString();
    const prev = get(id) ?? { id, completedSteps: [], startedAt: now, lastStepId: null, updatedAt: now };
    return put("pathProgress", { ...prev, ...patch, updatedAt: now });
  };
  return { get, save };
}

function PathsOverview() {
  const { data } = useUserData();
  const { get, save } = useProgress();
  const router = useRouter();
  const t = useMessages(pathsMessages);
  const [editing, setEditing] = useState<CustomPath | "new" | null>(null);

  const go = async (p: LearningPath, step: PathStep | null) => {
    if (!step) return router.push(`/paths?path=${encodeURIComponent(p.id)}`);
    await save(p.id, { lastStepId: step.id }).catch(() => {});
    router.push(step.href);
  };

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="secondary" onClick={() => setEditing("new")}>
            <Icon.Plus className="h-4 w-4" /> {t("createPath")}
          </Button>
        }
      />
      <ul className="grid gap-5 md:grid-cols-2">
        {learningPaths(t.lang).map((p) => (
          <PathCard key={p.id} path={p} progress={get(p.id)} onGo={go} />
        ))}
      </ul>

      <div className="mt-12">
        <SectionTitle eyebrow={t("customEyebrow")} title={t("customTitle")} />
        {data.customPaths.length === 0 ? (
          <EmptyState title={t("customEmptyTitle")} action={<Button onClick={() => setEditing("new")}>{t("createPath")}</Button>}>
            {t("customEmptyBody")}
          </EmptyState>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {data.customPaths.map((c) => (
              <PathCard key={c.id} path={asLearningPath(c)} progress={get(`custom:${c.id}`)} onGo={go} onEdit={() => setEditing(c)} />
            ))}
          </ul>
        )}
      </div>

      <GoalsSection />
      {editing && <CustomPathDialog initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PathCard({ path, progress, onGo, onEdit }: { path: LearningPath; progress: PathProgress | undefined; onGo: (p: LearningPath, s: PathStep | null) => void; onEdit?: () => void }) {
  const { data } = useUserData();
  const t = useMessages(pathsMessages);
  const r = pathProgress(path, progress, data);
  const started = r.done > 0 || Boolean(progress);
  const complete = r.total > 0 && r.done === r.total;
  return (
    <Card as="li" className="flex flex-col">
      <div className="mb-2 flex items-start justify-between gap-3">
        <Badge tone={complete ? "green" : "gold"}>{complete ? t("completed") : levelLabel(path.level, t.lang)}</Badge>
        <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
          <Icon.Clock className="h-3.5 w-3.5" /> {t("minTotal", { n: r.minutesTotal })}
        </span>
      </div>
      <h3 className="font-display text-xl text-ink">
        <Link href={`/paths?path=${encodeURIComponent(path.id)}`} className="hover:text-accent">
          {path.title}
        </Link>
      </h3>
      {path.summary && <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{path.summary}</p>}
      <div className="mt-auto pt-5">
        <div className="mb-1.5 flex justify-between text-xs text-ink-soft">
          <span>{t("stepsOf", { done: r.done, total: r.total })}</span>
          {!complete && r.minutesLeft > 0 && <span>{t("minLeft", { n: r.minutesLeft })}</span>}
        </div>
        <ProgressBar value={r.done} max={Math.max(1, r.total)} label={t("progressOf", { title: path.title })} />
        {r.next && <p className="mt-3 truncate text-xs text-ink-soft">{t("nextStep", { title: r.next.title })}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {r.total === 0 ? (
            <Button size="sm" variant="secondary" onClick={onEdit}>
              {t("addSteps")}
            </Button>
          ) : (
            <Button size="sm" onClick={() => onGo(path, r.next)}>
              {complete ? t("reviewPath") : started ? t("resume") : t("start")} <Icon.Arrow className="h-3.5 w-3.5" />
            </Button>
          )}
          <LinkButton size="sm" variant="ghost" href={`/paths?path=${encodeURIComponent(path.id)}`}>
            {t("viewSteps")}
          </LinkButton>
          {onEdit && (
            <Button size="sm" variant="ghost" onClick={onEdit}>
              {t("edit")}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function PathDetail({ path }: { path: LearningPath }) {
  const { data } = useUserData();
  const { get, save } = useProgress();
  const router = useRouter();
  const t = useMessages(pathsMessages);
  const progress = get(path.id);
  const r = pathProgress(path, progress, data);

  const toggle = (step: PathStep) => {
    const set = new Set(progress?.completedSteps ?? []);
    if (set.has(step.id)) set.delete(step.id);
    else set.add(step.id);
    save(path.id, { completedSteps: [...set] }).catch(() => {});
  };
  const open = async (step: PathStep) => {
    await save(path.id, { lastStepId: step.id }).catch(() => {});
    router.push(step.href);
  };

  return (
    <>
      <Link href="/paths" className="mb-6 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon.ChevronLeft className="h-4 w-4" /> {t("allPaths")}
      </Link>
      <PageHeader eyebrow={t("detailEyebrow", { level: levelLabel(path.level, t.lang), n: r.minutesTotal })} title={path.title} description={path.summary} actions={r.next && <Button onClick={() => open(r.next!)}>{t(r.done ? "resumeStep" : "startStep", { title: r.next.title })}</Button>} />
      <div className="mb-6 max-w-md">
        <ProgressBar value={r.done} max={Math.max(1, r.total)} label={t("pathProgress")} />
        <p className="mt-2 text-xs text-ink-soft">{t("stepsDoneNote", { done: r.done, total: r.total })}</p>
      </div>
      <ol className="space-y-3">
        {path.steps.map((s, i) => {
          const manual = progress?.completedSteps.includes(s.id) ?? false;
          const auto = s.check?.(data) ?? false;
          const done = isStepDone(s, progress, data);
          const isLast = progress?.lastStepId === s.id;
          return (
            <li key={s.id} className={cx("flex gap-4 rounded-2xl border bg-surface p-4 md:p-5", done ? "border-line" : isLast ? "border-accent/60" : "border-line")}>
              <span className={cx("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold", done ? "border-accent bg-accent text-on-primary" : "border-line-strong text-ink-soft")} aria-hidden>
                {done ? <Icon.Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={cx("font-semibold", done ? "text-ink-soft" : "text-ink")}>{s.title}</h3>
                  <span className="text-xs text-ink-soft">{t("stepMinutes", { n: s.minutes })}</span>
                  {auto && <Badge tone="green">{t("doneFromActivity")}</Badge>}
                  {isLast && !done && <Badge tone="gold">{t("leftOff")}</Badge>}
                </div>
                {s.description && <p className="mt-1 text-sm text-ink-soft">{s.description}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant={done ? "secondary" : "primary"} onClick={() => open(s)}>
                    {t("open")} <Icon.Arrow className="h-3.5 w-3.5" />
                  </Button>
                  {!auto && (
                    <Button size="sm" variant="ghost" onClick={() => toggle(s)} aria-pressed={manual}>
                      {manual ? t("undo") : t("markDone")}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function CustomPathDialog({ initial, onClose }: { initial: CustomPath | null; onClose: () => void }) {
  const { put, remove } = useUserData();
  const toast = useToast();
  const t = useMessages(pathsMessages);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [steps, setSteps] = useState<CustomPathStep[]>(initial?.steps ?? [{ id: uid(), title: "", href: "/memorize", minutes: 10 }]);
  const [error, setError] = useState<string | null>(null);

  const setStep = (i: number, patch: Partial<CustomPathStep>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const submit = async () => {
    const clean = steps.filter((s) => s.title.trim());
    if (!title.trim()) return setError(t("errTitle"));
    if (!clean.length) return setError(t("errSteps"));
    if (clean.some((s) => !s.href.startsWith("/"))) return setError(t("errLinks"));
    try {
      await put("customPaths", {
        id: initial?.id ?? uid(),
        title: title.trim().slice(0, 100),
        description: description.trim().slice(0, 400),
        steps: clean.map((s) => ({ ...s, title: s.title.trim().slice(0, 120), minutes: Math.min(240, Math.max(1, Math.round(s.minutes) || 5)) })),
        createdAt: initial?.createdAt ?? new Date().toISOString(),
      });
      toast(initial ? t("pathUpdated") : t("pathCreated"), "success");
      onClose();
    } catch {
      /* toast already shown by provider */
    }
  };

  const del = async () => {
    if (!initial) return;
    try {
      await remove("customPaths", initial.id);
      await remove("pathProgress", `custom:${initial.id}`).catch(() => {});
      toast(t("pathDeleted"), "success");
      onClose();
    } catch {}
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? t("editPath") : t("createLearningPath")}
      footer={
        <>
          {initial && (
            <Button variant="danger" className="me-auto" onClick={del}>
              {t("deletePath")}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button onClick={submit}>{t("savePath")}</Button>
        </>
      }
    >
      <div className="max-h-[60vh] space-y-4 overflow-y-auto pe-1">
        <Field label={t("fieldTitle")} htmlFor="cp-title">
          <Input id="cp-title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder={t("fieldTitlePh")} />
        </Field>
        <Field label={t("fieldDesc")} htmlFor="cp-desc">
          <Textarea id="cp-desc" rows={2} value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <fieldset className="space-y-3">
          <legend className="mb-1 text-[13px] font-semibold text-ink">{t("steps")}</legend>
          {steps.map((s, i) => (
            <div key={s.id} className="rounded-xl border border-line p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_90px]">
                <Input aria-label={t("stepTitle", { n: i + 1 })} placeholder={t("stepPh", { n: i + 1 })} value={s.title} maxLength={120} onChange={(e) => setStep(i, { title: e.target.value })} />
                <Input aria-label={t("stepMinutesLabel", { n: i + 1 })} type="number" min={1} max={240} value={s.minutes} onChange={(e) => setStep(i, { minutes: Number(e.target.value) })} />
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <Select aria-label={t("stepSection", { n: i + 1 })} value={APP_LINKS.some((l) => l.href === s.href) ? s.href : "custom"} onChange={(e) => e.target.value !== "custom" && setStep(i, { href: e.target.value })}>
                  {APP_LINKS.map((l) => (
                    <option key={l.href} value={l.href}>
                      {t(l.label)}
                    </option>
                  ))}
                  <option value="custom">{t("stepCustom")}</option>
                </Select>
                <Input aria-label={t("stepLink", { n: i + 1 })} value={s.href} onChange={(e) => setStep(i, { href: e.target.value })} placeholder="/understand?key=2:255" />
                <Button variant="ghost" size="sm" onClick={() => setSteps((x) => x.filter((_, j) => j !== i))} aria-label={t("removeStep", { n: i + 1 })} disabled={steps.length === 1}>
                  <Icon.X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          <Button size="sm" variant="secondary" onClick={() => setSteps((s) => [...s, { id: uid(), title: "", href: "/quran", minutes: 10 }])} disabled={steps.length >= 30}>
            <Icon.Plus className="h-4 w-4" /> {t("addStep")}
          </Button>
        </fieldset>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </Dialog>
  );
}

function GoalsSection() {
  const { data, put, remove } = useUserData();
  const stats = computeStats(data);
  const t = useMessages(pathsMessages);
  const metricText = (m: GoalMetric) => goalMetricText(m, t.lang);
  const [metric, setMetric] = useState<GoalMetric>("ayahsMemorized");
  const [target, setTarget] = useState(20);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    if (!Number.isFinite(target) || target < 1 || target > 100000) return setError(t("errTarget"));
    setError(null);
    const goal: Goal = { id: uid(), title: title.trim().slice(0, 80) || metricText(metric).label, metric, target: Math.round(target), createdAt: new Date().toISOString() };
    try {
      await put("goals", goal);
      setTitle("");
    } catch {}
  };

  return (
    <section className="mt-12" aria-labelledby="goals-title">
      <SectionTitle eyebrow={t("goalsEyebrow")} title={t("goalsTitle")} id="goals-title" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {data.goals.length === 0 ? (
            <EmptyState title={t("goalsEmptyTitle")}>{t("goalsEmptyBody")}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.goals.map((g) => {
                const v = goalValue(g, stats, data);
                return (
                  <Card as="li" key={g.id} className="!p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">{g.title}</p>
                        <p className="text-xs text-ink-soft">{metricText(g.metric).label}</p>
                      </div>
                      <button className="rounded-md p-1 text-ink-soft hover:bg-surface-2 hover:text-danger" onClick={() => remove("goals", g.id).catch(() => {})} aria-label={t("deleteGoal", { title: g.title })}>
                        <Icon.X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ProgressBar value={v} max={g.target} label={t("progressOf", { title: g.title })} />
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-ink">
                        {v} / {g.target} {metricText(g.metric).unit}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </ul>
          )}
        </div>
        <Card>
          <h3 className="mb-3 font-semibold text-ink">{t("addGoalTitle")}</h3>
          <div className="space-y-3">
            <Field label={t("measure")} htmlFor="goal-metric">
              <Select id="goal-metric" value={metric} onChange={(e) => setMetric(e.target.value as GoalMetric)}>
                {(Object.keys(GOAL_METRICS) as GoalMetric[]).map((m) => (
                  <option key={m} value={m}>
                    {metricText(m).label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("target", { unit: metricText(metric).unit })} htmlFor="goal-target" error={error}>
              <Input id="goal-target" type="number" min={1} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
            </Field>
            <Field label={t("goalName")} htmlFor="goal-title">
              <Input id="goal-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={t("goalNamePh")} />
            </Field>
            <Button onClick={add} className="w-full">
              {t("addGoal")}
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
