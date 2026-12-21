// commands/joke.js
// Blague aléatoire en français via JokeAPI (lang=fr).
export default {
	name: 'joke',
	description: 'Raconte une blague aléatoire',
	async execute({ sock, msg, jid }) {
		try {
			const url = 'https://v2.jokeapi.dev/joke/Any?lang=fr&safe-mode&type=single,twopart'
			const res = await fetch(url)
			if (!res.ok) throw new Error(`HTTP ${res.status}`)
			const data = await res.json()

			if (data.error) throw new Error('Aucune blague disponible pour le moment')

			const text = data.type === 'single'
				? data.joke
				: `${data.setup}\n\n${data.delivery}`

			await sock.sendMessage(jid, { text: `😂 ${text}` }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, {
				text: `❌ Impossible de récupérer une blague : ${err.message}`
			}, { quoted: msg })
		}
	}
}
