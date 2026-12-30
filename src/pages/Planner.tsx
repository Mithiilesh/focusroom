import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  Priority,
  ScheduleBlock,
  StudyTask,
  Subject,
} from '../types';

interface PlannerProps {
  subjects: Subject[];
  tasks: StudyTask[];
  schedule: ScheduleBlock[];
  settings: AppSettings;
  onAddSubject: (name: string, color?: string, weeklyTargetMinutes?: number) => void;
  onDeleteSubject: (id: string) => void;
  onAddTask: (input: {
    title: string;
    subjectId: string | null;
    priority: Priority;
    deadline: string;
    estimatedMinutes: number;
  }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddScheduleBlock: (block: Omit<ScheduleBlock, 'id'>) => void;
  onDeleteScheduleBlock: (id: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const COLORS = ['#6366f1', '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const QUICK_SUBJECTS = ['DSA', 'Mathematics', 'Python', 'Operating Systems', 'DBMS', 'Physics'];

export const Planner: React.FC<PlannerProps> = ({
  subjects,
  tasks,
  schedule,
  settings,
  onAddSubject,
  onDeleteSubject,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddScheduleBlock,
  onDeleteScheduleBlock,
  onUpdateSettings,
}) => {
  const [subName, setSubName] = useState('');
  const [subColor, setSubColor] = useState(COLORS[0]);
  const [subTarget, setSubTarget] = useState(300);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('medium');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskEstimate, setTaskEstimate] = useState(45);
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [schedDay, setSchedDay] = useState(1);
  const [schedStart, setSchedStart] = useState('18:00');
  const [schedEnd, setSchedEnd] = useState('19:30');
  const [schedSubject, setSchedSubject] = useState('');
  const [schedLabel, setSchedLabel] = useState('');

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'pending') return !t.completed;
    if (taskFilter === 'completed') return t.completed;
    return true;
  });

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    onAddSubject(subName.trim(), subColor, subTarget);
    setSubName('');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      title: taskTitle.trim(),
      subjectId: taskSubject || null,
      priority: taskPriority,
      deadline: taskDeadline,
      estimatedMinutes: taskEstimate,
    });
    setTaskTitle('');
  };

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedLabel.trim() && !schedSubject) return;
    onAddScheduleBlock({
      dayOfWeek: schedDay,
      startTime: schedStart,
      endTime: schedEnd,
      subjectId: schedSubject || null,
      label: schedLabel.trim() || subjectMap.get(schedSubject)?.name || 'Study Block',
    });
    setSchedLabel('');
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">Study Planner</h1>
          <p className="mt-0.5 text-sm text-secondary">
            Organize subjects, prioritized tasks, daily study goals, and your weekly schedule.
          </p>
        </div>

        {/* Daily Goal control */}
        <div className="surface-card flex items-center gap-3 rounded-2xl px-4 py-2.5">
          <Target className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-medium text-secondary">Daily Goal</span>
          <input
            type="number"
            min={15}
            max={720}
            step={15}
            value={settings.dailyGoalMinutes}
            onChange={(e) =>
              onUpdateSettings({
                dailyGoalMinutes: Math.max(15, Math.min(720, Number(e.target.value) || 60)),
              })
            }
            className="w-16 rounded-lg border border-subtle bg-[var(--bg-surface-elevated)] px-2 py-1 text-center font-mono text-xs font-semibold text-primary focus:border-indigo-500 focus:outline-none"
          />
          <span className="text-xs text-muted">min/day</span>
        </div>
      </div>

      {/* Subjects & Tasks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Subjects column */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-primary">Subjects</h2>
          </div>

          <form onSubmit={handleAddSubject} className="space-y-3">
            <input
              type="text"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="e.g., Data Structures & Algorithms"
              className="w-full rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSubColor(c)}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                    className={`h-5 w-5 rounded-full transition ${
                      subColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[var(--bg-surface)] scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-muted">
                <span>Weekly min:</span>
                <input
                  type="number"
                  min={30}
                  max={3000}
                  step={30}
                  value={subTarget}
                  onChange={(e) => setSubTarget(Number(e.target.value) || 300)}
                  className="w-16 rounded-lg border border-subtle bg-[var(--bg-surface-elevated)] px-2 py-1 font-mono text-[11px] text-primary"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={!subName.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Subject
            </button>
          </form>

          {/* Quick-add college subject chips */}
          {subjects.length === 0 && (
            <div className="mt-4">
              <span className="text-[11px] text-muted">Quick add:</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {QUICK_SUBJECTS.map((name, idx) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onAddSubject(name, COLORS[idx % COLORS.length], 300)}
                    className="rounded-lg border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-secondary hover:border-indigo-500/40 hover:text-primary"
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between rounded-xl surface-elevated px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: sub.color }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-primary">{sub.name}</div>
                    <div className="text-[10px] text-muted font-mono">
                      Target {sub.weeklyTargetMinutes}m / week
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSubject(sub.id)}
                  aria-label={`Delete ${sub.name}`}
                  className="rounded-lg p-1.5 text-muted hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Tasks column */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-primary">Study Tasks</h2>
            <div className="inline-flex rounded-lg border border-subtle bg-slate-500/8 p-0.5 text-[11px]">
              {(['all', 'pending', 'completed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTaskFilter(f)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                    taskFilter === f
                      ? 'bg-[var(--bg-surface)] text-primary shadow-xs'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddTask} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 mb-4">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a study task (e.g., Solve 5 graph problems)"
              className="sm:col-span-12 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={taskSubject}
              onChange={(e) => setTaskSubject(e.target.value)}
              className="sm:col-span-4 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            >
              <option value="">General</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as Priority)}
              className="sm:col-span-3 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <input
              type="date"
              value={taskDeadline}
              onChange={(e) => setTaskDeadline(e.target.value)}
              className="sm:col-span-3 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={5}
              max={360}
              value={taskEstimate}
              onChange={(e) => setTaskEstimate(Number(e.target.value) || 30)}
              title="Estimated minutes"
              className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs font-mono text-primary focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!taskTitle.trim()}
              className="sm:col-span-12 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 py-2 text-xs font-semibold text-indigo-500 dark:text-indigo-300 transition hover:bg-indigo-500/25 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {filteredTasks.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted">
                No tasks in this view yet. Create your first task above!
              </p>
            ) : (
              filteredTasks.map((task) => {
                const sub = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                return (
                  <div
                    key={task.id}
                    className={`flex items-center gap-3 rounded-xl surface-elevated px-3.5 py-2.5 transition ${
                      task.completed ? 'opacity-65' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={task.completed ? 'Mark pending' : 'Mark complete'}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        task.completed
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-strong hover:border-indigo-500'
                      }`}
                    >
                      {task.completed && <Check className="h-3 w-3" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-xs font-medium ${
                          task.completed ? 'line-through text-muted' : 'text-primary'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                        {sub && (
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: sub.color }}
                            />
                            {sub.name}
                          </span>
                        )}
                        <span className="font-mono">{task.estimatedMinutes}m</span>
                        {task.deadline && <span>Due {task.deadline}</span>}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        task.priority === 'high'
                          ? 'bg-rose-500/15 text-rose-400'
                          : task.priority === 'medium'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {task.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label="Delete task"
                      className="rounded-lg p-1 text-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Weekly Study Schedule */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-semibold text-primary">Weekly Study Schedule</h2>
        </div>

        <form onSubmit={handleAddSchedule} className="grid grid-cols-2 gap-2.5 sm:grid-cols-12 mb-5">
          <select
            value={schedDay}
            onChange={(e) => setSchedDay(Number(e.target.value))}
            className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary"
          >
            {DAYS.map((d, idx) => (
              <option key={d} value={idx}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={schedStart}
            onChange={(e) => setSchedStart(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs font-mono text-primary"
          />
          <input
            type="time"
            value={schedEnd}
            onChange={(e) => setSchedEnd(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs font-mono text-primary"
          />
          <select
            value={schedSubject}
            onChange={(e) => setSchedSubject(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary"
          >
            <option value="">General</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={schedLabel}
            onChange={(e) => setSchedLabel(e.target.value)}
            placeholder="Label (optional)"
            className="sm:col-span-2 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-2.5 py-2 text-xs text-primary placeholder:text-muted"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Slot
          </button>
        </form>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {DAYS.map((dayName, dayIdx) => {
            const blocks = schedule
              .filter((b) => b.dayOfWeek === dayIdx)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <div key={dayName} className="rounded-xl surface-elevated p-3 min-h-[120px]">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                  {dayName}
                </div>
                <div className="space-y-2">
                  {blocks.length === 0 ? (
                    <span className="text-[10px] text-muted/70">Open</span>
                  ) : (
                    blocks.map((b) => {
                      const sub = b.subjectId ? subjectMap.get(b.subjectId) : undefined;
                      return (
                        <div
                          key={b.id}
                          style={{ borderLeftColor: sub?.color ?? '#6366f1' }}
                          className="group relative rounded-lg border-l-2 bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="font-mono text-[10px] text-muted">
                            {b.startTime}–{b.endTime}
                          </div>
                          <div className="truncate font-semibold text-primary">{b.label}</div>
                          <button
                            type="button"
                            onClick={() => onDeleteScheduleBlock(b.id)}
                            aria-label="Remove schedule block"
                            className="absolute right-1 top-1 hidden rounded p-0.5 text-muted hover:text-rose-400 group-hover:block"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
