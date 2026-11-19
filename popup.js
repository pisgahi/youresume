function formatTime(seconds) {
    seconds = Math.floor(seconds);

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
    }

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

async function loadVideos() {
    const list = document.getElementById("video-list");
    const clearAllButton = document.getElementById("clear-all");

    let videos;

    try {
        videos = await browser.runtime.sendMessage({
            type: "GET_ALL_VIDEOS"
        });
    } catch (error) {
        list.replaceChildren();

        const message = document.createElement("p");
        message.className = "empty";
        message.textContent = "Unable to load playback history.";

        list.appendChild(message);
        clearAllButton.disabled = true;

        return;
    }

    list.replaceChildren();

    clearAllButton.disabled = !videos || videos.length === 0;

    if (!videos || videos.length === 0) {
        const message = document.createElement("p");
        message.className = "empty";
        message.textContent = "No saved videos yet.";

        list.appendChild(message);
        return;
    }

    for (const video of videos) {
        const item = document.createElement("article");
        item.className = "video";

        const title = document.createElement("div");
        title.className = "video-title";
        title.textContent = video.title || "Untitled video";

        const channel = document.createElement("div");
        channel.className = "video-channel";
        channel.textContent = video.channel || "Channel not saved";

        const position = document.createElement("div");
        position.className = "video-position";
        position.textContent =
            `Last position: ${formatTime(video.position || 0)}`;

        const actions = document.createElement("div");
        actions.className = "actions";

        const openButton = document.createElement("button");
        openButton.className = "open";
        openButton.textContent = "Open video";

        openButton.addEventListener("click", () => {
            browser.tabs.create({
                url: `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`
            });
        });

        const forgetButton = document.createElement("button");
        forgetButton.className = "forget";
        forgetButton.textContent = "Forget";

        forgetButton.addEventListener("click", async () => {
            try {
                await browser.runtime.sendMessage({
                    type: "DELETE_VIDEO",
                    videoId: video.id
                });

                await loadVideos();
            } catch (error) {
                console.error(
                    "You Resume: Failed to delete video.",
                    error
                );
            }
        });

        actions.append(openButton, forgetButton);
        item.append(title, channel, position, actions);

        list.appendChild(item);
    }
}

function showClearConfirmation() {
    document.getElementById("confirm-dialog").hidden = false;
}

function hideClearConfirmation() {
    document.getElementById("confirm-dialog").hidden = true;
}

async function clearAllVideos() {
    const clearAllButton = document.getElementById("clear-all");
    const confirmButton = document.getElementById("confirm-clear");

    clearAllButton.disabled = true;
    confirmButton.disabled = true;

    try {
        const result = await browser.runtime.sendMessage({
            type: "DELETE_ALL_VIDEOS"
        });

        if (!result?.success) {
            throw new Error("History could not be cleared.");
        }

        hideClearConfirmation();
        await loadVideos();
    } catch (error) {
        console.error(
            "You Resume: Failed to clear video history.",
            error
        );

        window.alert(
            "Unable to clear your saved video history. Please try again."
        );
    } finally {
        confirmButton.disabled = false;
        clearAllButton.disabled = false;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("clear-all").addEventListener(
        "click",
        showClearConfirmation
    );

    document.getElementById("cancel-clear").addEventListener(
        "click",
        hideClearConfirmation
    );

    document.getElementById("confirm-clear").addEventListener(
        "click",
        clearAllVideos
    );

    loadVideos();
});
