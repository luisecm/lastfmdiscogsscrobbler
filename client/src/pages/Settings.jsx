import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import {
  Disc,
  Music,
  Save,
  CheckCircle,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";

function Settings() {
  const [discogsConfig, setDiscogsConfig] = useState({
    consumerKey: "",
    consumerSecret: "",
    username: "",
  });

  const [lastfmConfig, setLastfmConfig] = useState({
    apiKey: "",
    apiSecret: "",
    username: "",
    password: "",
  });

  const [showPasswords, setShowPasswords] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [discogsConfigured, setDiscogsConfigured] = useState(false);
  const [lastfmConfigured, setLastfmConfigured] = useState(false);

  useEffect(() => {
    // Load existing configuration from localStorage
    const discogsKey = localStorage.getItem("discogs_consumer_key");
    const discogsSecret = localStorage.getItem("discogs_consumer_secret");
    const discogsUsername = localStorage.getItem("discogs_username");
    const lastfmKey = localStorage.getItem("lastfm_api_key");
    const lastfmSecret = localStorage.getItem("lastfm_api_secret");
    const lastfmUsername = localStorage.getItem("lastfm_username");

    if (discogsKey && discogsSecret && discogsUsername) {
      setDiscogsConfig({
        consumerKey: discogsKey,
        consumerSecret: discogsSecret,
        username: discogsUsername,
      });
      setDiscogsConfigured(true);
    }

    if (lastfmKey && lastfmSecret && lastfmUsername) {
      setLastfmConfig({
        apiKey: lastfmKey,
        apiSecret: lastfmSecret,
        username: lastfmUsername,
        password: "",
      });
      setLastfmConfigured(true);
    }
  }, []);

  const handleDiscogsSave = async () => {
    if (
      !discogsConfig.consumerKey ||
      !discogsConfig.consumerSecret ||
      !discogsConfig.username
    ) {
      toast.error("Please fill in all Discogs fields");
      return;
    }

    setIsLoading(true);
    try {
      // Test the Discogs API connection
      const response = await fetch(
        `/api/discogs/collection?username=${discogsConfig.username}`
      );

      if (response.ok) {
        // Save to localStorage
        localStorage.setItem("discogs_consumer_key", discogsConfig.consumerKey);
        localStorage.setItem(
          "discogs_consumer_secret",
          discogsConfig.consumerSecret
        );
        localStorage.setItem("discogs_username", discogsConfig.username);
        localStorage.setItem("discogs_configured", "true");

        setDiscogsConfigured(true);
        toast.success("Discogs configuration saved successfully!");
      } else {
        const error = await response.json();
        toast.error(`Discogs test failed: ${error.error}`);
      }
    } catch (error) {
      toast.error("Failed to test Discogs connection");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLastfmSave = async () => {
    if (
      !lastfmConfig.apiKey ||
      !lastfmConfig.apiSecret ||
      !lastfmConfig.username ||
      !lastfmConfig.password
    ) {
      toast.error("Please fill in all Last.fm fields");
      return;
    }

    setIsLoading(true);
    try {
      // Test the Last.fm API connection
      const response = await fetch("/api/lastfm/auth");

      if (response.ok) {
        // Save to localStorage
        localStorage.setItem("lastfm_api_key", lastfmConfig.apiKey);
        localStorage.setItem("lastfm_api_secret", lastfmConfig.apiSecret);
        localStorage.setItem("lastfm_username", lastfmConfig.username);
        localStorage.setItem("lastfm_configured", "true");

        setLastfmConfigured(true);
        toast.success("Last.fm configuration saved successfully!");
      } else {
        const error = await response.json();
        toast.error(`Last.fm test failed: ${error.error}`);
      }
    } catch (error) {
      toast.error("Failed to test Last.fm connection");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDiscogsReset = () => {
    setDiscogsConfig({ consumerKey: "", consumerSecret: "", username: "" });
    setDiscogsConfigured(false);
    localStorage.removeItem("discogs_consumer_key");
    localStorage.removeItem("discogs_consumer_secret");
    localStorage.removeItem("discogs_username");
    localStorage.removeItem("discogs_configured");
    toast.success("Discogs configuration reset");
  };

  const handleLastfmReset = () => {
    setLastfmConfig({ apiKey: "", apiSecret: "", username: "", password: "" });
    setLastfmConfigured(false);
    localStorage.removeItem("lastfm_api_key");
    localStorage.removeItem("lastfm_api_secret");
    localStorage.removeItem("lastfm_username");
    localStorage.removeItem("lastfm_configured");
    toast.success("Last.fm configuration reset");
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Settings
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Configure your Discogs and Last.fm API credentials to get started.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Discogs Configuration */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center mb-6">
            <Disc className="h-8 w-8 text-blue-600 mr-3" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Discogs Configuration
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Connect to your Discogs account
              </p>
            </div>
            {discogsConfigured && (
              <CheckCircle className="h-6 w-6 text-green-500 ml-auto" />
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Consumer Key
              </label>
              <input
                type="text"
                value={discogsConfig.consumerKey}
                onChange={(e) =>
                  setDiscogsConfig({
                    ...discogsConfig,
                    consumerKey: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Discogs consumer key"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Consumer Secret
              </label>
              <input
                type="text"
                value={discogsConfig.consumerSecret}
                onChange={(e) =>
                  setDiscogsConfig({
                    ...discogsConfig,
                    consumerSecret: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Discogs consumer secret"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Username
              </label>
              <input
                type="text"
                value={discogsConfig.username}
                onChange={(e) =>
                  setDiscogsConfig({
                    ...discogsConfig,
                    username: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Discogs username"
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={handleDiscogsSave}
                disabled={isLoading}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 flex items-center justify-center"
              >
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </>
                )}
              </button>

              {discogsConfigured && (
                <button
                  onClick={handleDiscogsReset}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>How to get your Discogs API credentials:</strong>
              <br />
              1. Go to{" "}
              <a
                href="https://www.discogs.com/settings/developers"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Discogs Developer Settings
              </a>
              <br />
              2. Create a new application
              <br />
              3. Copy your Consumer Key and Consumer Secret
            </p>
          </div>
        </div>

        {/* Last.fm Configuration */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center mb-6">
            <Music className="h-8 w-8 text-red-600 mr-3" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Last.fm Configuration
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Connect to your Last.fm account
              </p>
            </div>
            {lastfmConfigured && (
              <CheckCircle className="h-6 w-6 text-green-500 ml-auto" />
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                API Key
              </label>
              <input
                type="text"
                value={lastfmConfig.apiKey}
                onChange={(e) =>
                  setLastfmConfig({ ...lastfmConfig, apiKey: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Last.fm API key"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                API Secret
              </label>
              <input
                type="text"
                value={lastfmConfig.apiSecret}
                onChange={(e) =>
                  setLastfmConfig({
                    ...lastfmConfig,
                    apiSecret: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Last.fm API secret"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Username
              </label>
              <input
                type="text"
                value={lastfmConfig.username}
                onChange={(e) =>
                  setLastfmConfig({ ...lastfmConfig, username: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-gray-700 dark:text-white"
                placeholder="Your Last.fm username"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPasswords ? "text" : "password"}
                  value={lastfmConfig.password}
                  onChange={(e) =>
                    setLastfmConfig({
                      ...lastfmConfig,
                      password: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 pr-10 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-gray-700 dark:text-white"
                  placeholder="Your Last.fm password"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4 text-gray-400" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={handleLastfmSave}
                disabled={isLoading}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 flex items-center justify-center"
              >
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </>
                )}
              </button>

              {lastfmConfigured && (
                <button
                  onClick={handleLastfmReset}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 rounded-md">
            <p className="text-sm text-red-800 dark:text-red-200">
              <strong>How to get your Last.fm API credentials:</strong>
              <br />
              1. Go to{" "}
              <a
                href="https://www.last.fm/api/account/create"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Last.fm API Applications
              </a>
              <br />
              2. Create a new application
              <br />
              3. Copy your API Key and API Secret
            </p>
          </div>
        </div>
      </div>

      {/* Status Section */}
      <div className="mt-8 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Connection Status
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center p-3 rounded-md bg-gray-50 dark:bg-gray-700">
            <Disc
              className={`h-5 w-5 mr-3 ${
                discogsConfigured ? "text-green-500" : "text-gray-400"
              }`}
            />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                Discogs
              </p>
              <p
                className={`text-sm ${
                  discogsConfigured
                    ? "text-green-600 dark:text-green-400"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {discogsConfigured ? "Connected" : "Not configured"}
              </p>
            </div>
          </div>

          <div className="flex items-center p-3 rounded-md bg-gray-50 dark:bg-gray-700">
            <Music
              className={`h-5 w-5 mr-3 ${
                lastfmConfigured ? "text-green-500" : "text-gray-400"
              }`}
            />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                Last.fm
              </p>
              <p
                className={`text-sm ${
                  lastfmConfigured
                    ? "text-green-600 dark:text-green-400"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {lastfmConfigured ? "Connected" : "Not configured"}
              </p>
            </div>
          </div>
        </div>

        {discogsConfigured && lastfmConfigured && (
          <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/20 rounded-md">
            <div className="flex items-center">
              <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
              <p className="text-green-800 dark:text-green-200 font-medium">
                All services configured! You can now start scrobbling your
                collection.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Settings;
