"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Browser-side mic capture using MediaRecorder.
 *
 * Returns:
 *   • `recording` — boolean for orb/UI feedback
 *   • `start()` — begins capture
 *   • `stop()` — resolves with the recorded Blob
 *   • `analyser` — live frequency data ref (for the orb)
 *   • `mediaStream` — the live MediaStream (for ElevenLabs BarVisualizer);
 *     state-tracked so consumers re-render when capture starts/stops
 */
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const start = useCallback(async (): Promise<void> => {
    if (recorderRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    setMediaStream(stream);
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.start(100);
    recorderRef.current = recorder;

    // wire up an analyser for the waveform visualizer
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    analyserRef.current = analyser;

    setRecording(true);
  }, []);

  const stop = useCallback(async (): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    if (!recorder) return null;

    return new Promise<Blob | null>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        chunksRef.current = [];

        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setMediaStream(null);
        audioCtxRef.current?.close();
        audioCtxRef.current = null;
        analyserRef.current = null;
        recorderRef.current = null;

        setRecording(false);
        resolve(blob);
      };
      recorder.stop();
    });
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close();
    };
  }, []);

  return { recording, start, stop, analyser: analyserRef, mediaStream };
}
