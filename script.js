
// =====================================
// VANTA MUSIC
// =====================================

function showMessage() {
    alert("Welcome to Vanta Music!");
}

// =====================================
// MAIN AUDIO PLAYER
// =====================================

const player = new Audio();
player.volume = 0.7;

let songs = [];
let currentIndex = -1;
let shuffleEnabled = false;

window.vantaAlbumTracks = [];

function updateSongInfo(song) {
    const title = song.trackName || song.title || "Unknown Song";
    const artist = song.artistName || "Unknown Artist";

    let artwork =
        song.artworkUrl100 ||
        song.artworkUrl ||
        song.image ||
        "https://placehold.co/300x300/151515/ffffff?text=Vanta+Music";

    artwork = artwork.replace("100x100bb", "600x600bb");

    ["playerTitle", "popupTitle"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = title;
    });

    ["playerArtist", "popupArtist"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = artist;
    });

    ["playerCover", "popupCover"].forEach(id => {
        const image = document.getElementById(id);

        if (image) {
            image.onerror = function () {
                this.onerror = null;
                this.src = "https://placehold.co/300x300";
            };

            image.src = artwork;
        }
    });
}

// =====================================
// PLAY MUSIC
// =====================================

function playSong(index) {
    if (index < 0 || index >= songs.length) return;

    const song = songs[index];
    const audioUrl = song.streamUrl || song.previewUrl;

    if (!audioUrl) {
        alert("Audio preview is unavailable for this song.");
        return;
    }

    currentIndex = index;

    updateSongInfo(song);

    document.getElementById("musicPopup")
        ?.classList.add("active");

    player.pause();
    player.src = audioUrl;
    player.load();

    player.play().catch(error => {
        console.error("Playback error:", error);
        alert("Could not play this audio. Try another track.");
    });
}

function togglePlay() {
    if (!player.src) {
        alert("Select a song first.");
        return;
    }

    if (player.paused) {
        player.play().catch(console.error);
    } else {
        player.pause();
    }
}

function updatePlayButton() {
    const symbol = player.paused ? "▶" : "❚❚";

    ["playButton", "popupPlayButton"].forEach(id => {
        const button = document.getElementById(id);
        if (button) button.textContent = symbol;
    });
}

function nextSong() {
    if (!songs.length) return;

    let next;

    if (shuffleEnabled && songs.length > 1) {
        do {
            next = Math.floor(Math.random() * songs.length);
        } while (next === currentIndex);
    } else {
        next = (currentIndex + 1) % songs.length;
    }

    playSong(next);
}

function previousSong() {
    if (!songs.length) return;

    playSong((currentIndex - 1 + songs.length) % songs.length);
}

function toggleShuffle() {
    shuffleEnabled = !shuffleEnabled;

    const button = document.getElementById("shuffleButton");

    if (button) {
        button.style.color = shuffleEnabled ? "#28d99a" : "white";
    }
}

function closePlayer() {
    player.pause();

    document.getElementById("musicPopup")
        ?.classList.remove("active");
}

function seekSong(value) {
    if (player.duration) {
        player.currentTime =
            (Number(value) / 100) * player.duration;
    }
}

function changeVolume(value) {
    player.volume = Number(value);
}

player.addEventListener("timeupdate", () => {
    if (!player.duration) return;

    const percentage =
        (player.currentTime / player.duration) * 100;

    ["progress", "popupProgress"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = percentage;
    });
});

player.addEventListener("play", updatePlayButton);
player.addEventListener("pause", updatePlayButton);
player.addEventListener("ended", nextSong);

// =====================================
// MAIN SEARCH: SONGS AND ARTISTS
// =====================================

