"use client";

import { useState, useEffect, useRef } from "react";
import { Room, RoomEvent } from "livekit-client";
import styles from "./page.module.css";

const LIVEKIT_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const roomRef = useRef<Room | null>(null);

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

      room.on(RoomEvent.TrackSubscribed, () => {
        setConnected(true);
        setConnecting(false);
      });

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setConnecting(false);
      });

      await room.connect(LIVEKIT_URL, data.token);
      await room.localParticipant.enableCameraAndMicrophone();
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
  };

  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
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

        {!connected && !connecting && (
          <button className={styles.button} onClick={connect} disabled={!LIVEKIT_URL}>
            Start Cooking
          </button>
        )}

        {connecting && <p className={styles.status}>Connecting… (allow microphone access)</p>}

        {connected && (
          <>
            <p className={styles.status + " " + styles.connected}>🟢 Connected — Start talking</p>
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