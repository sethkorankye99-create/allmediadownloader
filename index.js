const express = require('express');
const ffmpegPath = require('ffmpeg-static');
const { exec } = require('child_process');
const cors = require('cors'); // This allows any app to use your API

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Main Extraction Route
app.get('/extract', (req, res) => {
    const url = req.query.url;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    console.log(`--- New Extraction Attempt ---`);
    console.log(`URL: ${url}`);

    // This command uses the ffmpeg-static path to ensure it works on any server
    const command = `python -m yt_dlp --ffmpeg-location "${ffmpegPath}" --dump-json "${url}"`;

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error("X EXTRACTION ERROR:", stderr || error.message);
            return res.status(500).json({ error: 'Extraction failed.' });
        }

        try {
            const output = JSON.parse(stdout);
            res.json({
                title: output.title,
                thumbnail: output.thumbnail,
                url: output.url, // The direct download link
                duration: output.duration,
                source: output.extractor
            });
        } catch (parseError) {
            console.error("X PARSE ERROR:", parseError);
            res.status(500).json({ error: 'Failed to parse video data.' });
        }
    });
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀  API is ready at http://localhost:${PORT}`);
});