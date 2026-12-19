"use client";

import { useState, useEffect } from "react";
import styles from "./page.module.css";

const LIVEKIT_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";
const LIVEKIT_TOKEN = process.env.NEXT_PUBLIC_LIVEKIT_TOKEN || "";

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  const connect = async () => {
    if (!LIVEKIT_URL || !LIVEKIT_TOKEN) {
      setError("Missing LIVEKIT_URL or LIVEKIT_TOKEN in env");
      return;
    }
    setConnecting(true);
    setError("");

    setConnecting(false);
    setConnected(true);
  };

  const disconnect = async () => {
    setConnected(false);
  };

  useEffect(() => {
    return () => {
      // cleanup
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
          <button className={styles.button} onClick={connect} disabled={!LIVEKIT_URL || !LIVEKIT_TOKEN}>
            Start Cooking
          </button>
        )}

        {connecting && <p className={styles.status}>Connecting…</p>}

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