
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


// =====================================
// VANTA VIDEO LOADING SYSTEM
// =====================================

let vantaVideoRequestId = 0;

function setVideoLoading(loading, message = "Finding videos...") {
    const bar = document.getElementById("vantaVideoLoading");
    const text = document.getElementById("vantaLoadingText");

    if (bar) {
        bar.classList.toggle("active", loading);
    }

    if (text) {
        text.textContent = message;
    }
}

function setVideoMessage(message) {
    const element = document.getElementById("vantaVideoMessage");

    if (element) {
        element.textContent = message;
    }
}

function playVantaVideo(video) {
    const videoId = video?.id?.videoId || video?.videoId;

    if (!videoId) {
        setVideoMessage("This video cannot be played.");
        return;
    }

    const playerFrame = document.getElementById("youtubePlayer");

    if (!playerFrame) return;

    playerFrame.src =
        `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;

    const title =
        video.snippet?.title ||
        video.title ||
        "YouTube music video";

    setVideoMessage(`Now playing: ${title}`);

    document.getElementById("vantaVideoSection")
        ?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
}

function renderVantaVideoResults(videos, autoplayFirst = false) {
    const container =
        document.getElementById("vantaVideoResults");

    if (!container) return;

    container.replaceChildren();

    videos.forEach(video => {
        const videoId =
            video.id?.videoId || video.videoId;

        if (!videoId) return;

        const snippet = video.snippet || {};

        const title =
            snippet.title ||
            video.title ||
            "Untitled video";

        const channel =
            snippet.channelTitle ||
            video.channelTitle ||
            "YouTube";

        const thumbnail =
            snippet.thumbnails?.medium?.url ||
            snippet.thumbnails?.high?.url ||
            snippet.thumbnails?.default?.url ||
            `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`;

        const card = document.createElement("article");
        card.className = "vanta-video-card";

        const image = document.createElement("img");
        image.src = thumbnail;
        image.alt = title;
        image.loading = "lazy";

        const heading = document.createElement("h3");
        heading.textContent = title;

        const channelText = document.createElement("p");
        channelText.textContent = channel;

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "▶ Play Video";

        button.addEventListener("click", () => {
            playVantaVideo(video);
        });

        card.append(image, heading, channelText, button);
        container.appendChild(card);
    });

    if (autoplayFirst && videos.length) {
        playVantaVideo(videos[0]);
    }
}


// =====================================
// SEARCH VANTA VIDEOS
// =====================================

async function searchVantaVideos(searchTerm = "") {
    const input =
        document.getElementById("vantaVideoSearchInput");

    const query =
        (searchTerm || input?.value || "").trim();

    if (!query) {
        setVideoMessage("Enter a song or artist name to search.");
        input?.focus();
        return;
    }

    if (input) {
        input.value = query;
    }

    const requestId = ++vantaVideoRequestId;

    const results =
        document.getElementById("vantaVideoResults");

    const videoPlayer =
        document.getElementById("youtubePlayer");

    if (results) {
        results.replaceChildren();
    }

    if (videoPlayer) {
        videoPlayer.src = "about:blank";
    }

    setVideoMessage("Searching YouTube for your music videos...");
    setVideoLoading(true, "Searching videos...");

    try {
        const response = await fetch(
            `/api/youtube?q=${encodeURIComponent(query)}`
        );

        const data = await response.json();

        if (requestId !== vantaVideoRequestId) return;

        if (!response.ok) {
            throw new Error(
                data.error?.message ||
                data.error ||
                "YouTube search failed."
            );
        }

        const videos = Array.isArray(data.videos)
            ? data.videos
            : [];

        const playableVideos = videos.filter(video =>
            video.id?.videoId || video.videoId
        );

        if (!playableVideos.length) {
            setVideoMessage(
                "No music videos found. Try another search."
            );

            return;
        }

        renderVantaVideoResults(playableVideos);

        setVideoMessage(
            `Found ${playableVideos.length} music video result(s). Choose one to watch.`
        );

    } catch (error) {
        console.error("Vanta Video search error:", error);

        if (requestId === vantaVideoRequestId) {
            setVideoMessage(
                error.message || "Could not load videos. Please try again."
            );
        }

    } finally {
        if (requestId === vantaVideoRequestId) {
            setVideoLoading(false);
        }
    }
}


// =====================================
// SONG CHOICE POPUP
// =====================================

function addSongChoiceStyles() {
    if (document.getElementById("vantaSongChoiceStyles")) return;

    const style = document.createElement("style");
    style.id = "vantaSongChoiceStyles";

    style.textContent = `
        .vanta-choice-overlay {
            position: fixed;
            inset: 0;
            z-index: 10000;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0, 0, 0, 0.82);
            backdrop-filter: blur(8px);
        }

        .vanta-choice-overlay.active {
            display: flex;
        }

        .vanta-choice-card {
            position: relative;
            width: min(420px, 100%);
            padding: 28px;
            border: 1px solid rgba(240, 120, 60, 0.45);
            border-radius: 20px;
            background: #151515;
            color: #fff;
            text-align: center;
            box-shadow: 0 20px 70px rgba(0, 0, 0, 0.6);
        }

        .vanta-choice-close {
            position: absolute;
            top: 10px;
            right: 14px;
            border: 0;
            background: transparent;
            color: #fff;
            font-size: 28px;
            cursor: pointer;
        }

        .vanta-choice-cover {
            width: 112px;
            height: 112px;
            object-fit: cover;
            border-radius: 14px;
            margin: 8px auto 16px;
        }

        .vanta-choice-card h2 {
            margin: 0 0 7px;
        }

        .vanta-choice-card p {
            color: #aaa;
            margin: 0 0 22px;
        }

        .vanta-choice-actions {
            display: grid;
            grid-template-columns: 1fr;
            gap: 11px;
        }

        .vanta-choice-actions button {
            width: 100%;
            padding: 13px 16px;
            border: 0;
            border-radius: 10px;
            background: #B85C32;
            color: #fff;
            font-weight: 700;
            cursor: pointer;
        }

        .vanta-choice-actions button:hover {
            background: #F0783C;
        }

        .vanta-choice-actions button:disabled {
            opacity: 0.55;
            cursor: wait;
        }
    `;

    document.head.appendChild(style);
}

function createSongChoicePopup() {
    let popup = document.getElementById("vantaSongChoicePopup");

    if (popup) return popup;

    addSongChoiceStyles();

    popup = document.createElement("div");
    popup.id = "vantaSongChoicePopup";
    popup.className = "vanta-choice-overlay";

    popup.innerHTML = `
        <div class="vanta-choice-card"
             role="dialog"
             aria-modal="true"
             aria-labelledby="vantaChoiceTitle">

            <button class="vanta-choice-close"
                    type="button"
                    aria-label="Close">×</button>

            <img class="vanta-choice-cover"
                 id="vantaChoiceCover"
                 alt="Song artwork">

            <h2 id="vantaChoiceTitle">Choose how to enjoy</h2>

            <p id="vantaChoiceArtist"></p>

            <div class="vanta-choice-actions">
                <button id="vantaListenButton" type="button">
                    🎧 Listen to Audio
                </button>

                <button id="vantaWatchButton" type="button">
                    ▶ Watch Music Video
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(popup);

    popup.querySelector(".vanta-choice-close").addEventListener("click", () => {
        popup.classList.remove("active");
    });

    popup.addEventListener("click", event => {
        if (event.target === popup) {
            popup.classList.remove("active");
        }
    });

    return popup;
}

