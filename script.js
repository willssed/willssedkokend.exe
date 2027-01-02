import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

import {
    SUPABASE_URL,
    SUPABASE_KEY
} from "./config.js";

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


// =========================
// ANONYMOUS MESSAGES
// =========================

const messageForm = document.querySelector("#message-form");
const messageInput = document.querySelector("#message-input");
const messageStatus = document.querySelector("#message-status");

if (messageForm && messageInput && messageStatus) {
    const submitButton = messageForm.querySelector("button");

    messageForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const message = messageInput.value.trim();

        if (!message) {
            messageStatus.textContent =
                "please write something first.";
            return;
        }

        if (submitButton) submitButton.disabled = true;
        messageStatus.textContent = "sending...";

        try {
            const { error } = await supabase
                .from("messages")
                .insert([{ content: message }]);

            if (error) throw error;

            messageStatus.textContent =
                "message sent successfully!";

            messageInput.value = "";

        } catch (error) {
            console.error("Supabase error:", error);

            messageStatus.textContent =
                "error: " + error.message;

        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
}


// =========================
// STEAM STATUS
// =========================

const STEAM_FUNCTION =
    "https://rjvexbvlfsguonapshcq.supabase.co/functions/v1/steam-status";

async function loadSteamStatus() {
    const avatar = document.getElementById("steam-avatar");
    const username = document.getElementById("steam-username");
    const status = document.getElementById("steam-status");
    const indicator = document.getElementById("steam-indicator");

    const gameName = document.getElementById("steam-game-name");
    const gameTime = document.getElementById("steam-game-time");
    const gameCover = document.getElementById("steam-game-cover");

    try {
        const response = await fetch(STEAM_FUNCTION);

        if (!response.ok) {
            throw new Error(`Steam request failed: ${response.status}`);
        }

        const data = await response.json();

        console.log("Steam data:", data);

        if (avatar && data.avatar) {
            avatar.src = data.avatar;
        }

        if (username) {
            username.textContent = data.username || "Unknown user";
        }

        if (status) {
            status.classList.remove("online", "offline");

            if (data.online === 1) {
                status.textContent = "online";
                status.classList.add("online");
            } else {
                status.textContent = "offline";
                status.classList.add("offline");
            }
        }

        if (indicator) {
            indicator.classList.remove("online", "offline");

            if (data.online === 1) {
                indicator.classList.add("online");
            } else {
                indicator.classList.add("offline");
            }
        }

        const displayedGame = data.currentGame
            ? {
                name: data.currentGame,
                appid: data.currentGameId,
                currentlyPlaying: true
            }
            : data.recentGame
                ? {
                    name: data.recentGame.name,
                    appid: data.recentGame.appid,
                    playtime: data.recentGame.playtime,
                    currentlyPlaying: false
                }
                : null;

        if (displayedGame) {
            if (gameName) {
                gameName.textContent = displayedGame.name;
            }

            if (gameTime) {
                if (displayedGame.currentlyPlaying) {
                    gameTime.textContent = "currently playing";
                } else {
                    const minutes = displayedGame.playtime || 0;

                    gameTime.textContent =
                        `${Math.floor(minutes / 60)}h ${minutes % 60}m played in the last 2 weeks`;
                }
            }

            if (gameCover && displayedGame.appid) {
                gameCover.onerror = () => {
                    gameCover.style.display = "none";
                };

                gameCover.src =
                    `https://cdn.akamai.steamstatic.com/steam/apps/${displayedGame.appid}/header.jpg`;

                gameCover.alt = displayedGame.name;
                gameCover.style.display = "block";
            } else if (gameCover) {
                gameCover.style.display = "none";
            }

        } else {
            if (gameName) {
                gameName.textContent = "No recent games";
            }

            if (gameTime) {
                gameTime.textContent = "";
            }

            if (gameCover) {
                gameCover.style.display = "none";
            }
        }

    } catch (error) {
        console.error("Steam error:", error);

        if (status) {
            status.textContent = "connection failed";
            status.classList.remove("online");
            status.classList.add("offline");
        }

        if (indicator) {
            indicator.classList.remove("online");
            indicator.classList.add("offline");
        }

        if (gameName) {
            gameName.textContent = "Unable to load game";
        }

        if (gameTime) {
            gameTime.textContent = "";
        }

        if (gameCover) {
            gameCover.style.display = "none";
        }
    }
}

loadSteamStatus();


// =========================
// BROWSER WINDOW CONTROLS
// =========================

const browserWindow = document.querySelector(".browser");
const windowButtons = document.querySelectorAll(".window-buttons button");
const taskbarWindow = document.querySelector("#taskbar-window");
const clock = document.getElementById("taskbar-clock");

if (browserWindow && windowButtons.length >= 3) {
    const [minimizeButton, maximizeButton, closeButton] = windowButtons;

    function updateTaskbar() {
        if (!taskbarWindow) return;

        const isMinimized =
            browserWindow.classList.contains("is-minimized");

        const isClosed =
            browserWindow.classList.contains("is-closed");

        const isActive = !isMinimized && !isClosed;

        taskbarWindow.classList.toggle(
            "taskbar-window-active",
            isActive
        );

        taskbarWindow.setAttribute(
            "aria-pressed",
            isActive ? "true" : "false"
        );
    }

    function restoreBrowser() {
        browserWindow.classList.remove("is-minimized", "is-closed");
        updateTaskbar();
    }

    // MINIMIZE

    minimizeButton.addEventListener("click", () => {
        browserWindow.classList.remove("is-closed");
        browserWindow.classList.add("is-minimized");

        updateTaskbar();
    });

    // MAXIMIZE / RESTORE SIZE

    maximizeButton.addEventListener("click", () => {
        if (
            browserWindow.classList.contains("is-minimized") ||
            browserWindow.classList.contains("is-closed")
        ) {
            restoreBrowser();
        }

        const isMaximized =
            browserWindow.classList.toggle("is-maximized");

        maximizeButton.textContent = isMaximized ? "❐" : "□";

        updateTaskbar();
    });

    // CLOSE

    closeButton.addEventListener("click", () => {
        browserWindow.classList.remove(
            "is-minimized",
            "is-maximized"
        );

        browserWindow.classList.add("is-closed");

        maximizeButton.textContent = "□";

        updateTaskbar();
    });

    // RESTORE / MINIMIZE FROM TASKBAR

    if (taskbarWindow) {
        taskbarWindow.addEventListener("click", () => {
            const isHidden =
                browserWindow.classList.contains("is-minimized") ||
                browserWindow.classList.contains("is-closed");

            if (isHidden) {
                restoreBrowser();
            } else {
                browserWindow.classList.add("is-minimized");
                updateTaskbar();
            }
        });
    }

    updateTaskbar();
}


// =========================
// TASKBAR CLOCK
// =========================

const clock = document.getElementById("taskbar-clock");
const date = document.getElementById("taskbar-date");

function updateClock() {
    const now = new Date();

    if (clock) {
        clock.textContent = now.toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    if (date) {
        date.textContent = now.toLocaleDateString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    }
}

updateClock();
setInterval(updateClock, 1000);