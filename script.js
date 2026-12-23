
// =====================================
// VANTA MUSIC
// =====================================

function showMessage() {
    alert("Welcome to Vanta Music! 🎵");
}

// =====================================
// MAIN MUSIC PLAYER
// =====================================

const player = new Audio();
player.volume = 0.7;

let songs = [];
let currentIndex = -1;
let shuffleEnabled = false;

// =====================================
// UPDATE SONG INFORMATION
// =====================================


function updateSongInfo(song) {
    const title = song.trackName || song.title || "Unknown Song";
    const artist = song.artistName || "Unknown Artist";

    // Get the actual album artwork
    let artwork = song.artworkUrl100 ||
                  song.artworkUrl ||
                  song.image ||
                  "https://placehold.co/300x300/151515/ffffff?text=Vanta+Music";

    // Improve Apple Music artwork resolution
    artwork = artwork.replace("100x100bb", "600x600bb");

    const elements = {
        playerTitle: title,
        playerArtist: artist,
        popupTitle: title,
        popupArtist: artist
    };

    Object.entries(elements).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    const cover = document.getElementById("playerCover");
    const popupCover = document.getElementById("popupCover");

    [cover, popupCover].forEach(image => {
        if (!image) return;

        image.onerror = function () {
            this.onerror = null;
            this.src = "https://placehold.co/300x300/151515/ffffff?text=Vanta+Music";
        };

        image.src = artwork;
    });
}


// =====================================
// WATCH CURRENT SONG VIDEO
// =====================================

function watchCurrentVideo() {
    if (currentIndex === -1 || !songs[currentIndex]) {
        alert("Select a song first.");
        return;
    }

    const song = songs[currentIndex];

    const found = playYouTubeVideo(
        song.trackName || song.title,
        song.artistName || "SoundFreely"
    );

    if (!found) {
        alert("Music video not available yet for this song.");
    }
}

// =====================================
// PLAY SONG
// =====================================

function playSong(index) {
    if (index < 0 || index >= songs.length) return;

    const song = songs[index];
    const audioUrl = song.streamUrl || song.previewUrl;

    if (!audioUrl) {
        alert("Audio is unavailable for this song.");
        return;
    }

    currentIndex = index;

    updateSongInfo(song);

    document.getElementById("musicPopup")
        ?.classList.add("active");

    player.pause();
    player.src = audioUrl;
    player.load();

    player.play()
        .then(updatePlayButton)
        .catch(error => {
            console.error("Playback error:", error);
            alert("Could not play this song. Please try again.");
        });
}

// =====================================
// PLAY / PAUSE
// =====================================

function togglePlay() {
    if (player.paused) {
        player.play().catch(error => console.error(error));
    } else {
        player.pause();
    }
}

function updatePlayButton() {
    const icon = player.paused ? "▶" : "❚❚";

    [
        document.getElementById("playButton"),
        document.getElementById("popupPlayButton")
    ].forEach(button => {
        if (button) button.textContent = icon;
    });
}

// =====================================
// NEXT SONG
// =====================================

function nextSong() {
    if (!songs.length) return;

    let nextIndex;

    if (shuffleEnabled && songs.length > 1) {
        do {
            nextIndex = Math.floor(Math.random() * songs.length);
        } while (nextIndex === currentIndex);
    } else {
        nextIndex = (currentIndex + 1) % songs.length;
    }

    playSong(nextIndex);
}

// =====================================
// PREVIOUS SONG
// =====================================

function previousSong() {
    if (!songs.length) return;

    playSong((currentIndex - 1 + songs.length) % songs.length);
}

// =====================================
// SHUFFLE
// =====================================

function toggleShuffle() {
    shuffleEnabled = !shuffleEnabled;

    const button = document.getElementById("shuffleButton");

    if (button) {
        button.style.color = shuffleEnabled ? "#28d99a" : "white";
    }
}

// =====================================
// CLOSE PLAYER
// =====================================

function closePlayer() {
    player.pause();
    document.getElementById("musicPopup")
        ?.classList.remove("active");
}

// =====================================
// SEEK SONG
// =====================================

