function formatUptime(totalSeconds) {
	const h = Math.floor(totalSeconds / 3600)
	const m = Math.floor((totalSeconds % 3600) / 60)
	const s = Math.floor(totalSeconds % 60)
	return `${h}h ${m}m ${s}s`
}

export default {
	name: 'status',
	description: 'Affiche la disponibilite (uptime) et la memoire utilisee',
	async execute({ sock, msg, jid }) {
		const uptime = formatUptime(process.uptime())
		const memMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1)

		const text = ['📊 *Statut du bot*', '', `⏱️ En ligne depuis : ${uptime}`, `💾 Memoire utilisee : ${memMb} Mo`].join(
			'\n'
		)

		await sock.sendMessage(jid, { text }, { quoted: msg })
	}
}
