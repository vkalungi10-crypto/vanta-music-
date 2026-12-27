
require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");
const { Resend } = require("resend");

const app = express();
const PORT = process.env.PORT || 3000;
const resend = new Resend(process.env.RESEND_API_KEY);

app.use(express.json({ limit: "20kb" }));
app.use(express.static(__dirname));

// =====================================
// VANTA CAPSULES - STORAGE
// =====================================

const CAPSULES_FILE = path.join(__dirname, "capsules.json");

function loadCapsules() {
    try {
        if (!fs.existsSync(CAPSULES_FILE)) {
            fs.writeFileSync(
                CAPSULES_FILE,
                JSON.stringify({ capsules: [] }, null, 2)
            );
        }

        const saved = JSON.parse(
            fs.readFileSync(CAPSULES_FILE, "utf8")
        );

        return Array.isArray(saved.capsules)
            ? saved.capsules
            : [];
    } catch (error) {
        console.error("Capsule storage error:", error);
        return [];
    }
}

let capsules = loadCapsules();

function saveCapsules() {
    const temporaryFile = CAPSULES_FILE + ".tmp";

    fs.writeFileSync(
        temporaryFile,
        JSON.stringify({ capsules }, null, 2)
    );

    fs.renameSync(temporaryFile, CAPSULES_FILE);
}

function createToken() {
    return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
}

function tokensMatch(token, savedHash) {
    if (
        typeof token !== "string" ||
        typeof savedHash !== "string"
    ) {
        return false;
    }

    const submittedHash = Buffer.from(hashToken(token), "hex");
    const storedHash = Buffer.from(savedHash, "hex");

    return (
        submittedHash.length === storedHash.length &&
        crypto.timingSafeEqual(submittedHash, storedHash)
    );
}

function cleanText(value, maxLength) {
    return String(value || "")
        .trim()
        .slice(0, maxLength);
}

function findCapsule(id) {
    return capsules.find(capsule => capsule.id === id);
}

function publicCapsule(capsule) {
    return {
        id: capsule.id,
        name: capsule.name,
        ownerName: capsule.ownerName,
        createdAt: capsule.createdAt,
        people: capsule.people.map(person => ({
            id: person.id,
            name: person.name,
            avatar: person.avatar,
            joinedAt: person.joinedAt
        })),
        peopleCount: capsule.people.length
    };
}

// =====================================
// PARTICIPANT AUTHENTICATION
// =====================================

function getBearerToken(req) {
    const authorization = String(
        req.headers.authorization || ""
    );

    return authorization.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";
}

function authenticateParticipant(capsule, req) {
    const token = getBearerToken(req);

    if (!token) return null;

    // The owner's existing token also identifies the owner.
    if (tokensMatch(token, capsule.ownerTokenHash)) {
        let owner = capsule.people.find(
            person => person.id === capsule.ownerPersonId
        );

        // Support capsules created before private chats existed.
        if (!owner) {
            owner = {
                id: crypto.randomBytes(12).toString("hex"),
                name: capsule.ownerName,
                avatar: "👤",
                joinedAt: capsule.createdAt,
                chatTokenHash: capsule.ownerTokenHash
            };

            capsule.ownerPersonId = owner.id;
            capsule.people.push(owner);
            saveCapsules();
        }

        return owner;
    }

    return capsule.people.find(person =>
        tokensMatch(token, person.chatTokenHash)
    ) || null;
}

function getPrivateConversation(capsule, firstId, secondId) {
    if (firstId === secondId) return null;

    if (!Array.isArray(capsule.privateChats)) {
        capsule.privateChats = [];
    }

    const participantIds = [firstId, secondId].sort();

    let conversation = capsule.privateChats.find(chat =>
        chat.participantIds[0] === participantIds[0] &&
        chat.participantIds[1] === participantIds[1]
    );

    if (!conversation) {
        conversation = {
            id: crypto.randomBytes(12).toString("hex"),
            participantIds,
            messages: []
        };

        capsule.privateChats.push(conversation);
    }

    return conversation;
}

// =====================================
// CREATE CAPSULE
// =====================================

