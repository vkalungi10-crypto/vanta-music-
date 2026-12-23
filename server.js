
require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Resend } = require("resend");

const app = express();
const PORT = 3000;

const resend = new Resend(process.env.RESEND_API_KEY);

app.use(express.json());
app.use(express.static(__dirname));

// Temporary verification storage
const verificationCodes = new Map();
const verifiedEmails = new Set();
const lastSent = new Map();

// =====================================
// APPLE MUSIC SEARCH
// =====================================

app.get("/api/search", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.status(400).json({
                error: "Please enter a search term."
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
            throw new Error("Apple Music search failed.");
        }

        const songData = await songResponse.json();
        const artistData = await artistResponse.json();

        res.json({
            songs: songData.results || [],
            artists: artistData.results || []
        });

    } catch (error) {
        console.error("Apple Music error:", error.message);

        res.status(500).json({
            error: "Apple Music search is temporarily unavailable.",
            songs: [],
            artists: []
        });
    }
});

// =====================================
// SOUNDFREELY SEARCH
// =====================================

app.get("/api/independent", async (req, res) => {
    try {
        const query = String(req.query.q || "lofi").trim();

        const apiUrl = new URL(
            "https://soundfreely.com/api/v1/tracks"
        );

        apiUrl.searchParams.set("q", query);
        apiUrl.searchParams.set("limit", "20");

        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error("SoundFreely search failed.");
        }

        const data = await response.json();

        res.json({
            songs: data.data || []
        });

    } catch (error) {
        console.error("SoundFreely error:", error.message);

        res.status(502).json({
            error: "SoundFreely is temporarily unreachable.",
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

        // Wait 60 seconds before sending another code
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

app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log(" VANTA MUSIC SERVER IS RUNNING");
    console.log("--------------------------------");
    console.log(`Website: http://localhost:${PORT}`);
    console.log("Apple Music API: Ready");
    console.log("SoundFreely API: Ready");
    console.log("Email verification: Ready");
});
