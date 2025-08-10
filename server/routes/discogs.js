const express = require("express");
const axios = require("axios");
const crypto = require("crypto");
const { getDatabase } = require("../database/init");
const router = express.Router();

// Discogs API base URL
const DISCOGS_API_BASE = "https://api.discogs.com";
const DISCOGS_OAUTH_BASE = "https://www.discogs.com";

// Store OAuth state temporarily (in production, use Redis or similar)
global.discogsOAuthState = global.discogsOAuthState || {};

// Clean up expired OAuth state entries every 5 minutes
if (!global.discogsOAuthCleanupInterval) {
  global.discogsOAuthCleanupInterval = setInterval(() => {
    const now = Date.now();
    Object.keys(global.discogsOAuthState).forEach((token) => {
      if (now - global.discogsOAuthState[token].timestamp > 300000) {
        // 5 minutes
        delete global.discogsOAuthState[token];
      }
    });
  }, 300000); // 5 minutes
}

router.get("/auth", async (req, res) => {
  try {
    const consumerKey = process.env.DISCOGS_CONSUMER_KEY;
    const consumerSecret = process.env.DISCOGS_CONSUMER_SECRET;

    if (!consumerKey || !consumerSecret) {
      return res
        .status(500)
        .json({ error: "Discogs API credentials not configured" });
    }

    // Generate OAuth 1.0a parameters
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = crypto.randomBytes(16).toString("hex");
    const oauth_token = ""; // Empty for request token
    const oauth_callback = `${req.protocol}://${req.get(
      "host"
    )}/oauth/callback`;

    // Create OAuth signature base string
    const params = {
      oauth_consumer_key: consumerKey,
      oauth_nonce: nonce,
      oauth_signature_method: "HMAC-SHA1",
      oauth_timestamp: timestamp,
      oauth_version: "1.0",
      oauth_callback: oauth_callback,
    };

    // Sort parameters alphabetically
    const sortedParams = Object.keys(params)
      .sort()
      .map((key) => `${key}=${encodeURIComponent(params[key])}`)
      .join("&");

    const signatureBaseString = [
      "POST",
      encodeURIComponent(`${DISCOGS_OAUTH_BASE}/oauth/request_token`),
      encodeURIComponent(sortedParams),
    ].join("&");

    // Create signature
    const signingKey = `${encodeURIComponent(consumerSecret)}&`;
    const signature = crypto
      .createHmac("sha1", signingKey)
      .update(signatureBaseString)
      .digest("base64");

    // Add signature to params
    params.oauth_signature = signature;

    // Create Authorization header
    const authHeader = `OAuth ${Object.keys(params)
      .map((key) => `${key}="${encodeURIComponent(params[key])}"`)
      .join(", ")}`;

    try {
      const response = await axios.post(
        `${DISCOGS_OAUTH_BASE}/oauth/request_token`,
        {},
        {
          headers: {
            Authorization: authHeader,
            "User-Agent": "ScrobblerLuis/1.0",
          },
        }
      );

      // Parse response (format: oauth_token=xxx&oauth_token_secret=yyy&oauth_callback_confirmed=true)
      const responseParams = new URLSearchParams(response.data);
      const requestToken = responseParams.get("oauth_token");
      const requestTokenSecret = responseParams.get("oauth_token_secret");

      if (!requestToken || !requestTokenSecret) {
        throw new Error("Invalid response from Discogs OAuth");
      }

      // Store request token secret temporarily
      global.discogsOAuthState[requestToken] = {
        requestTokenSecret,
        timestamp: Date.now(),
      };

      // Generate authorization URL
      const authUrl = `${DISCOGS_OAUTH_BASE}/oauth/authorize?oauth_token=${requestToken}`;

      res.json({
        authUrl,
        requestToken,
        message: "Please visit the authorization URL to complete OAuth",
      });
    } catch (oauthError) {
      console.error(
        "OAuth request token error:",
        oauthError.response?.data || oauthError.message
      );

      // Fallback to manual token entry if OAuth fails
      res.json({
        authUrl: "https://www.discogs.com/settings/developers",
        message: "OAuth failed, please use manual token entry",
        instructions:
          "1. Go to Discogs Developer Settings\n2. Create a new application\n3. Copy the access token and secret\n4. Use the form below to enter them manually",
        fallback: true,
      });
    }
  } catch (error) {
    console.error("Error generating OAuth URL:", error);
    res.status(500).json({ error: "Failed to generate OAuth URL" });
  }
});