function showSongChoices(index) {
    const song = songs[index];

    if (!song) return;

    const popup = createSongChoicePopup();

    const title =
        song.trackName ||
        song.title ||
        song.name ||
        "Unknown Song";

    const artist =
        song.artistName ||
        song.artist ||
        "Unknown Artist";

    const artwork =
        song.artworkUrl100 ||
        song.artworkUrl ||
        song.image ||
        "https://placehold.co/300x300/151515/ffffff?text=Vanta+Music";

    document.getElementById("vantaChoiceTitle").textContent = title;
    document.getElementById("vantaChoiceArtist").textContent = artist;

    document.getElementById("vantaChoiceCover").src =
        artwork.replace("100x100bb", "600x600bb");

    const listenButton =
        document.getElementById("vantaListenButton");

    const watchButton =
        document.getElementById("vantaWatchButton");

    resetSongChoiceLabels();

    listenButton.disabled = false;
    watchButton.disabled = false;

    listenButton.onclick = () => {
        popup.classList.remove("active");
        playSong(index);
    };

    watchButton.onclick = async () => {
        popup.classList.remove("active");
        await watchSongVideo(song);
    };

    popup.classList.add("active");
}

function showArtistChoices(artist) {
    const artistName = artist.artistName || "Unknown Artist";

    const popup = createSongChoicePopup();

    document.getElementById("vantaChoiceTitle").textContent =
        artistName;

    document.getElementById("vantaChoiceArtist").textContent =
        "Choose how to explore this artist.";

    document.getElementById("vantaChoiceCover").src =
        "https://placehold.co/300x300/151515/ffffff?text=Vanta+Artist";

    const listenButton =
        document.getElementById("vantaListenButton");

    const watchButton =
        document.getElementById("vantaWatchButton");

    listenButton.disabled = false;
    watchButton.disabled = false;

    listenButton.textContent = "🎧 Listen to Songs";
    watchButton.textContent = "▶ Watch Music Videos";

    listenButton.onclick = () => {
        popup.classList.remove("active");
        searchMusic(artistName);
    };

    watchButton.onclick = async () => {
        popup.classList.remove("active");

        await watchSongVideo({
            trackName: artistName,
            artistName: artistName
        });
    };

    popup.classList.add("active");
}

