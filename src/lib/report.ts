import type { StudySession, Subject } from '../types';
import { REASON_LABELS } from './attention';
import { formatDuration } from './analytics';

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadSessionMarkdownReport(session: StudySession, subject?: Subject) {
  const dateStr = new Date(session.startedAt).toLocaleString();
  const activeEvents = session.distractionEvents.filter((e) => !e.dismissed);

  const lines: string[] = [
    `# FocusRoom Study Session Report`,
    ``,
    `- **Date:** ${dateStr}`,
    `- **Subject:** ${subject?.name ?? 'General'}`,
    `- **Study Mode:** ${session.studyMode === 'book' ? 'Book Study Mode' : 'Digital Study Mode'}`,
    `- **Timer Mode:** ${session.timerMode.replace('_', ' ')}`,
    `- **Total Study Duration:** ${formatDuration(session.durationSec)}`,
    `- **Camera Tracked Duration:** ${formatDuration(session.trackedSec)}`,
    `- **Estimated Focused Time:** ${formatDuration(session.focusedSec)}`,
    `- **Possible Distraction Time:** ${formatDuration(session.distractedSec)}`,
    `- **Estimated Focus Score:** ${session.focusScore !== null ? `${session.focusScore}/100` : 'Insufficient data'}`,
    `- **Reminders Sent:** ${session.reminderCount}`,
    `- **Tab Switches:** ${session.tabSwitchCount}`,
    ``,
    `## Distraction Timeline (${activeEvents.length} events)`,
    ``,
  ];

  if (activeEvents.length === 0) {
    lines.push('No confirmed distraction events recorded in this session.');
  } else {
    lines.push('| Time Offset | Reason | Duration |');
    lines.push('| --- | --- | --- |');
    for (const ev of activeEvents) {
      lines.push(`| ${formatDuration(ev.offsetSec)} | ${REASON_LABELS[ev.reason]} | ${ev.durationSec}s |`);
    }
  }

  lines.push(
    ``,
    `---`,
    `*Note: FocusRoom camera metrics are browser-local estimates of attention, not definitive proof of studying. No video or images were recorded or uploaded.*`
  );

  const slug = new Date(session.startedAt).toISOString().slice(0, 10);
  triggerDownload(lines.join('\n'), `focusroom-report-${slug}.md`, 'text/markdown;charset=utf-8');
}

export function downloadAllSessionsCSV(sessions: StudySession[], subjects: Subject[]) {
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const header = [
    'Session ID',
    'Started At',
    'Subject',
    'Study Mode',
    'Timer Mode',
    'Duration (sec)',
    'Tracked (sec)',
    'Focused (sec)',
    'Distracted (sec)',
    'Focus Score',
    'Reminders',
    'Tab Switches',
    'Completed',
  ];

  const rows = sessions.map((s) => [
    s.id,
    new Date(s.startedAt).toISOString(),
    `"${(s.subjectId ? subjectMap.get(s.subjectId) ?? 'General' : 'General').replace(/"/g, '""')}"`,
    s.studyMode,
    s.timerMode,
    s.durationSec,
    s.trackedSec,
    s.focusedSec,
    s.distractedSec,
    s.focusScore !== null ? s.focusScore : 'Insufficient data',
    s.reminderCount,
    s.tabSwitchCount,
    s.completed ? 'Yes' : 'No',
  ]);

  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerDownload(csv, `focusroom-sessions-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
}

export function downloadFullBackupJSON(payload: unknown) {
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `focusroom-backup-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json;charset=utf-8'
  );
}
