"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MissionTimeline } from "@/components/dashboard/MissionTimeline";
import type { Mission } from "@/types/missions";

interface ControlledMissionTimelineProps {
  missions: Mission[] | undefined;
  loading: boolean;
  /** Notify parent when audio playback starts/stops (drives orb state). */
  onSpeakingChange?: (speaking: boolean) => void;
  /** Surface the playback analyser so the orb can read amplitude. */
  onPlaybackAnalyserChange?: (analyser: AnalyserNode | null) => void;
  /** Notify parent when user selects a mission (for the detail panel). */
  onSelect?: (missionId: string) => void;
  /** Empty-state action: focus / open the conversation bar. */
  onTryVoice?: () => void;
}

/**
 * Owns the audio playback element used by every mission card's replay
 * action. Wires the playing state + analyser back up to the orb.
 */
export function ControlledMissionTimeline({
  missions,
  loading,
  onSpeakingChange,
  onPlaybackAnalyserChange,
  onSelect,
  onTryVoice,
}: ControlledMissionTimelineProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const playedRef = useRef<Set<string>>(new Set());
  const seededRef = useRef(false);
  const [, force] = useState(0);
  // Which mission's audio is currently playing — drives the
  // brand-yellow accent on its <MissionAudioStrip>. null = nothing playing.
  const [playingMissionId, setPlayingMissionId] = useState<string | null>(null);

  // Tracks which mission requested the current play so the audio
  // element's onended/onpause handlers can clear the right id.
  const activeMissionRef = useRef<string | null>(null);

  const play = useCallback(
    (audioUrl: string, missionId?: string) => {
      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.crossOrigin = "anonymous";
        audioRef.current.onplay = () => {
          onSpeakingChange?.(true);
          if (activeMissionRef.current) {
            setPlayingMissionId(activeMissionRef.current);
          }
        };
        audioRef.current.onended = () => {
          onSpeakingChange?.(false);
          analyserRef.current = null;
          onPlaybackAnalyserChange?.(null);
          activeMissionRef.current = null;
          setPlayingMissionId(null);
          force((n) => n + 1);
        };
        audioRef.current.onpause = () => {
          onSpeakingChange?.(false);
          // Don't clear playingMissionId on pause from src change — the
          // next play() will re-set it. But do clear if user explicitly
          // pauses (handled by the next click toggling).
        };
      }
      activeMissionRef.current = missionId ?? null;
      audioRef.current.src = audioUrl;
      audioRef.current.play().catch(() => {
        /* user gesture missing — soft fail */
      });

      // Wire an analyser the first time we play
      try {
        if (!audioCtxRef.current && audioRef.current) {
          audioCtxRef.current = new AudioContext();
          const source = audioCtxRef.current.createMediaElementSource(
            audioRef.current,
          );
          const analyser = audioCtxRef.current.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          analyser.connect(audioCtxRef.current.destination);
          analyserRef.current = analyser;
          onPlaybackAnalyserChange?.(analyser);
        }
      } catch {
        // some browsers throw on second createMediaElementSource for the same el
      }
    },
    [onSpeakingChange, onPlaybackAnalyserChange],
  );

  // Auto-play newly completed missions once. On the first poll we
  // *seed* the played set with everything already finished — otherwise
  // a page refresh would replay the most recent mission.
  useEffect(() => {
    if (!missions) return;
    if (!seededRef.current) {
      for (const m of missions) {
        if (!m.inFlight && m.audioUrl) playedRef.current.add(m.id);
      }
      seededRef.current = true;
      return;
    }
    // Newest first — pick the most recently completed unplayed mission.
    const candidate = [...missions]
      .sort((a, b) => b.createdAt - a.createdAt)
      .find(
        (m) => !m.inFlight && !!m.audioUrl && !playedRef.current.has(m.id),
      );
    if (candidate?.audioUrl) {
      playedRef.current.add(candidate.id);
      play(candidate.audioUrl, candidate.id);
    }
  }, [missions, play]);

  return (
    <MissionTimeline
      missions={missions}
      loading={loading}
      playingMissionId={playingMissionId}
      onPlayAudio={play}
      onSelect={onSelect}
      onTryVoice={onTryVoice}
    />
  );
}