async function searchMusic(searchTerm = "") {
    const input = document.getElementById("searchInput");
    const results = document.getElementById("searchResults");

    if (!input || !results) return;

    const query = (searchTerm || input.value).trim();

    if (!query) {
        alert("Enter a song or artist name.");
        return;
    }

    input.value = query;
    results.innerHTML = "<p>Searching Vanta Music...</p>";

    try {
        const requests = await Promise.allSettled([
            fetch(`/api/search?q=${encodeURIComponent(query)}`)
                .then(async response => {
                    if (!response.ok) throw new Error("Music search failed");
                    return response.json();
                }),

            fetch(`/api/independent?q=${encodeURIComponent(query)}`)
                .then(async response => {
                    if (!response.ok) throw new Error("Independent search failed");
                    return response.json();
                })
        ]);

        const appleData =
            requests[0].status === "fulfilled"
                ? requests[0].value
                : {};

        const independentData =
            requests[1].status === "fulfilled"
                ? requests[1].value
                : {};

        const appleSongs = Array.isArray(appleData.songs)
            ? appleData.songs
            : [];

        const independentSongs = Array.isArray(independentData.songs)
            ? independentData.songs
            : Array.isArray(independentData.data?.data)
                ? independentData.data.data
                : Array.isArray(independentData.data)
                    ? independentData.data
                    : [];

        songs = [
            ...appleSongs.map(song => ({
                ...song,
                musicSource: "Apple Music"
            })),
            ...independentSongs.map(song => ({
                ...song,
                musicSource: "Vanta Independent"
            }))
        ];

        const artists = Array.isArray(appleData.artists)
            ? appleData.artists
            : [];

        results.replaceChildren();

        if (!songs.length && !artists.length) {
            results.textContent = "No matches found. Try another search.";
            return;
        }

        if (artists.length) {
            const heading = document.createElement("h2");
            heading.textContent = "Artists";
            results.appendChild(heading);

            const grid = document.createElement("div");
            grid.className = "music-grid";

            artists.forEach(artist => {
                const card = document.createElement("div");
                card.className = "music-card";

                const name = document.createElement("h3");
                name.textContent = artist.artistName || "Unknown Artist";

                const button = document.createElement("button");
                button.textContent = "Explore Artist";

                button.addEventListener("click", () => {
                    searchMusic(artist.artistName);
                });

                card.append(name, button);
                grid.appendChild(card);
            });

            results.appendChild(grid);
        }

        if (songs.length) {
            const heading = document.createElement("h2");
            heading.textContent = "Songs";
            results.appendChild(heading);

            const grid = document.createElement("div");
            grid.className = "music-grid";

            songs.forEach((song, index) => {
                const card = document.createElement("div");
                card.className = "music-card";

                const image = document.createElement("img");
                image.src = (
                    song.artworkUrl100 ||
                    song.artworkUrl ||
                    song.image ||
                    "https://placehold.co/300"
                ).replace("100x100bb", "600x600bb");

                image.alt = song.trackName || song.title || "Song artwork";
                image.loading = "lazy";

                const title = document.createElement("h3");
                title.textContent = song.trackName || song.title || "Unknown Song";

                const artist = document.createElement("p");
                artist.textContent = song.artistName || "Unknown Artist";

                const source = document.createElement("p");
                source.textContent = song.musicSource;

                const button = document.createElement("button");
                button.textContent = "▶ Play";

                button.addEventListener("click", () => playSong(index));

                card.append(image, title, artist, source, button);
                grid.appendChild(card);
            });

            results.appendChild(grid);
        }

    } catch (error) {
        console.error("Search error:", error);
        results.textContent = "Something went wrong. Please try again.";
    }
}

// =====================================
// VIDEO
// =====================================

function watchCurrentVideo() {
    alert("Music video playback is not connected yet.");
}

// =====================================
// ALBUM SEARCH
// =====================================

