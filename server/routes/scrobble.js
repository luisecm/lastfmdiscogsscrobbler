const express = require("express");
const axios = require("axios");
const { getDatabase } = require("../database/init");
const router = express.Router();

// Last.fm API base URL
const LASTFM_API_BASE = "https://ws.audioscrobbler.com/2.0/";

// Scrobble a track to Last.fm
router.post("/track", async (req, res) => {
  try {
    const { trackId, collectionId, timestamp } = req.body;

    if (!trackId || !collectionId) {
      return res
        .status(400)
        .json({ error: "Track ID and Collection ID are required" });
    }

    const database = getDatabase();

    // Get track and collection information
    database.get(
      `
      SELECT t.*, c.title as album_title, c.artist as album_artist
      FROM tracks t
      JOIN collections c ON t.collection_id = c.id
      WHERE t.id = ? AND c.id = ?
    `,
      [trackId, collectionId],
      (err, trackData) => {
        if (err) {
          console.error("Error fetching track data:", err);
          return res.status(500).json({ error: "Database error" });
        }

        if (!trackData) {
          return res.status(404).json({ error: "Track not found" });
        }

        // Get Last.fm session key
        database.get(
          "SELECT lastfm_session_key FROM users LIMIT 1",
          (err, userData) => {
            if (err) {
              console.error("Error fetching user data:", err);
              return res.status(500).json({ error: "Database error" });
            }

            if (!userData || !userData.lastfm_session_key) {
              return res
                .status(401)
                .json({ error: "Last.fm not authenticated" });
            }

            // Prepare scrobble data
            const scrobbleData = {
              method: "track.scrobble",
              api_key: process.env.LASTFM_API_KEY,
              sk: userData.lastfm_session_key,
              artist: trackData.album_artist,
              track: trackData.title,
              album: trackData.album_title,
              timestamp: timestamp || Math.floor(Date.now() / 1000),
              format: "json",
            };

            // Add signature for authentication
            const signature = generateSignature(
              scrobbleData,
              process.env.LASTFM_API_SECRET
            );
            scrobbleData.api_sig = signature;

            // Send scrobble to Last.fm
            axios
              .post(LASTFM_API_BASE, scrobbleData)
              .then((response) => {
                if (response.data.error) {
                  console.error("Last.fm scrobble error:", response.data);

                  // Store failed scrobble attempt
                  database.run(
                    `
                INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, status, error_message)
                VALUES (?, ?, ?, 'failed', ?)
              `,
                    [
                      trackId,
                      collectionId,
                      timestamp || Math.floor(Date.now() / 1000),
                      response.data.message,
                    ]
                  );

                  return res.status(400).json({
                    error: "Failed to scrobble to Last.fm",
                    details: response.data.message,
                  });
                }

                // Store successful scrobble
                const lastfmId =
                  response.data.scrobbles?.["@attr"]?.accepted === "1"
                    ? response.data.scrobbles.scrobble?.[0]?.ignoredMessage
                        ?.code || null
                    : null;

                database.run(
                  `
              INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, lastfm_id, status)
              VALUES (?, ?, ?, ?, 'success')
            `,
                  [
                    trackId,
                    collectionId,
                    timestamp || Math.floor(Date.now() / 1000),
                    lastfmId,
                  ]
                );

                res.json({
                  message: "Track scrobbled successfully",
                  lastfmResponse: response.data,
                });
              })
              .catch((error) => {
                console.error("Error scrobbling to Last.fm:", error);

                // Store failed scrobble attempt
                database.run(
                  `
              INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, status, error_message)
              VALUES (?, ?, ?, 'failed', ?)
            `,
                  [
                    trackId,
                    collectionId,
                    timestamp || Math.floor(Date.now() / 1000),
                    error.message,
                  ]
                );

                res.status(500).json({
                  error: "Failed to scrobble to Last.fm",
                  details: error.message,
                });
              });
          }
        );
      }
    );
  } catch (error) {
    console.error("Error scrobbling track:", error);
    res.status(500).json({ error: "Failed to scrobble track" });
  }
});

