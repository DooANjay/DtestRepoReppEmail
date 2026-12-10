'use strict';


const DEFAULT_TIMEOUT = 20000;
const RICH_HTML_TAGS = /<\/?(?:b|strong|i|em|u|ins|s|strike|del|code|pre|a|blockquote|tg-spoiler|mark|sub|sup|tg-emoji|tg-time|tg-math|h[1-6]|p|footer|hr|ul|ol|li|input|table|tr|th|td|caption|details|summary|aside|figure|figcaption|cite|img|video|audio|tg-document|tg-map|tg-collage|tg-slideshow|tg-button|tg-button-row|tg-reference|tg-math-block)\b/i;
const VALID_BUTTON_STYLES = new Set(['danger', 'success', 'primary', 'link']);

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#96;');
}

function safeUrl(value) {
    const url = String(value ?? '').trim();
    if (!/^https?:\/\//i.test(url) && !/^tg:\/\//i.test(url) && !/^mailto:/i.test(url) && !/^tel:/i.test(url)) {
        throw new TypeError(`URL Rich Message tidak didukung: ${url}`);
    }
    return url;
}

function safeMediaUrl(value) {
    const url = String(value ?? '').trim();
    if (!/^https?:\/\//i.test(url)) throw new TypeError(`URL media harus HTTP/HTTPS: ${url}`);
    return url;
}

function safeButtonUrl(value) {
    const url = String(value ?? '').trim();
    if (!/^https?:\/\//i.test(url) && !/^tg:\/\//i.test(url)) throw new TypeError(`URL embedded button harus HTTP/HTTPS atau tg://: ${url}`);
    return url;
}

function styleName(style) {
    if (!style) return '';
    const normalized = String(style).toLowerCase();
    return VALID_BUTTON_STYLES.has(normalized) ? normalized : '';
}

function normalizeButton(button) {
    if (!button || typeof button !== 'object' || !button.text) {
        throw new TypeError('Rich button harus memiliki text.');
    }
    const result = { text: String(button.text) };
    const style = styleName(button.style);
    if (style && (style !== 'link' || button.callback_data !== undefined)) result.style = style;

    const actions = [
        'url', 'callback_data', 'web_app', 'login_url',
        'switch_inline_query', 'switch_inline_query_current_chat',
        'switch_inline_query_chosen_chat', 'copy_text', 'disabled'
    ].filter((key) => button[key] !== undefined);

    if (actions.length !== 1) {
        throw new TypeError('Rich button harus memiliki tepat satu jenis action.');
    }

    const action = actions[0];
    if (action === 'url') result.url = safeButtonUrl(button.url);
    else if (action === 'callback_data') {
        result.callback_data = String(button.callback_data);
        if (!result.callback_data || Buffer.byteLength(result.callback_data, 'utf8') > 64) {
            throw new RangeError('callback_data harus berisi 1-64 byte.');
        }
    } else if (action === 'web_app') result.web_app = button.web_app;
    else if (action === 'login_url') result.login_url = button.login_url;
    else if (action === 'switch_inline_query') result.switch_inline_query = String(button.switch_inline_query);
    else if (action === 'switch_inline_query_current_chat') result.switch_inline_query_current_chat = String(button.switch_inline_query_current_chat);
    else if (action === 'switch_inline_query_chosen_chat') result.switch_inline_query_chosen_chat = button.switch_inline_query_chosen_chat;
    else if (action === 'copy_text') result.copy_text = button.copy_text;
    else if (action === 'disabled') result.disabled = button.disabled || {};

    return result;
}

function buttonToHtml(button) {
    const normalized = normalizeButton(button);
    const action = Object.keys(normalized).find((key) => !['text', 'style'].includes(key));
    const label = escapeHtml(normalized.text);
    const style = normalized.style ? ` style="${normalized.style}"` : '';

    if (action === 'url') return `<tg-button type="url" url="${escapeAttribute(normalized.url)}"${style}>${label}</tg-button>`;
    if (action === 'callback_data') return `<tg-button type="callback_data" data="${escapeAttribute(normalized.callback_data)}"${style}>${label}</tg-button>`;
    if (action === 'web_app') return `<tg-button type="web_app" url="${escapeAttribute(normalized.web_app.url)}"${style}>${label}</tg-button>`;
    if (action === 'login_url') {
        const login = normalized.login_url || {};
        const attrs = [
            `url="${escapeAttribute(login.url || '')}"`,
            login.forward_text ? `forward-text="${escapeAttribute(login.forward_text)}"` : '',
            login.request_write_access ? 'request-write-access' : ''
        ].filter(Boolean).join(' ');
        return `<tg-button type="login_url" ${attrs}${style}>${label}</tg-button>`;
    }
    if (action === 'switch_inline_query') return `<tg-button type="switch_inline_query" query="${escapeAttribute(normalized.switch_inline_query)}"${style}>${label}</tg-button>`;
    if (action === 'switch_inline_query_current_chat') return `<tg-button type="switch_inline_query_current_chat" query="${escapeAttribute(normalized.switch_inline_query_current_chat)}"${style}>${label}</tg-button>`;
    if (action === 'switch_inline_query_chosen_chat') {
        const q = normalized.switch_inline_query_chosen_chat || {};
        const attrs = [
            `query="${escapeAttribute(q.query || '')}"`,
            q.allow_user_chats ? 'allow-user-chats' : '',
            q.allow_bot_chats ? 'allow-bot-chats' : '',
            q.allow_group_chats ? 'allow-group-chats' : '',
            q.allow_channel_chats ? 'allow-channel-chats' : ''
        ].filter(Boolean).join(' ');
        return `<tg-button type="switch_inline_query_chosen_chat" ${attrs}${style}>${label}</tg-button>`;
    }
    if (action === 'copy_text') return `<tg-button type="copy_text" text="${escapeAttribute(normalized.copy_text.text)}"${style}>${label}</tg-button>`;
    if (action === 'disabled') return `<tg-button type="disabled"${style}>${label}</tg-button>`;
    throw new TypeError(`Jenis tombol tidak didukung: ${action}`);
}

function convertInlineKeyboard(replyMarkup) {
    if (!replyMarkup || !Array.isArray(replyMarkup.inline_keyboard)) {
        return { converted: false, html: '', fallbackMarkup: sanitizeReplyMarkup(replyMarkup) };
    }

    const rows = replyMarkup.inline_keyboard;
    if (!rows.length) return { converted: false, html: '', fallbackMarkup: sanitizeReplyMarkup(replyMarkup) };

    try {
        const html = rows.map((row) => {
            if (!Array.isArray(row) || row.length < 1 || row.length > 8) {
                throw new RangeError('Setiap baris embedded buttons harus berisi 1-8 tombol.');
            }
            return `<tg-button-row>${row.map(buttonToHtml).join('')}</tg-button-row>`;
        }).join('');
        return { converted: true, html, rows: rows.map((row) => row.map(normalizeButton)), fallbackMarkup: sanitizeReplyMarkup(replyMarkup) };
    } catch (error) {
        return { converted: false, html: '', fallbackMarkup: sanitizeReplyMarkup(replyMarkup), reason: error.message };
    }
}

function stripButtonEmoji(value) {
    return String(value ?? '')
        .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/gu, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function sanitizeReplyMarkup(replyMarkup) {
    if (!replyMarkup || typeof replyMarkup !== 'object') return replyMarkup;
    if (!Array.isArray(replyMarkup.inline_keyboard)) return replyMarkup;
    return {
        ...replyMarkup,
        inline_keyboard: replyMarkup.inline_keyboard.map((row) => row.map((button) => {
            if (!button || typeof button !== 'object') return button;
            const validButton = { ...button };
            // Telegram Bot API 9.4 mendukung style langsung pada InlineKeyboardButton.
            // Pertahankan hanya tiga style inline resmi; tombol tetap berada di luar isi Rich Message.
            if (typeof validButton.text === 'string') validButton.text = validButton.text.trim();
            const allowedInlineStyles = new Set(['primary', 'success', 'danger']);
            if (!allowedInlineStyles.has(String(validButton.style || '').toLowerCase())) {
                delete validButton.style;
            } else {
                validButton.style = String(validButton.style).toLowerCase();
            }
            return validButton;
        }))
    };
}

function normalizeContent(content, options = {}) {
    if (content && typeof content === 'object' && !Array.isArray(content)) {
        const keys = ['html', 'markdown', 'blocks'].filter((key) => content[key] !== undefined);
        if (keys.length !== 1) throw new TypeError('Konten Rich Message harus berisi tepat satu dari html, markdown, atau blocks.');
        return { [keys[0]]: content[keys[0]], ...(content.is_rtl !== undefined ? { is_rtl: !!content.is_rtl } : {}), ...(content.skip_entity_detection !== undefined ? { skip_entity_detection: !!content.skip_entity_detection } : {}) };
    }
    const value = String(content ?? '');
    if (options.parse_mode === 'Markdown' || options.parse_mode === 'MarkdownV2') {
        return { markdown: value };
    }
    if (options.parse_mode === 'HTML' || RICH_HTML_TAGS.test(value)) {
        return { html: value || '<p>​</p>' };
    }
    return { html: `<p>${escapeHtml(value).replace(/\r?\n/g, '<br/>') || '​'}</p>` };
}

function pickSendOptions(options = {}) {
    const result = {};
    const allowed = [
        'business_connection_id', 'message_thread_id', 'direct_messages_topic_id',
        'disable_notification', 'protect_content', 'allow_paid_broadcast',
        'message_effect_id', 'suggested_post_parameters', 'reply_parameters',
        'ephemeral_message_parameters'
    ];
    for (const key of allowed) {
        if (options[key] !== undefined) result[key] = options[key];
    }
    if (options.reply_to_message_id !== undefined && result.reply_parameters === undefined) {
        result.reply_parameters = {
            message_id: options.reply_to_message_id,
            ...(options.allow_sending_without_reply !== undefined
                ? { allow_sending_without_reply: options.allow_sending_without_reply }
                : {})
        };
    }
    return result;
}

function pickEditOptions(options = {}) {
    const result = {};
    const allowed = ['chat_id', 'message_id', 'inline_message_id', 'business_connection_id', 'reply_markup'];
    for (const key of allowed) {
        if (options[key] !== undefined) result[key] = key === 'reply_markup' ? sanitizeReplyMarkup(options[key]) : options[key];
    }
    return result;
}

function toLegacyHtml(content, options = {}) {
    let value = content && typeof content === 'object'
        ? (typeof content.html === 'string' ? content.html : typeof content.markdown === 'string' ? content.markdown : '[Rich Message tidak tersedia di fallback Bot API lama]')
        : String(content ?? '');
    if (options.parse_mode === 'Markdown' || options.parse_mode === 'MarkdownV2') return value;

    // Turunkan komponen Rich Message yang tidak tersedia di parse_mode HTML lama.
    value = value
        .replace(/<h[1-6]\b[^>]*>/gi, '<b>')
        .replace(/<\/h[1-6]>/gi, '</b>\n')
        .replace(/<p\b[^>]*>/gi, '')
        .replace(/<\/p>/gi, '\n')
        .replace(/<table\b[^>]*>/gi, '')
        .replace(/<\/table>/gi, '\n')
        .replace(/<tr\b[^>]*>/gi, '')
        .replace(/<\/tr>/gi, '\n')
        .replace(/<t[dh]\b[^>]*>/gi, '')
        .replace(/<\/t[dh]>/gi, '  |  ')
        .replace(/<caption\b[^>]*>/gi, '<i>')
        .replace(/<\/caption>/gi, '</i>\n')
        .replace(/<details\b[^>]*>/gi, '')
        .replace(/<\/details>/gi, '\n')
        .replace(/<summary\b[^>]*>/gi, '<b>')
        .replace(/<\/summary>/gi, '</b>\n')
        .replace(/<footer\b[^>]*>/gi, '<i>')
        .replace(/<\/footer>/gi, '</i>\n')
        .replace(/<aside\b[^>]*>/gi, '<i>')
        .replace(/<\/aside>/gi, '</i>\n')
        .replace(/<tg-slideshow\b[^>]*>|<\/tg-slideshow>/gi, '')
        .replace(/<tg-collage\b[^>]*>|<\/tg-collage>/gi, '')
        .replace(/<tg-button-row\b[^>]*>|<\/tg-button-row>/gi, '')
        .replace(/<tg-button\b[^>]*>|<\/tg-button>/gi, '')
        .replace(/<tg-map\b[^>]*\/?\s*>/gi, '')
        .replace(/<tg-math-block\b[^>]*>([\s\S]*?)<\/tg-math-block>/gi, '<code>$1</code>')
        .replace(/<tg-math\b[^>]*>([\s\S]*?)<\/tg-math>/gi, '<code>$1</code>')
        .replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
        .replace(/<tg-spoiler\b[^>]*>/gi, '<i>')
        .replace(/<\/tg-spoiler>/gi, '</i>')
        .replace(/<img\b[^>]*\/?\s*>/gi, '')
        .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, '')
        .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, '')
        .replace(/<tg-document\b[^>]*>[\s\S]*?<\/tg-document>/gi, '')
        .replace(/<figure\b[^>]*>|<\/figure>/gi, '')
        .replace(/<figcaption\b[^>]*>/gi, '<i>')
        .replace(/<\/figcaption>/gi, '</i>\n')
        .replace(/<cite\b[^>]*>/gi, '<i>')
        .replace(/<\/cite>/gi, '</i>')
        .replace(/<hr\s*\/?\s*>/gi, '\n━━━━━━━━━━━━━━━━\n')
        .replace(/<input\b[^>]*>/gi, '☐ ');

    // Hanya pertahankan tag yang didukung oleh HTML parse mode standar.
    const allowed = new Set(['b', 'strong', 'i', 'em', 'u', 'ins', 's', 'strike', 'del', 'code', 'pre', 'a', 'blockquote', 'br']);
    value = value.replace(/<\/?([a-z0-9-]+)(\s[^>]*)?>/gi, (tag, name) => allowed.has(name.toLowerCase()) ? tag : '');
    return value;
}

class RichMessageEngine {
    constructor({ token, axiosClient, timeout = DEFAULT_TIMEOUT, apiBase } = {}) {
        if (!token) throw new Error('Token Telegram wajib diberikan ke RichMessageEngine.');
        this.token = token;
        this.axios = axiosClient || require('axios');
        this.timeout = timeout;
        this.apiBase = (apiBase || 'https://api.telegram.org').replace(/\/$/, '');
    }

    endpoint(method) {
        return `${this.apiBase}/bot${this.token}/${method}`;
    }

    text(value) { return escapeHtml(value); }
    paragraph(value) { return `<p>${value}</p>`; }
    preformatted(value, language = '') {
        const code = `<code${language ? ` class=\"language-${escapeAttribute(language)}\"` : ''}>${escapeHtml(value)}</code>`;
        return `<pre>${code}</pre>`;
    }
    blockquote(value, credit = '') {
        return `<blockquote>${value}${credit ? `<cite>${credit}</cite>` : ''}</blockquote>`;
    }
    pullQuote(value, credit = '') {
        return `<aside>${value}${credit ? `<cite>${credit}</cite>` : ''}</aside>`;
    }
    link(label, url) { return `<a href=\"${escapeAttribute(safeUrl(url))}\">${label}</a>`; }
    customEmoji(emojiId, fallbackText = '⭐') {
        const id = String(emojiId ?? '').trim();
        if (!/^\d+$/.test(id)) throw new TypeError('ID custom emoji harus berupa angka.');
        return `<tg-emoji emoji-id=\"${id}\">${escapeHtml(fallbackText)}</tg-emoji>`;
    }
    anchor(name) { return `<a name=\"${escapeAttribute(name)}\"></a>`; }
    anchorLink(label, name) { return `<a href=\"#${escapeAttribute(name)}\">${label}</a>`; }
    reference(name, value) { return `<tg-reference name=\"${escapeAttribute(name)}\">${value}</tg-reference>`; }
    referenceLink(name, value) { return `<a href=\"#${escapeAttribute(name)}\">${value}</a>`; }
    heading(value, level = 2) {
        const tag = `h${Math.max(1, Math.min(6, Number(level) || 2))}`;
        return `<${tag}>${value}</${tag}>`;
    }
    divider() { return '<hr/>'; }
    footer(value) { return `<footer>${value}</footer>`; }
    details(summary, body, open = false) {
        return `<details${open ? ' open' : ''}><summary>${summary}</summary>${body}</details>`;
    }
    expandableQuote(body, credit = '') {
        return `<blockquote expandable>${body}${credit ? `<cite>${credit}</cite>` : ''}</blockquote>`;
    }
    list(items, ordered = false) {
        const tag = ordered ? 'ol' : 'ul';
        return `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
    }
    checklist(items) {
        return `<ul>${items.map((item) => {
            const entry = typeof item === 'string' ? { text: item, checked: false } : item;
            return `<li><input type="checkbox"${entry.checked ? ' checked' : ''}>${entry.text}</li>`;
        }).join('')}</ul>`;
    }
    table(rows, { bordered = true, striped = true, compact = true, caption = '' } = {}) {
        if (!Array.isArray(rows) || rows.length > 500) throw new RangeError('Tabel harus berupa array dengan maksimal 500 baris.');
        if (rows.some((row) => !Array.isArray(row) || row.length > 20)) throw new RangeError('Tabel mendukung maksimal 20 kolom per baris.');
        const attrs = [bordered ? 'bordered' : '', striped ? 'striped' : '', compact ? 'compact' : ''].filter(Boolean).join(' ');
        const body = rows.map((row, rowIndex) => `<tr>${row.map((cell) => {
            const item = typeof cell === 'object' && cell !== null ? cell : { text: cell };
            const tag = item.header || rowIndex === 0 ? 'th' : 'td';
            const attrsCell = [
                item.colspan ? ` colspan="${Number(item.colspan)}"` : '',
                item.rowspan ? ` rowspan="${Number(item.rowspan)}"` : '',
                item.align ? ` align="${escapeAttribute(item.align)}"` : '',
                item.valign ? ` valign="${escapeAttribute(item.valign)}"` : ''
            ].join('');
            return `<${tag}${attrsCell}>${item.text ?? ''}</${tag}>`;
        }).join('')}</tr>`).join('');
        return `<table ${attrs}>${caption ? `<caption>${caption}</caption>` : ''}${body}</table>`;
    }
    image(url, caption = '') {
        const media = `<img src="${escapeAttribute(safeMediaUrl(url))}"/>`;
        return caption ? `<figure>${media}<figcaption>${caption}</figcaption></figure>` : media;
    }
    video(url, caption = '') {
        const media = `<video src="${escapeAttribute(safeMediaUrl(url))}"></video>`;
        return caption ? `<figure>${media}<figcaption>${caption}</figcaption></figure>` : media;
    }
    audio(url, caption = '') {
        const media = `<audio src="${escapeAttribute(safeMediaUrl(url))}"></audio>`;
        return caption ? `<figure>${media}<figcaption>${caption}</figcaption></figure>` : media;
    }
    voiceNote(url, caption = '') { return this.audio(url, caption); }
    animation(url, caption = '') { return this.video(url, caption); }
    document(url, caption = '') {
        const media = `<tg-document src=\"${escapeAttribute(safeMediaUrl(url))}\"></tg-document>`;
        return caption ? `<figure>${media}<figcaption>${caption}</figcaption></figure>` : media;
    }
    collage(items = [], caption = '') {
        if (!Array.isArray(items) || items.length < 1 || items.length > 50) throw new RangeError('Collage harus berisi 1-50 media.');
        const content = items.join('');
        return `<tg-collage>${content}${caption ? `<figcaption>${caption}</figcaption>` : ''}</tg-collage>`;
    }
    slideshow(items = [], caption = '') {
        if (!Array.isArray(items) || items.length < 1 || items.length > 50) throw new RangeError('Slideshow harus berisi 1-50 media.');
        const content = items.join('');
        if (!content) throw new Error('Slideshow harus memiliki minimal satu media.');
        return `<tg-slideshow>${content}${caption ? `<figcaption>${caption}</figcaption>` : ''}</tg-slideshow>`;
    }
    button(button) { return buttonToHtml(button); }
    embeddedButtons(rows, align = '') {
        if (!Array.isArray(rows)) throw new TypeError('Embedded buttons harus berupa array baris.');
        return rows.map((row) => {
            if (!Array.isArray(row) || row.length < 1 || row.length > 8) throw new RangeError('Setiap baris embedded buttons harus berisi 1-8 tombol.');
            const buttons = row.map(buttonToHtml).join('');
            const alignment = ['left', 'center', 'right'].includes(align) ? ` align="${align}"` : '';
            return `<tg-button-row${alignment}>${buttons}</tg-button-row>`;
        }).join('');
    }
    map(latitude, longitude, zoom = 14, caption = '') {
        const lat = Number(latitude);
        const lon = Number(longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new RangeError('Koordinat map tidak valid.');
        }
        const block = `<tg-map lat="${lat}" long="${lon}" zoom="${Math.max(0, Math.min(24, Number(zoom) || 14))}"/>`;
        return caption ? `<figure>${block}<figcaption>${caption}</figcaption></figure>` : block;
    }
    math(expression, block = false) {
        return block ? `<tg-math-block>${expression}</tg-math-block>` : `<tg-math>${expression}</tg-math>`;
    }
    success(title, body = '') { return `<h2>✅ ${title}</h2>${body ? `<p>${body}</p>` : ''}`; }
    error(title, body = '') { return `<h2>❌ ${title}</h2>${body ? `<p>${body}</p>` : ''}`; }
    warning(title, body = '') { return `<h2>⚠️ ${title}</h2>${body ? `<p>${body}</p>` : ''}`; }
    info(title, body = '') { return `<h2>ℹ️ ${title}</h2>${body ? `<p>${body}</p>` : ''}`; }
    dashboard({ title = 'Dashboard', media = '', sections = [], buttons = [], footer = '' } = {}) {
        const content = [this.heading(escapeHtml(title), 1), media, ...sections, buttons.length ? this.embeddedButtons(buttons) : '', footer ? this.footer(escapeHtml(footer)) : ''];
        return content.filter(Boolean).join('');
    }
    loading(title = 'Memuat tampilan') {
        return `<p>📂 ${escapeHtml(title)}</p>`;
    }

    render(content, options = {}) {
        const rendered = normalizeContent(content, options);
        // Semua tombol reply_markup tetap menjadi keyboard Telegram standar di luar pesan,
        // tidak dikonversi menjadi elemen <tg-button> di dalam Rich Message.
        const keyboard = {
            converted: false,
            html: '',
            rows: [],
            fallbackMarkup: sanitizeReplyMarkup(options.reply_markup)
        };
        const skipDetection = options.skip_entity_detection !== undefined
            ? options.skip_entity_detection === true
            : rendered.skip_entity_detection === true;
        return {
            rich_message: { ...rendered, skip_entity_detection: skipDetection },
            keyboard
        };
    }

    async request(method, payload) {
        const rich = payload && payload.rich_message;
        if (rich) {
            const supplied = ['html', 'markdown', 'blocks'].filter((key) => rich[key] !== undefined);
            if (supplied.length !== 1) throw new TypeError('InputRichMessage harus berisi tepat satu dari html, markdown, atau blocks.');
            const source = rich.html ?? rich.markdown;
            if (source !== undefined && Buffer.byteLength(String(source), 'utf8') > 32768) {
                throw new RangeError('Rich Message melebihi batas 32.768 byte/karakter UTF-8 Telegram.');
            }
            if (rich.blocks !== undefined && (!Array.isArray(rich.blocks) || rich.blocks.length > 500)) {
                throw new RangeError('Rich Message blocks harus berupa array dengan maksimal 500 blok.');
            }
        }
        const response = await this.axios.post(this.endpoint(method), payload, { timeout: this.timeout });
        if (!response.data || response.data.ok !== true) {
            throw new Error(response.data?.description || `Telegram ${method} gagal.`);
        }
        return response.data.result;
    }

    async send(chatId, content, options = {}, fallbackSend = null) {
        const rendered = this.render(content, options);
        const keyboard = rendered.keyboard;
        const payload = {
            chat_id: chatId,
            rich_message: rendered.rich_message,
            ...pickSendOptions(options)
        };
        if (!keyboard.converted && options.reply_markup) payload.reply_markup = keyboard.fallbackMarkup;

        try {
            return await this.request('sendRichMessage', payload);
        } catch (error) {
            if (typeof fallbackSend !== 'function') throw error;
            const fallbackOptions = { ...options };
            if (options.reply_markup) fallbackOptions.reply_markup = keyboard.fallbackMarkup;
            return fallbackSend(chatId, toLegacyHtml(content, fallbackOptions), fallbackOptions);
        }
    }

    async edit(content, options = {}, fallbackEdit = null) {
        const rendered = this.render(content, options);
        const keyboard = rendered.keyboard;
        const payload = {
            ...pickEditOptions(options),
            rich_message: rendered.rich_message
        };
        if (keyboard.converted) delete payload.reply_markup;
        else if (options.reply_markup) payload.reply_markup = keyboard.fallbackMarkup;

        try {
            return await this.request('editMessageText', payload);
        } catch (error) {
            if (typeof fallbackEdit !== 'function') throw error;
            const fallbackOptions = { ...options };
            if (options.reply_markup) fallbackOptions.reply_markup = keyboard.fallbackMarkup;
            return fallbackEdit(toLegacyHtml(content, fallbackOptions), fallbackOptions);
        }
    }

    async draft(chatId, draftId, content, options = {}) {
        const rendered = normalizeContent(content, options);
        return this.request('sendRichMessageDraft', {
            chat_id: chatId,
            draft_id: draftId,
            rich_message: { ...rendered, skip_entity_detection: true },
            ...(options.message_thread_id !== undefined ? { message_thread_id: options.message_thread_id } : {}),
            ...(options.can_stop !== undefined ? { can_stop: options.can_stop } : {}),
            ...(options.keep_on_stop !== undefined ? { keep_on_stop: options.keep_on_stop } : {})
        });
    }

    async delete(bot, chatId, messageId) {
        return bot.deleteMessage(chatId, messageId);
    }
}

module.exports = {
    RichMessageEngine,
    escapeHtml,
    normalizeContent,
    convertInlineKeyboard,
    sanitizeReplyMarkup,
    toLegacyHtml
};
