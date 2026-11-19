const STORAGE_KEY = "youtubeResumeVideos";

let storageQueue = Promise.resolve();
let clearingHistory = false;

function queueStorageWrite(task) {
    const result = storageQueue.then(task);

    storageQueue = result.catch(() => {});

    return result;
}

browser.runtime.onMessage.addListener(async (message) => {
    if (message.type === "GET_VIDEO") {
        const result = await browser.storage.local.get(STORAGE_KEY);
        const videos = result[STORAGE_KEY] || {};

        return videos[message.videoId] || null;
    }

    if (message.type === "SAVE_VIDEO") {
        if (clearingHistory) {
            return { success: false };
        }

        return queueStorageWrite(async () => {
            if (clearingHistory) {
                return { success: false };
            }

            const result = await browser.storage.local.get(STORAGE_KEY);
            const videos = result[STORAGE_KEY] || {};

            if (clearingHistory) {
                return { success: false };
            }

            videos[message.videoId] = {
                ...videos[message.videoId],
                ...message.data,
                updatedAt: Date.now()
            };

            await browser.storage.local.set({
                [STORAGE_KEY]: videos
            });

            return { success: true };
        });
    }

    if (message.type === "GET_ALL_VIDEOS") {
        const result = await browser.storage.local.get(STORAGE_KEY);
        const videos = result[STORAGE_KEY] || {};

        return Object.entries(videos)
            .map(([id, data]) => ({ id, ...data }))
            .sort((a, b) => b.updatedAt - a.updatedAt);
    }

    if (message.type === "DELETE_VIDEO") {
        return queueStorageWrite(async () => {
            const result = await browser.storage.local.get(STORAGE_KEY);
            const videos = result[STORAGE_KEY] || {};

            delete videos[message.videoId];

            await browser.storage.local.set({
                [STORAGE_KEY]: videos
            });

            return { success: true };
        });
    }

    if (message.type === "DELETE_ALL_VIDEOS") {
        if (clearingHistory) {
            return { success: false };
        }

        clearingHistory = true;

        try {
            // Stop open YouTube tabs from saving their current videos.
            const tabs = await browser.tabs.query({
                url: "*://www.youtube.com/*"
            });

            await Promise.all(
                tabs.map(tab =>
                    browser.tabs.sendMessage(tab.id, {
                        type: "CLEAR_ALL_VIDEOS"
                    }).catch(() => {
                        // Ignore tabs without an active content script.
                    })
                )
            );

            // Clear history after pending storage writes have finished.
            await queueStorageWrite(async () => {
                await browser.storage.local.set({
                    [STORAGE_KEY]: {}
                });
            });

            return { success: true };
        } finally {
            clearingHistory = false;
        }
    }
});
