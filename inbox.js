
import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

import {
    SUPABASE_URL,
    SUPABASE_KEY
} from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const loginArea = document.querySelector("#login-area");
const inboxArea = document.querySelector("#inbox-area");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const inboxStatus = document.querySelector("#inbox-status");
const messagesList = document.querySelector("#messages-list");
const unreadCount = document.querySelector("#unread-count");

const logoutButton = document.querySelector("#logout-button");
const refreshButton = document.querySelector("#refresh-button");

const deleteModal = document.querySelector("#delete-modal");
const confirmDeleteButton = document.querySelector("#confirm-delete");
const cancelDeleteButton = document.querySelector("#cancel-delete");

let pendingDeleteId = null;

// ВХОД
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.querySelector("#email").value;
    const password = document.querySelector("#password").value;

    loginStatus.textContent = "logging in...";

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        loginStatus.textContent = error.message;
    }
});

// ВЫХОД
logoutButton.addEventListener("click", async () => {
    await supabase.auth.signOut();
});

// ОБНОВЛЕНИЕ
refreshButton.addEventListener("click", loadMessages);

// ПРОВЕРКА ДОСТУПА
async function initialize() {
    const { data } = await supabase.auth.getSession();

    if (data.session) {
        await showInbox(data.session.user);
    } else {
        showLogin();
    }
}

supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
        showLogin();
    }

    if (event === "SIGNED_IN" && session) {
        showInbox(session.user);
    }
});

function showLogin() {
    loginArea.hidden = false;
    inboxArea.hidden = true;
    messagesList.replaceChildren();
}

async function showInbox(user) {
    loginArea.hidden = true;
    inboxArea.hidden = false;

    await loadMessages();
}

// ЗАГРУЗКА СООБЩЕНИЙ

let loadRequest = 0;

async function loadMessages() {
    const currentRequest = ++loadRequest;

    inboxStatus.textContent = "loading...";
    messagesList.replaceChildren();

    const { data, error } = await supabase
        .from("messages")
        .select("id, content, created_at, is_read")
        .order("created_at", { ascending: false });

    // Игнорируем устаревшие параллельные запросы
    if (currentRequest !== loadRequest) return;

    if (error) {
        inboxStatus.textContent = "error: " + error.message;
        return;
    }

    const unread = data.filter(message => !message.is_read).length;

    unreadCount.textContent = `UNREAD MESSAGES: ${unread}`;
    inboxStatus.textContent = `TOTAL MESSAGES: ${data.length}`;

    if (data.length === 0) {
        messagesList.textContent = "no messages yet.";
        return;
    }

    data.forEach(message => {
        const card = document.createElement("article");
        card.className = "message-card";

        const date = document.createElement("p");
        date.className = "small-text";
        date.textContent = new Date(message.created_at).toLocaleString();

        const content = document.createElement("p");
        content.className = "message-content";
        content.textContent = message.content;

        const status = document.createElement("p");
        status.className = "small-text";
        status.textContent = message.is_read ? "READ" : "UNREAD";

        const readButton = document.createElement("button");
        readButton.className = "retro-button";
        readButton.textContent = message.is_read
            ? "MARK AS UNREAD"
            : "MARK AS READ";

        readButton.addEventListener("click", () =>
            toggleRead(message.id, message.is_read)
        );

        const deleteButton = document.createElement("button");
        deleteButton.className = "retro-button";
        deleteButton.textContent = "DELETE";

        deleteButton.addEventListener("click", () =>
            openDeleteModal(message.id)
        );

        card.append(date, content, status, readButton, deleteButton);
        messagesList.append(card);
    });
}


// ПРОЧИТАНО / НЕ ПРОЧИТАНО
async function toggleRead(id, currentStatus) {
    const { error } = await supabase
        .from("messages")
        .update({ is_read: !currentStatus })
        .eq("id", id);

    if (error) {
        alert("error: " + error.message);
        return;
    }

    await loadMessages();
}

// УДАЛЕНИЕ

function openDeleteModal(id) {
    pendingDeleteId = id;
    deleteModal.hidden = false;
}

function closeDeleteModal() {
    pendingDeleteId = null;
    deleteModal.hidden = true;
}

cancelDeleteButton.addEventListener("click", closeDeleteModal);

deleteModal.addEventListener("click", (event) => {
    if (event.target === deleteModal) {
        closeDeleteModal();
    }
});

confirmDeleteButton.addEventListener("click", async () => {
    if (pendingDeleteId === null) return;

    confirmDeleteButton.disabled = true;
    confirmDeleteButton.textContent = "DELETING...";

    const { error } = await supabase
        .from("messages")
        .delete()
        .eq("id", pendingDeleteId);

    confirmDeleteButton.disabled = false;
    confirmDeleteButton.textContent = "DELETE";

    if (error) {
        alert("error: " + error.message);
        return;
    }

    closeDeleteModal();
    await loadMessages();
});


initialize();
