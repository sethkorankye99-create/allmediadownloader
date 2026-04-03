const { exec } = require('child_process');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/extract', (req, res) => {
    const url = req.query.url;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    console.log(`--- New Extraction Attempt ---`);
    console.log(`URL: ${url}`);

    // This command uses the python yt-dlp you installed earlier
    const command = `python -m yt_dlp --dump-json "${url}"`;

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error("❌ EXTRACTION ERROR:", stderr || error.message);
            return res.status(500).json({ error: 'Extraction failed.' });
        }

        try {
            const output = JSON.parse(stdout);
            res.json({
                title: output.title,
                videoUrl: output.url,
                thumbnail: output.thumbnail,
                platform: output.extractor_key
            });
        } catch (parseError) {
            console.error("❌ PARSE ERROR:", parseError.message);
            res.status(500).json({ error: 'Failed to parse video data.' });
        }
    });
});
app.get('/', (req, res) => {
    res.send('🚀  API is running! Use /api/extract?url=YOUR_LINK to get video data.');
});
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 API is ready at http://localhost:${PORT}`);
});