// Set token manually (for testing)
router.post("/set-token", (req, res) => {
  try {
    const { access_token, access_token_secret } = req.body;

    if (!access_token || !access_token_secret) {
      return res
        .status(400)
        .json({ error: "Access token and secret are required" });
    }

    const database = getDatabase();
    database.run(
      "INSERT OR REPLACE INTO users (username, discogs_token, discogs_token_secret) VALUES (?, ?, ?)",
      ["default_user", access_token, access_token_secret],
      (err) => {
        if (err) {
          console.error("Error storing tokens:", err);
          return res.status(500).json({ error: "Failed to store tokens" });
        }

        res.json({
          message: "Discogs token stored successfully",
          access_token: access_token,
        });
      }
    );
  } catch (error) {
    console.error("Error setting token:", error);
    res.status(500).json({
      error: "Failed to set token",
      details: error.message,
    });
  }
});

// OAuth callback handler
// Frontend callback route
router.get("/callback", async (req, res) => {
  try {
    const { oauth_token, oauth_verifier } = req.query;

    if (!oauth_token || !oauth_verifier) {
      return res.status(400).json({ error: "Missing OAuth parameters" });
    }

    const state = global.discogsOAuthState[oauth_token];
    if (!state) {
      return res.status(400).json({ error: "Invalid OAuth state" });
    }

    // Check if state is expired
    if (Date.now() - state.timestamp > 300000) {
      // 5 minutes
      return res.status(400).json({ error: "OAuth state expired" });
    }

    // Exchange request token for access token using OAuth 1.0a
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = crypto.randomBytes(16).toString("hex");

    const accessParams = {
      oauth_consumer_key: process.env.DISCOGS_CONSUMER_KEY,
      oauth_token: oauth_token,
      oauth_verifier: oauth_verifier,
      oauth_signature_method: "HMAC-SHA1",
      oauth_timestamp: timestamp,
      oauth_nonce: nonce,
      oauth_version: "1.0",
    };

    // Create OAuth signature for access token request
    const sortedAccessParams = Object.keys(accessParams)
      .sort()
      .map((key) => `${key}=${encodeURIComponent(accessParams[key])}`)
      .join("&");

    const accessSignatureBaseString = [
      "POST",
      encodeURIComponent(`${DISCOGS_OAUTH_BASE}/oauth/access_token`),
      encodeURIComponent(sortedAccessParams),
    ].join("&");

    const accessSigningKey = `${encodeURIComponent(
      process.env.DISCOGS_CONSUMER_SECRET
    )}&${encodeURIComponent(state.requestTokenSecret)}`;
    const accessSignature = crypto
      .createHmac("sha1", accessSigningKey)
      .update(accessSignatureBaseString)
      .digest("base64");

    accessParams.oauth_signature = accessSignature;

    const accessAuthHeader = `OAuth ${Object.keys(accessParams)
      .map((key) => `${key}="${encodeURIComponent(accessParams[key])}"`)
      .join(", ")}`;

    const response = await axios.post(
      `${DISCOGS_OAUTH_BASE}/oauth/access_token`,
      {},
      {
        headers: {
          Authorization: accessAuthHeader,
          "User-Agent": "ScrobblerLuis/1.0",
        },
      }
    );

    // Parse the response to get access token and secret
    const responseData = new URLSearchParams(response.data);
    const accessToken = responseData.get("oauth_token");
    const accessTokenSecret = responseData.get("oauth_token_secret");

    if (!accessToken || !accessTokenSecret) {
      return res.status(500).json({ error: "Failed to get access token" });
    }

    // Store tokens in database
    const database = getDatabase();
    database.run(
      "INSERT OR REPLACE INTO users (username, discogs_token, discogs_token_secret) VALUES (?, ?, ?)",
      ["default_user", accessToken, accessTokenSecret],
      (err) => {
        if (err) {
          console.error("Error storing tokens:", err);
          return res.status(500).json({ error: "Failed to store tokens" });
        }

        // Clean up OAuth state
        delete global.discogsOAuthState[oauth_token];

        res.json({
          message: "Discogs authentication successful",
          access_token: accessToken,
        });
      }
    );
  } catch (error) {
    console.error("OAuth callback error:", error);
    res.status(500).json({
      error: "OAuth authentication failed",
      details: error.message,
    });
  }
});

