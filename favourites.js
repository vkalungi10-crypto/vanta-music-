
// =====================================
// VANTA MUSIC - FAVOURITES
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
        "Taylor Swift", "Justin Bieber",
        "Ariana Grande", "Dua Lipa",
        "Ed Sheeran", "Billie Eilish"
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


// =====================================
// LOAD GENRE MUSIC
// =====================================

async function openGenre(genre) {
    const results = document.getElementById("genreResults");

    if (!results) {
        console.error("genreResults section not found.");
        return;
    }

    const artists = genreArtists[genre];

    if (!artists) {
        results.textContent = "Genre not found.";
        return;
    }

    results.innerHTML = `
        <h2>${genre} Music</h2>
        <p>Finding songs for you...</p>
    `;

    results.scrollIntoView({ behavior: "smooth" });

    const grid = document.createElement("div");
    grid.className = "artist-grid";

    results.innerHTML = `<h2>${genre} Music</h2>`;
    results.appendChild(grid);

    let allSongs = [];

    for (const artist of artists) {
        try {
            const response = await fetch(
                `/api/search?q=${encodeURIComponent(artist)}`
            );

            if (!response.ok) {
                console.error("Search failed:", artist);
                continue;
            }

            const data = await response.json();

            const songs = (data.songs || []).filter(song => {
                return (
                    song.trackName &&
                    song.artistName &&
                    song.trackId &&
                    song.artistName.toLowerCase() === artist.toLowerCase()
                );
            });

            allSongs.push(...songs.slice(0, 3));

        } catch (error) {
            console.error("Could not load:", artist, error);
        }
    }

    if (allSongs.length === 0) {
        grid.innerHTML = `
            <p>No songs found for ${genre}. Please try again.</p>
        `;
        return;
    }

    // Remove duplicate tracks
    const uniqueSongs = [
        ...new Map(
            allSongs.map(song => [song.trackId, song])
        ).values()
    ];

    uniqueSongs.forEach(song => {
        const card = document.createElement("div");
        card.className = "artist-card";

        const image = document.createElement("img");
        image.src = song.artworkUrl100 || "";
        image.alt = song.trackName;
        image.loading = "lazy";

        const title = document.createElement("h3");
        title.textContent = song.trackName;

        const artist = document.createElement("p");
        artist.textContent = song.artistName;

        const playButton = document.createElement("button");
        playButton.textContent = "▶ Play Audio";

        playButton.addEventListener("click", () => {
            window.location.href =
                `index.html?play=${encodeURIComponent(song.trackId)}`;
        });

        card.append(image, title, artist, playButton);
        grid.appendChild(card);
    });
}


// =====================================
// POPULAR ARTIST ALBUMS
// =====================================

async function openArtistAlbums(artist) {
    const section = document.getElementById("artistAlbums");

    if (!section) return;

    section.innerHTML = `
        <h2>${artist}'s Albums</h2>
        <p>Loading albums...</p>
    `;

    section.scrollIntoView({ behavior: "smooth" });

    try {
        const response = await fetch(
            `/api/albums?q=${encodeURIComponent(artist)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Album search failed");
        }

        const albums = data.albums || [];

        section.innerHTML = `<h2>${artist}'s Albums</h2>`;

        if (!albums.length) {
            section.innerHTML += "<p>No albums found.</p>";
            return;
        }

        const grid = document.createElement("div");
        grid.className = "artist-grid";

        albums.forEach(album => {
            const card = document.createElement("div");
            card.className = "artist-card";

            const image = document.createElement("img");
            image.src = album.artworkUrl100 || "";
            image.alt = album.collectionName;

            const title = document.createElement("h3");
            title.textContent = album.collectionName;

            const artistName = document.createElement("p");
            artistName.textContent = album.artistName;

            card.append(image, title, artistName);

            card.style.cursor = "pointer";

            card.addEventListener("click", () => {
                openAlbumTracks(
                    album.collectionId,
                    album.collectionName
                );
            });

            grid.appendChild(card);
        });

        section.appendChild(grid);

    } catch (error) {
        console.error(error);
        section.innerHTML = "<p>Could not load albums. Try again.</p>";
    }
}


// =====================================
// CONNECT POPULAR ARTISTS
// =====================================

document.querySelectorAll(".artist-link").forEach(card => {
    card.addEventListener("click", () => {
        openArtistAlbums(card.dataset.artist);
    });
});


// =====================================
// LOAD ALBUM TRACKS
// =====================================

async function openAlbumTracks(albumId, albumName) {
    const section = document.getElementById("artistAlbums");

    if (!section) return;

    section.innerHTML = `
        <h2>${albumName}</h2>
        <p>Loading songs...</p>
    `;

    try {
        const response = await fetch(
            `/api/album/${encodeURIComponent(albumId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Track search failed");
        }

        const tracks = data.tracks || [];

        section.innerHTML = `
            <h2>${albumName}</h2>
            <div class="album-track-list"></div>
        `;

        const trackList = section.querySelector(".album-track-list");

        if (!tracks.length) {
            trackList.textContent = "No songs found.";
            return;
        }

        tracks.forEach(track => {
            const song = document.createElement("div");
            song.className = "album-track";

            const title = document.createElement("span");
            title.textContent = track.trackName;

            const playButton = document.createElement("button");

            playButton.textContent = track.previewUrl
                ? "▶ Play"
                : "Preview unavailable";

            playButton.disabled = !track.previewUrl;

            playButton.addEventListener("click", () => {
                if (!track.previewUrl) return;

                window.location.href =
                    `index.html?play=${encodeURIComponent(track.trackId)}`;
            });

            song.append(title, playButton);
            trackList.appendChild(song);
        });

    } catch (error) {
        console.error(error);
        section.innerHTML = "<p>Could not load songs. Try again.</p>";
    }
}
