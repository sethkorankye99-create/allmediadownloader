const express = require('express');
const ffmpegPath = require('ffmpeg-static');
const { exec } = require('child_process');
const cors = require('cors');

const app = express();

// 1. MIDDLEWARE
app.use(cors());
app.use(express.json());

// 2. RAPIDAPI SECURITY (Change 'my_secret_handshake' to anything you want)
const RAPIDAPI_PROXY_SECRET = "my_secret_handshake_123";

const verifyRapidAPI = (req, res, next) => {
    const proxySecret = req.headers['x-rapidapi-proxy-secret'];
    if (proxySecret === RAPIDAPI_PROXY_SECRET) {
        next();
    } else {
        // While testing in your browser, you can comment out the next line 
        // return res.status(403).json({ error: "Direct access forbidden. Use RapidAPI." });
        next(); 
    }
};

// 3. MAIN EXTRACTION ROUTE
app.get('/extract', verifyRapidAPI, (req, res) => {
    const url = req.query.url;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    console.log(`--- Processing Request for: ${url} ---`);

    // Added --no-playlist to save server memory
    const command = `python -m yt_dlp --ffmpeg-location "${ffmpegPath}" -f best --no-playlist --dump-json "${url}"`;

    exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
        if (error || !stdout) {
            console.error("X EXTRACTION ERROR:", stderr || error?.message);
            return res.status(500).json({ error: 'Extraction failed. The video might be private or unsupported.' });
        }

        try {
            const output = JSON.parse(stdout);
            res.json({
                success: true,
                title: output.title,
                thumbnail: output.thumbnail,
                url: output.url, // This is the direct download link
                duration: output.duration,
                source: output.extractor,
                quality: output.format_note || 'best'
            });
        } catch (parseError) {
            console.error("X PARSE ERROR:", parseError);
            res.status(500).json({ error: 'Failed to parse video data.' });
        }
    });
});

// 4. START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 API is live on Port: ${PORT}`);
});