function seekSong(value) {
    if (player.duration) {
        player.currentTime = (value / 100) * player.duration;
    }
}

// =====================================
// VOLUME
// =====================================

function changeVolume(value) {
    player.volume = Number(value);
}

// =====================================
// PLAYER EVENTS
// =====================================

player.addEventListener("timeupdate", () => {
    if (!player.duration) return;

    const percentage =
        (player.currentTime / player.duration) * 100;

    const progress = document.getElementById("progress");
    const popupProgress = document.getElementById("popupProgress");

    if (progress) progress.value = percentage;
    if (popupProgress) popupProgress.value = percentage;
});

player.addEventListener("play", updatePlayButton);
player.addEventListener("pause", updatePlayButton);
player.addEventListener("ended", nextSong);

// =====================================
// SEARCH MUSIC
// =====================================

async function searchMusic() {
    const searchInput = document.getElementById("searchInput");
    const resultsContainer = document.getElementById("searchResults");

    if (!searchInput || !resultsContainer) return;

    const query = searchInput.value.trim();

    if (!query) {
        alert("Please enter a song or artist name.");
        return;
    }

    resultsContainer.textContent = "Searching...";

    try {
        // SPECIAL SHENK ME RESULT

        if (query.toLowerCase().includes("shenk me")) {
            songs = [{
                trackName: "Shenk Me",
                artistName: "DJ 808 & Mavo",
                artworkUrl100: "https://placehold.co/300",
                previewUrl: "",
                musicSource: "YouTube"
            }];

            currentIndex = -1;
            resultsContainer.replaceChildren();

            const card = document.createElement("div");
            card.className = "music-card";

            const image = document.createElement("img");
            image.src = songs[0].artworkUrl100;
            image.alt = "Shenk Me artwork";

            const title = document.createElement("h3");
            title.textContent = "Shenk Me";

            const artist = document.createElement("p");
            artist.textContent = "DJ 808 & Mavo";

            const button = document.createElement("button");
            button.textContent = "▶ Watch Music Video";

            button.addEventListener("click", () => {
                playYouTubeVideo("Shenk Me", "DJ 808 & Mavo");
            });

            card.append(image, title, artist, button);
            resultsContainer.appendChild(card);

            return;
        }

        // SEARCH BOTH MUSIC SOURCES

        const [appleResult, independentResult] =
            await Promise.allSettled([

                fetch(`/api/search?q=${encodeURIComponent(query)}`)
                    .then(response => {
                        if (!response.ok) throw new Error("Apple search failed");
                        return response.json();
                    }),

                fetch(`/api/independent?q=${encodeURIComponent(query)}`)
                    .then(response => {
                        if (!response.ok) throw new Error("SoundFreely search failed");
                        return response.json();
                    })
            ]);

        const appleData =
            appleResult.status === "fulfilled"
                ? appleResult.value
                : { songs: [], artists: [] };

        const independentData =
            independentResult.status === "fulfilled"
                ? independentResult.value
                : { songs: [] };

        const appleSongs = (appleData.songs || []).map(song => ({
            ...song,
            musicSource: "Apple Music"
        }));

        const independentSongs = (independentData.songs || []).map(song => ({
            ...song,
            musicSource: "Vanta Independent"
        }));

        songs = [...appleSongs, ...independentSongs];

        const artists = appleData.artists || [];

        resultsContainer.replaceChildren();

        if (!songs.length && !artists.length) {
            resultsContainer.textContent =
                "No matching music found. Try another search.";
            return;
        }

        // ARTISTS

        if (artists.length) {
            const heading = document.createElement("h2");
            heading.textContent = "Artists";

            resultsContainer.appendChild(heading);

            const grid = document.createElement("div");
            grid.className = "music-grid";

            artists.forEach(artist => {
                const card = document.createElement("div");
                card.className = "music-card";

                const title = document.createElement("h3");
                title.textContent = artist.artistName;

                const button = document.createElement("button");
                button.textContent = "Explore Artist";

                button.addEventListener("click", () => {
                    window.location.href =
                        `favourites.html?artist=${encodeURIComponent(artist.artistName)}`;
                });

                card.append(title, button);
                grid.appendChild(card);
            });

            resultsContainer.appendChild(grid);
        }

        // SONGS

        if (songs.length) {
            const heading = document.createElement("h2");
            heading.textContent = "Songs";

            resultsContainer.appendChild(heading);

            const grid = document.createElement("div");
            grid.className = "music-grid";

            songs.forEach((song, index) => {
                const card = document.createElement("div");
                card.className = "music-card";

                const image = document.createElement("img");
              image.src = (song.artworkUrl100 || song.artworkUrl || song.image || "https://placehold.co/300")
    .replace("100x100bb", "600x600bb");

image.loading = "lazy";

image.onerror = function () {
    this.onerror = null;
    this.src = "https://placehold.co/300";
};
                image.alt = song.trackName || song.title || "Album artwork";

                const title = document.createElement("h3");
                title.textContent = song.trackName || song.title || "Unknown Song";

                const artist = document.createElement("p");
                artist.textContent = song.artistName || "SoundFreely";

                const source = document.createElement("p");
                source.textContent = song.musicSource;

                const button = document.createElement("button");
                button.textContent = "▶ Play / Watch";

                button.addEventListener("click", () => {
                    const found = playYouTubeVideo(
                        song.trackName || song.title,
                        song.artistName || "SoundFreely"
                    );

                    if (!found) playSong(index);
                });

                card.append(image, title, artist, source, button);
                grid.appendChild(card);
            });

            resultsContainer.appendChild(grid);
        }

    } catch (error) {
        console.error("Search error:", error);

        resultsContainer.textContent =
            "Something went wrong. Please try again.";
    }
}