// Scrobble multiple tracks (album)
router.post("/album", async (req, res) => {
  try {
    const { collectionId, tracks, startTime } = req.body;

    if (!collectionId || !tracks || !Array.isArray(tracks)) {
      return res
        .status(400)
        .json({ error: "Collection ID and tracks array are required" });
    }

    const database = getDatabase();

    // Get collection information
    database.get(
      "SELECT * FROM collections WHERE id = ?",
      [collectionId],
      (err, collection) => {
        if (err) {
          console.error("Error fetching collection:", err);
          return res.status(500).json({ error: "Database error" });
        }

        if (!collection) {
          return res.status(404).json({ error: "Collection not found" });
        }

        // Get Last.fm session key
        database.get(
          "SELECT lastfm_session_key FROM users LIMIT 1",
          (err, userData) => {
            if (err) {
              console.error("Error fetching user data:", err);
              return res.status(500).json({ error: "Database error" });
            }

            if (!userData || !userData.lastfm_session_key) {
              return res
                .status(401)
                .json({ error: "Last.fm not authenticated" });
            }

            // Process tracks sequentially to avoid rate limiting
            const processTracks = async () => {
              const results = [];

              for (let i = 0; i < tracks.length; i++) {
                const track = tracks[i];
                const timestamp = startTime
                  ? startTime + i * 60
                  : Math.floor(Date.now() / 1000) - (tracks.length - i) * 60;

                try {
                  const scrobbleData = {
                    method: "track.scrobble",
                    api_key: process.env.LASTFM_API_KEY,
                    sk: userData.lastfm_session_key,
                    artist: collection.artist,
                    track: track.title,
                    album: collection.title,
                    timestamp: timestamp,
                    format: "json",
                  };

                  // Add signature for authentication
                  const signature = generateSignature(
                    scrobbleData,
                    process.env.LASTFM_API_SECRET
                  );
                  scrobbleData.api_sig = signature;

                  const response = await axios.post(
                    LASTFM_API_BASE,
                    scrobbleData
                  );

                  if (response.data.error) {
                    results.push({
                      track: track.title,
                      success: false,
                      error: response.data.message,
                    });

                    // Store failed scrobble
                    database.run(
                      `
                  INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, status, error_message)
                  VALUES (?, ?, ?, 'failed', ?)
                `,
                      [track.id, collectionId, timestamp, response.data.message]
                    );
                  } else {
                    results.push({
                      track: track.title,
                      success: true,
                    });

                    // Store successful scrobble
                    database.run(
                      `
                  INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, status)
                  VALUES (?, ?, ?, 'success')
                `,
                      [track.id, collectionId, timestamp]
                    );
                  }

                  // Small delay between requests to avoid rate limiting
                  if (i < tracks.length - 1) {
                    await new Promise((resolve) => setTimeout(resolve, 1000));
                  }
                } catch (error) {
                  console.error(
                    `Error scrobbling track ${track.title}:`,
                    error
                  );

                  results.push({
                    track: track.title,
                    success: false,
                    error: error.message,
                  });

                  // Store failed scrobble
                  database.run(
                    `
                INSERT INTO scrobbles (track_id, collection_id, lastfm_timestamp, status, error_message)
                VALUES (?, ?, ?, 'failed', ?)
              `,
                    [track.id, collectionId, timestamp, error.message]
                  );
                }
              }

              return results;
            };

            processTracks().then((results) => {
              const successCount = results.filter((r) => r.success).length;
              const failureCount = results.filter((r) => !r.success).length;

              res.json({
                message: `Album scrobbling completed: ${successCount} successful, ${failureCount} failed`,
                results,
                summary: {
                  total: tracks.length,
                  successful: successCount,
                  failed: failureCount,
                },
              });
            });
          }
        );
      }
    );
  } catch (error) {
    console.error("Error scrobbling album:", error);
    res.status(500).json({ error: "Failed to scrobble album" });
  }
});

