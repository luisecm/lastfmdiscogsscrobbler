import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Disc3,
  Scissors,
  TrendingUp,
  Clock,
  Play,
  Pause,
  RefreshCw,
  Music,
  Calendar,
  User,
} from "lucide-react";
import { useCollection } from "../contexts/CollectionContext";
import { useScrobble } from "../contexts/ScrobbleContext";
import { formatDistanceToNow } from "date-fns";

const Dashboard = () => {
  const { collection, stats, loading, syncCollection } = useCollection();
  const { currentTrack, isPlaying, startPlayback, stopPlayback, scrobbles } =
    useScrobble();
  const [recentAlbums, setRecentAlbums] = useState([]);

  useEffect(() => {
    // Get 6 most recent albums for quick access
    if (collection.length > 0) {
      setRecentAlbums(collection.slice(0, 6));
    }
  }, [collection]);

  const handlePlayPause = (track) => {
    if (isPlaying && currentTrack?.id === track.id) {
      stopPlayback();
    } else {
      startPlayback(track);
    }
  };

  const getTopGenres = () => {
    const sortedGenres = Object.entries(stats.genres)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);

    return sortedGenres.map(([genre, count]) => ({ genre, count }));
  };

  const getTopArtists = () => {
    const sortedArtists = Object.entries(stats.artists)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);

    return sortedArtists.map(([artist, count]) => ({ artist, count }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <RefreshCw className="animate-spin h-8 w-8 text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">
            Loading dashboard...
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
            Welcome back! 🎵
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Manage your vinyl collection and scrobble to Last.fm
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={syncCollection}
            className="btn-primary flex items-center space-x-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Sync Collection</span>
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
              <Disc3 className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Albums
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.totalAlbums}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 dark:bg-green-900/20 rounded-lg">
              <Music className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Tracks
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.totalTracks}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 dark:bg-purple-900/20 rounded-lg">
              <Scissors className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Scrobbles Today
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {
                  scrobbles.filter((s) => {
                    const today = new Date().toDateString();
                    return new Date(s.timestamp).toDateString() === today;
                  }).length
                }
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 dark:bg-orange-900/20 rounded-lg">
              <TrendingUp className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Genres
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {Object.keys(stats.genres).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Albums */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Recent Albums
            </h2>
            <Link
              to="/collection"
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              View all
            </Link>
          </div>

          {recentAlbums.length > 0 ? (
            <div className="space-y-3">
              {recentAlbums.map((album) => (
                <div
                  key={album.id}
                  className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <div className="flex-shrink-0 w-12 h-12 bg-gray-200 dark:bg-gray-600 rounded-lg flex items-center justify-center">
                    <Disc3 className="h-6 w-6 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {album.title}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      {album.artists?.map((a) => a.name).join(", ") ||
                        "Unknown Artist"}
                    </p>
                  </div>
                  <div className="flex-shrink-0">
                    <button
                      onClick={() =>
                        handlePlayPause(album.tracks?.[0] || album)
                      }
                      className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      {isPlaying &&
                      currentTrack?.id ===
                        (album.tracks?.[0]?.id || album.id) ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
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
              <button
                onClick={syncCollection}
                className="mt-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Sync your Discogs collection
              </button>
            </div>
          )}
        </div>

        {/* Recent Scrobbles */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Recent Scrobbles
            </h2>
            <Link
              to="/scrobble"
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              View all
            </Link>
          </div>

          {scrobbles.length > 0 ? (
            <div className="space-y-3">
              {scrobbles.slice(0, 5).map((scrobble) => (
                <div
                  key={scrobble.id}
                  className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <div className="flex-shrink-0 w-10 h-10 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center">
                    <Music className="h-5 w-5 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {scrobble.track}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      {scrobble.artist} • {scrobble.album}
                    </p>
                  </div>
                  <div className="flex-shrink-0 text-xs text-gray-500 dark:text-gray-400">
                    {formatDistanceToNow(new Date(scrobble.timestamp), {
                      addSuffix: true,
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Scissors className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">
                No scrobbles yet.
              </p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                Start playing tracks to scrobble them to Last.fm
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Top Genres and Artists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Genres */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Top Genres
          </h2>
          {getTopGenres().length > 0 ? (
            <div className="space-y-3">
              {getTopGenres().map(({ genre, count }) => (
                <div key={genre} className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">
                    {genre}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {count} albums
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-4">
              No genre data available
            </p>
          )}
        </div>

        {/* Top Artists */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Top Artists
          </h2>
          {getTopArtists().length > 0 ? (
            <div className="space-y-3">
              {getTopArtists().map(({ artist, count }) => (
                <div key={artist} className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">
                    {artist}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {count} albums
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-4">
              No artist data available
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