function resetSongChoiceLabels() {
    const listenButton =
        document.getElementById("vantaListenButton");

    const watchButton =
        document.getElementById("vantaWatchButton");

    if (listenButton) {
        listenButton.textContent = "🎧 Listen to Audio";
    }

    if (watchButton) {
        watchButton.textContent = "▶ Watch Music Video";
    }
}


// =====================================
// WATCH A SONG'S MUSIC VIDEO
// =====================================

async function watchSongVideo(song) {
    const title =
        song.trackName ||
        song.title ||
        song.name ||
        "";

    const artist =
        song.artistName ||
        song.artist ||
        "";

    const query = [title, artist]
        .filter(Boolean)
        .join(" ")
        .trim();

    if (!query) {
        alert("We couldn't identify this song or artist.");
        return;
    }

    const input =
        document.getElementById("vantaVideoSearchInput");

    if (input) {
        input.value = query;
    }

    const videoSection =
        document.getElementById("vantaVideoSection");

    videoSection?.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    const requestId = ++vantaVideoRequestId;

    const results =
        document.getElementById("vantaVideoResults");

    const videoPlayer =
        document.getElementById("youtubePlayer");

    if (results) {
        results.replaceChildren();
    }

    if (videoPlayer) {
        videoPlayer.src = "about:blank";
    }

    setVideoMessage(`Finding the video for ${query}...`);
    setVideoLoading(true, "Finding your music video...");

    try {
        const response = await fetch(
            `/api/youtube?q=${encodeURIComponent(query)}`
        );

        const data = await response.json();

        if (requestId !== vantaVideoRequestId) return;

        if (!response.ok) {
            throw new Error(
                data.error?.message ||
                data.error ||
                "YouTube search failed."
            );
        }

        const videos = Array.isArray(data.videos)
            ? data.videos.filter(video =>
                video.id?.videoId || video.videoId
            )
            : [];

        if (!videos.length) {
            setVideoMessage(
                "No playable video was found. Try another search."
            );
            return;
        }

        renderVantaVideoResults(videos, true);

    } catch (error) {
        console.error("YouTube video error:", error);

        if (requestId === vantaVideoRequestId) {
            setVideoMessage(
                "Could not load the video. Please try again."
            );
        }

    } finally {
        if (requestId === vantaVideoRequestId) {
            setVideoLoading(false);
        }
    }
}


