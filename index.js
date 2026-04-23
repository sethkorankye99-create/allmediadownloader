const express = require('express');
const ffmpegPath = require('ffmpeg-static');
// IMPORT 'spawn' alongside 'exec'
const { exec, spawn } = require('child_process'); 
const cors = require('cors');

const app = express();

// 1. MIDDLEWARE
app.use(cors());
app.use(express.json());

// 2. RAPIDAPI SECURITY
const RAPIDAPI_PROXY_SECRET = "my_secret_handshake_123";

const verifyRapidAPI = (req, res, next) => {
    const proxySecret = req.headers['x-rapidapi-proxy-secret'];
    if (proxySecret === RAPIDAPI_PROXY_SECRET) {
        next();
    } else {
        // next(); // Uncomment for local testing without RapidAPI
        return res.status(403).json({ error: "Direct access forbidden. Use RapidAPI." });
    }
};

// 3. MAIN EXTRACTION ROUTE (Gets metadata)
app.get('/extract', verifyRapidAPI, (req, res) => {
    const url = req.query.url;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    console.log(`--- Processing Request for: ${url} ---`);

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
                url: output.url, // Might be IP-locked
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

// 4. NEW DOWNLOAD ROUTE (Streams file to device)
app.get('/download', verifyRapidAPI, (req, res) => {
    const url = req.query.url;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    console.log(`--- Downloading Request for: ${url} ---`);

    // Set headers to force the browser to trigger a file download
    res.header('Content-Disposition', 'attachment; filename="video.mp4"');
    res.header('Content-Type', 'video/mp4');

    // Use spawn for streams to prevent memory crashes.
    // '-o -' tells yt-dlp to output raw video bytes to standard output.
    const ytDlpProcess = spawn('python', [
        '-m', 'yt_dlp',
        '--ffmpeg-location', ffmpegPath,
        '-f', 'best',
        '--no-playlist',
        '-o', '-', 
        url
    ]);

    // Pipe the raw video bytes directly into the Express response
    ytDlpProcess.stdout.pipe(res);

    // yt-dlp logs download progress to stderr, you can monitor it here
    ytDlpProcess.stderr.on('data', (data) => {
        // console.log(`yt-dlp progress: ${data}`); // Optional: Un-comment to see progress in console
    });

    ytDlpProcess.on('close', (code) => {
        if (code !== 0) {
            console.error(`yt-dlp process exited with code ${code}`);
            // Only send a 500 error if we haven't already started streaming the file
            if (!res.headersSent) {
                res.status(500).send('Video download failed.');
            }
        }
    });
});

// 5. START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 API is live on Port: ${PORT}`);
});