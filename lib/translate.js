// lib/translate.js
// Traduction d'un texte vers le français via Groq (IA).
import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const MODEL = 'openai/gpt-oss-120b'

const SYSTEM_PROMPT = `Tu es un traducteur professionnel.
Traduis le texte fourni en français naturel et fluide.
Réponds UNIQUEMENT avec la traduction, sans guillemets, sans explication, sans préfixe.
Si le texte est déjà en français, retourne-le tel quel.`

/**
 * Traduit un texte en français avec l'IA Groq.
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function translateToFrench(text) {
    if (!text || !text.trim()) return text

    const completion = await groq.chat.completions.create({
        model: MODEL,
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: text }
        ],
        temperature: 0.3,
        max_tokens: 300
    })

    const reply = completion.choices?.[0]?.message?.content
    if (!reply) throw new Error('Traduction vide')

    // Nettoyage : retire les guillemets éventuels ajoutés par l'IA
    return reply.trim().replace(/^["«]\s*|\s*["»]$/g, '')
}
/**
 * Traduit un texte vers une langue cible arbitraire (code ou nom de langue,
 * ex: "en", "anglais", "espagnol", "lingala"), avec l'IA Groq.
 * @param {string} text
 * @param {string} targetLang
 * @returns {Promise<string>}
 */
export async function translateText(text, targetLang) {
	if (!text || !text.trim()) return text

	const completion = await groq.chat.completions.create({
		model: MODEL,
		messages: [
			{
				role: 'system',
				content: `Tu es un traducteur professionnel. Traduis le texte fourni vers la langue suivante : "${targetLang}". Reponds UNIQUEMENT avec la traduction, sans guillemets, sans explication, sans prefixe.`
			},
			{ role: 'user', content: text }
		],
		temperature: 0.3,
		max_tokens: 500
	})

	const reply = completion.choices?.[0]?.message?.content
	if (!reply) throw new Error('Traduction vide')

	return reply.trim().replace(/^["\u00ab]\s*|\s*["\u00bb]$/g, '')
}