// =====================================
// UPDATE SONG INFORMATION
// =====================================

function updateSongInfo(song) {
    const title =
        song.trackName ||
        song.title ||
        "Unknown Song";

    const artist =
        song.artistName ||
        "Unknown Artist";

    let artwork =
        song.artworkUrl100 ||
        song.artworkUrl ||
        song.image ||
        "https://placehold.co/300x300/151515/ffffff?text=Vanta+Music";

    artwork = artwork.replace("100x100bb", "600x600bb");

    ["playerTitle", "popupTitle"].forEach(id => {
        const el = document.getElementById(id);

        if (el) {
            el.textContent = title;
        }
    });

    ["playerArtist", "popupArtist"].forEach(id => {
        const el = document.getElementById(id);

        if (el) {
            el.textContent = artist;
        }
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

    const audioUrl =
        song.streamUrl ||
        song.previewUrl;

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

        if (button) {
            button.textContent = symbol;
        }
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

    playSong(
        (currentIndex - 1 + songs.length) % songs.length
    );
}

function toggleShuffle() {
    shuffleEnabled = !shuffleEnabled;

    const button =
        document.getElementById("shuffleButton");

    if (button) {
        button.style.color =
            shuffleEnabled ? "#28d99a" : "white";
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

        if (el) {
            el.value = percentage;
        }
    });
});

player.addEventListener("play", updatePlayButton);
player.addEventListener("pause", updatePlayButton);
player.addEventListener("ended", nextSong);


// =====================================
// MAIN SEARCH: SONGS AND ARTISTS
// =====================================