// Get user's Discogs collection (requires OAuth)
router.get("/collection", async (req, res) => {
  try {
    const { username } = req.query;

    if (!username) {
      return res.status(400).json({ error: "Username is required" });
    }

    // Get OAuth tokens from database
    const database = getDatabase();
    database.get(
      "SELECT discogs_token, discogs_token_secret FROM users LIMIT 1",
      async (err, row) => {
        if (err) {
          return res.status(500).json({ error: "Database error" });
        }

        if (!row || !row.discogs_token || !row.discogs_token_secret) {
          return res.status(401).json({
            error: "Discogs OAuth authentication required",
            message:
              "Please authenticate with Discogs first using /api/discogs/auth",
          });
        }

        try {
          // Fetch user's collection from Discogs using OAuth
          const response = await axios.get(
            `${DISCOGS_API_BASE}/users/${username}/collection/folders/0/releases`,
            {
              headers: {
                "User-Agent": "ScrobblerLuis/1.0",
                Authorization: `OAuth oauth_consumer_key="${process.env.DISCOGS_CONSUMER_KEY}", oauth_token="${row.discogs_token}"`,
              },
              params: {
                per_page: 100,
                page: req.query.page || 1,
              },
            }
          );

          const collection = response.data.releases.map((release) => ({
            discogs_id: release.id,
            title: release.basic_information.title,
            artist:
              release.basic_information.artists[0]?.name || "Unknown Artist",
            year: release.basic_information.year,
            format: release.basic_information.formats?.[0]?.name || "Unknown",
            genre: release.basic_information.genres?.[0] || "Unknown",
            cover_image: release.basic_information.cover_image,
            discogs_url: `https://www.discogs.com/release/${release.id}`,
            date_added: release.date_added,
          }));

          res.json({
            releases: collection,
            pagination: response.data.pagination,
          });
        } catch (apiError) {
          console.error("Error fetching Discogs collection:", apiError);

          if (apiError.response?.status === 403) {
            return res.status(403).json({
              error: "Access denied to collection",
              message:
                "Collection may be private or OAuth tokens expired. Please re-authenticate.",
            });
          }

          if (apiError.response?.status === 404) {
            return res.status(404).json({
              error: "User not found or collection is private",
            });
          }

          res.status(500).json({
            error: "Failed to fetch collection from Discogs",
            details: apiError.message,
          });
        }
      }
    );
  } catch (error) {
    console.error("Error in collection route:", error);
    res.status(500).json({
      error: "Failed to fetch collection",
      details: error.message,
    });
  }
});