// =====================================
// PLAY SONG FROM ALBUM LINK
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
        console.error("Album track error:", error);
        alert("Could not load this song.");
    }
}

playSongFromLink();

// =====================================
// VANTA MUSIC EMAIL SIGN IN
// =====================================

let vantaUserEmail = "";

function openVantaAuth() {
    const popup = document.getElementById("vantaAuth");

    if (!popup) return;

    popup.classList.add("active");

    // Restart particle animation
    const particles = document.getElementById("nanoParticles");

    if (particles) {
        particles.style.animation = "none";
        void particles.offsetWidth;
        particles.style.animation = "";
    }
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

    const button = document.querySelector("#emailStep button");

    if (button) {
        button.disabled = false;
        button.textContent = "Continue";
    }
}

// =====================================
// SEND VERIFICATION CODE
// =====================================

async function sendVantaCode() {
    const emailInput = document.getElementById("authEmail");
    const status = document.getElementById("authStatus");
    const button = document.querySelector("#emailStep button");

    const email = emailInput.value.trim();

    if (!email) {
        status.textContent = "Please enter your email.";
        return;
    }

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
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not send your code.");
        }

        vantaUserEmail = email;

        document.getElementById("emailStep").style.display = "none";
        document.getElementById("codeStep").style.display = "block";

        status.textContent = "Code sent! Check your email.";

        const firstBox = document.querySelector(".code-boxes input");

        if (firstBox) firstBox.focus();

    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Continue";
    }
}

// =====================================
// SIX DIGIT CODE BOXES
// =====================================

const codeInputs = document.querySelectorAll(".code-boxes input");

codeInputs.forEach((input, index) => {

    input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "").slice(0, 1);

        if (input.value && index < codeInputs.length - 1) {
            codeInputs[index + 1].focus();
        }
    });

    input.addEventListener("keydown", event => {
        if (
            event.key === "Backspace" &&
            !input.value &&
            index > 0
        ) {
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

        codeInputs[Math.min(pasted.length, 5)].focus();
    });
});

// =====================================
// VERIFY EMAIL CODE
// =====================================

async function verifyVantaCode() {
    const status = document.getElementById("authStatus");
    const button = document.querySelector("#codeStep button");

    const code = Array.from(codeInputs)
        .map(input => input.value)
        .join("");

    if (code.length !== 6) {
        status.textContent = "Enter all 6 digits.";
        return;
    }

    button.disabled = true;
    button.textContent = "Verifying...";

    status.textContent = "Checking your code...";

    try {
        const response = await fetch("/api/auth/verify-code", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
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
