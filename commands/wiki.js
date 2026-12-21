export default {
    name: 'wiki',
    description: 'Résumé Wikipédia (ex: .wiki Léopold II)',
    async execute({ sock, msg, jid, text }) {
        if (!text) {
            await sock.sendMessage(jid, {
                text: 'Usage : .wiki <recherche>\nEx : .wiki Léopold II'
            }, { quoted: msg })
            return
        }

        try {
            // 1. Recherche du titre exact
            const searchUrl =
                `https://fr.wikipedia.org/w/api.php?action=query&list=search` +
                `&srsearch=${encodeURIComponent(text)}&format=json&srlimit=1&origin=*`

            const searchRes = await fetch(searchUrl)
            const searchData = await searchRes.json()
            const hit = searchData?.query?.search?.[0]

            if (!hit) {
                await sock.sendMessage(jid, {
                    text: `❌ Aucun article trouvé pour « ${text} »`
                }, { quoted: msg })
                return
            }

            const title = hit.title

            // 2. Résumé via l'API REST
            const summaryUrl =
                `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`

            const summaryRes = await fetch(summaryUrl)
            if (!summaryRes.ok) throw new Error(`HTTP ${summaryRes.status}`)

            const summary = await summaryRes.json()
            const extract = summary.extract

            if (!extract) {
                await sock.sendMessage(jid, {
                    text: `📖 ${title}\n(malheureusement aucun résumé disponible)`
                }, { quoted: msg })
                return
            }

            const short = extract.length > 800 ? extract.slice(0, 800) + '…' : extract
            const link = summary.content_urls?.desktop?.page

            await sock.sendMessage(jid, {
                text: `📖 *${title}*\n\n${short}${link ? `\n\n🔗 ${link}` : ''}`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer l'article : ${err.message}`
            }, { quoted: msg })
        }
    }
}