// Get detailed release information including tracks
router.get("/release/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const consumerKey = process.env.DISCOGS_CONSUMER_KEY;
    const consumerSecret = process.env.DISCOGS_CONSUMER_SECRET;

    if (!consumerKey || !consumerSecret) {
      return res
        .status(500)
        .json({ error: "Discogs API credentials not configured" });
    }

    // Fetch release details from Discogs
    const response = await axios.get(`${DISCOGS_API_BASE}/releases/${id}`, {
      headers: {
        "User-Agent": "ScrobblerLuis/1.0",
        Authorization: `Discogs key=${consumerKey}, secret=${consumerSecret}`,
      },
    });

    const release = response.data;

    // Extract track information
    const tracks = [];
    if (release.tracklist) {
      release.tracklist.forEach((track) => {
        tracks.push({
          discogs_track_id: track.id,
          title: track.title,
          duration: track.duration,
          position: track.position,
          side: track.type_ === "heading" ? null : track.type_,
        });
      });
    }

    const releaseData = {
      discogs_id: release.id,
      title: release.title,
      artist: release.artists?.[0]?.name || "Unknown Artist",
      year: release.year,
      format: release.formats?.[0]?.name || "Unknown",
      genre: release.genres?.[0] || "Unknown",
      cover_image: release.images?.[0]?.uri || null,
      discogs_url: `https://www.discogs.com/release/${release.id}`,
      tracks: tracks,
      country: release.country,
      notes: release.notes,
      styles: release.styles,
    };

    res.json(releaseData);
  } catch (error) {
    console.error("Error fetching release details:", error);

    if (error.response?.status === 404) {
      return res.status(404).json({ error: "Release not found" });
    }

    res.status(500).json({
      error: "Failed to fetch release details from Discogs",
      details: error.message,
    });
  }
});

// Search Discogs for releases
router.get("/search", async (req, res) => {
  try {
    const { q, type = "release", page = 1, per_page = 20 } = req.query;

    if (!q) {
      return res.status(400).json({ error: "Search query is required" });
    }

    const consumerKey = process.env.DISCOGS_CONSUMER_KEY;
    const consumerSecret = process.env.DISCOGS_CONSUMER_SECRET;

    if (!consumerKey || !consumerSecret) {
      return res
        .status(500)
        .json({ error: "Discogs API credentials not configured" });
    }

    const response = await axios.get(`${DISCOGS_API_BASE}/database/search`, {
      headers: {
        "User-Agent": "ScrobblerLuis/1.0",
        Authorization: `Discogs key=${consumerKey}, secret=${consumerSecret}`,
      },
      params: {
        q,
        type,
        page,
        per_page,
      },
    });

    const results = response.data.results.map((result) => ({
      id: result.id,
      title: result.title,
      artist: result.artist || result.title,
      year: result.year,
      format: result.format?.[0] || "Unknown",
      genre: result.genre?.[0] || "Unknown",
      cover_image: result.cover_image,
      discogs_url: `https://www.discogs.com/${result.type}/${result.id}`,
      type: result.type,
    }));

    res.json({
      results,
      pagination: response.data.pagination,
    });
  } catch (error) {
    console.error("Error searching Discogs:", error);
    res.status(500).json({
      error: "Failed to search Discogs",
      details: error.message,
    });
  }
});

