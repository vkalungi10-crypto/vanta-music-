
// =====================================
// VANTA MUSIC - GENRE PAGES
// AUDIO + MUSIC VIDEOS
// =====================================

const genreArtists = {
    "Afrobeats": [
        "Burna Boy", "Rema", "Wizkid",
        "Ayra Starr", "Davido", "Asake", "Tems"
    ],

    "Hip-Hop": [
        "Drake", "Kendrick Lamar", "Travis Scott",
        "J. Cole", "21 Savage", "Eminem"
    ],

    "R&B": [
        "The Weeknd", "SZA", "Chris Brown",
        "Giveon", "Brent Faiyaz", "H.E.R."
    ],

    "Pop": [
        "Taylor Swift", "Justin Bieber", "Ariana Grande",
        "Dua Lipa", "Ed Sheeran", "Billie Eilish"
    ],

    "Gospel": [
        "Sinach", "Nathaniel Bassey",
        "Maverick City Music", "Hillsong Worship",
        "Elevation Worship"
    ],

    "Dancehall": [
        "Vybz Kartel", "Popcaan", "Shenseea",
        "Spice", "Masicka", "Bounty Killer"
    ]
};

const genreName = document.body.dataset.genre;
const genreHeading = document.getElementById("genreTitle");
const genreResults = document.getElementById("genreSongs");

if (genreHeading) {
    genreHeading.textContent = genreName + " Music";
}

// =====================================
// VIDEO PLAYER AREA
// =====================================

if (genreResults) {
    genreResults.insertAdjacentHTML("beforebegin", `
        <section id="genreVideoBox" style="
            display:none;
            margin:30px 0;
            padding:20px;
            background:#151515;
            border-radius:16px;
        ">
            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:12px;
                margin-bottom:15px;
            ">
                <h2 id="genreVideoTitle">Now Watching</h2>

                <button id="closeGenreVideo"
                    style="
                        background:#B85C32;
                        color:white;
                        border:0;
                        padding:10px 16px;
                        border-radius:8px;
                        cursor:pointer;
                    ">
                    Close Video
                </button>
            </div>

            <div style="
                position:relative;
                width:100%;
                aspect-ratio:16/9;
                background:black;
                border-radius:12px;
                overflow:hidden;
            ">
                <iframe
                    id="genreVideoFrame"
                    style="width:100%;height:100%;border:0;"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowfullscreen
                    title="Vanta Music Video Player">
                </iframe>
            </div>
        </section>
    `);

    document.getElementById("closeGenreVideo").onclick = () => {
        document.getElementById("genreVideoFrame").src = "";
        document.getElementById("genreVideoBox").style.display = "none";
    };
}

// =====================================
// LOAD GENRE MUSIC
// =====================================

async function loadGenreMusic() {
    if (!genreResults || !genreArtists[genreName]) {
        if (genreResults) {
            genreResults.innerHTML = "<p>Genre not found.</p>";
        }
        return;
    }

    genreResults.innerHTML = "<p>Loading music...</p>";

    try {
        const artists = genreArtists[genreName];

        const responses = await Promise.all(
            artists.map(async artist => {
                const response = await fetch(
                    `/api/search?q=${encodeURIComponent(artist)}`
                );

                if (!response.ok) return [];

                const data = await response.json();

                return (data.songs || [])
                    .filter(song =>
                        (song.artistName || "")
                            .toLowerCase()
                            .includes(artist.toLowerCase())
                    )
                    .slice(0, 3);
            })
        );

        const songs = responses.flat();

        if (songs.length === 0) {
            genreResults.innerHTML =
                "<p>No songs found. Please try again later.</p>";
            return;
        }

        genreResults.innerHTML = songs.map(song => {
            const title = escapeGenreText(
                song.trackName || "Unknown Song"
            );

            const artist = escapeGenreText(
                song.artistName || "Unknown Artist"
            );

            const artwork = escapeGenreText(
                (song.artworkUrl100 || "").replace(
                    "100x100bb", "400x400bb"
                )
            );

            const trackId = encodeURIComponent(song.trackId || "");

            const videoQuery = escapeGenreText(
                `${song.trackName || ""} ${song.artistName || ""}`
            );

            return `
                <div class="music-card">

                    <img
                        src="${artwork}"
                        alt="${title}"
                        onerror="this.style.display='none'"
                    >

                    <h3>${title}</h3>
                    <p>${artist}</p>

                    <button
                        onclick="playGenreSong('${trackId}')">
                        ▶ Listen to Audio
                    </button>

                    <button
                        class="genre-watch-button"
                        data-query="${videoQuery}">
                        ▶ Watch Video
                    </button>

                </div>
            `;
        }).join("");

        document.querySelectorAll(".genre-watch-button")
            .forEach(button => {
                button.addEventListener("click", () => {
                    watchGenreVideo(button.dataset.query);
                });
            });

    } catch (error) {
        console.error(error);

        genreResults.innerHTML =
            "<p>Could not load music. Please refresh.</p>";
    }
}

// =====================================
// PLAY AUDIO ON VANTA MUSIC
// =====================================

function playGenreSong(trackId) {
    if (!trackId) return;

    window.location.href = `index.html?play=${trackId}`;
}

// =====================================
// WATCH VIDEO ON VANTA MUSIC
// =====================================

async function watchGenreVideo(query) {
    const videoBox = document.getElementById("genreVideoBox");
    const videoFrame = document.getElementById("genreVideoFrame");
    const videoTitle = document.getElementById("genreVideoTitle");

    videoBox.style.display = "block";
    videoTitle.textContent = "Finding music video...";
    videoFrame.src = "";

    videoBox.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    try {
        const response = await fetch(
            `/api/youtube?q=${encodeURIComponent(query)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Video search failed.");
        }

        const videos = data.videos || [];

        if (videos.length === 0) {
            videoTitle.textContent = "No video found.";
            return;
        }

        const videoId = videos[0].id?.videoId;

        if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            videoTitle.textContent = "Video unavailable.";
            return;
        }

        videoTitle.textContent = "Now Watching: " + query;

        videoFrame.src =
            `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;

    } catch (error) {
        console.error("Video error:", error);
        videoTitle.textContent =
            "Could not load video. Please try again.";
    }
}

// =====================================
// TEXT SECURITY
// =====================================

function escapeGenreText(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// =====================================
// START
// =====================================

loadGenreMusic();
