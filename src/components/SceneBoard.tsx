import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import type { CluePublic, SettingKey } from '../shared/types';
import { countLockedClues, getSceneMarkers } from '../game/sceneAnchors';
import { SCENE_IMAGES } from './SceneVisual';
import { categoryIcon } from './gameIcons';
import { soundFx } from '../utils/sound';

interface SceneBoardProps {
  settingKey: SettingKey;
  title: string;
  clues: CluePublic[];
  currentRound: number;
  currentPlayerId: string;
  selectedClueId: string | null;
  onSelectClue: (clueId: string) => void;
  className?: string;
}

/**
 * The interactive crime-scene board: the scene image stays in front of the
 * players for the whole investigation. Unexamined clues pulse as "?"
 * markers; discovered clues pin to the board with a category icon and a
 * one-line caption. Locked future clues have no marker at all (only a
 * count chip), so nothing about them can leak.
 */
export function SceneBoard({
  settingKey,
  title,
  clues,
  currentRound,
  currentPlayerId,
  selectedClueId,
  onSelectClue,
  className = '',
}: SceneBoardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const info = SCENE_IMAGES[settingKey] || SCENE_IMAGES.manor;

  useEffect(() => {
    setImageFailed(false);
  }, [settingKey]);

  const markers = useMemo(
    () => getSceneMarkers(clues, settingKey, currentRound),
    [clues, settingKey, currentRound],
  );
  const clueById = useMemo(() => new Map(clues.map((c) => [c.id, c])), [clues]);
  const lockedCount = countLockedClues(clues, currentRound);

  // Track newly discovered clues so their pins drop in with an animation.
  const discoveredRef = useRef<Set<string>>(new Set());
  const [freshPins, setFreshPins] = useState<Set<string>>(new Set());
  useEffect(() => {
    const nowDiscovered = new Set(
      clues.filter((c) => c.discoveredById !== null).map((c) => c.id),
    );
    const fresh = new Set<string>();
    for (const id of nowDiscovered) {
      if (!discoveredRef.current.has(id)) fresh.add(id);
    }
    discoveredRef.current = nowDiscovered;
    if (fresh.size > 0) {
      setFreshPins(fresh);
      const timer = window.setTimeout(() => setFreshPins(new Set()), 600);
      return () => window.clearTimeout(timer);
    }
  }, [clues]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#2A303E] bg-[#14171F] ${className}`}
      role="group"
      aria-label="لوحة مسرح الجريمة التفاعلية"
    >
      <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
        {!imageFailed ? (
          <img
            src={info.src}
            alt={title || info.label}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#191D26] via-[#12151C] to-[#0C0E12] p-6 text-center">
            <Search className="mb-3 h-12 w-12 text-[#C89B3C]" aria-hidden />
            <p className="font-display text-lg text-[#F1ECE1]">{title || info.label}</p>
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0E12]/70 via-transparent to-[#0C0E12]/25"
          aria-hidden="true"
        />

        {markers.map((marker) => {
          const clue = clueById.get(marker.clueId);
          if (!clue) return null;
          const Icon = categoryIcon(marker.category);
          const undiscovered = clue.discoveredById === null;
          const detailVisible = clue.detail !== null;
          const discoveredByMe = clue.discoveredById === currentPlayerId;
          const selected = clue.id === selectedClueId;
          const caption = detailVisible ? clue.summary ?? clue.title : null;

          const ariaLabel = undiscovered
            ? `دليل لم يُفحص بعد: ${clue.title}، ${clue.locationHint}`
            : detailVisible
              ? `دليل مكتشف: ${caption}`
              : `دليل فحصه ${clue.discoveredByName ?? 'زميل'} ولم يُشارك بعد: ${clue.title}`;

          return (
            <button
              key={marker.clueId}
              type="button"
              aria-label={ariaLabel}
              aria-pressed={selected}
              onClick={() => {
                soundFx.playClick();
                onSelectClue(clue.id);
              }}
              className="group absolute z-10 flex min-h-[44px] min-w-[44px] flex-col items-center justify-center"
              style={{
                left: `${marker.anchor.x}%`,
                top: `${marker.anchor.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <span
                className={`flex items-center justify-center rounded-full border-2 font-bold transition-transform group-hover:scale-110 ${
                  freshPins.has(clue.id) ? 'scene-marker-drop' : ''
                } ${
                  undiscovered
                    ? 'scene-marker-pulse h-9 w-9 border-[#C89B3C] bg-[#0C0E12]/85 text-base text-[#FBBF24]'
                    : detailVisible
                      ? 'h-9 w-9 border-[#10B981] bg-[#0C0E12]/90 text-[#6EE7B7]'
                      : 'h-9 w-9 border-[#64748B] bg-[#0C0E12]/85 text-[#94A3B8]'
                } ${selected ? 'scale-110 ring-2 ring-[#F4EFE6] ring-offset-2 ring-offset-[#0C0E12]' : ''}`}
              >
                {undiscovered ? (
                  <span aria-hidden="true">؟</span>
                ) : (
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                )}
              </span>
              {caption && (
                <span
                  className={`pointer-events-none mt-1 max-w-[110px] rounded-md px-1.5 py-0.5 text-center text-[10px] font-semibold leading-tight ${
                    selected
                      ? 'bg-[#C89B3C] text-[#0C0E12]'
                      : 'bg-[#0C0E12]/85 text-[#E5DEC9]'
                  }`}
                  style={{
                    transform:
                      marker.anchor.x <= 20
                        ? 'translateX(22%)'
                        : marker.anchor.x >= 80
                          ? 'translateX(-22%)'
                          : undefined,
                  }}
                >
                  {caption}
                </span>
              )}
              {!undiscovered && !detailVisible && (
                <span className="pointer-events-none mt-1 flex items-center gap-0.5 rounded-md bg-[#0C0E12]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                  <Lock className="h-3 w-3" aria-hidden />
                  {discoveredByMe ? 'معك' : 'خاص'}
                </span>
              )}
            </button>
          );
        })}

        {lockedCount > 0 && (
          <span className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5 rounded-full border border-[#2F3646] bg-[#0C0E12]/85 px-2.5 py-1 text-[11px] font-semibold text-[#B8B0A0]">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            أدلة قادمة: {lockedCount}
          </span>
        )}
        <span className="absolute bottom-2 left-2 z-10 rounded-full border border-[#2F3646] bg-[#0C0E12]/85 px-2.5 py-1 text-[11px] font-semibold text-[#B8B0A0]">
          اضغط علامة لفحص الدليل
        </span>
      </div>
    </div>
  );
}
