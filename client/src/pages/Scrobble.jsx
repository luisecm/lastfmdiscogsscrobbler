import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Trash2,
  Clock,
  Music,
  User,
  Disc3,
  AlertCircle,
  CheckCircle,
  XCircle,
  Search,
  Grid3X3,
  List,
  Eye,
  Heart,
  Calendar,
  Filter,
  Shuffle,
  X,
  Plus,
  Minus,
  Star,
  Clock3,
  TrendingUp,
} from "lucide-react";
import { useScrobble } from "../contexts/ScrobbleContext";
import { useCollection } from "../contexts/CollectionContext";
import { formatDistanceToNow, format } from "date-fns";

const Scrobble = () => {
  const {
    currentTrack,
    isPlaying,
    startPlayback,
    stopPlayback,
    scrobbles,
    loading,
    retryScrobble,
    clearScrobbleHistory,
  } = useScrobble();

  const { collection } = useCollection();
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [showManualScrobble, setShowManualScrobble] = useState(false);
  const [showCollectionSelector, setShowCollectionSelector] = useState(false);
  const [collectionSearchQuery, setCollectionSearchQuery] = useState("");
  const [collectionViewMode, setCollectionViewMode] = useState("grid");
  const [filteredCollection, setFilteredCollection] = useState([]);
  const [manualScrobble, setManualScrobble] = useState({
    track: "",
    artist: "",
    album: "",
    timestamp: new Date().toISOString().slice(0, 16),
  });

  // Enhanced filtering and sorting
  const [filters, setFilters] = useState({
    artist: "",
    genre: "",
    year: "",
    format: "",
    sortBy: "title",
    sortOrder: "asc",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTracks, setSelectedTracks] = useState([]);
  const [bulkScrobbleMode, setBulkScrobbleMode] = useState(false);

  useEffect(() => {
    setFilteredCollection(collection);
  }, [collection]);

  useEffect(() => {
    let results = collection;

    // Apply search query
    if (collectionSearchQuery.trim() !== "") {
      results = results.filter(
        (album) =>
          album.title
            .toLowerCase()
            .includes(collectionSearchQuery.toLowerCase()) ||
          album.artist
            ?.toLowerCase()
            .includes(collectionSearchQuery.toLowerCase()) ||
          album.genre
            ?.toLowerCase()
            .includes(collectionSearchQuery.toLowerCase())
      );
    }

    // Apply filters
    if (filters.artist) {
      results = results.filter((album) =>
        album.artist?.toLowerCase().includes(filters.artist.toLowerCase())
      );
    }
    if (filters.genre) {
      results = results.filter((album) =>
        album.genre?.toLowerCase().includes(filters.genre.toLowerCase())
      );
    }
    if (filters.year) {
      results = results.filter(
        (album) => album.year === parseInt(filters.year)
      );
    }
    if (filters.format) {
      results = results.filter((album) => album.format === filters.format);
    }

    // Apply sorting
    results.sort((a, b) => {
      let aValue, bValue;

      switch (filters.sortBy) {
        case "title":
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
          break;
        case "artist":
          aValue = (a.artist || "").toLowerCase();
          bValue = (b.artist || "").toLowerCase();
          break;
        case "year":
          aValue = a.year || 0;
          bValue = b.year || 0;
          break;
        case "recentlyAdded":
          aValue = a.added_date || 0;
          bValue = b.added_date || 0;
          break;
        default:
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
      }

      if (filters.sortOrder === "asc") {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    setFilteredCollection(results);
  }, [collectionSearchQuery, collection, filters]);

  // Get unique values for filter options
  const getUniqueValues = (field) => {
    const values = collection
      .map((album) => album[field])
      .filter((value) => value !== null && value !== undefined);
    return [...new Set(values)].sort();
  };

  const handleManualScrobble = () => {
    if (!manualScrobble.track || !manualScrobble.artist) {
      return;
    }

    const timestamp = new Date(manualScrobble.timestamp).getTime();
    const track = {
      id: Date.now(),
      title: manualScrobble.track,
      artist: manualScrobble.artist,
      album: manualScrobble.album || "Unknown Album",
    };

    startPlayback(track);
    setTimeout(() => {
      stopPlayback();
    }, 1000);

    setManualScrobble({
      track: "",
      artist: "",
      album: "",
      timestamp: new Date().toISOString().slice(0, 16),
    });
    setShowManualScrobble(false);
  };

  const handleAlbumSelect = (album) => {
    setSelectedAlbum(album);
    setShowCollectionSelector(false);
    setCollectionSearchQuery("");
  };

  const handleTrackSelection = (track, album) => {
    if (bulkScrobbleMode) {
      const trackKey = `${album.id}-${track.id || track.title}`;
      setSelectedTracks((prev) => {
        if (prev.find((t) => t.key === trackKey)) {
          return prev.filter((t) => t.key !== trackKey);
        } else {
          return [...prev, { ...track, album, key: trackKey }];
        }
      });
    } else {
      startPlayback(track);
    }
  };

  const handleBulkScrobble = () => {
    if (selectedTracks.length === 0) return;

    selectedTracks.forEach((track, index) => {
      setTimeout(() => {
        startPlayback(track);
        setTimeout(() => {
          stopPlayback();
        }, 1000);
      }, index * 2000); // Space out scrobbles by 2 seconds
    });

    setSelectedTracks([]);
    setBulkScrobbleMode(false);
  };

  const clearFilters = () => {
    setFilters({
      artist: "",
      genre: "",
      year: "",
      format: "",
      sortBy: "title",
      sortOrder: "asc",
    });
    setCollectionSearchQuery("");
  };

  const getScrobbleStatusIcon = (status) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case "failed":
        return <XCircle className="h-5 w-5 text-red-500" />;
      case "pending":
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />;
    }
  };

  const getScrobbleStatusText = (status) => {
    switch (status) {
      case "success":
        return "Scrobbled successfully";
      case "failed":
        return "Failed to scrobble";
      case "pending":
        return "Pending scrobble";
      default:
        return "Unknown status";
    }
  };

  const getScrobbleStatusColor = (status) => {
    switch (status) {
      case "success":
        return "text-green-600 dark:text-green-400";
      case "failed":
        return "text-red-600 dark:text-red-400";
      case "pending":
        return "text-yellow-600 dark:text-yellow-400";
      default:
        return "text-gray-600 dark:text-gray-400";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Scrobble Tracks
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Track your listening and scrobble to Last.fm
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex flex-wrap gap-3">
          <button
            onClick={() => setShowCollectionSelector(!showCollectionSelector)}
            className="btn-primary flex items-center space-x-2"
          >
            <Disc3 className="h-4 w-4" />
            <span>Browse Collection</span>
          </button>
          <button
            onClick={() => setShowManualScrobble(!showManualScrobble)}
            className="btn-secondary flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Manual Scrobble</span>
          </button>
          <button
            onClick={() => setBulkScrobbleMode(!bulkScrobbleMode)}
            className={`btn-secondary flex items-center space-x-2 ${
              bulkScrobbleMode ? "bg-blue-600 text-white hover:bg-blue-700" : ""
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>{bulkScrobbleMode ? "Exit Bulk Mode" : "Bulk Scrobble"}</span>
          </button>
          <button
            onClick={clearScrobbleHistory}
            className="btn-secondary text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear History</span>
          </button>
        </div>
      </div>

      {/* Bulk Scrobble Mode Indicator */}
      {bulkScrobbleMode && (
        <div className="card bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <TrendingUp className="h-6 w-6 text-blue-600" />
              <div>
                <h3 className="font-semibold text-blue-900 dark:text-blue-100">
                  Bulk Scrobble Mode
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Click on tracks to select them for batch scrobbling
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <span className="text-sm text-blue-700 dark:text-blue-300">
                {selectedTracks.length} tracks selected
              </span>
              {selectedTracks.length > 0 && (
                <button
                  onClick={handleBulkScrobble}
                  className="btn-primary bg-blue-600 hover:bg-blue-700"
                >
                  Scrobble {selectedTracks.length} Tracks
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Collection Selector */}
      {showCollectionSelector && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Browse Your Collection
            </h2>
            <button
              onClick={() => setShowCollectionSelector(false)}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Enhanced Search and Filters */}
          <div className="space-y-4 mb-6">
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search albums, artists, or genres..."
                value={collectionSearchQuery}
                onChange={(e) => setCollectionSearchQuery(e.target.value)}
                className="input-field pl-10"
              />
            </div>

            {/* Filter Toggle and View Mode */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="btn-secondary flex items-center space-x-2"
                >
                  <Filter className="h-4 w-4" />
                  <span>Filters</span>
                  {(filters.artist ||
                    filters.genre ||
                    filters.year ||
                    filters.format) && (
                    <span className="bg-blue-600 text-white text-xs px-2 py-1 rounded-full">
                      Active
                    </span>
                  )}
                </button>
                <button
                  onClick={clearFilters}
                  className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                >
                  Clear All
                </button>
              </div>

              <div className="flex items-center space-x-3">
                <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
                  <button
                    onClick={() => setCollectionViewMode("grid")}
                    className={`p-2 rounded-md transition-colors ${
                      collectionViewMode === "grid"
                        ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                    }`}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setCollectionViewMode("list")}
                    className={`p-2 rounded-md transition-colors ${
                      collectionViewMode === "list"
                        ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Artist
                  </label>
                  <select
                    value={filters.artist}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        artist: e.target.value,
                      }))
                    }
                    className="input-field text-sm"
                  >
                    <option value="">All Artists</option>
                    {getUniqueValues("artist").map((artist) => (
                      <option key={artist} value={artist}>
                        {artist}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Genre
                  </label>
                  <select
                    value={filters.genre}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, genre: e.target.value }))
                    }
                    className="input-field text-sm"
                  >
                    <option value="">All Genres</option>
                    {getUniqueValues("genre").map((genre) => (
                      <option key={genre} value={genre}>
                        {genre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Year
                  </label>
                  <select
                    value={filters.year}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, year: e.target.value }))
                    }
                    className="input-field text-sm"
                  >
                    <option value="">All Years</option>
                    {getUniqueValues("year").map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Format
                  </label>
                  <select
                    value={filters.format}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        format: e.target.value,
                      }))
                    }
                    className="input-field text-sm"
                  >
                    <option value="">All Formats</option>
                    {getUniqueValues("format").map((format) => (
                      <option key={format} value={format}>
                        {format}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Sort By
                  </label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        sortBy: e.target.value,
                      }))
                    }
                    className="input-field text-sm"
                  >
                    <option value="title">Title</option>
                    <option value="artist">Artist</option>
                    <option value="year">Year</option>
                    <option value="recentlyAdded">Recently Added</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Collection Display */}
          {filteredCollection.length > 0 ? (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredCollection.length} of {collection.length}{" "}
                  albums
                </p>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        sortOrder: prev.sortOrder === "asc" ? "desc" : "asc",
                      }))
                    }
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    {filters.sortOrder === "asc" ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingUp className="h-4 w-4 transform rotate-180" />
                    )}
                  </button>
                </div>
              </div>

              {collectionViewMode === "grid" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredCollection.map((album) => (
                    <EnhancedCollectionAlbumCard
                      key={album.id}
                      album={album}
                      onSelect={handleAlbumSelect}
                      onPlayPause={startPlayback}
                      onTrackSelect={handleTrackSelection}
                      currentTrack={currentTrack}
                      isPlaying={isPlaying}
                      bulkMode={bulkScrobbleMode}
                      selectedTracks={selectedTracks}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCollection.map((album) => (
                    <EnhancedCollectionAlbumListItem
                      key={album.id}
                      album={album}
                      onSelect={handleAlbumSelect}
                      onPlayPause={startPlayback}
                      onTrackSelect={handleTrackSelection}
                      currentTrack={currentTrack}
                      isPlaying={isPlaying}
                      bulkMode={bulkScrobbleMode}
                      selectedTracks={selectedTracks}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <Disc3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">
                {collectionSearchQuery || Object.values(filters).some((f) => f)
                  ? "No albums found matching your criteria."
                  : "No albums in your collection yet."}
              </p>
              {(collectionSearchQuery ||
                Object.values(filters).some((f) => f)) && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  Clear filters and search
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Selected Album Display */}
      {selectedAlbum && (
        <div className="card">
          <div className="flex items-start justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Selected Album
            </h2>
            <button
              onClick={() => setSelectedAlbum(null)}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-col md:flex-row space-y-4 md:space-y-0 md:space-x-6">
            {/* Album Cover */}
            <div className="flex-shrink-0">
              <div className="w-32 h-32 rounded-lg overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700">
                {selectedAlbum.cover_image ? (
                  <img
                    src={selectedAlbum.cover_image}
                    alt={`${selectedAlbum.title} by ${
                      selectedAlbum.artist || "Unknown Artist"
                    }`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="h-16 w-16 text-gray-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Album Info */}
            <div className="flex-1 space-y-4">
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  {selectedAlbum.title}
                </h3>
                <p className="text-lg text-gray-600 dark:text-gray-400">
                  {selectedAlbum.artist || "Unknown Artist"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {selectedAlbum.year && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Year
                    </span>
                    <p className="font-medium">{selectedAlbum.year}</p>
                  </div>
                )}
                {selectedAlbum.format && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Format
                    </span>
                    <p className="font-medium">{selectedAlbum.format}</p>
                  </div>
                )}
                {selectedAlbum.genre && (
                  <div className="col-span-2">
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Genres
                    </span>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {selectedAlbum.genre.split(",").map((genre, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 text-sm bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full"
                        >
                          {genre.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Scrobble Buttons */}
              <div className="flex flex-wrap gap-3 pt-4">
                {selectedAlbum.tracks && selectedAlbum.tracks.length > 0 ? (
                  <>
                    <button
                      onClick={() => startPlayback(selectedAlbum.tracks[0])}
                      className="btn-primary flex items-center space-x-2"
                    >
                      <Play className="h-4 w-4" />
                      <span>Play First Track</span>
                    </button>
                    <button
                      onClick={() =>
                        startPlayback(
                          selectedAlbum.tracks[
                            Math.floor(
                              Math.random() * selectedAlbum.tracks.length
                            )
                          ]
                        )
                      }
                      className="btn-secondary flex items-center space-x-2"
                    >
                      <Shuffle className="h-4 w-4" />
                      <span>Random Track</span>
                    </button>
                    <button
                      onClick={() => {
                        const allTracks = selectedAlbum.tracks.map((track) => ({
                          ...track,
                          album: selectedAlbum.title,
                        }));
                        setSelectedTracks(
                          allTracks.map((track, index) => ({
                            ...track,
                            key: `${selectedAlbum.id}-${
                              track.id || track.title
                            }-${index}`,
                          }))
                        );
                        setBulkScrobbleMode(true);
                      }}
                      className="btn-secondary flex items-center space-x-2 bg-green-600 hover:bg-green-700 text-white"
                    >
                      <TrendingUp className="h-4 w-4" />
                      <span>Select All Tracks</span>
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => startPlayback(selectedAlbum)}
                    className="btn-primary flex items-center space-x-2"
                  >
                    <Play className="h-4 w-4" />
                    <span>Scrobble Album</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Enhanced Tracks List */}
          {selectedAlbum.tracks && selectedAlbum.tracks.length > 0 && (
            <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Tracks ({selectedAlbum.tracks.length})
                </h3>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      const allTracks = selectedAlbum.tracks.map((track) => ({
                        ...track,
                        album: selectedAlbum.title,
                      }));
                      setSelectedTracks(
                        allTracks.map((track, index) => ({
                          ...track,
                          key: `${selectedAlbum.id}-${
                            track.id || track.title
                          }-${index}`,
                        }))
                      );
                      setBulkScrobbleMode(true);
                    }}
                    className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center space-x-1"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Select All</span>
                  </button>
                  <button
                    onClick={() => setSelectedTracks([])}
                    className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 flex items-center space-x-1"
                  >
                    <Minus className="h-3 w-3" />
                    <span>Clear Selection</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedAlbum.tracks.map((track, index) => {
                  const trackKey = `${selectedAlbum.id}-${
                    track.id || track.title
                  }`;
                  const isSelected = selectedTracks.find(
                    (t) => t.key === trackKey
                  );
                  const isCurrentTrack = currentTrack?.id === track.id;

                  return (
                    <div
                      key={track.id || index}
                      className={`flex items-center justify-between p-3 rounded-lg transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-blue-100 dark:bg-blue-900/30 border-2 border-blue-300 dark:border-blue-600"
                          : "bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 border border-gray-200 dark:border-gray-700"
                      }`}
                      onClick={() => handleTrackSelection(track, selectedAlbum)}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          {bulkScrobbleMode && (
                            <div
                              className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                                isSelected
                                  ? "bg-blue-600 border-blue-600"
                                  : "border-gray-400"
                              }`}
                            >
                              {isSelected && (
                                <CheckCircle className="h-3 w-3 text-white" />
                              )}
                            </div>
                          )}
                          <span className="text-sm text-gray-500 dark:text-gray-400 w-8">
                            {track.position || index + 1}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {track.title}
                          </p>
                          {track.duration && (
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {track.duration}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {isSelected && (
                          <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded-full">
                            Selected
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (bulkScrobbleMode) {
                              handleTrackSelection(track, selectedAlbum);
                            } else {
                              startPlayback(track);
                            }
                          }}
                          className={`p-2 rounded-full transition-colors ${
                            isCurrentTrack && isPlaying
                              ? "bg-red-500 text-white hover:bg-red-600"
                              : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                          }`}
                          title={
                            bulkScrobbleMode
                              ? isSelected
                                ? "Deselect track"
                                : "Select track"
                              : isCurrentTrack && isPlaying
                              ? "Stop playback"
                              : "Play this track"
                          }
                        >
                          {bulkScrobbleMode ? (
                            isSelected ? (
                              <Minus className="h-4 w-4" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )
                          ) : isCurrentTrack && isPlaying ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Scrobble Form */}
      {showManualScrobble && (
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Manual Scrobble
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Track Title *
              </label>
              <input
                type="text"
                value={manualScrobble.track}
                onChange={(e) =>
                  setManualScrobble((prev) => ({
                    ...prev,
                    track: e.target.value,
                  }))
                }
                placeholder="Enter track title"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Artist *
              </label>
              <input
                type="text"
                value={manualScrobble.artist}
                onChange={(e) =>
                  setManualScrobble((prev) => ({
                    ...prev,
                    artist: e.target.value,
                  }))
                }
                placeholder="Enter artist name"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Album
              </label>
              <input
                type="text"
                value={manualScrobble.album}
                onChange={(e) =>
                  setManualScrobble((prev) => ({
                    ...prev,
                    album: e.target.value,
                  }))
                }
                placeholder="Enter album name"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Timestamp
              </label>
              <input
                type="datetime-local"
                value={manualScrobble.timestamp}
                onChange={(e) =>
                  setManualScrobble((prev) => ({
                    ...prev,
                    timestamp: e.target.value,
                  }))
                }
                className="input-field"
              />
            </div>
          </div>
          <div className="mt-4 flex space-x-3">
            <button
              onClick={handleManualScrobble}
              disabled={!manualScrobble.track || !manualScrobble.artist}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Scrobble Track
            </button>
            <button
              onClick={() => setShowManualScrobble(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Now Playing */}
      {currentTrack && (
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Now Playing
          </h2>
          <div className="flex items-center space-x-4">
            <div className="flex-shrink-0 w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
              <Music className="h-8 w-8 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                {currentTrack.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                {currentTrack.artist}
              </p>
              {currentTrack.album && (
                <p className="text-sm text-gray-500 dark:text-gray-500">
                  {currentTrack.album}
                </p>
              )}
            </div>
            <div className="flex-shrink-0 flex space-x-2">
              {isPlaying ? (
                <button
                  onClick={stopPlayback}
                  className="p-3 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors"
                >
                  <Square className="h-5 w-5" />
                </button>
              ) : (
                <button
                  onClick={() => startPlayback(currentTrack)}
                  className="p-3 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors"
                >
                  <Play className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Scrobble from Collection */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Quick Scrobble from Collection
        </h2>
        {collection.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {collection.slice(0, 6).map((album) => (
              <div
                key={album.id}
                className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                onClick={() => setSelectedAlbum(album)}
              >
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0 w-12 h-12 bg-gray-200 dark:bg-gray-600 rounded-lg flex items-center justify-center overflow-hidden">
                    {album.cover_image ? (
                      <img
                        src={album.cover_image}
                        alt={`${album.title} by ${
                          album.artist || "Unknown Artist"
                        }`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Disc3 className="h-6 w-6 text-gray-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {album.title}
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {album.artist || "Unknown Artist"}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startPlayback(album.tracks?.[0] || album);
                    }}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    <Play className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Disc3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              No albums in your collection yet.
            </p>
          </div>
        )}
      </div>

      {/* Scrobble History */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Scrobble History
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {scrobbles.length} total scrobbles
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : scrobbles.length > 0 ? (
          <div className="space-y-3">
            {scrobbles.map((scrobble) => (
              <div
                key={scrobble.id}
                className="flex items-center space-x-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <div className="flex-shrink-0">
                  {getScrobbleStatusIcon(scrobble.status)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                      {scrobble.track}
                    </h4>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${getScrobbleStatusColor(
                        scrobble.status
                      )} bg-gray-100 dark:bg-gray-800`}
                    >
                      {getScrobbleStatusText(scrobble.status)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {scrobble.artist} • {scrobble.album}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    {format(new Date(scrobble.timestamp), "MMM d, yyyy HH:mm")}{" "}
                    •{" "}
                    {formatDistanceToNow(new Date(scrobble.timestamp), {
                      addSuffix: true,
                    })}
                  </p>
                  {scrobble.error && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      Error: {scrobble.error}
                    </p>
                  )}
                </div>

                <div className="flex-shrink-0 flex space-x-2">
                  {scrobble.status === "failed" && (
                    <button
                      onClick={() => retryScrobble(scrobble.id)}
                      className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      title="Retry scrobble"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Music className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No scrobbles yet
            </h3>
            <p className="text-gray-500 dark:text-gray-400">
              Start playing tracks from your collection to scrobble them to
              Last.fm
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// Enhanced Collection Album Card Component
const EnhancedCollectionAlbumCard = ({
  album,
  onSelect,
  onPlayPause,
  onTrackSelect,
  currentTrack,
  isPlaying,
  bulkMode,
  selectedTracks,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div className="group relative bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer transform hover:-translate-y-1">
      {/* Album Cover Container */}
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800">
        {album.cover_image ? (
          <img
            src={album.cover_image}
            alt={`${album.title} by ${album.artist || "Unknown Artist"}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling.style.display = "flex";
            }}
          />
        ) : null}

        {/* Fallback Cover Placeholder */}
        <div
          className={`w-full h-full flex items-center justify-center ${
            album.cover_image ? "hidden" : "flex"
          }`}
        >
          <Disc3 className="h-16 w-16 text-gray-400" />
        </div>

        {/* Overlay with Actions */}
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center">
          <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-all duration-300">
            {/* Select Album Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect(album);
              }}
              className="p-2 bg-white bg-opacity-90 rounded-full hover:bg-opacity-100 transition-all duration-200 shadow-lg"
              title="Select this album"
            >
              <Eye className="h-4 w-4 text-gray-900" />
            </button>

            {/* Play Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPlayPause(firstTrack || album);
              }}
              className={`p-2 rounded-full transition-all duration-200 shadow-lg ${
                isCurrentTrack && isPlaying
                  ? "bg-red-500 text-white hover:bg-red-600"
                  : "bg-white bg-opacity-90 text-gray-900 hover:bg-opacity-100"
              }`}
              title={
                isCurrentTrack && isPlaying
                  ? "Stop playback"
                  : "Play this track"
              }
            >
              {isCurrentTrack && isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Format Badge */}
        {album.format && (
          <div className="absolute top-2 left-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium shadow-lg">
            {album.format}
          </div>
        )}

        {/* Bulk Selection Indicator */}
        {bulkMode && (
          <div className="absolute top-2 right-2">
            <div className="bg-blue-600 text-white text-xs px-2 py-1 rounded-full font-medium shadow-lg">
              {album.tracks?.length || 1} tracks
            </div>
          </div>
        )}
      </div>

      {/* Album Info */}
      <div className="p-3 space-y-2">
        <div className="space-y-1">
          <h3 className="font-bold text-gray-900 dark:text-white text-sm leading-tight line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {album.title}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 font-medium line-clamp-1">
            {album.artist || "Unknown Artist"}
          </p>
        </div>

        {/* Album Details */}
        <div className="flex items-center justify-between text-xs">
          {album.year && (
            <span className="bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
              {album.year}
            </span>
          )}
          {album.track_count > 0 && (
            <span className="text-gray-500 dark:text-gray-400 flex items-center space-x-1">
              <Music className="h-3 w-3" />
              <span>{album.track_count}</span>
            </span>
          )}
        </div>

        {/* Quick Track Selection for Bulk Mode */}
        {bulkMode && album.tracks && album.tracks.length > 0 && (
          <div className="pt-2 border-t border-gray-200 dark:border-gray-600">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500 dark:text-gray-400">
                Quick select:
              </span>
              <div className="flex space-x-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const allTracks = album.tracks.map((track) => ({
                      ...track,
                      album: album.title,
                    }));
                    const trackKeys = allTracks.map((track, index) => ({
                      ...track,
                      key: `${album.id}-${track.id || track.title}-${index}`,
                    }));
                    trackKeys.forEach((track) => onTrackSelect(track, album));
                  }}
                  className="px-2 py-1 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-900/30 transition-colors"
                  title="Select all tracks"
                >
                  All
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const randomTrack =
                      album.tracks[
                        Math.floor(Math.random() * album.tracks.length)
                      ];
                    onTrackSelect(randomTrack, album);
                  }}
                  className="px-2 py-1 bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded hover:bg-purple-200 dark:hover:bg-purple-900/30 transition-colors"
                  title="Select random track"
                >
                  Random
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Enhanced Collection Album List Item Component
const EnhancedCollectionAlbumListItem = ({
  album,
  onSelect,
  onPlayPause,
  onTrackSelect,
  currentTrack,
  isPlaying,
  bulkMode,
  selectedTracks,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div
      className="flex items-center space-x-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
      onClick={() => onSelect(album)}
    >
      {/* Album Cover */}
      <div className="flex-shrink-0 relative group">
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700">
          {album.cover_image ? (
            <img
              src={album.cover_image}
              alt={`${album.title} by ${album.artist || "Unknown Artist"}`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                e.target.style.display = "none";
                e.target.nextSibling.style.display = "flex";
              }}
            />
          ) : null}

          <div
            className={`w-full h-full flex items-center justify-center ${
              album.cover_image ? "hidden" : "flex"
            }`}
          >
            <Disc3 className="h-6 w-6 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Album Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">
          {album.title}
        </h3>
        <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
          {album.artist || "Unknown Artist"}
        </p>
        <div className="flex items-center space-x-2 mt-1">
          {album.year && (
            <span className="bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full text-xs">
              {album.year}
            </span>
          )}
          {album.track_count > 0 && (
            <span className="text-gray-500 dark:text-gray-400 text-xs flex items-center space-x-1">
              <Music className="h-3 w-3" />
              <span>{album.track_count}</span>
            </span>
          )}
          {album.format && (
            <span className="bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-1 rounded-full text-xs">
              {album.format}
            </span>
          )}
        </div>

        {/* Quick Track Selection for Bulk Mode */}
        {bulkMode && album.tracks && album.tracks.length > 0 && (
          <div className="flex items-center space-x-2 mt-2">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Quick select:
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const allTracks = album.tracks.map((track) => ({
                  ...track,
                  album: album.title,
                }));
                const trackKeys = allTracks.map((track, index) => ({
                  ...track,
                  key: `${album.id}-${track.id || track.title}-${index}`,
                }));
                trackKeys.forEach((track) => onTrackSelect(track, album));
              }}
              className="px-2 py-1 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded text-xs hover:bg-green-200 dark:hover:bg-green-900/30 transition-colors"
              title="Select all tracks"
            >
              All Tracks
            </button>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex-shrink-0 flex space-x-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (bulkMode) {
              const randomTrack =
                album.tracks[Math.floor(Math.random() * album.tracks.length)];
              onTrackSelect(randomTrack, album);
            } else {
              onPlayPause(firstTrack || album);
            }
          }}
          className={`p-2 rounded-full transition-all duration-200 ${
            isCurrentTrack && isPlaying
              ? "bg-red-500 text-white hover:bg-red-600"
              : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          }`}
          title={
            bulkMode
              ? "Select random track"
              : isCurrentTrack && isPlaying
              ? "Stop playback"
              : "Play this track"
          }
        >
          {bulkMode ? (
            <Shuffle className="h-4 w-4" />
          ) : isCurrentTrack && isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
};

// Legacy Collection Album Card Component (keeping for backward compatibility)
const CollectionAlbumCard = ({
  album,
  onSelect,
  onPlayPause,
  currentTrack,
  isPlaying,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div className="group relative bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer transform hover:-translate-y-1">
      {/* Album Cover Container */}
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800">
        {album.cover_image ? (
          <img
            src={album.cover_image}
            alt={`${album.title} by ${album.artist || "Unknown Artist"}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling.style.display = "flex";
            }}
          />
        ) : null}

        {/* Fallback Cover Placeholder */}
        <div
          className={`w-full h-full flex items-center justify-center ${
            album.cover_image ? "hidden" : "flex"
          }`}
        >
          <Disc3 className="h-16 w-16 text-gray-400" />
        </div>

        {/* Overlay with Actions */}
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center">
          <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-all duration-300">
            {/* Select Album Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect(album);
              }}
              className="p-2 bg-white bg-opacity-90 rounded-full hover:bg-opacity-100 transition-all duration-200 shadow-lg"
              title="Select this album"
            >
              <Eye className="h-4 w-4 text-gray-900" />
            </button>

            {/* Play Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPlayPause(firstTrack || album);
              }}
              className={`p-2 rounded-full transition-all duration-200 shadow-lg ${
                isCurrentTrack && isPlaying
                  ? "bg-red-500 text-white hover:bg-red-600"
                  : "bg-white bg-opacity-90 text-gray-900 hover:bg-opacity-100"
              }`}
              title={
                isCurrentTrack && isPlaying
                  ? "Stop playback"
                  : "Play this track"
              }
            >
              {isCurrentTrack && isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Format Badge */}
        {album.format && (
          <div className="absolute top-2 left-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium shadow-lg">
            {album.format}
          </div>
        )}
      </div>

      {/* Album Info */}
      <div className="p-3 space-y-2">
        <div className="space-y-1">
          <h3 className="font-bold text-gray-900 dark:text-white text-sm leading-tight line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {album.title}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 font-medium line-clamp-1">
            {album.artist || "Unknown Artist"}
          </p>
        </div>

        {/* Album Details */}
        <div className="flex items-center justify-between text-xs">
          {album.year && (
            <span className="bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
              {album.year}
            </span>
          )}
          {album.track_count > 0 && (
            <span className="text-gray-500 dark:text-gray-400 flex items-center space-x-1">
              <Music className="h-3 w-3" />
              <span>{album.track_count}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// Legacy Collection Album List Item Component (keeping for backward compatibility)
const CollectionAlbumListItem = ({
  album,
  onSelect,
  onPlayPause,
  currentTrack,
  isPlaying,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div
      className="flex items-center space-x-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
      onClick={() => onSelect(album)}
    >
      {/* Album Cover */}
      <div className="flex-shrink-0 relative group">
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700">
          {album.cover_image ? (
            <img
              src={album.cover_image}
              alt={`${album.title} by ${album.artist || "Unknown Artist"}`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                e.target.style.display = "none";
                e.target.nextSibling.style.display = "flex";
              }}
            />
          ) : null}

          <div
            className={`w-full h-full flex items-center justify-center ${
              album.cover_image ? "hidden" : "flex"
            }`}
          >
            <Disc3 className="h-6 w-6 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Album Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">
          {album.title}
        </h3>
        <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
          {album.artist || "Unknown Artist"}
        </p>
        <div className="flex items-center space-x-2 mt-1">
          {album.year && (
            <span className="bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full text-xs">
              {album.year}
            </span>
          )}
          {album.track_count > 0 && (
            <span className="text-gray-500 dark:text-gray-400 text-xs flex items-center space-x-1">
              <Music className="h-3 w-3" />
              <span>{album.track_count}</span>
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex-shrink-0 flex space-x-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPlayPause(firstTrack || album);
          }}
          className={`p-2 rounded-full transition-all duration-200 ${
            isCurrentTrack && isPlaying
              ? "bg-red-500 text-white hover:bg-red-600"
              : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          }`}
          title={
            isCurrentTrack && isPlaying ? "Stop playback" : "Play this track"
          }
        >
          {isCurrentTrack && isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
};

export default Scrobble;
