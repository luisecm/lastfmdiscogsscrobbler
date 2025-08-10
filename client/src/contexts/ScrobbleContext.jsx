import { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const ScrobbleContext = createContext();

export const useScrobble = () => {
  const context = useContext(ScrobbleContext);
  if (!context) {
    throw new Error("useScrobble must be used within a ScrobbleProvider");
  }
  return context;
};

export const ScrobbleProvider = ({ children }) => {
  const [scrobbles, setScrobbles] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playStartTime, setPlayStartTime] = useState(null);
  const [loading, setLoading] = useState(false);

  const API_BASE = "/api";

  const startPlayback = (track) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    setPlayStartTime(Date.now());
    toast.success(`Now playing: ${track.title} by ${track.artist}`);
  };

  const stopPlayback = () => {
    if (currentTrack && playStartTime) {
      const playDuration = Math.floor((Date.now() - playStartTime) / 1000);

      // Only scrobble if track was played for more than 30 seconds
      if (playDuration >= 30) {
        scrobbleTrack(currentTrack, playStartTime);
      }
    }

    setCurrentTrack(null);
    setIsPlaying(false);
    setPlayStartTime(null);
  };

  const scrobbleTrack = async (track, timestamp) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/scrobble`, {
        track: track.title,
        artist: track.artist,
        album: track.album,
        timestamp: timestamp,
        duration: track.duration || 0,
      });

      if (response.data.success) {
        const newScrobble = {
          id: Date.now(),
          track: track.title,
          artist: track.artist,
          album: track.album,
          timestamp: timestamp,
          status: "success",
        };

        setScrobbles((prev) => [newScrobble, ...prev]);
        toast.success(`Scrobbled: ${track.title} by ${track.artist}`);
      }
    } catch (error) {
      console.error("Failed to scrobble track:", error);
      toast.error(
        "Failed to scrobble track. Please check your Last.fm configuration."
      );

      // Add failed scrobble to history
      const failedScrobble = {
        id: Date.now(),
        track: track.title,
        artist: track.artist,
        album: track.album,
        timestamp: timestamp,
        status: "failed",
        error: error.response?.data?.error || "Unknown error",
      };

      setScrobbles((prev) => [failedScrobble, ...prev]);
    } finally {
      setLoading(false);
    }
  };

  const getScrobbleHistory = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/scrobble/history`);
      setScrobbles(response.data.scrobbles);
    } catch (error) {
      console.error("Failed to fetch scrobble history:", error);
      toast.error("Failed to load scrobble history.");
    } finally {
      setLoading(false);
    }
  };

  const retryScrobble = async (scrobbleId) => {
    const scrobble = scrobbles.find((s) => s.id === scrobbleId);
    if (!scrobble) return;

    try {
      const response = await axios.post(`${API_BASE}/scrobble`, {
        track: scrobble.track,
        artist: scrobble.artist,
        album: scrobble.album,
        timestamp: scrobble.timestamp,
        duration: 0,
      });

      if (response.data.success) {
        setScrobbles((prev) =>
          prev.map((s) =>
            s.id === scrobbleId ? { ...s, status: "success" } : s
          )
        );
        toast.success(`Retried scrobble: ${scrobble.track}`);
      }
    } catch (error) {
      console.error("Failed to retry scrobble:", error);
      toast.error("Failed to retry scrobble.");
    }
  };

  const clearScrobbleHistory = () => {
    setScrobbles([]);
    toast.success("Scrobble history cleared");
  };

  useEffect(() => {
    // Load scrobble history on mount
    getScrobbleHistory();
  }, []);

  const value = {
    scrobbles,
    currentTrack,
    isPlaying,
    loading,
    startPlayback,
    stopPlayback,
    scrobbleTrack,
    getScrobbleHistory,
    retryScrobble,
    clearScrobbleHistory,
  };

  return (
    <ScrobbleContext.Provider value={value}>
      {children}
    </ScrobbleContext.Provider>
  );
};
