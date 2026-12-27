
require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Resend } = require("resend");

const app = express();
// =====================================
// YOUTUBE DATA API
// =====================================

app.get("/api/youtube", async (req, res) => {
    try {
        const query = req.query.q;

        if (!query) {
            return res.status(400).json({
                error: "Please enter a song or artist name."
            });
        }

        const apiKey = process.env.YOUTUBE_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                error: "YouTube API key is missing."
            });
        }

        const url = new URL("https://www.googleapis.com/youtube/v3/search");

        url.search = new URLSearchParams({
            part: "snippet",
            q: `${query} official music video`,
            type: "video",
            videoCategoryId: "10",
            maxResults: "10",
            key: apiKey
        });

        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
            console.error("YouTube API error:", data);
            return res.status(response.status).json(data);
        }

        res.json({
            videos: data.items || []
        });

    } catch (error) {
        console.error("YouTube search error:", error);

        res.status(500).json({
            error: "YouTube search failed."
        });
    }
});
const PORT = process.env.PORT || 3000;

const resend = new Resend(process.env.RESEND_API_KEY);

app.use(express.json());
app.use(express.static(__dirname));

// Temporary verification storage
const verificationCodes = new Map();
const verifiedEmails = new Set();
const lastSent = new Map();

// =====================================
// APPLE MUSIC SEARCH - SONGS + ARTISTS
// =====================================

app.get("/api/search", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.status(400).json({
                error: "Please enter a search term.",
                songs: [],
                artists: []
            });
        }

        const songUrl = new URL("https://itunes.apple.com/search");
        songUrl.searchParams.set("term", query);
        songUrl.searchParams.set("entity", "song");
        songUrl.searchParams.set("limit", "30");

        const artistUrl = new URL("https://itunes.apple.com/search");
        artistUrl.searchParams.set("term", query);
        artistUrl.searchParams.set("entity", "musicArtist");
        artistUrl.searchParams.set("limit", "15");

        const [songResponse, artistResponse] = await Promise.all([
            fetch(songUrl),
            fetch(artistUrl)
        ]);

        if (!songResponse.ok || !artistResponse.ok) {
            throw new Error("Apple search failed.");
        }

        const [songData, artistData] = await Promise.all([
            songResponse.json(),
            artistResponse.json()
        ]);

        res.json({
            songs: songData.results || [],
            artists: artistData.results || []
        });

    } catch (error) {
        console.error("Song search error:", error);

        res.status(500).json({
            error: "Song search is unavailable.",
            songs: [],
            artists: []
        });
    }
});

// =====================================
// ALBUM SEARCH
// =====================================

app.get("/api/albums", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.status(400).json({
                error: "Enter an album or artist name.",
                albums: []
            });
        }

        const url = new URL("https://itunes.apple.com/search");
        url.searchParams.set("term", query);
        url.searchParams.set("entity", "album");
        url.searchParams.set("limit", "30");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Album search failed.");
        }

        const data = await response.json();

        res.json({
            albums: data.results || []
        });

    } catch (error) {
        console.error("Album search error:", error);

        res.status(500).json({
            error: "Album search is unavailable.",
            albums: []
        });
    }
});

// =====================================
// GET TRACKS FROM AN ALBUM
// =====================================

app.get("/api/album/:id", async (req, res) => {
    try {
        const albumId = String(req.params.id);

        if (!/^\d+$/.test(albumId)) {
            return res.status(400).json({
                error: "Invalid album ID.",
                tracks: []
            });
        }

        const url = new URL("https://itunes.apple.com/lookup");
        url.searchParams.set("id", albumId);
        url.searchParams.set("entity", "song");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Album tracks could not be loaded.");
        }

        const data = await response.json();

        const results = data.results || [];
        const album = results.find(item => item.wrapperType === "collection");
        const tracks = results
            .filter(item => item.wrapperType === "track")
            .map(track => ({
                ...track,
                musicSource: "Apple Music"
            }));

        res.json({
            album: album || null,
            tracks
        });

    } catch (error) {
        console.error("Album tracks error:", error);

        res.status(500).json({
            error: "Could not load album tracks.",
            tracks: []
        });
    }
});

// =====================================
// GET A SINGLE TRACK
// =====================================

