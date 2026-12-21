// commands/quote.js
// Citation aléatoire (ZenQuotes, fallback DummyJSON) + traduction IA en français.
import { translateToFrench } from '../lib/translate.js'

const ZENQUOTES_URL = 'https://zenquotes.io/api/random'
const DUMMYJSON_URL = 'https://dummyjson.com/quotes/random'

/**
 * Récupère une citation aléatoire.
 * Essaie ZenQuotes puis DummyJSON en fallback.
 * @returns {Promise<{text: string, author: string, source: string}>}
 */
async function fetchRandomQuote() {
    // 1. ZenQuotes (principal)
    try {
        const res = await fetch(ZENQUOTES_URL, {
            headers: { Accept: 'application/json' }
        })
        if (res.ok) {
            const data = await res.json()
            const item = Array.isArray(data) ? data[0] : data
            if (item?.q) {
                return {
                    text: item.q,
                    author: item.a || 'Auteur inconnu',
                    source: 'ZenQuotes'
                }
            }
        }
    } catch (err) {
        console.error('ZenQuotes échoué:', err.message)
    }

    // 2. Fallback DummyJSON
    const res2 = await fetch(DUMMYJSON_URL)
    if (!res2.ok) throw new Error(`DummyJSON HTTP ${res2.status}`)

    const data2 = await res2.json()
    if (!data2?.quote) throw new Error('Citation introuvable')

    return {
        text: data2.quote,
        author: data2.author || 'Auteur inconnu',
        source: 'DummyJSON'
    }
}

export default {
    name: 'quote',
    description: 'Affiche une citation aléatoire traduite en français',
    async execute({ sock, msg, jid }) {
        try {
            const { text: original, author, source } = await fetchRandomQuote()

            // Traduction IA → français (fallback : citation originale en anglais)
            let french = original
            let translated = false
            try {
                french = await translateToFrench(original)
                translated = true
            } catch (err) {
                console.error('Traduction IA échouée:', err.message)
            }

            const lines = [
                `💬 "${french}"`,
                ``,
                `— *${author}*`
            ]

            if (!translated) {
                lines.push('', `_(traduction indisponible, texte original : "${original}")_`)
            }
            lines.push('', `_Source : ${source}_`)

            await sock.sendMessage(jid, { text: lines.join('\n') }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer une citation : ${err.message}`
            }, { quoted: msg })
        }
    }
}