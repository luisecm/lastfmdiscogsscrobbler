import { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Grid3X3,
  List,
  Play,
  Pause,
  Disc3,
  RefreshCw,
  X,
  ChevronDown,
  ChevronUp,
  Music,
  Scissors,
  Heart,
  Clock,
  Eye,
} from "lucide-react";
import { useCollection } from "../contexts/CollectionContext";
import { useScrobble } from "../contexts/ScrobbleContext";

const Collection = () => {
  const {
    collection,
    loading,
    syncProgress,
    syncCollection,
    searchCollection,
  } = useCollection();
  const { currentTrack, isPlaying, startPlayback, stopPlayback } =
    useScrobble();

  const [viewMode, setViewMode] = useState("grid"); // 'grid' or 'list'
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredCollection, setFilteredCollection] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    genre: "",
    year: "",
    artist: "",
  });
  const [sortBy, setSortBy] = useState("title"); // 'title', 'artist', 'year', 'added'
  const [sortOrder, setSortOrder] = useState("asc"); // 'asc' or 'desc'
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [showAlbumModal, setShowAlbumModal] = useState(false);

  useEffect(() => {
    setFilteredCollection(collection);
  }, [collection]);

  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredCollection(collection);
    } else {
      handleSearch(searchQuery);
    }
  }, [searchQuery, collection]);

  const handleSearch = async (query) => {
    if (query.trim() === "") {
      setFilteredCollection(collection);
      return;
    }

    try {
      const results = await searchCollection(query);
      setFilteredCollection(results);
    } catch (error) {
      // Fallback to local search if API fails
      const localResults = collection.filter(
        (album) =>
          album.title.toLowerCase().includes(query.toLowerCase()) ||
          album.artist?.toLowerCase().includes(query.toLowerCase()) ||
          album.genre?.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredCollection(localResults);
    }
  };

  const applyFilters = () => {
    let filtered = collection;

    if (filters.genre) {
      filtered = filtered.filter((album) =>
        album.genre?.includes(filters.genre)
      );
    }

    if (filters.year) {
      filtered = filtered.filter(
        (album) => album.year === parseInt(filters.year)
      );
    }

    if (filters.artist) {
      filtered = filtered.filter((album) =>
        album.artist?.includes(filters.artist)
      );
    }

    setFilteredCollection(filtered);
  };

  const clearFilters = () => {
    setFilters({ genre: "", year: "", artist: "" });
    setFilteredCollection(collection);
  };

  const sortCollection = (data) => {
    return [...data].sort((a, b) => {
      let aValue, bValue;

      switch (sortBy) {
        case "title":
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
          break;
        case "artist":
          aValue = a.artist?.toLowerCase() || "";
          bValue = b.artist?.toLowerCase() || "";
          break;
        case "year":
          aValue = a.year || 0;
          bValue = b.year || 0;
          break;
        case "added":
          aValue = a.date_added || 0;
          bValue = b.date_added || 0;
          break;
        default:
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
      }

      if (sortOrder === "asc") {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });
  };

  const handlePlayPause = (track) => {
    if (isPlaying && currentTrack?.id === track.id) {
      stopPlayback();
    } else {
      startPlayback(track);
    }
  };

  const handleAlbumSelect = (album) => {
    setSelectedAlbum(album);
    setShowAlbumModal(true);
  };

  const getUniqueValues = (field) => {
    const values = new Set();
    collection.forEach((album) => {
      if (field === "genre") {
        if (album.genre) {
          album.genre.split(",").forEach((genre) => values.add(genre.trim()));
        }
      } else if (field === "artist") {
        if (album.artist) values.add(album.artist);
      } else if (field === "years") {
        if (album.year) values.add(album.year);
      }
    });
    return Array.from(values).sort();
  };

  const sortedCollection = sortCollection(filteredCollection);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <RefreshCw className="animate-spin h-8 w-8 text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">
            Loading collection...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            My Collection
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {collection.length} albums •{" "}
            {collection.reduce(
              (total, album) => total + (album.track_count || 0),
              0
            )}{" "}
            tracks
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={syncCollection}
            disabled={loading}
            className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Syncing..." : "Sync Collection"}</span>
          </button>

          {syncProgress && (
            <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
              <span>{syncProgress.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search albums, artists, or genres..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field pl-10"
            />
          </div>

          {/* View Mode and Filters */}
          <div className="flex items-center space-x-3">
            {/* View Mode Toggle */}
            <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-md transition-colors ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-md transition-colors ${
                  viewMode === "list"
                    ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            {/* Filters Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-secondary flex items-center space-x-2 ${
                showFilters
                  ? "bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                  : ""
              }`}
            >
              <Filter className="h-4 w-4" />
              <span>Filters</span>
              {showFilters ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Genre Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Genre
                </label>
                <select
                  value={filters.genre}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, genre: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="">All Genres</option>
                  {getUniqueValues("genre").map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Year
                </label>
                <select
                  value={filters.year}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, year: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="">All Years</option>
                  {getUniqueValues("years").map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              {/* Artist Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Artist
                </label>
                <select
                  value={filters.artist}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, artist: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="">All Artists</option>
                  {getUniqueValues("artist").map((artist) => (
                    <option key={artist} value={artist}>
                      {artist}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 flex space-x-3">
              <button onClick={applyFilters} className="btn-primary">
                Apply Filters
              </button>
              <button onClick={clearFilters} className="btn-secondary">
                Clear All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sort Options */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Showing {sortedCollection.length} of {collection.length} albums
        </p>

        <div className="flex items-center space-x-3">
          <label className="text-sm text-gray-600 dark:text-gray-400">
            Sort by:
          </label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field text-sm py-1 px-2 w-32"
          >
            <option value="title">Title</option>
            <option value="artist">Artist</option>
            <option value="year">Year</option>
            <option value="added">Date Added</option>
          </select>

          <button
            onClick={() =>
              setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            {sortOrder === "asc" ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collection Grid/List */}
      {sortedCollection.length > 0 ? (
        viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
            {sortedCollection.map((album) => (
              <AlbumCard
                key={album.id}
                album={album}
                onPlayPause={handlePlayPause}
                onAlbumSelect={handleAlbumSelect}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {sortedCollection.map((album) => (
              <AlbumListItem
                key={album.id}
                album={album}
                onPlayPause={handlePlayPause}
                onAlbumSelect={handleAlbumSelect}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
              />
            ))}
          </div>
        )
      ) : (
        <div className="text-center py-12">
          <Disc3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No albums found
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            {searchQuery || Object.values(filters).some((f) => f)
              ? "Try adjusting your search or filters"
              : "Your collection is empty. Sync with Discogs to get started!"}
          </p>
          {!searchQuery && !Object.values(filters).some((f) => f) && (
            <button onClick={syncCollection} className="btn-primary">
              Sync Collection
            </button>
          )}
        </div>
      )}

      {/* Album Detail Modal */}
      {showAlbumModal && selectedAlbum && (
        <AlbumModal
          album={selectedAlbum}
          onClose={() => setShowAlbumModal(false)}
          onPlayPause={handlePlayPause}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
        />
      )}
    </div>
  );
};

// Enhanced Album Card Component for Grid View
const AlbumCard = ({
  album,
  onPlayPause,
  onAlbumSelect,
  currentTrack,
  isPlaying,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div className="group relative bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1">
      {/* Album Cover Container */}
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800">
        {album.cover_image ? (
          <img
            src={album.cover_image}
            alt={`${album.title} by ${album.artist || "Unknown Artist"}`}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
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
          <Disc3 className="h-20 w-20 text-gray-400" />
        </div>

        {/* Overlay with Actions */}
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center">
          <div className="flex space-x-3 opacity-0 group-hover:opacity-100 transition-all duration-300">
            {/* View Details Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAlbumSelect(album);
              }}
              className="p-3 bg-white bg-opacity-90 rounded-full hover:bg-opacity-100 transition-all duration-200 shadow-lg"
              title="View album details"
            >
              <Eye className="h-5 w-5 text-gray-900" />
            </button>

            {/* Play/Scrobble Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPlayPause(firstTrack || album);
              }}
              className={`p-3 rounded-full transition-all duration-200 shadow-lg ${
                isCurrentTrack && isPlaying
                  ? "bg-red-500 text-white hover:bg-red-600"
                  : "bg-white bg-opacity-90 text-gray-900 hover:bg-opacity-100"
              }`}
              title={
                isCurrentTrack && isPlaying
                  ? "Stop playback"
                  : "Start playback & scrobble"
              }
            >
              {isCurrentTrack && isPlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Scrobble Status Badge */}
        {album.scrobble_count > 0 && (
          <div className="absolute top-3 right-3 bg-green-500 text-white text-xs px-2 py-1 rounded-full font-medium shadow-lg">
            {album.scrobble_count} scrobbled
          </div>
        )}

        {/* Format Badge */}
        {album.format && (
          <div className="absolute top-3 left-3 bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium shadow-lg">
            {album.format}
          </div>
        )}
      </div>

      {/* Album Info */}
      <div className="p-4 space-y-3">
        <div className="space-y-1">
          <h3 className="font-bold text-gray-900 dark:text-white text-lg leading-tight line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {album.title}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 font-medium line-clamp-1">
            {album.artist || "Unknown Artist"}
          </p>
        </div>

        {/* Album Details */}
        <div className="flex items-center justify-between text-sm">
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

        {/* Genres */}
        {album.genre && (
          <div className="flex flex-wrap gap-1">
            {album.genre
              .split(",")
              .slice(0, 2)
              .map((genre, index) => (
                <span
                  key={index}
                  className="inline-block px-2 py-1 text-xs bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full font-medium"
                >
                  {genre.trim()}
                </span>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Enhanced Album List Item Component for List View
const AlbumListItem = ({
  album,
  onPlayPause,
  onAlbumSelect,
  currentTrack,
  isPlaying,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div className="card hover:shadow-lg transition-all duration-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center space-x-4 p-4">
        {/* Album Cover */}
        <div className="flex-shrink-0 relative group">
          <div className="w-20 h-20 rounded-lg overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700">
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
              <Disc3 className="h-8 w-8 text-gray-400" />
            </div>
          </div>

          {/* Play Button Overlay */}
          <button
            onClick={() => onPlayPause(firstTrack || album)}
            className={`absolute inset-0 flex items-center justify-center rounded-lg transition-all duration-200 ${
              isCurrentTrack && isPlaying
                ? "bg-red-500 bg-opacity-80 text-white"
                : "bg-black bg-opacity-0 group-hover:bg-opacity-60 text-white opacity-0 group-hover:opacity-100"
            }`}
          >
            {isCurrentTrack && isPlaying ? (
              <Pause className="h-6 w-6" />
            ) : (
              <Play className="h-6 w-6" />
            )}
          </button>
        </div>

        {/* Album Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <h3
                className="text-lg font-bold text-gray-900 dark:text-white truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                onClick={() => onAlbumSelect(album)}
              >
                {album.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 font-medium truncate">
                {album.artist || "Unknown Artist"}
              </p>
            </div>

            {/* Scrobble Status */}
            {album.scrobble_count > 0 && (
              <div className="flex-shrink-0 ml-2">
                <span className="bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 text-xs px-2 py-1 rounded-full font-medium">
                  {album.scrobble_count} scrobbled
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-3 mt-2">
            {album.year && (
              <span className="bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full text-xs">
                {album.year}
              </span>
            )}
            {album.format && (
              <span className="bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 px-2 py-1 rounded-full text-xs">
                {album.format}
              </span>
            )}
            {album.track_count > 0 && (
              <span className="text-gray-500 dark:text-gray-400 text-sm flex items-center space-x-1">
                <Music className="h-3 w-3" />
                <span>
                  {album.track_count} track{album.track_count !== 1 ? "s" : ""}
                </span>
              </span>
            )}
          </div>

          {/* Genres */}
          {album.genre && (
            <div className="flex flex-wrap gap-1 mt-2">
              {album.genre
                .split(",")
                .slice(0, 3)
                .map((genre, index) => (
                  <span
                    key={index}
                    className="inline-block px-2 py-1 text-xs bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full font-medium"
                  >
                    {genre.trim()}
                  </span>
                ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex-shrink-0 flex space-x-2">
          <button
            onClick={() => onAlbumSelect(album)}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            title="View album details"
          >
            <Eye className="h-5 w-5" />
          </button>

          <button
            onClick={() => onPlayPause(firstTrack || album)}
            className={`p-2 rounded-full transition-all duration-200 ${
              isCurrentTrack && isPlaying
                ? "bg-red-500 text-white hover:bg-red-600"
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            }`}
            title={
              isCurrentTrack && isPlaying
                ? "Stop playback"
                : "Start playback & scrobble"
            }
          >
            {isCurrentTrack && isPlaying ? (
              <Pause className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// Album Detail Modal Component
const AlbumModal = ({
  album,
  onClose,
  onPlayPause,
  currentTrack,
  isPlaying,
}) => {
  const firstTrack = album.tracks?.[0];
  const isCurrentTrack = currentTrack?.id === (firstTrack?.id || album.id);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Album Details
            </h2>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Album Info */}
          <div className="flex flex-col md:flex-row space-y-6 md:space-y-0 md:space-x-6">
            {/* Cover Image */}
            <div className="flex-shrink-0">
              <div className="w-48 h-48 rounded-lg overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700">
                {album.cover_image ? (
                  <img
                    src={album.cover_image}
                    alt={`${album.title} by ${
                      album.artist || "Unknown Artist"
                    }`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="h-20 w-20 text-gray-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Album Details */}
            <div className="flex-1 space-y-4">
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  {album.title}
                </h3>
                <p className="text-lg text-gray-600 dark:text-gray-400">
                  {album.artist || "Unknown Artist"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {album.year && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Year
                    </span>
                    <p className="font-medium">{album.year}</p>
                  </div>
                )}
                {album.format && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Format
                    </span>
                    <p className="font-medium">{album.format}</p>
                  </div>
                )}
                {album.genre && (
                  <div className="col-span-2">
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Genres
                    </span>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {album.genre.split(",").map((genre, index) => (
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

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => onPlayPause(firstTrack || album)}
                  className={`flex-1 py-3 px-6 rounded-lg font-medium transition-all duration-200 ${
                    isCurrentTrack && isPlaying
                      ? "bg-red-500 text-white hover:bg-red-600"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  {isCurrentTrack && isPlaying ? (
                    <>
                      <Pause className="h-5 w-5 mr-2 inline" />
                      Stop Playback
                    </>
                  ) : (
                    <>
                      <Play className="h-5 w-5 mr-2 inline" />
                      Start Playback & Scrobble
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Tracks Section */}
          {album.tracks && album.tracks.length > 0 && (
            <div className="mt-8">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Tracks ({album.tracks.length})
              </h3>
              <div className="space-y-2">
                {album.tracks.map((track, index) => (
                  <div
                    key={track.id || index}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-sm text-gray-500 dark:text-gray-400 w-8">
                        {track.position || index + 1}
                      </span>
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
                    <button
                      onClick={() => onPlayPause(track)}
                      className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                    >
                      <Play className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Collection;
