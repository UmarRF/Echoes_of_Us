const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get all songs
router.get('/songs', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, title, artist, bpm, cover_url, difficulty FROM songs');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get specific song & chart
router.get('/songs/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM songs WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Song not found' });
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get Leaderboard for a song
router.get('/leaderboard/:song_id', async (req, res) => {
    try {
        const query = `
            SELECT u.username, s.score, s.max_combo, s.grade 
            FROM scores s 
            LEFT JOIN users u ON s.user_id = u.id 
            WHERE s.song_id = ? 
            ORDER BY s.score DESC LIMIT 10`;
        const [rows] = await db.query(query, [req.params.song_id]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Save Score
router.post('/scores', async (req, res) => {
    const { song_id, score, max_combo, accuracy, grade } = req.body;
    try {
        await db.query(
            'INSERT INTO scores (user_id, song_id, score, max_combo, accuracy, grade) VALUES (?, ?, ?, ?, ?, ?)',
            [null, song_id, score, max_combo, accuracy, grade] // user_id null for anonymous/demo
        );
        res.status(201).json({ message: 'Score saved!' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;