app.post("/api/capsules", (req, res) => {
    try {
        const name = cleanText(req.body.name, 60);
        const ownerName = cleanText(req.body.ownerName, 40);

        if (!name || !ownerName) {
            return res.status(400).json({
                error: "Enter a capsule name and your name."
            });
        }

        const id = crypto.randomBytes(12).toString("hex");
        const inviteToken = createToken();
        const ownerToken = createToken();

        const ownerPersonId = crypto.randomBytes(12).toString("hex");
        const createdAt = new Date().toISOString();

        const capsule = {
            id,
            name,
            ownerName,
            inviteTokenHash: hashToken(inviteToken),
            ownerTokenHash: hashToken(ownerToken),
            ownerPersonId,
            createdAt,

            people: [{
                id: ownerPersonId,
                name: ownerName,
                avatar: "👤",
                joinedAt: createdAt,
                chatTokenHash: hashToken(ownerToken)
            }],

            messages: [],
            privateChats: []
        };

        capsules.push(capsule);
        saveCapsules();

        const protocol =
            req.get("x-forwarded-proto") || req.protocol;

        const inviteUrl =
            `${protocol}://${req.get("host")}/capsules.html` +
            `?join=${id}&invite=${inviteToken}`;

        res.status(201).json({
            success: true,
            message: "Your capsule has been created.",
            capsule: publicCapsule(capsule),
            inviteUrl,
            ownerToken
        });

    } catch (error) {
        console.error("Create capsule error:", error);

        res.status(500).json({
            error: "Could not create your capsule."
        });
    }
});

// =====================================
// VIEW CAPSULE DETAILS
// =====================================

app.get("/api/capsules/:id", (req, res) => {
    const capsule = findCapsule(req.params.id);

    if (!capsule) {
        return res.status(404).json({
            error: "Capsule not found."
        });
    }

    res.json({
        success: true,
        capsule: publicCapsule(capsule)
    });
});

// =====================================
// JOIN CAPSULE
// =====================================

app.post("/api/capsules/:id/join", (req, res) => {
    try {
        const capsule = findCapsule(req.params.id);

        if (!capsule) {
            return res.status(404).json({
                error: "Capsule not found."
            });
        }

        const inviteToken = String(req.body.inviteToken || "");

        if (!tokensMatch(inviteToken, capsule.inviteTokenHash)) {
            return res.status(403).json({
                error: "This invitation link is invalid."
            });
        }

        const name = cleanText(req.body.name, 40);
        const message = cleanText(req.body.message, 500);

        const allowedAvatars = [
            "👤", "🧑", "👩", "👨",
            "🧑🏻", "🧑🏼", "🧑🏽", "🧑🏾", "🧑🏿",
            "👩🏻", "👩🏼", "👩🏽", "👩🏾", "👩🏿",
            "👨🏻", "👨🏼", "👨🏽", "👨🏾", "👨🏿",
            "😊", "⭐", "💜", "🧡"
        ];

        const avatar = allowedAvatars.includes(req.body.avatar)
            ? req.body.avatar
            : "👤";

        if (!name || !message) {
            return res.status(400).json({
                error: "Enter your name and a message."
            });
        }

        const personId = crypto.randomBytes(12).toString("hex");
        const personToken = createToken();
        const joinedAt = new Date().toISOString();

        const person = {
            id: personId,
            name,
            avatar,
            joinedAt,
            chatTokenHash: hashToken(personToken)
        };

        capsule.people.push(person);

        // This is the original message for the capsule owner.
        capsule.messages.push({
            id: crypto.randomBytes(12).toString("hex"),
            personId,
            name,
            message,
            createdAt: joinedAt
        });

        if (!Array.isArray(capsule.privateChats)) {
            capsule.privateChats = [];
        }

        saveCapsules();

        res.status(201).json({
            success: true,
            message: "You've joined the capsule!",
            person: {
                id: person.id,
                name: person.name,
                avatar: person.avatar,
                joinedAt: person.joinedAt
            },
            personToken,
            peopleCount: capsule.people.length
        });

    } catch (error) {
        console.error("Join capsule error:", error);

        res.status(500).json({
            error: "Could not join this capsule."
        });
    }
});

// =====================================
// OWNER OPENS ORIGINAL CAPSULE MESSAGES
// =====================================

app.get("/api/capsules/:id/messages", (req, res) => {
    const capsule = findCapsule(req.params.id);

    if (!capsule) {
        return res.status(404).json({
            error: "Capsule not found."
        });
    }

    const ownerToken = getBearerToken(req);

    if (!tokensMatch(ownerToken, capsule.ownerTokenHash)) {
        return res.status(403).json({
            error: "Only the capsule owner can open these messages."
        });
    }

    res.json({
        success: true,
        capsule: {
            id: capsule.id,
            name: capsule.name,
            ownerName: capsule.ownerName,
            createdAt: capsule.createdAt,
            peopleCount: capsule.people.length
        },
        messages: capsule.messages
    });
});

