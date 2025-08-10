import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Auth = () => {
  const [authUrl, setAuthUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [accessTokenSecret, setAccessTokenSecret] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isOAuth, setIsOAuth] = useState(false);
  const [requestToken, setRequestToken] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    getAuthUrl();
  }, []);

  const getAuthUrl = async () => {
    try {
      const response = await fetch("/api/discogs/auth");
      const data = await response.json();

      if (data.authUrl) {
        setAuthUrl(data.authUrl);
        setInstructions(data.instructions || "");

        if (data.fallback) {
          setIsOAuth(false);
        } else if (data.requestToken) {
          setIsOAuth(true);
          setRequestToken(data.requestToken);
        }
      } else {
        setError(data.error || "Failed to get authorization URL");
      }
    } catch (err) {
      setError("Failed to connect to server");
    }
  };

  const handleOAuthRedirect = () => {
    if (authUrl && isOAuth) {
      window.location.href = authUrl;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/discogs/set-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          access_token: accessToken,
          access_token_secret: accessTokenSecret,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess("Token stored successfully! Redirecting...");
        setTimeout(() => {
          navigate("/dashboard");
        }, 2000);
      } else {
        setError(data.error || "Failed to store token");
      }
    } catch (err) {
      setError("Failed to connect to server");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h1 className="text-center text-3xl font-extrabold text-gray-900">
            Discogs Authentication
          </h1>
          <p className="text-center text-gray-600 mt-2">
            To access your Discogs collection, you need to authenticate with
            Discogs.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
            {success}
          </div>
        )}

        {isOAuth && authUrl && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-lg font-medium text-blue-900 mb-2">
              OAuth Authentication
            </h3>
            <p className="text-blue-700 mb-4">
              Click the button below to authenticate with Discogs using OAuth.
            </p>
            <button
              onClick={handleOAuthRedirect}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition-colors"
            >
              Authenticate with Discogs
            </button>
            <p className="text-sm text-blue-600 mt-2">
              After authentication, you'll be redirected back to complete the
              setup.
            </p>
          </div>
        )}

        {!isOAuth && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-medium text-yellow-900 mb-2">
              Manual Token Entry
            </h3>
            <p className="text-yellow-700 mb-4">
              {instructions ||
                "Please enter your Discogs access token and secret manually."}
            </p>
            {authUrl && (
              <a
                href={authUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 underline"
              >
                Open Discogs Developer Settings
              </a>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="accessToken"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Access Token
            </label>
            <input
              type="text"
              id="accessToken"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter your Discogs access token"
              required
            />
          </div>

          <div>
            <label
              htmlFor="accessTokenSecret"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Access Token Secret
            </label>
            <input
              type="text"
              id="accessTokenSecret"
              value={accessTokenSecret}
              onChange={(e) => setAccessTokenSecret(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter your Discogs access token secret"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-2 px-4 rounded transition-colors"
          >
            {isSubmitting ? "Storing Token..." : "Connect to Discogs"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Auth;
