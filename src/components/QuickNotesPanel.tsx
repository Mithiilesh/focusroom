import React, { useState } from 'react';
import { StickyNote, Plus, Trash2 } from 'lucide-react';
import type { StudyNote, Subject } from '../types';

interface QuickNotesPanelProps {
  notes: StudyNote[];
  subjects: Subject[];
  activeSubjectId: string | null;
  onAddNote: (content: string, subjectId: string | null) => void;
  onDeleteNote: (id: string) => void;
}

export const QuickNotesPanel: React.FC<QuickNotesPanelProps> = ({
  notes,
  subjects,
  activeSubjectId,
  onAddNote,
  onDeleteNote,
}) => {
  const [draft, setDraft] = useState('');
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddNote(draft, activeSubjectId);
    setDraft('');
  };

  return (
    <div className="surface-card rounded-2xl p-5 flex flex-col">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-primary">Quick Study Notes</h3>
        </div>
        <span className="text-[11px] text-muted font-mono">{notes.length} saved</span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Jot down a key formula, takeaway, or question..."
          className="w-full resize-none rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-muted">
            Tagged:{' '}
            <strong className="text-secondary">
              {activeSubjectId ? subjectMap.get(activeSubjectId)?.name ?? 'General' : 'General'}
            </strong>
          </span>
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-500 dark:text-indigo-300 transition hover:bg-indigo-500/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Note
          </button>
        </div>
      </form>

      <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
        {notes.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted">
            Your study notes are saved locally in your browser.
          </p>
        ) : (
          notes.slice(0, 10).map((note) => {
            const sub = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
            return (
              <div
                key={note.id}
                className="group rounded-xl surface-elevated px-3 py-2.5 text-xs"
              >
                <p className="whitespace-pre-wrap text-primary leading-relaxed">{note.content}</p>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted">
                  <div className="flex items-center gap-2">
                    {sub && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: sub.color }}
                        />
                        {sub.name}
                      </span>
                    )}
                    <span>{new Date(note.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="Delete note"
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-muted hover:text-rose-400 transition"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
