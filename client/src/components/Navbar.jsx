import { useState } from "react";
import { Menu, Sun, Moon, Disc3 } from "lucide-react";
import { useCollection } from "../contexts/CollectionContext";
import { useScrobble } from "../contexts/ScrobbleContext";

const Navbar = ({ onMenuClick }) => {
  const [darkMode, setDarkMode] = useState(() => {
    return (
      localStorage.getItem("darkMode") === "true" ||
      window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  });

  const { currentTrack, isPlaying } = useScrobble();
  const { stats } = useCollection();

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem("darkMode", newMode);

    if (newMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  // Apply dark mode on mount
  useState(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    }
  });

  return (
    <nav className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Left side - Logo and Menu button */}
          <div className="flex items-center">
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="flex items-center ml-4 lg:ml-0">
              <Disc3 className="h-8 w-8 text-blue-600" />
              <h1 className="ml-2 text-xl font-bold text-gray-900 dark:text-white">
                ScrobblerLuis
              </h1>
            </div>
          </div>

          {/* Center - Now Playing */}
          {isPlaying && currentTrack && (
            <div className="hidden md:flex items-center space-x-3 bg-blue-50 dark:bg-blue-900/20 px-4 py-2 rounded-full">
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
              <span className="text-sm text-blue-900 dark:text-blue-100 font-medium">
                Now Playing: {currentTrack.title}
              </span>
            </div>
          )}

          {/* Right side - Stats and Dark mode toggle */}
          <div className="flex items-center space-x-4">
            {/* Collection Stats */}
            <div className="hidden sm:flex items-center space-x-4 text-sm text-gray-600 dark:text-gray-400">
              <span>{stats.totalAlbums} albums</span>
              <span>{stats.totalTracks} tracks</span>
            </div>

            {/* Dark mode toggle */}
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 transition-colors"
            >
              {darkMode ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
