const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { z } = require('zod');

const storedUsers = z.array(
  z.strictObject({
    id: z.string().min(1),
    username: z.string().min(1),
    displayName: z.string().min(1),
    role: z.string().min(1),
    passwordHash: z.string().regex(/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/i),
  }),
);

function createUserDao(
  file = process.env.USERS_FILE || path.join(__dirname, 'storage/users.json'),
) {
  async function readUsers() {
    let contents;
    try {
      contents = await readFile(file, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }

    const users = storedUsers.parse(JSON.parse(contents));
    const uniqueIds = new Set(users.map((user) => user.id));
    const uniqueNames = new Set(users.map((user) => user.username));
    if (uniqueIds.size !== users.length || uniqueNames.size !== users.length) {
      throw new Error('User IDs and usernames must be unique');
    }
    return users;
  }

  return {
    async findByUsername(username) {
      return (await readUsers()).find((user) => user.username === username);
    },
    async findById(id) {
      return (await readUsers()).find((user) => user.id === id);
    },
  };
}

module.exports = createUserDao;
