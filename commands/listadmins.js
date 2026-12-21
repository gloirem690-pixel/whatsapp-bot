import adminsCommand from './admins.js'

export default {
    name: 'listadmins',
    description: 'Alias de .admins',
    async execute(ctx) {
        return adminsCommand.execute(ctx)
    }
}