const express = require("express");
const axios = require("axios");
const crypto = require("crypto");
const { getDatabase } = require("../database/init");
const router = express.Router();

// Last.fm API base URL
const LASTFM_API_BASE = "https://ws.audioscrobbler.com/2.0/";

// Get Last.fm authentication URL
router.get("/auth", (req, res) => {
  try {
    const apiKey = process.env.LASTFM_API_KEY;
    const apiSecret = process.env.LASTFM_API_SECRET;

    if (!apiKey || !apiSecret) {
      return res
        .status(500)
        .json({ error: "Last.fm API credentials not configured" });
    }

    // Generate authentication token
    const token = crypto.randomBytes(16).toString("hex");

    // Store token temporarily (in production, use Redis or similar)
    // For now, we'll use a simple in-memory store
    if (!global.lastfmTokens) {
      global.lastfmTokens = new Map();
    }
    global.lastfmTokens.set(token, { createdAt: Date.now() });

    const authUrl = `${LASTFM_API_BASE}?method=auth.gettoken&api_key=${apiKey}&format=json`;

    res.json({
      authUrl,
      token,
      message: "Use this token to complete authentication",
    });
  } catch (error) {
    console.error("Error generating auth URL:", error);
    res.status(500).json({ error: "Failed to generate authentication URL" });
  }
});

// Complete Last.fm authentication
router.post("/auth/complete", async (req, res) => {
  try {
    const { username, password, token } = req.body;

    if (!username || !password || !token) {
      return res
        .status(400)
        .json({ error: "Username, password, and token are required" });
    }

    const apiKey = process.env.LASTFM_API_KEY;
    const apiSecret = process.env.LASTFM_API_SECRET;

    if (!apiKey || !apiSecret) {
      return res
        .status(500)
        .json({ error: "Last.fm API credentials not configured" });
    }

    // Verify token exists and is not expired (24 hour expiry)
    if (!global.lastfmTokens || !global.lastfmTokens.has(token)) {
      return res.status(400).json({ error: "Invalid or expired token" });
    }

    const tokenData = global.lastfmTokens.get(token);
    if (Date.now() - tokenData.createdAt > 24 * 60 * 60 * 1000) {
      global.lastfmTokens.delete(token);
      return res.status(400).json({ error: "Token has expired" });
    }

    // Get session key using username and password
    const params = new URLSearchParams({
      method: "auth.getMobileSession",
      username: username,
      password: password,
      api_key: apiKey,
      format: "json",
    });

    const sessionResponse = await axios.get(`${LASTFM_API_BASE}?${params}`);

    if (sessionResponse.data.error) {
      return res.status(400).json({
        error: "Authentication failed",
        details: sessionResponse.data.message,
      });
    }

    const sessionKey = sessionResponse.data.session.key;
    const lastfmUsername = sessionResponse.data.session.name;

    // Store credentials in database
    const database = getDatabase();

    database.run(
      `
      INSERT OR REPLACE INTO users (username, lastfm_session_key, lastfm_username)
      VALUES (?, ?, ?)
    `,
      [username, sessionKey, lastfmUsername],
      function (err) {
        if (err) {
          console.error("Error storing Last.fm credentials:", err);
          return res.status(500).json({ error: "Failed to store credentials" });
        }

        // Clean up token
        global.lastfmTokens.delete(token);

        res.json({
          message: "Last.fm authentication successful",
          username: lastfmUsername,
          sessionKey: sessionKey,
        });
      }
    );
  } catch (error) {
    console.error("Error completing Last.fm authentication:", error);
    res.status(500).json({
      error: "Failed to complete authentication",
      details: error.message,
    });
  }
});

// Test Last.fm connection
router.get("/test", async (req, res) => {
  try {
    const database = getDatabase();

    database.get(
      "SELECT lastfm_session_key, lastfm_username FROM users LIMIT 1",
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: "Database error" });
        }

        if (!row || !row.lastfm_session_key) {
          return res
            .status(401)
            .json({ error: "No Last.fm credentials found" });
        }

        // Test the connection by getting user info
        const params = new URLSearchParams({
          method: "user.getInfo",
          api_key: process.env.LASTFM_API_KEY,
          sk: row.lastfm_session_key,
          format: "json",
        });

        axios
          .get(`${LASTFM_API_BASE}?${params}`)
          .then((response) => {
            if (response.data.error) {
              return res.status(401).json({
                error: "Invalid session key",
                details: response.data.message,
              });
            }

            res.json({
              message: "Last.fm connection successful",
              username: row.lastfm_username,
              userInfo: response.data.user,
            });
          })
          .catch((error) => {
            console.error("Error testing Last.fm connection:", error);
            res
              .status(500)
              .json({ error: "Failed to test Last.fm connection" });
          });
      }
    );
  } catch (error) {
    console.error("Error testing Last.fm connection:", error);
    res.status(500).json({ error: "Failed to test connection" });
  }
});

