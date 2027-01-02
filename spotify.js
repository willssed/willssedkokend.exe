
const CLIENT_ID = "7c02716e07484a1192409758e6932596";
const REDIRECT_URI = "https://willssed.github.io/willssedkokend/";
const SCOPES = "user-read-currently-playing";

const TOKEN_KEY = "spotify_tokens";

const elements = {
    avatar: document.querySelector(".spotify-avatar"),
    username: document.querySelector(".spotify-username"),
    description: document.querySelector(".spotify-description"),
    current: document.querySelector(".spotify-placeholder")
};

function randomString(length = 64) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const values = crypto.getRandomValues(new Uint8Array(length));

    return Array.from(values, value => chars[value % chars.length]).join("");
}

async function sha256(value) {
    const data = new TextEncoder().encode(value);
    return await crypto.subtle.digest("SHA-256", data);
}

function base64url(buffer) {
    return btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

function saveTokens(tokens) {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

function getTokens() {
    try {
        return JSON.parse(localStorage.getItem(TOKEN_KEY));
    } catch {
        return null;
    }
}

async function login() {
    const verifier = randomString();
    const challenge = base64url(await sha256(verifier));
    const state = randomString(16);

    sessionStorage.setItem("spotify_verifier", verifier);
    sessionStorage.setItem("spotify_state", state);

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        response_type: "code",
        redirect_uri: REDIRECT_URI,
        code_challenge_method: "S256",
        code_challenge: challenge,
        state,
        scope: SCOPES
    });

    location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function exchangeCode(code) {
    const verifier = sessionStorage.getItem("spotify_verifier");

    const body = new URLSearchParams({
        client_id: CLIENT_ID,
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: verifier
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body
    });

    if (!response.ok) throw new Error("Spotify authorization failed");

    const data = await response.json();

    saveTokens({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + data.expires_in * 1000
    });

    sessionStorage.removeItem("spotify_verifier");
    sessionStorage.removeItem("spotify_state");
}

async function refreshToken(tokens) {
    if (!tokens?.refresh_token) return null;

    const body = new URLSearchParams({
        client_id: CLIENT_ID,
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body
    });

    if (!response.ok) return null;

    const data = await response.json();

    const updated = {
        access_token: data.access_token,
        refresh_token: data.refresh_token || tokens.refresh_token,
        expires_at: Date.now() + data.expires_in * 1000
    };

    saveTokens(updated);
    return updated;
}

async function getAccessToken() {
    let tokens = getTokens();

    if (!tokens) return null;

    if (Date.now() >= tokens.expires_at - 60000) {
        tokens = await refreshToken(tokens);
    }

    return tokens?.access_token || null;
}

function showLoginButton() {
    elements.current.innerHTML = `
        <span>♫</span>
        <p>connect your Spotify account</p>
        <button class="spotify-login">CONNECT SPOTIFY</button>
    `;

    elements.current.querySelector(".spotify-login")
        .addEventListener("click", login);
}

async function loadTrack() {
    const token = await getAccessToken();

    if (!token) {
        showLoginButton();
        return;
    }

    const response = await fetch(
        "https://api.spotify.com/v1/me/player/currently-playing",
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (response.status === 204) {
        elements.current.innerHTML = `
            <span>♫</span>
            <p>nothing playing right now</p>
            <small>spotify is currently silent.</small>
        `;
        return;
    }

    if (!response.ok) {
        elements.current.innerHTML = `
            <span>♫</span>
            <p>unable to load track</p>
            <small>spotify api returned an error.</small>
        `;
        return;
    }

    const data = await response.json();
    const track = data.item;

    if (!track) return;

    const artist = track.artists.map(item => item.name).join(", ");
    const cover = track.album.images[0]?.url;

    elements.current.innerHTML = `
        ${cover ? `<img class="spotify-track-cover" src="${cover}" alt="Album cover">` : ""}
        <div class="spotify-track-info">
            <p class="spotify-track-name"></p>
            <small class="spotify-track-artist"></small>
        </div>
    `;

    elements.current.querySelector(".spotify-track-name").textContent = track.name;
    elements.current.querySelector(".spotify-track-artist").textContent = artist;

    elements.description.textContent = "currently listening to music.";
}

async function initSpotify() {
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const returnedState = params.get("state");

    if (code) {
        const savedState = sessionStorage.getItem("spotify_state");

        if (!savedState || returnedState !== savedState) {
            elements.current.textContent = "authorization state mismatch.";
            return;
        }

        try {
            await exchangeCode(code);
            history.replaceState({}, document.title, location.pathname);
        } catch (error) {
            console.error(error);
            elements.current.textContent = "spotify authorization failed.";
            return;
        }
    }

    await loadTrack();

    setInterval(loadTrack, 30000);
}

initSpotify();