// Sync user's collection to local database
router.post("/sync", async (req, res) => {
  try {
    const { username } = req.body;

    if (!username) {
      return res.status(400).json({ error: "Username is required" });
    }

    const database = getDatabase();

    // Get OAuth tokens from database
    database.get(
      "SELECT discogs_token, discogs_token_secret FROM users LIMIT 1",
      async (err, row) => {
        if (err) {
          return res.status(500).json({ error: "Database error" });
        }

        if (!row || !row.discogs_token || !row.discogs_token_secret) {
          return res.status(401).json({
            error: "Discogs OAuth authentication required",
            message:
              "Please authenticate with Discogs first using /api/discogs/auth",
          });
        }

        try {
          // Send initial response to client
          res.json({
            message: "Collection sync started",
            status: "processing",
            estimatedTime: "2-3 minutes for large collections",
          });

          // Fetch all pages of the collection using OAuth with rate limiting
          let allReleases = [];
          let page = 1;
          let hasMore = true;
          let totalPages = 0;

          // Rate limiting: Discogs allows 60 requests per minute
          const RATE_LIMIT_DELAY = 1100; // 1.1 seconds between requests (safe margin)

          while (hasMore) {
            try {
              const response = await axios.get(
                `${DISCOGS_API_BASE}/users/${username}/collection/folders/0/releases`,
                {
                  headers: {
                    "User-Agent": "ScrobblerLuis/1.0",
                    Authorization: `OAuth oauth_consumer_key="${process.env.DISCOGS_CONSUMER_KEY}", oauth_token="${row.discogs_token}"`,
                  },
                  params: {
                    per_page: 100,
                    page: page,
                  },
                }
              );

              const releases = response.data.releases;
              allReleases = allReleases.concat(releases);

              if (page === 1) {
                totalPages = response.data.pagination.pages;
              }

              hasMore = page < response.data.pagination.pages;
              page++;

              // Send progress update via WebSocket
              if (global.io) {
                global.io.emit("sync-progress", {
                  type: "collection-fetch",
                  current: page - 1,
                  total: totalPages,
                  message: `Fetched page ${page - 1} of ${totalPages}`,
                });
              }

              // Rate limiting delay
              if (hasMore) {
                await new Promise((resolve) =>
                  setTimeout(resolve, RATE_LIMIT_DELAY)
                );
              }
            } catch (error) {
              if (error.response && error.response.status === 429) {
                // Rate limit hit - wait longer and retry
                console.log(
                  `Rate limit hit on page ${page}, waiting 2 minutes...`
                );

                if (global.io) {
                  global.io.emit("sync-progress", {
                    type: "rate-limit",
                    message:
                      "Rate limit reached, waiting 2 minutes before continuing...",
                    current: page - 1,
                    total: totalPages,
                  });
                }

                await new Promise((resolve) => setTimeout(resolve, 120000)); // Wait 2 minutes
                continue; // Retry the same page
              } else {
                throw error; // Re-throw other errors
              }
            }
          }

          // Begin transaction
          database.serialize(() => {
            database.run("BEGIN TRANSACTION");

            try {
              // Clear existing collection for this user
              database.run(
                "DELETE FROM collections WHERE discogs_id IN (SELECT discogs_id FROM collections)"
              );
              database.run(
                "DELETE FROM tracks WHERE collection_id NOT IN (SELECT id FROM collections)"
              );

              // Insert new collection data
              allReleases.forEach((release) => {
                const releaseData = {
                  discogs_id: release.id,
                  title: release.basic_information.title,
                  artist:
                    release.basic_information.artists[0]?.name ||
                    "Unknown Artist",
                  year: release.basic_information.year,
                  format:
                    release.basic_information.formats?.[0]?.name || "Unknown",
                  genre: release.basic_information.genres?.[0] || "Unknown",
                  cover_image: release.basic_information.cover_image,
                  discogs_url: `https://www.discogs.com/release/${release.id}`,
                  date_added: release.date_added,
                };

                database.run(
                  `
                  INSERT INTO collections (discogs_id, title, artist, year, format, genre, cover_image, discogs_url)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `,
                  [
                    releaseData.discogs_id,
                    releaseData.title,
                    releaseData.artist,
                    releaseData.year,
                    releaseData.format,
                    releaseData.genre,
                    releaseData.cover_image,
                    releaseData.discogs_url,
                  ],
                  function (err) {
                    if (err) {
                      console.error("Error inserting collection:", err);
                      throw err;
                    }

                    const collectionId = this.lastID;

                    // Fetch and insert tracks for this release
                    fetchAndInsertTracks(database, collectionId, release.id);
                  }
                );
              });

              database.run("COMMIT");

              // Note: Response already sent at the beginning, so we don't send another one here
              console.log(
                `Collection sync completed successfully with ${allReleases.length} releases`
              );
            } catch (error) {
              database.run("ROLLBACK");
              throw error;
            }
          });
        } catch (error) {
          console.error("Error syncing collection:", error);
          res.status(500).json({
            error: "Failed to sync collection",
            details: error.message,
          });
        }
      }
    );
  } catch (error) {
    console.error("Error syncing collection:", error);
    res.status(500).json({
      error: "Failed to sync collection",
      details: error.message,
    });
  }
});

