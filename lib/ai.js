// lib/ai.js
import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

// Modèle utilisé (celui de ton curl Groq)
const MODEL = 'openai/gpt-oss-120b'

const SYSTEM_PROMPT = `Tu es un assistant WhatsApp amical, utile et concis.
Réponds toujours dans la langue de l'utilisateur (français si français, etc.).
Tes réponses doivent être courtes (2-4 phrases max) sauf si on te demande plus de détails.
Évite les formules de politesse excessives. Va droit au but.`

/**
 * Envoie une conversation à Groq et retourne la réponse.
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<string>}
 */
export async function askAI(messages) {
    const fullMessages = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages
    ]

    const completion = await groq.chat.completions.create({
        model: MODEL,
        messages: fullMessages,
        temperature: 0.7,
        max_tokens: 500
    })

    const reply = completion.choices?.[0]?.message?.content
    if (!reply) throw new Error('Réponse vide de l\'IA')

    return reply.trim()
}