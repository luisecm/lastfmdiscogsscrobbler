const express = require("express");
const { getDatabase } = require("../database/init");
const router = express.Router();

// Get all collections with pagination
router.get("/", async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = "",
      genre = "",
      format = "",
    } = req.query;
    const offset = (page - 1) * limit;

    const database = getDatabase();

    let whereClause = "WHERE 1=1";
    let params = [];

    if (search) {
      whereClause += " AND (title LIKE ? OR artist LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    if (genre && genre !== "all") {
      whereClause += " AND genre = ?";
      params.push(genre);
    }

    if (format && format !== "all") {
      whereClause += " AND format = ?";
      params.push(format);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM collections ${whereClause}`;

    database.get(countQuery, params, (err, countRow) => {
      if (err) {
        console.error("Error counting collections:", err);
        return res.status(500).json({ error: "Database error" });
      }

      const total = countRow.total;
      const totalPages = Math.ceil(total / limit);

      // Get collections with pagination
      const query = `
        SELECT c.*, 
               COUNT(t.id) as track_count,
               COUNT(s.id) as scrobble_count
        FROM collections c
        LEFT JOIN tracks t ON c.id = t.collection_id
        LEFT JOIN scrobbles s ON c.id = s.collection_id
        ${whereClause}
        GROUP BY c.id
        ORDER BY c.title ASC
        LIMIT ? OFFSET ?
      `;

      const queryParams = [...params, parseInt(limit), offset];

      database.all(query, queryParams, (err, rows) => {
        if (err) {
          console.error("Error fetching collections:", err);
          return res.status(500).json({ error: "Database error" });
        }

        res.json({
          collections: rows,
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
    console.error("Error fetching collections:", error);
    res.status(500).json({ error: "Failed to fetch collections" });
  }
});

// Get collection by ID with tracks
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const database = getDatabase();

    // Get collection details
    database.get(
      "SELECT * FROM collections WHERE id = ?",
      [id],
      (err, collection) => {
        if (err) {
          console.error("Error fetching collection:", err);
          return res.status(500).json({ error: "Database error" });
        }

        if (!collection) {
          return res.status(404).json({ error: "Collection not found" });
        }

        // Get tracks for this collection
        database.all(
          "SELECT * FROM tracks WHERE collection_id = ? ORDER BY position ASC",
          [id],
          (err, tracks) => {
            if (err) {
              console.error("Error fetching tracks:", err);
              return res.status(500).json({ error: "Database error" });
            }

            // Get scrobble status for each track
            const tracksWithScrobbles = tracks.map((track) => ({
              ...track,
              scrobbled: false,
              lastScrobbled: null,
            }));

            // Check scrobble status
            if (tracksWithScrobbles.length > 0) {
              const trackIds = tracksWithScrobbles.map((t) => t.id);
              const placeholders = trackIds.map(() => "?").join(",");

              database.all(
                `
            SELECT track_id, MAX(scrobbled_at) as last_scrobbled, COUNT(*) as scrobble_count
            FROM scrobbles 
            WHERE track_id IN (${placeholders})
            GROUP BY track_id
          `,
                trackIds,
                (err, scrobbles) => {
                  if (!err && scrobbles) {
                    scrobbles.forEach((scrobble) => {
                      const track = tracksWithScrobbles.find(
                        (t) => t.id === scrobble.track_id
                      );
                      if (track) {
                        track.scrobbled = true;
                        track.lastScrobbled = scrobble.last_scrobbled;
                        track.scrobbleCount = scrobble.scrobble_count;
                      }
                    });
                  }

                  res.json({
                    collection,
                    tracks: tracksWithScrobbles,
                  });
                }
              );
            } else {
              res.json({
                collection,
                tracks: tracksWithScrobbles,
              });
            }
          }
        );
      }
    );
  } catch (error) {
    console.error("Error fetching collection:", error);
    res.status(500).json({ error: "Failed to fetch collection" });
  }
});

// Get collection statistics
router.get("/stats/overview", async (req, res) => {
  try {
    const database = getDatabase();

    // Get total counts
    database.get(
      "SELECT COUNT(*) as total_collections FROM collections",
      (err, collectionsCount) => {
        if (err) {
          console.error("Error counting collections:", err);
          return res.status(500).json({ error: "Database error" });
        }

        database.get(
          "SELECT COUNT(*) as total_tracks FROM tracks",
          (err, tracksCount) => {
            if (err) {
              console.error("Error counting tracks:", err);
              return res.status(500).json({ error: "Database error" });
            }

            database.get(
              "SELECT COUNT(*) as total_scrobbles FROM scrobbles",
              (err, scrobblesCount) => {
                if (err) {
                  console.error("Error counting scrobbles:", err);
                  return res.status(500).json({ error: "Database error" });
                }

                // Get genre distribution
                database.all(
                  "SELECT genre, COUNT(*) as count FROM collections GROUP BY genre ORDER BY count DESC",
                  (err, genres) => {
                    if (err) {
                      console.error("Error fetching genres:", err);
                      return res.status(500).json({ error: "Database error" });
                    }

                    // Get format distribution
                    database.all(
                      "SELECT format, COUNT(*) as count FROM collections GROUP BY format ORDER BY count DESC",
                      (err, formats) => {
                        if (err) {
                          console.error("Error fetching formats:", err);
                          return res
                            .status(500)
                            .json({ error: "Database error" });
                        }

                        // Get year distribution
                        database.all(
                          "SELECT year, COUNT(*) as count FROM collections WHERE year IS NOT NULL GROUP BY year ORDER BY year DESC",
                          (err, years) => {
                            if (err) {
                              console.error("Error fetching years:", err);
                              return res
                                .status(500)
                                .json({ error: "Database error" });
                            }

                            res.json({
                              overview: {
                                totalCollections:
                                  collectionsCount.total_collections,
                                totalTracks: tracksCount.total_tracks,
                                totalScrobbles: scrobblesCount.total_scrobbles,
                              },
                              genres,
                              formats,
                              years,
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
      }
    );
  } catch (error) {
    console.error("Error fetching collection stats:", error);
    res.status(500).json({ error: "Failed to fetch collection statistics" });
  }
});

// Search collections
router.get("/search/advanced", async (req, res) => {
  try {
    const {
      query = "",
      artist = "",
      genre = "",
      format = "",
      yearFrom = "",
      yearTo = "",
      page = 1,
      limit = 20,
    } = req.query;

    const offset = (page - 1) * limit;
    const database = getDatabase();

    let whereClause = "WHERE 1=1";
    let params = [];

    if (query) {
      whereClause += " AND (title LIKE ? OR artist LIKE ?)";
      params.push(`%${query}%`, `%${query}%`);
    }

    if (artist) {
      whereClause += " AND artist LIKE ?";
      params.push(`%${artist}%`);
    }

    if (genre) {
      whereClause += " AND genre = ?";
      params.push(genre);
    }

    if (format) {
      whereClause += " AND format = ?";
      params.push(format);
    }

    if (yearFrom) {
      whereClause += " AND year >= ?";
      params.push(parseInt(yearFrom));
    }

    if (yearTo) {
      whereClause += " AND year <= ?";
      params.push(parseInt(yearTo));
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM collections ${whereClause}`;

    database.get(countQuery, params, (err, countRow) => {
      if (err) {
        console.error("Error counting search results:", err);
        return res.status(500).json({ error: "Database error" });
      }

      const total = countRow.total;
      const totalPages = Math.ceil(total / limit);

      // Get search results with pagination
      const query = `
        SELECT c.*, 
               COUNT(t.id) as track_count,
               COUNT(s.id) as scrobble_count
        FROM collections c
        LEFT JOIN tracks t ON c.id = t.collection_id
        LEFT JOIN scrobbles s ON c.id = s.collection_id
        ${whereClause}
        GROUP BY c.id
        ORDER BY c.title ASC
        LIMIT ? OFFSET ?
      `;

      const queryParams = [...params, parseInt(limit), offset];

      database.all(query, queryParams, (err, rows) => {
        if (err) {
          console.error("Error searching collections:", err);
          return res.status(500).json({ error: "Database error" });
        }

        res.json({
          results: rows,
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
    console.error("Error searching collections:", error);
    res.status(500).json({ error: "Failed to search collections" });
  }
});

// Get available filters for search
router.get("/search/filters", async (req, res) => {
  try {
    const database = getDatabase();

    // Get unique genres
    database.all(
      'SELECT DISTINCT genre FROM collections WHERE genre IS NOT NULL AND genre != "" ORDER BY genre ASC',
      (err, genres) => {
        if (err) {
          console.error("Error fetching genres:", err);
          return res.status(500).json({ error: "Database error" });
        }

        // Get unique formats
        database.all(
          'SELECT DISTINCT format FROM collections WHERE format IS NOT NULL AND format != "" ORDER BY format ASC',
          (err, formats) => {
            if (err) {
              console.error("Error fetching formats:", err);
              return res.status(500).json({ error: "Database error" });
            }

            // Get year range
            database.get(
              "SELECT MIN(year) as min_year, MAX(year) as max_year FROM collections WHERE year IS NOT NULL",
              (err, yearRange) => {
                if (err) {
                  console.error("Error fetching year range:", err);
                  return res.status(500).json({ error: "Database error" });
                }

                res.json({
                  genres: genres.map((g) => g.genre),
                  formats: formats.map((f) => f.format),
                  yearRange: {
                    min: yearRange.min_year || 1900,
                    max: yearRange.max_year || new Date().getFullYear(),
                  },
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error("Error fetching search filters:", error);
    res.status(500).json({ error: "Failed to fetch search filters" });
  }
});

// Update collection metadata
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, artist, year, genre, format, notes } = req.body;

    const database = getDatabase();

    const updateQuery = `
      UPDATE collections 
      SET title = ?, artist = ?, year = ?, genre = ?, format = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    database.run(
      updateQuery,
      [title, artist, year, genre, format, id],
      function (err) {
        if (err) {
          console.error("Error updating collection:", err);
          return res.status(500).json({ error: "Database error" });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: "Collection not found" });
        }

        res.json({ message: "Collection updated successfully" });
      }
    );
  } catch (error) {
    console.error("Error updating collection:", error);
    res.status(500).json({ error: "Failed to update collection" });
  }
});

// Delete collection
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const database = getDatabase();

    database.run("DELETE FROM collections WHERE id = ?", [id], function (err) {
      if (err) {
        console.error("Error deleting collection:", err);
        return res.status(500).json({ error: "Database error" });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: "Collection not found" });
      }

      res.json({ message: "Collection deleted successfully" });
    });
  } catch (error) {
    console.error("Error deleting collection:", error);
    res.status(500).json({ error: "Failed to delete collection" });
  }
});

module.exports = router;