app.get("/api/track", async (req, res) => {
    try {
        const trackId = String(req.query.id || "");

        if (!/^\d+$/.test(trackId)) {
            return res.status(400).json({
                error: "Invalid track ID."
            });
        }

        const url = new URL("https://itunes.apple.com/lookup");
        url.searchParams.set("id", trackId);

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Track lookup failed.");
        }

        const data = await response.json();
        const track = (data.results || []).find(
            item => item.wrapperType === "track"
        );

        if (!track) {
            return res.status(404).json({
                error: "Track not found."
            });
        }

        res.json({
            ...track,
            musicSource: "Apple Music"
        });

    } catch (error) {
        console.error("Track lookup error:", error);

        res.status(500).json({
            error: "Could not load this track."
        });
    }
});

// =====================================
// SOUNDFREELY SEARCH
// =====================================

app.get("/api/independent", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.json({ songs: [] });
        }

        const url = new URL("https://soundfreely.com/api/v1/tracks");
        url.searchParams.set("q", query);
        url.searchParams.set("limit", "20");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("SoundFreely search failed.");
        }

        const data = await response.json();

        res.json({
            songs: data.data || []
        });

    } catch (error) {
        console.error("SoundFreely error:", error);

        res.status(502).json({
            error: "SoundFreely is temporarily unavailable.",
            songs: []
        });
    }
});

// =====================================
// SEND EMAIL VERIFICATION CODE
// =====================================

app.post("/api/auth/send-code", async (req, res) => {
    try {
        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                error: "Enter a valid email address."
            });
        }

        const previousSend = lastSent.get(email) || 0;

        if (Date.now() - previousSend < 60000) {
            return res.status(429).json({
                error: "Please wait before requesting another code."
            });
        }

        const code = crypto.randomInt(100000, 1000000).toString();

        const codeHash = crypto
            .createHash("sha256")
            .update(code)
            .digest("hex");

        const result = await resend.emails.send({
            from: "Vanta Music <onboarding@resend.dev>",
            to: [email],
            subject: "Your Vanta Music verification code",
            html: `
                <div style="font-family:Arial;background:#080808;color:white;padding:30px;border-radius:15px;">
                    <h1 style="color:#F0783C;">VANTA MUSIC</h1>
                    <p>Your verification code is:</p>
                    <h1 style="letter-spacing:10px;color:#F0783C;">${code}</h1>
                    <p>This code expires in 10 minutes.</p>
                    <p>If you did not request this code, ignore this email.</p>
                </div>
            `
        });

        if (result.error) {
            throw new Error(result.error.message);
        }

        verificationCodes.set(email, {
            hash: codeHash,
            expires: Date.now() + 10 * 60 * 1000,
            attempts: 0
        });

        lastSent.set(email, Date.now());

        res.json({
            success: true,
            message: "Verification code sent."
        });

    } catch (error) {
        console.error("Email sending error:", error.message);

        res.status(500).json({
            error: "Could not send verification email. Check your Resend setup."
        });
    }
});

// =====================================
// VERIFY EMAIL CODE
// =====================================

app.post("/api/auth/verify-code", (req, res) => {
    const email = String(req.body.email || "")
        .trim()
        .toLowerCase();

    const code = String(req.body.code || "").trim();

    const saved = verificationCodes.get(email);

    if (!saved) {
        return res.status(400).json({
            error: "Request a new verification code."
        });
    }

    if (Date.now() > saved.expires) {
        verificationCodes.delete(email);

        return res.status(400).json({
            error: "Your code has expired. Request another one."
        });
    }

    if (saved.attempts >= 5) {
        verificationCodes.delete(email);

        return res.status(429).json({
            error: "Too many attempts. Request a new code."
        });
    }

    const submittedHash = crypto
        .createHash("sha256")
        .update(code)
        .digest("hex");

    const correct =
        /^[0-9]{6}$/.test(code) &&
        crypto.timingSafeEqual(
            Buffer.from(saved.hash, "hex"),
            Buffer.from(submittedHash, "hex")
        );

    if (!correct) {
        saved.attempts++;

        return res.status(400).json({
            error: "Incorrect verification code."
        });
    }

    verificationCodes.delete(email);
    verifiedEmails.add(email);

    res.json({
        success: true,
        message: "Email verified successfully."
    });
});

// =====================================
// HOME PAGE
// =====================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// =====================================
// START SERVER
// =====================================

app.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log(" VANTA MUSIC SERVER IS RUNNING");
    console.log("--------------------------------");
    console.log(`Server port: ${PORT}`);
    console.log("Song search: Ready");
    console.log("Album search: Ready");
    console.log("Album tracks: Ready");
    console.log("SoundFreely: Ready");
    console.log("Email verification: Ready");
});
