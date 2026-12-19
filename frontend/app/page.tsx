"use client";

import { useState, useEffect, useRef } from "react";
import { Room, RoomEvent, Track, TrackEvent, RemoteAudioTrack, ParticipantKind } from "livekit-client";
import styles from "./page.module.css";

const LIVEKIT_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const animationRef = useRef<HTMLDivElement>(null);

  const isAgent = (kind: ParticipantKind) => kind === ParticipantKind.AGENT;

  const connect = async () => {
    if (!LIVEKIT_URL) {
      setError("Missing LIVEKIT_URL in env");
      return;
    }
    setConnecting(true);
    setError("");

    try {
      const res = await fetch("/api/token");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to get token");

      const room = new Room({ adaptiveStream: true });
      roomRef.current = room;

      // Create audio element for agent's voice
      const audioEl = new Audio();
      audioEl.autoplay = true;
      audioElementRef.current = audioEl;

      room.on(RoomEvent.Connected, () => {
        console.log("Room connected");
        setConnected(true);
        setConnecting(false);
      });

      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === Track.Kind.Audio) {
          console.log("Audio track subscribed from:", participant.identity, participant.kind);
          const agent = isAgent(participant.kind);
          if (agent) setAgentSpeaking(true);

          // Attach agent's audio to audio element so we can hear it
          if (agent) {
            const remoteTrack = track as RemoteAudioTrack;
            remoteTrack.attach(audioEl);
            console.log("Attached agent audio to element");
          }

          track.on(TrackEvent.Muted, () => agent && setAgentSpeaking(false));
          track.on(TrackEvent.Unmuted, () => agent && setAgentSpeaking(true));
          track.on(TrackEvent.Ended, () => agent && setAgentSpeaking(false));
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) {
          setAgentSpeaking(false);
          if (audioElementRef.current) {
            (track as RemoteAudioTrack).detach(audioElementRef.current);
          }
        }
      });

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setConnecting(false);
        setAgentSpeaking(false);
        setUserSpeaking(false);
        if (audioElementRef.current) {
          audioElementRef.current.pause();
          audioElementRef.current.src = "";
        }
      });

      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        console.log("Connection state:", state);
        if (state === "disconnected") {
          setConnecting(false);
        }
      });

      // Listen for local microphone activity
      room.on(RoomEvent.LocalTrackPublished, (publication) => {
        if (publication.kind === Track.Kind.Audio) {
          publication.track?.on(TrackEvent.Muted, () => setUserSpeaking(false));
          publication.track?.on(TrackEvent.Unmuted, () => setUserSpeaking(true));
        }
      });

      await room.connect(LIVEKIT_URL, data.token);
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch (e) {
      setConnecting(false);
      setError(e instanceof Error ? e.message : "Connection failed");
    }
  };

  const disconnect = async () => {
    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
    }
    setConnected(false);
    setAgentSpeaking(false);
    setUserSpeaking(false);
  };

  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
      if (audioElementRef.current) {
        audioElementRef.current.pause();
      }
    };
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>🍳 Cooking Voice Agent</h1>
        <p className={styles.subtitle}>
          Hands-free recipe guidance. Talk, cook, eat.
        </p>

        <div className={styles.orbContainer} ref={animationRef}>
          <div className={
            styles.orb + " " +
            (agentSpeaking ? styles.speaking : "") + " " +
            (userSpeaking ? styles.listening : "") +
            (connecting ? styles.connecting : "")
          }>
            <div className={styles.orbCore} />
            <div className={styles.orbRing} />
            <div className={styles.orbRing} style={{ animationDelay: "0.2s" }} />
            <div className={styles.orbRing} style={{ animationDelay: "0.4s" }} />
          </div>
          <p className={styles.orbLabel}>
            {connecting ? "Connecting…" : agentSpeaking ? "Cooking agent speaking…" : userSpeaking ? "Listening…" : connected ? "Ready — Start talking" : "Tap to start"}
          </p>
        </div>

        {!connected && !connecting && (
          <button className={styles.button} onClick={connect} disabled={!LIVEKIT_URL}>
            Start Cooking
          </button>
        )}

        {connected && (
          <>
            <ul className={styles.recipes}>
              <li>Chicken Tikka Masala</li>
              <li>Chicken Stir-Fry</li>
              <li>Spaghetti Carbonara</li>
              <li>Dal Tadka</li>
              <li>Vegetable Fried Rice</li>
            </ul>
            <p className={styles.hint}>
              Say: "I want to make chicken tikka masala"
            </p>
            <button className={styles.button + " " + styles.secondary} onClick={disconnect}>
              End Session
            </button>
          </>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.footer}>
          <p>Powered by LiveKit + OpenRouter + Deepgram</p>
        </div>
      </div>
    </div>
  );
}