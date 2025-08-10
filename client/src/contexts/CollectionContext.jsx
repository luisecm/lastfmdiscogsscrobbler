import { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const CollectionContext = createContext();

export const useCollection = () => {
  const context = useContext(CollectionContext);
  if (!context) {
    throw new Error("useCollection must be used within a CollectionProvider");
  }
  return context;
};

export const CollectionProvider = ({ children }) => {
  const [collection, setCollection] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncProgress, setSyncProgress] = useState(null);
  const [stats, setStats] = useState({
    totalAlbums: 0,
    totalTracks: 0,
    genres: {},
    artists: {},
    years: {},
  });

  const API_BASE = "/api";

  const syncCollection = async () => {
    setLoading(true);
    setSyncProgress({
      type: "starting",
      message: "Starting collection sync...",
    });

    try {
      const response = await axios.post(`${API_BASE}/discogs/sync`, {
        username: "luisecm85", // TODO: Get this from environment or user settings
      });

      if (response.data.status === "processing") {
        toast.info(
          "Collection sync started! This may take 2-3 minutes for large collections."
        );

        // Start polling for status updates
        const pollStatus = async () => {
          try {
            const statusResponse = await axios.get(
              `${API_BASE}/discogs/status`
            );
            if (statusResponse.data.collectionCount > 0) {
              // Sync completed, fetch the collection
              const collectionResponse = await axios.get(
                `${API_BASE}/collection`
              );
              setCollection(collectionResponse.data);
              updateStats(collectionResponse.data);
              setSyncProgress({
                type: "complete",
                message: `Sync completed! ${statusResponse.data.collectionCount} albums synced.`,
              });
              toast.success(
                `Collection synced successfully! ${statusResponse.data.collectionCount} albums added.`
              );
              setLoading(false);
            } else {
              // Still processing, wait and poll again
              setTimeout(pollStatus, 5000); // Poll every 5 seconds
            }
          } catch (error) {
            console.error("Error polling status:", error);
            setLoading(false);
          }
        };

        // Start polling after 10 seconds to give initial sync time
        setTimeout(pollStatus, 10000);
      }
    } catch (error) {
      console.error("Failed to sync collection:", error);
      toast.error(
        "Failed to sync collection. Please check your API configuration."
      );
      setLoading(false);
    }
  };

  const getCollection = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/collection`);
      setCollection(response.data.collection);
      updateStats(response.data.collection);
    } catch (error) {
      console.error("Failed to fetch collection:", error);
      toast.error("Failed to load collection.");
    } finally {
      setLoading(false);
    }
  };

  const searchCollection = async (query) => {
    try {
      const response = await axios.get(
        `${API_BASE}/collection/search?q=${encodeURIComponent(query)}`
      );
      return response.data.results;
    } catch (error) {
      console.error("Failed to search collection:", error);
      toast.error("Failed to search collection.");
      return [];
    }
  };

  const getAlbumDetails = async (albumId) => {
    try {
      const response = await axios.get(
        `${API_BASE}/collection/album/${albumId}`
      );
      return response.data.album;
    } catch (error) {
      console.error("Failed to fetch album details:", error);
      toast.error("Failed to load album details.");
      return null;
    }
  };

  const updateStats = (collectionData) => {
    const newStats = {
      totalAlbums: collectionData.length,
      totalTracks: 0,
      genres: {},
      artists: {},
      years: {},
    };

    collectionData.forEach((album) => {
      // Count tracks
      if (album.tracks) {
        newStats.totalTracks += album.tracks.length;
      }

      // Count genres
      if (album.genres) {
        album.genres.forEach((genre) => {
          newStats.genres[genre] = (newStats.genres[genre] || 0) + 1;
        });
      }

      // Count artists
      if (album.artists) {
        album.artists.forEach((artist) => {
          newStats.artists[artist.name] =
            (newStats.artists[artist.name] || 0) + 1;
        });
      }

      // Count years
      if (album.year) {
        newStats.years[album.year] = (newStats.years[album.year] || 0) + 1;
      }
    });

    setStats(newStats);
  };

  useEffect(() => {
    // Load collection on mount if user is configured
    const hasConfig = localStorage.getItem("discogs_configured");
    if (hasConfig) {
      getCollection();
    }
  }, []);

  const value = {
    collection,
    loading,
    syncProgress,
    stats,
    syncCollection,
    getCollection,
    searchCollection,
    getAlbumDetails,
    updateStats,
  };

  return (
    <CollectionContext.Provider value={value}>
      {children}
    </CollectionContext.Provider>
  );
};
