import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

const OAuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("Processing OAuth callback...");
  const [error, setError] = useState("");

  useEffect(() => {
    const processCallback = async () => {
      try {
        const oauthToken = searchParams.get("oauth_token");
        const oauthVerifier = searchParams.get("oauth_verifier");

        if (!oauthToken || !oauthVerifier) {
          setError("Missing OAuth parameters");
          setStatus("OAuth callback failed");
          return;
        }

        setStatus("Exchanging OAuth tokens...");

        // Call the backend to exchange the request token for access token
        const response = await fetch('/api/discogs/complete-oauth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            oauth_token: oauthToken,
            oauth_verifier: oauthVerifier,
          }),
        });
        const data = await response.json();

        if (response.ok) {
          setStatus("OAuth authentication successful! Redirecting to dashboard...");
          setTimeout(() => {
            navigate("/dashboard");
          }, 2000);
        } else {
          setError(data.error || "Failed to complete OAuth authentication");
          setStatus("OAuth callback failed");
        }
      } catch (err) {
        setError("Failed to process OAuth callback");
        setStatus("OAuth callback failed");
        console.error("OAuth callback error:", err);
      }
    };

    processCallback();
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-4">
            OAuth Callback
          </h1>
          
          {error ? (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          ) : (
            <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded">
              {status}
            </div>
          )}

          {error && (
            <button
              onClick={() => navigate("/auth")}
              className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition-colors"
            >
              Back to Authentication
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OAuthCallback;
