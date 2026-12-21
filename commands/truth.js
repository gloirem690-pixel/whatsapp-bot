// commands/truth.js
const QUESTIONS = [
	'Quel est ton plus grand secret ?',
	'Quelle est la chose la plus embarrassante qui te soit arrivée ?',
	'As-tu déjà menti à un ami proche ? À quel sujet ?',
	'Quel est ton plus grand regret ?',
	'Quelle est la pire note que tu aies eue à l\'école ?',
	'As-tu déjà eu un crush sur quelqu\'un dans ce groupe ?',
	'Quelle est la chose la plus bizarre que tu aies déjà mangée ?',
	'Quel est ton plus grand défaut selon toi ?',
	'As-tu déjà triché à un examen ?',
	'Quelle est la dernière chose pour laquelle tu as menti ?'
]

export default {
	name: 'truth',
	description: 'Action ou vérité : tire une question "vérité"',
	async execute({ sock, msg, jid }) {
		const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]
		await sock.sendMessage(jid, { text: `🤔 *Vérité :* ${q}` }, { quoted: msg })
	}
}
