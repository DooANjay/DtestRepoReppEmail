module.exports = {
    // ==== OWNER ====
    OWNER_ID: process.env.OWNER_ID || '',
    OWNER_NAME: process.env.OWNER_NAME || '',
    OWNER_USERNAME: process.env.OWNER_USERNAME || '',
    OWNER_LINK: process.env.OWNER_LINK || '',
    DEVELOPER_NAME: process.env.DEVELOPER_NAME || '',
    DEVELOPER_LINK: process.env.DEVELOPER_LINK || '',
    STORAN_LABEL_LINK: process.env.STORAN_LABEL_LINK || '',

    // ==== TOKEN BOT ====
    TOKEN: process.env.TOKEN || '',
    BOT_USERNAME: process.env.BOT_USERNAME || '',

    // ==== TAMPILAN ====
    BANNER_URL: process.env.BANNER_URL || '',
    MENU_PHOTO_URL: process.env.MENU_PHOTO_URL || '',
    MENU_SLIDESHOW_PHOTO_3: process.env.MENU_SLIDESHOW_PHOTO_3 || '',
    SUBJECT_URL: process.env.SUBJECT_URL || '',
    BODY_URL: process.env.BODY_URL || '',

    // ==== CHANNEL & GROUP ====
    // Di Railway, isi dipisah koma jika lebih dari satu (contoh: @channel1,@channel2)
    CHANNELS: process.env.CHANNELS ? process.env.CHANNELS.split(',').map(s => s.trim()) : [],
    GROUPS: process.env.GROUPS ? process.env.GROUPS.split(',').map(s => s.trim()) : [],

    // ==== API ====
    API_URL: process.env.API_URL || '',
    API_KEY: process.env.API_KEY || '',

    // ==== BUATQRIS OPEN API ====
    BUATQRIS_ACCOUNT_ID: process.env.BUATQRIS_ACCOUNT_ID || '',
    BUATQRIS_SECRET_TOKEN: process.env.BUATQRIS_SECRET_TOKEN || '',
    BUATQRIS_SIGNING_SECRET: process.env.BUATQRIS_SIGNING_SECRET || '',
    BUATQRIS_CALLBACK_URL: process.env.BUATQRIS_CALLBACK_URL || '',

    // ==== AUDIO DASHBOARD ====
    AUDIO_URL: process.env.AUDIO_URL || '',

    // ==== MAINTENANCE & SYSTEM LOG ====
    MAINTENANCE_ENABLED: process.env.MAINTENANCE_ENABLED === 'true',
    MAINTENANCE_REASON: process.env.MAINTENANCE_REASON || 'Bot sedang dalam pemeliharaan untuk peningkatan layanan.',
    LOG_CHAT_ID: process.env.LOG_CHAT_ID || '',
    LOG_CHAT_USERNAME: process.env.LOG_CHAT_USERNAME || '',

    // ==== EKONOMI ====
    FIXRED_COST: Number(process.env.FIXRED_COST) || 1,
    REFERRAL_REWARD: Number(process.env.REFERRAL_REWARD) || 5
};