// Check if user is authenticated
router.get("/check-auth", (req, res) => {
  try {
    const database = getDatabase();

    database.get(
      "SELECT discogs_token, discogs_token_secret FROM users LIMIT 1",
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: "Database error" });
        }

        if (row && row.discogs_token && row.discogs_token_secret) {
          res.json({ authenticated: true });
        } else {
          res.json({ authenticated: false });
        }
      }
    );
  } catch (error) {
    console.error("Error checking auth:", error);
    res.status(500).json({ error: "Failed to check authentication" });
  }
});

// Test endpoint to verify OAuth tokens work
router.get("/test-auth", async (req, res) => {
  try {
    const database = getDatabase();

    database.get(
      "SELECT discogs_token, discogs_token_secret FROM users LIMIT 1",
      async (err, row) => {
        if (err) {
          return res.status(500).json({ error: "Database error" });
        }

        if (!row || !row.discogs_token || !row.discogs_token_secret) {
          return res.status(401).json({ error: "No OAuth tokens found" });
        }

        try {
          // Test the tokens by making a simple API call
          const timestamp = Math.floor(Date.now() / 1000);
          const nonce = crypto.randomBytes(16).toString("hex");

          const params = {
            oauth_consumer_key: process.env.DISCOGS_CONSUMER_KEY,
            oauth_token: row.discogs_token,
            oauth_signature_method: "HMAC-SHA1",
            oauth_timestamp: timestamp,
            oauth_nonce: nonce,
            oauth_version: "1.0",
          };

          const sortedParams = Object.keys(params)
            .sort()
            .map((key) => `${key}=${encodeURIComponent(params[key])}`)
            .join("&");

          const signatureBaseString = [
            "GET",
            encodeURIComponent(`${DISCOGS_API_BASE}/oauth/identity`),
            encodeURIComponent(sortedParams),
          ].join("&");

          const signingKey = `${encodeURIComponent(
            process.env.DISCOGS_CONSUMER_SECRET
          )}&${encodeURIComponent(row.discogs_token_secret)}`;
          const signature = crypto
            .createHmac("sha1", signingKey)
            .update(signatureBaseString)
            .digest("base64");

          params.oauth_signature = signature;

          const authHeader = `OAuth ${Object.keys(params)
            .map((key) => `${key}="${encodeURIComponent(params[key])}"`)
            .join(", ")}`;

          const response = await axios.get(
            `${DISCOGS_API_BASE}/oauth/identity`,
            {
              headers: {
                Authorization: authHeader,
                "User-Agent": "ScrobblerLuis/1.0",
              },
            }
          );

          res.json({
            authenticated: true,
            user: response.data,
            message: "OAuth tokens are working correctly",
          });
        } catch (apiError) {
          console.error(
            "API test error:",
            apiError.response?.data || apiError.message
          );
          res.status(401).json({
            error: "OAuth tokens are invalid or expired",
            details: apiError.response?.data || apiError.message,
          });
        }
      }
    );
  } catch (error) {
    console.error("Error testing auth:", error);
    res.status(500).json({ error: "Failed to test authentication" });
  }
});

// Helper function to fetch and insert tracks for a release
async function fetchAndInsertTracks(database, collectionId, discogsId) {
  try {
    const response = await axios.get(
      `${DISCOGS_API_BASE}/releases/${discogsId}`,
      {
        headers: {
          "User-Agent": "ScrobblerLuis/1.0",
        },
      }
    );

    const tracks = response.data.tracklist || [];
    tracks.forEach((track) => {
      database.run(
        `
        INSERT INTO tracks (collection_id, title, duration, position, discogs_id)
        VALUES (?, ?, ?, ?, ?)
      `,
        [collectionId, track.title, track.duration, track.position, discogsId]
      );
    });
  } catch (error) {
    console.error(`Error fetching tracks for release ${discogsId}:`, error);
  }
}