// Get scrobble history
router.get("/history", async (req, res) => {
  try {
    const { page = 1, limit = 20, status = "", collectionId = "" } = req.query;
    const offset = (page - 1) * limit;

    const database = getDatabase();

    let whereClause = "WHERE 1=1";
    let params = [];

    if (status && status !== "all") {
      whereClause += " AND s.status = ?";
      params.push(status);
    }

    if (collectionId) {
      whereClause += " AND s.collection_id = ?";
      params.push(collectionId);
    }

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM scrobbles s
      ${whereClause}
    `;

    database.get(countQuery, params, (err, countRow) => {
      if (err) {
        console.error("Error counting scrobbles:", err);
        return res.status(500).json({ error: "Database error" });
      }

      const total = countRow.total;
      const totalPages = Math.ceil(total / limit);

      // Get scrobble history with pagination
      const query = `
        SELECT s.*, 
               t.title as track_title,
               c.title as album_title,
               c.artist as album_artist
        FROM scrobbles s
        JOIN tracks t ON s.track_id = t.id
        JOIN collections c ON s.collection_id = c.id
        ${whereClause}
        ORDER BY s.scrobbled_at DESC
        LIMIT ? OFFSET ?
      `;

      const queryParams = [...params, parseInt(limit), offset];

      database.all(query, queryParams, (err, rows) => {
        if (err) {
          console.error("Error fetching scrobble history:", err);
          return res.status(500).json({ error: "Database error" });
        }

        res.json({
          scrobbles: rows,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            totalPages,
          },
        });
      });
    });
  } catch (error) {
    console.error("Error fetching scrobble history:", error);
    res.status(500).json({ error: "Failed to fetch scrobble history" });
  }
});

// Retry failed scrobbles
router.post("/retry", async (req, res) => {
  try {
    const { scrobbleIds } = req.body;

    if (!scrobbleIds || !Array.isArray(scrobbleIds)) {
      return res.status(400).json({ error: "Scrobble IDs array is required" });
    }

    const database = getDatabase();

    // Get failed scrobbles
    const placeholders = scrobbleIds.map(() => "?").join(",");

    database.all(
      `
      SELECT s.*, t.title as track_title, c.title as album_title, c.artist as album_artist
      FROM scrobbles s
      JOIN tracks t ON s.track_id = t.id
      JOIN collections c ON s.collection_id = c.id
      WHERE s.id IN (${placeholders}) AND s.status = 'failed'
    `,
      scrobbleIds,
      (err, failedScrobbles) => {
        if (err) {
          console.error("Error fetching failed scrobbles:", err);
          return res.status(500).json({ error: "Database error" });
        }

        if (failedScrobbles.length === 0) {
          return res.status(400).json({ error: "No failed scrobbles found" });
        }

        // Get Last.fm session key
        database.get(
          "SELECT lastfm_session_key FROM users LIMIT 1",
          (err, userData) => {
            if (err) {
              console.error("Error fetching user data:", err);
              return res.status(500).json({ error: "Database error" });
            }

            if (!userData || !userData.lastfm_session_key) {
              return res
                .status(401)
                .json({ error: "Last.fm not authenticated" });
            }

            // Retry each failed scrobble
            const retryResults = [];

            failedScrobbles.forEach((scrobble) => {
              const scrobbleData = {
                method: "track.scrobble",
                api_key: process.env.LASTFM_API_KEY,
                sk: userData.lastfm_session_key,
                artist: scrobble.album_artist,
                track: scrobble.track_title,
                album: scrobble.album_title,
                timestamp: scrobble.lastfm_timestamp,
                format: "json",
              };

              // Add signature for authentication
              const signature = generateSignature(
                scrobbleData,
                process.env.LASTFM_API_SECRET
              );
              scrobbleData.api_sig = signature;

              axios
                .post(LASTFM_API_BASE, scrobbleData)
                .then((response) => {
                  if (response.data.error) {
                    retryResults.push({
                      id: scrobble.id,
                      track: scrobble.track_title,
                      success: false,
                      error: response.data.message,
                    });

                    // Update scrobble status
                    database.run(
                      `
                  UPDATE scrobbles 
                  SET error_message = ?, updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?
                `,
                      [response.data.message, scrobble.id]
                    );
                  } else {
                    retryResults.push({
                      id: scrobble.id,
                      track: scrobble.track_title,
                      success: true,
                    });

                    // Update scrobble status
                    database.run(
                      `
                  UPDATE scrobbles 
                  SET status = 'success', error_message = NULL, updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?
                `,
                      [scrobble.id]
                    );
                  }
                })
                .catch((error) => {
                  console.error(
                    `Error retrying scrobble ${scrobble.id}:`,
                    error
                  );

                  retryResults.push({
                    id: scrobble.id,
                    track: scrobble.track_title,
                    success: false,
                    error: error.message,
                  });

                  // Update scrobble status
                  database.run(
                    `
                UPDATE scrobbles 
                SET error_message = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
              `,
                    [error.message, scrobble.id]
                  );
                });
            });

            // Wait a bit for all requests to complete
            setTimeout(() => {
              const successCount = retryResults.filter((r) => r.success).length;
              const failureCount = retryResults.filter(
                (r) => !r.success
              ).length;

              res.json({
                message: `Retry completed: ${successCount} successful, ${failureCount} failed`,
                results: retryResults,
                summary: {
                  total: failedScrobbles.length,
                  successful: successCount,
                  failed: failureCount,
                },
              });
            }, 2000);
          }
        );
      }
    );
  } catch (error) {
    console.error("Error retrying scrobbles:", error);
    res.status(500).json({ error: "Failed to retry scrobbles" });
  }
});

// Get scrobble statistics
router.get("/stats", async (req, res) => {
  try {
    const database = getDatabase();

    // Get overall statistics
    database.get(
      "SELECT COUNT(*) as total_scrobbles FROM scrobbles",
      (err, totalScrobbles) => {
        if (err) {
          console.error("Error counting total scrobbles:", err);
          return res.status(500).json({ error: "Database error" });
        }

        database.get(
          'SELECT COUNT(*) as successful_scrobbles FROM scrobbles WHERE status = "success"',
          (err, successfulScrobbles) => {
            if (err) {
              console.error("Error counting successful scrobbles:", err);
              return res.status(500).json({ error: "Database error" });
            }

            database.get(
              'SELECT COUNT(*) as failed_scrobbles FROM scrobbles WHERE status = "failed"',
              (err, failedScrobbles) => {
                if (err) {
                  console.error("Error counting failed scrobbles:", err);
                  return res.status(500).json({ error: "Database error" });
                }

                // Get scrobbles by date (last 30 days)
                database.all(
                  `
            SELECT DATE(scrobbled_at) as date, COUNT(*) as count
            FROM scrobbles 
            WHERE scrobbled_at >= DATE('now', '-30 days')
            GROUP BY DATE(scrobbled_at)
            ORDER BY date DESC
          `,
                  (err, dailyScrobbles) => {
                    if (err) {
                      console.error("Error fetching daily scrobbles:", err);
                      return res.status(500).json({ error: "Database error" });
                    }

                    // Get top scrobbled collections
                    database.all(
                      `
              SELECT c.title, c.artist, COUNT(s.id) as scrobble_count
              FROM scrobbles s
              JOIN collections c ON s.collection_id = c.id
              WHERE s.status = 'success'
              GROUP BY c.id
              ORDER BY scrobble_count DESC
              LIMIT 10
            `,
                      (err, topCollections) => {
                        if (err) {
                          console.error("Error fetching top collections:", err);
                          return res
                            .status(500)
                            .json({ error: "Database error" });
                        }

                        res.json({
                          overview: {
                            total: totalScrobbles.total_scrobbles,
                            successful:
                              successfulScrobbles.successful_scrobbles,
                            failed: failedScrobbles.failed_scrobbles,
                            successRate:
                              totalScrobbles.total_scrobbles > 0
                                ? (
                                    (successfulScrobbles.successful_scrobbles /
                                      totalScrobbles.total_scrobbles) *
                                    100
                                  ).toFixed(2)
                                : 0,
                          },
                          dailyScrobbles,
                          topCollections,
                        });
                      }
                    );
                  }
                );
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error("Error fetching scrobble statistics:", error);
    res.status(500).json({ error: "Failed to fetch scrobble statistics" });
  }
});

// Helper function to generate Last.fm API signature
function generateSignature(params, secret) {
  // Remove api_sig and format from signature calculation
  const { api_sig, format, ...signatureParams } = params;

  // Sort parameters alphabetically
  const sortedKeys = Object.keys(signatureParams).sort();

  // Build signature string
  let signatureString = "";
  sortedKeys.forEach((key) => {
    signatureString += key + signatureParams[key];
  });

  // Add secret
  signatureString += secret;

  // Return MD5 hash
  const crypto = require("crypto");
  return crypto.createHash("md5").update(signatureString).digest("hex");
}

module.exports = router;