// Get user's Last.fm recent tracks
router.get("/recent", async (req, res) => {
  try {
    const { limit = 20, page = 1 } = req.query;

    const database = getDatabase();

    database.get("SELECT lastfm_session_key FROM users LIMIT 1", (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }

      if (!row || !row.lastfm_session_key) {
        return res.status(401).json({ error: "No Last.fm credentials found" });
      }

      const params = new URLSearchParams({
        method: "user.getRecentTracks",
        api_key: process.env.LASTFM_API_KEY,
        sk: row.lastfm_session_key,
        limit: limit,
        page: page,
        format: "json",
      });

      axios
        .get(`${LASTFM_API_BASE}?${params}`)
        .then((response) => {
          if (response.data.error) {
            return res.status(400).json({
              error: "Failed to fetch recent tracks",
              details: response.data.message,
            });
          }

          const tracks = response.data.recenttracks.track.map((track) => ({
            name: track.name,
            artist: track.artist["#text"],
            album: track.album["#text"],
            url: track.url,
            image: track.image[2]["#text"], // medium size
            date: track.date ? track.date["#text"] : null,
            nowPlaying: track["@attr"] && track["@attr"].nowplaying === "true",
          }));

          res.json({
            tracks,
            pagination: {
              page: parseInt(page),
              perPage: parseInt(limit),
              totalPages: Math.ceil(
                response.data.recenttracks["@attr"].total / limit
              ),
            },
          });
        })
        .catch((error) => {
          console.error("Error fetching recent tracks:", error);
          res.status(500).json({ error: "Failed to fetch recent tracks" });
        });
    });
  } catch (error) {
    console.error("Error fetching recent tracks:", error);
    res.status(500).json({ error: "Failed to fetch recent tracks" });
  }
});

// Get user's Last.fm loved tracks
router.get("/loved", async (req, res) => {
  try {
    const { limit = 20, page = 1 } = req.query;

    const database = getDatabase();

    database.get("SELECT lastfm_session_key FROM users LIMIT 1", (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }

      if (!row || !row.lastfm_session_key) {
        return res.status(401).json({ error: "No Last.fm credentials found" });
      }

      const params = new URLSearchParams({
        method: "user.getLovedTracks",
        api_key: process.env.LASTFM_API_KEY,
        sk: row.lastfm_session_key,
        limit: limit,
        page: page,
        format: "json",
      });

      axios
        .get(`${LASTFM_API_BASE}?${params}`)
        .then((response) => {
          if (response.data.error) {
            return res.status(400).json({
              error: "Failed to fetch loved tracks",
              details: response.data.message,
            });
          }

          const tracks = response.data.lovedtracks.track.map((track) => ({
            name: track.name,
            artist: track.artist.name,
            album: track.album?.name || null,
            url: track.url,
            image: track.image[2]["#text"], // medium size
            date: track.date["#text"],
          }));

          res.json({
            tracks,
            pagination: {
              page: parseInt(page),
              perPage: parseInt(limit),
              totalPages: Math.ceil(
                response.data.lovedtracks["@attr"].total / limit
              ),
            },
          });
        })
        .catch((error) => {
          console.error("Error fetching loved tracks:", error);
          res.status(500).json({ error: "Failed to fetch loved tracks" });
        });
    });
  } catch (error) {
    console.error("Error fetching loved tracks:", error);
    res.status(500).json({ error: "Failed to fetch loved tracks" });
  }
});

// Get user's Last.fm profile statistics
router.get("/profile", async (req, res) => {
  try {
    const database = getDatabase();

    database.get("SELECT lastfm_session_key FROM users LIMIT 1", (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }

      if (!row || !row.lastfm_session_key) {
        return res.status(401).json({ error: "No Last.fm credentials found" });
      }

      const params = new URLSearchParams({
        method: "user.getInfo",
        api_key: process.env.LASTFM_API_KEY,
        sk: row.lastfm_session_key,
        format: "json",
      });

      axios
        .get(`${LASTFM_API_BASE}?${params}`)
        .then((response) => {
          if (response.data.error) {
            return res.status(400).json({
              error: "Failed to fetch profile",
              details: response.data.message,
            });
          }

          const user = response.data.user;

          res.json({
            username: user.name,
            realName: user.realname,
            country: user.country,
            age: user.age,
            gender: user.gender,
            subscriber: user.subscriber === "1",
            playCount: user.playcount,
            playlists: user.playlists,
            bootstrap: user.bootstrap,
            registered: user.registered,
            type: user.type,
            images: user.image,
          });
        })
        .catch((error) => {
          console.error("Error fetching profile:", error);
          res.status(500).json({ error: "Failed to fetch profile" });
        });
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

module.exports = router;