async function searchMusic(searchTerm = "") {
    const input =
        document.getElementById("searchInput");

    const results =
        document.getElementById("searchResults");

    if (!input || !results) return;

    const query =
        (searchTerm || input.value).trim();

    if (!query) {
        alert("Enter a song or artist name.");
        return;
    }

    input.value = query;

    results.innerHTML =
        "<p>Searching Vanta Music...</p>";

    try {
        const requests = await Promise.allSettled([
            fetch(
                `/api/search?q=${encodeURIComponent(query)}`
            ).then(async response => {
                if (!response.ok) {
                    throw new Error("Music search failed");
                }

                return response.json();
            }),

            fetch(
                `/api/independent?q=${encodeURIComponent(query)}`
            ).then(async response => {
                if (!response.ok) {
                    throw new Error("Independent search failed");
                }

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

        const appleSongs =
            Array.isArray(appleData.songs)
                ? appleData.songs
                : [];

        const independentSongs =
            Array.isArray(independentData.songs)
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

        const artists =
            Array.isArray(appleData.artists)
                ? appleData.artists
                : [];

        results.replaceChildren();

        if (!songs.length && !artists.length) {
            results.textContent =
                "No matches found. Try another search.";

            return;
        }

        // ARTISTS

        if (artists.length) {
            const heading =
                document.createElement("h2");

            heading.textContent = "Artists";

            results.appendChild(heading);

            const grid =
                document.createElement("div");

            grid.className = "music-grid";

            artists.forEach(artist => {
                const card =
                    document.createElement("div");

                card.className = "music-card";

                const name =
                    document.createElement("h3");

                name.textContent =
                    artist.artistName || "Unknown Artist";

                const button =
                    document.createElement("button");

                button.textContent =
                    "Choose: Video or Audio";

                button.addEventListener("click", () => {
                    showArtistChoices(artist);
                });

                card.append(name, button);

                grid.appendChild(card);
            });

            results.appendChild(grid);
        }

        // SONGS

        if (songs.length) {
            const heading =
                document.createElement("h2");

            heading.textContent = "Songs";

            results.appendChild(heading);

            const grid =
                document.createElement("div");

            grid.className = "music-grid";

            songs.forEach((song, index) => {
                const card =
                    document.createElement("div");

                card.className = "music-card";

                const image =
                    document.createElement("img");

                image.src = (
                    song.artworkUrl100 ||
                    song.artworkUrl ||
                    song.image ||
                    "https://placehold.co/300"
                ).replace("100x100bb", "600x600bb");

                image.alt =
                    song.trackName ||
                    song.title ||
                    "Song artwork";

                image.loading = "lazy";

                const title =
                    document.createElement("h3");

                title.textContent =
                    song.trackName ||
                    song.title ||
                    "Unknown Song";

                const artist =
                    document.createElement("p");

                artist.textContent =
                    song.artistName ||
                    "Unknown Artist";

                const source =
                    document.createElement("p");

                source.textContent =
                    song.musicSource;

                const button =
                    document.createElement("button");

                button.textContent =
                    "▶ Video or Audio";

                button.addEventListener("click", () => {
                    showSongChoices(index);
                });

                card.append(
                    image,
                    title,
                    artist,
                    source,
                    button
                );

                grid.appendChild(card);
            });

            results.appendChild(grid);
        }

    } catch (error) {
        console.error("Search error:", error);

        results.textContent =
            "Something went wrong. Please try again.";
    }
}


// =====================================
// VIDEO BUTTON FOR CURRENT SONG
// =====================================

function watchCurrentVideo() {
    if (currentIndex < 0 || !songs[currentIndex]) {
        alert("Select a song first.");
        return;
    }

    watchSongVideo(songs[currentIndex]);
}


// =====================================
// ALBUM SEARCH
// =====================================

async function searchAlbums() {
    const input =
        document.getElementById("albumSearchInput");

    const results =
        document.getElementById("albumResults");

    const tracks =
        document.getElementById("albumTracks");

    if (!input || !results || !tracks) return;

    const query = input.value.trim();

    if (!query) {
        results.textContent =
            "Enter an album or artist name.";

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
            throw new Error(
                data.error || "Album search failed."
            );
        }

        const albums = data.albums || [];

        if (!albums.length) {
            results.textContent = "No albums found.";
            return;
        }

        results.replaceChildren();

        albums.forEach(album => {
            const card =
                document.createElement("div");

            card.className = "music-card";

            const image =
                document.createElement("img");

            image.src =
                album.artworkUrl100 || "";

            image.alt = "Album cover";
            image.loading = "lazy";

            const title =
                document.createElement("h3");

            title.textContent =
                album.collectionName || "Unknown Album";

            const artist =
                document.createElement("p");

            artist.textContent =
                album.artistName || "Unknown Artist";

            const button =
                document.createElement("button");

            button.textContent = "Explore Album";
            button.type = "button";

            button.addEventListener("click", () => {
                loadAlbum(album.collectionId);
            });

            card.append(
                image,
                title,
                artist,
                button
            );

            results.appendChild(card);
        });

    } catch (error) {
        console.error("Album search error:", error);

        results.textContent =
            "Could not load albums.";
    }
}


// =====================================
// LOAD ALBUM TRACKS
// =====================================

async function loadAlbum(albumId) {
    const container =
        document.getElementById("albumTracks");

    if (!container) return;

    container.textContent =
        "Loading album tracks...";

    try {
        const response = await fetch(
            `/api/album/${encodeURIComponent(albumId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not load album."
            );
        }

        const tracks =
            Array.isArray(data.tracks)
                ? data.tracks
                : [];

        window.vantaAlbumTracks = tracks;

        container.replaceChildren();

        if (!tracks.length) {
            container.textContent =
                "No tracks found.";

            return;
        }

        const heading =
            document.createElement("h2");

        heading.textContent =
            `${data.album?.collectionName || "Album"} — Tracks`;

        container.appendChild(heading);

        const grid =
            document.createElement("div");

        grid.className = "music-grid";

        tracks.forEach(track => {
            const card =
                document.createElement("div");

            card.className = "music-card";

            const title =
                document.createElement("h3");

            title.textContent =
                track.trackName || "Unknown Track";

            const artist =
                document.createElement("p");

            artist.textContent =
                track.artistName || "Unknown Artist";

            const button =
                document.createElement("button");

            button.type = "button";

            if (track.previewUrl) {
                button.textContent =
                    "▶ Play Preview";

                button.addEventListener("click", () => {
                    playAlbumTrack(track.trackId);
                });

            } else {
                button.textContent =
                    "Preview unavailable";

                button.disabled = true;
            }

            card.append(
                title,
                artist,
                button
            );

            grid.appendChild(card);
        });

        container.appendChild(grid);

        container.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Album loading error:", error);

        container.textContent =
            "Could not load album tracks.";
    }
}


// =====================================
// PLAY ALBUM TRACK
// =====================================

function playAlbumTrack(trackId) {
    const track =
        window.vantaAlbumTracks.find(
            song =>
                String(song.trackId) === String(trackId)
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
    const params =
        new URLSearchParams(window.location.search);

    const trackId = params.get("play");

    if (!trackId) return;

    try {
        const response = await fetch(
            `/api/track?id=${encodeURIComponent(trackId)}`
        );

        if (!response.ok) {
            throw new Error("Track not found");
        }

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
    const popup =
        document.getElementById("vantaAuth");

    if (!popup) return;

    popup.classList.remove("active");

    document.getElementById("emailStep").style.display =
        "block";

    document.getElementById("codeStep").style.display =
        "none";

    document.getElementById("successStep").style.display =
        "none";

    document.getElementById("authStatus").textContent =
        "";

    document.querySelectorAll(".code-boxes input")
        .forEach(input => {
            input.value = "";
        });
}


// =====================================
// SEND EMAIL CODE
// =====================================

async function sendVantaCode() {
    const emailInput =
        document.getElementById("authEmail");

    const status =
        document.getElementById("authStatus");

    const button =
        document.querySelector("#emailStep button");

    if (!emailInput || !status || !button) return;

    const email = emailInput.value.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent =
            "Enter a valid email address.";

        return;
    }

    button.disabled = true;
    button.textContent = "Sending...";

    status.textContent =
        "Connecting to Vanta...";

    try {
        const response = await fetch(
            "/api/auth/send-code",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ email })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not send code."
            );
        }

        vantaUserEmail = email;

        document.getElementById("emailStep").style.display =
            "none";

        document.getElementById("codeStep").style.display =
            "block";

        status.textContent =
            "Code sent! Check your email.";

        document.querySelector(".code-boxes input")
            ?.focus();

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
    const codeInputs =
        document.querySelectorAll(".code-boxes input");

    codeInputs.forEach((input, index) => {
        input.addEventListener("input", () => {
            input.value =
                input.value.replace(/\D/g, "").slice(0, 1);

            if (
                input.value &&
                index < codeInputs.length - 1
            ) {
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

            const pasted =
                event.clipboardData
                    .getData("text")
                    .replace(/\D/g, "")
                    .slice(0, 6);

            codeInputs.forEach((box, i) => {
                box.value = pasted[i] || "";
            });

            codeInputs[
                Math.min(pasted.length, 5)
            ]?.focus();
        });
    });
}


// =====================================
// VERIFY EMAIL
// =====================================

async function verifyVantaCode() {
    const status =
        document.getElementById("authStatus");

    const button =
        document.querySelector("#codeStep button");

    const codeInputs =
        document.querySelectorAll(".code-boxes input");

    if (!status || !button) return;

    const code =
        Array.from(codeInputs)
            .map(input => input.value)
            .join("");

    if (code.length !== 6) {
        status.textContent =
            "Enter all 6 digits.";

        return;
    }

    button.disabled = true;
    button.textContent = "Verifying...";

    try {
        const response = await fetch(
            "/api/auth/verify-code",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: vantaUserEmail,
                    code
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Verification failed."
            );
        }

        document.getElementById("codeStep").style.display =
            "none";

        document.getElementById("successStep").style.display =
            "block";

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

    // Allow Enter to search music.
    document.getElementById("searchInput")
        ?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchMusic();
            }
        });

    // Allow Enter to search albums.
    document.getElementById("albumSearchInput")
        ?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchAlbums();
            }
        });

    // Allow Enter to search videos.
    document.getElementById("vantaVideoSearchInput")
        ?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchVantaVideos();
            }
        });
});