// =====================================
// PRIVATE CHAT - GET PEOPLE
// =====================================

app.get("/api/capsules/:id/chat-people", (req, res) => {
    const capsule = findCapsule(req.params.id);

    if (!capsule) {
        return res.status(404).json({
            error: "Capsule not found."
        });
    }

    const person = authenticateParticipant(capsule, req);

    if (!person) {
        return res.status(403).json({
            error: "You do not have access to this capsule."
        });
    }

    res.json({
        success: true,
        me: {
            id: person.id,
            name: person.name,
            avatar: person.avatar
        },
        people: capsule.people
            .filter(other => other.id !== person.id)
            .map(other => ({
                id: other.id,
                name: other.name,
                avatar: other.avatar
            }))
    });
});

// =====================================
// PRIVATE CHAT - GET CONVERSATION
// =====================================

app.get(
    "/api/capsules/:id/chat/:otherPersonId",
    (req, res) => {
        const capsule = findCapsule(req.params.id);

        if (!capsule) {
            return res.status(404).json({
                error: "Capsule not found."
            });
        }

        const person = authenticateParticipant(capsule, req);

        if (!person) {
            return res.status(403).json({
                error: "You do not have access to this capsule."
            });
        }

        const other = capsule.people.find(
            item => item.id === req.params.otherPersonId
        );

        if (!other || other.id === person.id) {
            return res.status(404).json({
                error: "That chat participant was not found."
            });
        }

        const conversation = getPrivateConversation(
            capsule,
            person.id,
            other.id
        );

        saveCapsules();

        res.json({
            success: true,
            person: {
                id: other.id,
                name: other.name,
                avatar: other.avatar
            },
            messages: conversation.messages
        });
    }
);

// =====================================
// PRIVATE CHAT - SEND MESSAGE
// =====================================

app.post(
    "/api/capsules/:id/chat/:otherPersonId",
    (req, res) => {
        try {
            const capsule = findCapsule(req.params.id);

            if (!capsule) {
                return res.status(404).json({
                    error: "Capsule not found."
                });
            }

            const person = authenticateParticipant(capsule, req);

            if (!person) {
                return res.status(403).json({
                    error: "You do not have access to this capsule."
                });
            }

            const other = capsule.people.find(
                item => item.id === req.params.otherPersonId
            );

            if (!other || other.id === person.id) {
                return res.status(404).json({
                    error: "That chat participant was not found."
                });
            }

            const message = cleanText(req.body.message, 2000);

            if (!message) {
                return res.status(400).json({
                    error: "Enter a message first."
                });
            }

            const conversation = getPrivateConversation(
                capsule,
                person.id,
                other.id
            );

            const newMessage = {
                id: crypto.randomBytes(12).toString("hex"),
                senderId: person.id,
                message,
                createdAt: new Date().toISOString()
            };

            conversation.messages.push(newMessage);
            saveCapsules();

            res.status(201).json({
                success: true,
                message: newMessage
            });

        } catch (error) {
            console.error("Private chat error:", error);

            res.status(500).json({
                error: "Could not send your message."
            });
        }
    }
);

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

        const url = new URL(
            "https://www.googleapis.com/youtube/v3/search"
        );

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

// =====================================
// TEMPORARY EMAIL VERIFICATION STORAGE
// =====================================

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
                error: "Please enter a search term.",
                songs: [],
                artists: []
            });
        }

        const songUrl = new URL(
            "https://itunes.apple.com/search"
        );

        songUrl.searchParams.set("term", query);
        songUrl.searchParams.set("entity", "song");
        songUrl.searchParams.set("limit", "30");

        const artistUrl = new URL(
            "https://itunes.apple.com/search"
        );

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

        const url = new URL(
            "https://itunes.apple.com/search"
        );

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

        const url = new URL(
            "https://itunes.apple.com/lookup"
        );

        url.searchParams.set("id", albumId);
        url.searchParams.set("entity", "song");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Album tracks could not be loaded.");
        }

        const data = await response.json();
        const results = data.results || [];

        const album = results.find(
            item => item.wrapperType === "collection"
        );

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

        const url = new URL(
            "https://itunes.apple.com/lookup"
        );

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

        const url = new URL(
            "https://soundfreely.com/api/v1/tracks"
        );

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

        const code = crypto
            .randomInt(100000, 1000000)
            .toString();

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
    console.log("YouTube: Ready");
    console.log("Email verification: Ready");
    console.log("Vanta Capsules: Ready");
    console.log("Private Chats: Ready");
});