// API route for frontend to call to complete OAuth
router.post("/complete-oauth", async (req, res) => {
  try {
    const { oauth_token, oauth_verifier } = req.body;

    if (!oauth_token || !oauth_verifier) {
      return res.status(400).json({ error: "Missing OAuth parameters" });
    }

    const state = global.discogsOAuthState[oauth_token];
    if (!state) {
      return res.status(400).json({ error: "Invalid OAuth state" });
    }

    // Check if state is expired
    if (Date.now() - state.timestamp > 300000) {
      // 5 minutes
      return res.status(400).json({ error: "OAuth state expired" });
    }

    // Exchange request token for access token using OAuth 1.0a
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = crypto.randomBytes(16).toString("hex");

    const accessParams = {
      oauth_consumer_key: process.env.DISCOGS_CONSUMER_KEY,
      oauth_token: oauth_token,
      oauth_verifier: oauth_verifier,
      oauth_signature_method: "HMAC-SHA1",
      oauth_timestamp: timestamp,
      oauth_nonce: nonce,
      oauth_version: "1.0",
    };

    // Create OAuth signature for access token request
    const sortedAccessParams = Object.keys(accessParams)
      .sort()
      .map((key) => `${key}=${encodeURIComponent(accessParams[key])}`)
      .join("&");

    const accessSignatureBaseString = [
      "POST",
      encodeURIComponent(`${DISCOGS_OAUTH_BASE}/oauth/access_token`),
      encodeURIComponent(sortedAccessParams),
    ].join("&");

    const accessSigningKey = `${encodeURIComponent(
      process.env.DISCOGS_CONSUMER_SECRET
    )}&${encodeURIComponent(state.requestTokenSecret)}`;
    const accessSignature = crypto
      .createHmac("sha1", accessSigningKey)
      .update(accessSignatureBaseString)
      .digest("base64");

    accessParams.oauth_signature = accessSignature;

    const accessAuthHeader = `OAuth ${Object.keys(accessParams)
      .map((key) => `${key}="${encodeURIComponent(accessParams[key])}"`)
      .join(", ")}`;

    const response = await axios.post(
      `${DISCOGS_OAUTH_BASE}/oauth/access_token`,
      {},
      {
        headers: {
          Authorization: accessAuthHeader,
          "User-Agent": "ScrobblerLuis/1.0",
        },
      }
    );

    // Parse the response to get access token and secret
    const responseParams = new URLSearchParams(response.data);
    const accessToken = responseParams.get("oauth_token");
    const accessTokenSecret = responseParams.get("oauth_token_secret");

    if (!accessToken || !accessTokenSecret) {
      throw new Error("Invalid response from Discogs OAuth");
    }

    // Store the tokens in the database
    const database = getDatabase();
    database.run(
      "INSERT OR REPLACE INTO users (username, discogs_token, discogs_token_secret) VALUES (?, ?, ?)",
      ["default_user", accessToken, accessTokenSecret],
      (err) => {
        if (err) {
          console.error("Error storing tokens:", err);
          return res.status(500).json({ error: "Failed to store tokens" });
        }

        // Clean up OAuth state
        delete global.discogsOAuthState[oauth_token];

        res.json({
          message: "Discogs OAuth authentication successful",
          access_token: accessToken,
          access_token_secret: accessTokenSecret,
        });
      }
    );
  } catch (error) {
    console.error("Error completing OAuth:", error);
    res.status(500).json({ error: "Failed to complete OAuth authentication" });
  }
});

// Get sync status and collection count
router.get("/status", (req, res) => {
  try {
    const database = getDatabase();

    database.get("SELECT COUNT(*) as count FROM collections", (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }

      res.json({
        collectionCount: row.count,
        lastSync: new Date().toISOString(),
        status: "ready",
      });
    });
  } catch (error) {
    console.error("Error getting status:", error);
    res.status(500).json({ error: "Failed to get status" });
  }
});

module.exports = router;
