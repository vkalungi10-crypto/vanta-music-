
async function openGenre(genre) {
    const results = document.getElementById("genreResults");

    results.innerHTML = `<h2>${genre} Music</h2><p>Finding songs...</p>`;

    try {
        const response = await fetch(
            `/api/search?q=${encodeURIComponent(genre)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Music search failed.");
        }

        results.innerHTML = `<h2>${genre} Music</h2>`;

        if (!data.results || data.results.length === 0) {
            results.innerHTML += "<p>No songs found.</p>";
            return;
        }

        const grid = document.createElement("div");
        grid.className = "artist-grid";

        data.results.forEach(song => {
            const card = document.createElement("div");
            card.className = "artist-card";

            const image = document.createElement("img");
            image.src = song.artworkUrl100;
            image.alt = song.trackName;

            const title = document.createElement("h3");
            title.textContent = song.trackName;

            const artist = document.createElement("p");
            artist.textContent = song.artistName;

            const link = document.createElement("a");
            link.href = song.trackViewUrl;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "View song";

            card.append(image, title, artist, link);
            grid.appendChild(card);
        });

        results.appendChild(grid);

    } catch (error) {
        results.innerHTML = "<p>Could not load music. Try again.</p>";
    }
}

async function openArtistAlbums(artist) {
    const section = document.getElementById("artistAlbums");

    section.innerHTML = `
        <h2>${artist}'s Albums</h2>
        <p>Loading albums...</p>
    `;

    section.scrollIntoView({ behavior: "smooth" });

    try {
        const response = await fetch(
            `/api/albums?artist=${encodeURIComponent(artist)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Could not load albums");
        }

        section.innerHTML = `<h2>${artist}'s Albums</h2>`;

        if (!data.results || data.results.length === 0) {
            section.innerHTML += "<p>No albums found.</p>";
            return;
        }

        const grid = document.createElement("div");
        grid.className = "artist-grid";

        data.results.forEach(album => {
            const card = document.createElement("div");
            card.className = "artist-card";

            const image = document.createElement("img");
            image.src = album.artworkUrl100;
            image.alt = album.collectionName;

            const title = document.createElement("h3");
            title.textContent = album.collectionName;

            const artistName = document.createElement("p");
            artistName.textContent = album.artistName;

          card.append(image, title, artistName);

card.style.cursor = "pointer";

card.addEventListener("click", () => {
    openAlbumTracks(album.collectionId, album.collectionName);
});

grid.appendChild(card);
        });

        section.appendChild(grid);

    } catch (error) {
        section.innerHTML = "<p>Could not load albums. Try again.</p>";
    }
}

// Make each artist card clickable
document.querySelectorAll(".artist-link").forEach(card => {
    card.addEventListener("click", () => {
        openArtistAlbums(card.dataset.artist);
    });
});

async function openAlbumTracks(albumId, albumName) {
    const section = document.getElementById("artistAlbums");

    section.innerHTML = `
        <h2>${albumName}</h2>
        <p>Loading songs...</p>
    `;

    try {
        const response = await fetch(
            `/api/album-tracks?id=${encodeURIComponent(albumId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Could not load songs");
        }

        section.innerHTML = `
            <h2>${albumName}</h2>
            <div class="album-track-list"></div>
        `;

        const trackList = section.querySelector(".album-track-list");

        if (!data.results || data.results.length === 0) {
            trackList.textContent = "No songs found.";
            return;
        }

        data.results.forEach(track => {
            const song = document.createElement("div");
            song.className = "album-track";

            const songTitle = document.createElement("span");
            songTitle.textContent = track.trackName;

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

            song.append(songTitle, playButton);
            trackList.appendChild(song);
        });

    } catch (error) {
        section.innerHTML = "<p>Could not load songs. Try again.</p>";
    }
}
