import React from 'react';
import { BookOpen, CloudRain, Volume2, VolumeX, Wind } from 'lucide-react';
import type { AmbientTrack } from '../types';
import { audioEngine } from '../lib/audio';

interface AmbientPlayerProps {
  track: AmbientTrack;
  volume: number;
  onChangeTrack: (track: AmbientTrack) => void;
  onChangeVolume: (volume: number) => void;
  compact?: boolean;
}

const TRACKS: { id: AmbientTrack; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'rain', label: 'Rain', icon: CloudRain },
  { id: 'white_noise', label: 'White Noise', icon: Wind },
  { id: 'library', label: 'Library', icon: BookOpen },
];

export const AmbientPlayer: React.FC<AmbientPlayerProps> = ({
  track,
  volume,
  onChangeTrack,
  onChangeVolume,
  compact = false,
}) => {
  const handleSelect = (next: AmbientTrack) => {
    const resolved: AmbientTrack = track === next ? 'off' : next;
    onChangeTrack(resolved);
    audioEngine.setAmbient(resolved, volume);
  };

  const handleVolume = (val: number) => {
    onChangeVolume(val);
    audioEngine.setVolume(val);
  };

  return (
    <div className={compact ? 'flex items-center gap-2 flex-wrap' : 'surface-card rounded-2xl p-4'}>
      {!compact && (
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-primary">Ambient Focus Audio</h3>
          </div>
          {track !== 'off' && (
            <button
              type="button"
              onClick={() => handleSelect(track)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-muted hover:text-primary"
            >
              <VolumeX className="h-3 w-3" />
              Mute
            </button>
          )}
        </div>
      )}

      <div className={`grid ${compact ? 'grid-flow-col gap-1.5' : 'grid-cols-3 gap-2'}`}>
        {TRACKS.map(({ id, label, icon: Icon }) => {
          const active = track === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                active
                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-500 dark:text-indigo-300'
                  : 'border-subtle bg-[var(--bg-surface-elevated)] text-secondary hover:text-primary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {!compact && (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[11px] font-medium text-muted w-12">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => handleVolume(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-500/20 accent-indigo-500"
            aria-label="Ambient sound volume"
          />
          <span className="w-9 text-right font-mono text-[11px] text-secondary">
            {Math.round(volume * 100)}%
          </span>
        </div>
      )}
    </div>
  );
};
