const TelegramBot = require('node-telegram-bot-api');

// ⚙️ CONFIGURATION
const TELEGRAM_TOKEN = "8923028874:AAFu6xWFectfrOJ3OwDC2sJ7ks_FhQ1S34g"; // 🔴 Replace with your bot token from @BotFather
const WORKER_URL = "https://cookie-snap-keys.j26064135.workers.dev";
const ADMIN_PASSWORD = "SUPER_SECRET_PASSWORD";
const ADMIN_CHAT_ID = 8061419312; // Your Telegram ID
const LOOTLABS_API_TOKEN = "bfdc5e62486825f1cb81f85954dc210842735c80845990cd12e071b9da9af0fe"; // Your LootLabs token

const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });

// ✅ Helper: Validate LootLabs completion
async function validateLootLabs(dataCode) {
    try {
        // This is the example endpoint. Replace with your actual LootLabs validation endpoint.
        const res = await fetch(`https://lootlabs.gg/api/v1/completions/validate?token=${LOOTLABS_API_TOKEN}&data=${dataCode}`);
        const data = await res.json();
        return data.valid === true;
    } catch (e) {
        return false;
    }
}

// ✅ Helper: Generate key via Cloudflare Worker
async function generateKey(days) {
    const key = 'CS-' + Math.random().toString(36).substring(2, 10).toUpperCase();
    const url = `${WORKER_URL}/admin?key=${key}&days=${days}&pw=${ADMIN_PASSWORD}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.success) {
        return { key, expiry: data.expiry };
    } else {
        throw new Error(data.error || "Failed to generate key");
    }
}

// 🟢 /start with LootLabs data -> Gives 5-day key ONLY if LootLabs validated
bot.onText(/\/start (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const dataCode = match[1]; // The unique code from LootLabs

    bot.sendMessage(chatId, "⏳ Verifying your LootLabs task completion...");

    const isValidTask = await validateLootLabs(dataCode);
    if (!isValidTask) {
        bot.sendMessage(chatId, "❌ Could not verify LootLabs completion. Please go back to the LootLabs link and try again.");
        return;
    }

    try {
        const result = await generateKey(5); // Always 5 days
        bot.sendMessage(chatId, 
            `✅ **Your 5-Day Key:**\n\n` +
            `\`\`\`\n${result.key}\n\`\`\`\n\n` +
            `Expires: ${result.expiry}\n\n` +
            `Paste this into the Cookie Snap extension to unlock it.`
        , { parse_mode: "Markdown" });
    } catch (error) {
        bot.sendMessage(chatId, `❌ Error generating key: ${error.message}`);
    }
});

// 🔒 /permanent command -> ADMIN ONLY
bot.onText(/\/permanent/, async (msg) => {
    const chatId = msg.chat.id;

    if (chatId !== ADMIN_CHAT_ID) {
        bot.sendMessage(chatId, "❌ You are not authorized to create permanent keys.");
        return;
    }

    bot.sendMessage(chatId, "⏳ Generating your permanent key...");

    try {
        const result = await generateKey(0); // days=0 means permanent
        bot.sendMessage(chatId, 
            `✅ **Your Permanent Key:**\n\n` +
            `\`\`\`\n${result.key}\n\`\`\`\n\n` +
            `This key never expires!`
        , { parse_mode: "Markdown" });
    } catch (error) {
        bot.sendMessage(chatId, `❌ Error generating key: ${error.message}`);
    }
});

// 🚫 Block old /key command (Users must use LootLabs now)
bot.onText(/\/key/, (msg) => {
    bot.sendMessage(msg.chat.id, "❌ You must complete the LootLabs task first.\n\nPlease click the LootLabs link to get a new key. After completing the task, you will be redirected here automatically.");
});

// Fallback
bot.on('message', (msg) => {
    if (!msg.text.startsWith('/')) {
        bot.sendMessage(msg.chat.id, "Please click the LootLabs link to start.");
    }
});

console.log("✅ Bot is running...");