async function searchAlbums() {
    const input = document.getElementById("albumSearchInput");
    const results = document.getElementById("albumResults");
    const tracks = document.getElementById("albumTracks");

    if (!input || !results || !tracks) return;

    const query = input.value.trim();

    if (!query) {
        results.textContent = "Enter an album or artist name.";
        return;
    }

    results.textContent = "Searching albums...";
    tracks.replaceChildren();

    try {
        const response = await fetch(
            `/api/albums?q=${encodeURIComponent(query)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Album search failed.");
        }

        const albums = data.albums || [];

        if (!albums.length) {
            results.textContent = "No albums found.";
            return;
        }

        results.replaceChildren();

        albums.forEach(album => {
            const card = document.createElement("div");
            card.className = "music-card";

            const image = document.createElement("img");
            image.src = album.artworkUrl100 || "";
            image.alt = "Album cover";
            image.loading = "lazy";

            const title = document.createElement("h3");
            title.textContent = album.collectionName || "Unknown Album";

            const artist = document.createElement("p");
            artist.textContent = album.artistName || "Unknown Artist";

            const button = document.createElement("button");
            button.textContent = "Explore Album";
            button.type = "button";

            button.addEventListener("click", () => {
                loadAlbum(album.collectionId);
            });

            card.append(image, title, artist, button);
            results.appendChild(card);
        });

    } catch (error) {
        console.error("Album search error:", error);
        results.textContent = "Could not load albums.";
    }
}

// =====================================
// LOAD ALBUM TRACKS
// =====================================

async function loadAlbum(albumId) {
    const container = document.getElementById("albumTracks");

    if (!container) return;

    container.textContent = "Loading album tracks...";

    try {
        const response = await fetch(
            `/api/album/${encodeURIComponent(albumId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not load album.");
        }

        const tracks = Array.isArray(data.tracks)
            ? data.tracks
            : [];

        window.vantaAlbumTracks = tracks;

        container.replaceChildren();

        if (!tracks.length) {
            container.textContent = "No tracks found.";
            return;
        }

        const heading = document.createElement("h2");
        heading.textContent =
            `${data.album?.collectionName || "Album"} — Tracks`;

        container.appendChild(heading);

        const grid = document.createElement("div");
        grid.className = "music-grid";

        tracks.forEach(track => {
            const card = document.createElement("div");
            card.className = "music-card";

            const title = document.createElement("h3");
            title.textContent = track.trackName || "Unknown Track";

            const artist = document.createElement("p");
            artist.textContent = track.artistName || "Unknown Artist";

            const button = document.createElement("button");
            button.type = "button";

            if (track.previewUrl) {
                button.textContent = "▶ Play Preview";

                button.addEventListener("click", () => {
                    playAlbumTrack(track.trackId);
                });
            } else {
                button.textContent = "Preview unavailable";
                button.disabled = true;
            }

            card.append(title, artist, button);
            grid.appendChild(card);
        });

        container.appendChild(grid);

        container.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Album loading error:", error);
        container.textContent = "Could not load album tracks.";
    }
}

// =====================================
// PLAY ALBUM TRACK
// =====================================

function playAlbumTrack(trackId) {
    const track = window.vantaAlbumTracks.find(
        song => String(song.trackId) === String(trackId)
    );

    if (!track) {
        alert("Track not found.");
        return;
    }

    songs = [track];
    playSong(0);
}

// =====================================
// PLAY SONG FROM LINK
// =====================================

async function playSongFromLink() {
    const params = new URLSearchParams(window.location.search);
    const trackId = params.get("play");

    if (!trackId) return;

    try {
        const response = await fetch(
            `/api/track?id=${encodeURIComponent(trackId)}`
        );

        if (!response.ok) throw new Error("Track not found");

        const track = await response.json();

        songs = [track];
        playSong(0);

    } catch (error) {
        console.error(error);
        alert("Could not load this song.");
    }
}

// =====================================
// VANTA EMAIL SIGN IN
// =====================================

let vantaUserEmail = "";

function openVantaAuth() {
    document.getElementById("vantaAuth")
        ?.classList.add("active");
}

function closeVantaAuth() {
    const popup = document.getElementById("vantaAuth");
    if (!popup) return;

    popup.classList.remove("active");

    document.getElementById("emailStep").style.display = "block";
    document.getElementById("codeStep").style.display = "none";
    document.getElementById("successStep").style.display = "none";

    document.getElementById("authStatus").textContent = "";

    document.querySelectorAll(".code-boxes input").forEach(input => {
        input.value = "";
    });
}

// =====================================
// SEND EMAIL CODE
// =====================================

async function sendVantaCode() {
    const emailInput = document.getElementById("authEmail");
    const status = document.getElementById("authStatus");
    const button = document.querySelector("#emailStep button");

    if (!emailInput || !status || !button) return;

    const email = emailInput.value.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent = "Enter a valid email address.";
        return;
    }

    button.disabled = true;
    button.textContent = "Sending...";
    status.textContent = "Connecting to Vanta...";

    try {
        const response = await fetch("/api/auth/send-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not send code.");
        }

        vantaUserEmail = email;

        document.getElementById("emailStep").style.display = "none";
        document.getElementById("codeStep").style.display = "block";

        status.textContent = "Code sent! Check your email.";

        document.querySelector(".code-boxes input")?.focus();

    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Continue";
    }
}

// =====================================
// EMAIL CODE INPUTS
// =====================================

function setupCodeInputs() {
    const codeInputs = document.querySelectorAll(".code-boxes input");

    codeInputs.forEach((input, index) => {
        input.addEventListener("input", () => {
            input.value = input.value.replace(/\D/g, "").slice(0, 1);

            if (input.value && index < codeInputs.length - 1) {
                codeInputs[index + 1].focus();
            }
        });

        input.addEventListener("keydown", event => {
            if (event.key === "Backspace" && !input.value && index > 0) {
                codeInputs[index - 1].focus();
            }
        });

        input.addEventListener("paste", event => {
            event.preventDefault();

            const pasted = event.clipboardData
                .getData("text")
                .replace(/\D/g, "")
                .slice(0, 6);

            codeInputs.forEach((box, i) => {
                box.value = pasted[i] || "";
            });

            codeInputs[Math.min(pasted.length, 5)]?.focus();
        });
    });
}

// =====================================
// VERIFY EMAIL
// =====================================

async function verifyVantaCode() {
    const status = document.getElementById("authStatus");
    const button = document.querySelector("#codeStep button");
    const codeInputs = document.querySelectorAll(".code-boxes input");

    if (!status || !button) return;

    const code = Array.from(codeInputs)
        .map(input => input.value)
        .join("");

    if (code.length !== 6) {
        status.textContent = "Enter all 6 digits.";
        return;
    }

    button.disabled = true;
    button.textContent = "Verifying...";

    try {
        const response = await fetch("/api/auth/verify-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: vantaUserEmail,
                code
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Verification failed.");
        }

        document.getElementById("codeStep").style.display = "none";
        document.getElementById("successStep").style.display = "block";

        status.textContent = "";

    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Verify Email";
    }
}

// =====================================
// STARTUP
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    setupCodeInputs();
    playSongFromLink();
});
