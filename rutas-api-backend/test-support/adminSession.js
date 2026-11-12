import { randomBytes } from 'node:crypto';
import { Role } from '../src/models/Role.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/utils/password.js';
import { signAccessToken } from '../src/utils/jwt.js';

// Solo bases temporales de pruebas; no modifica el seed ni desactiva los middlewares.
export const createAdminSession = async () => {
  process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
  const role = await Role.create({ name: 'Administrador', slug: 'admin-session-test' });
  const user = await User.create({
    name: 'Administrador', lastName: 'Pruebas', email: 'admin-session@example.test',
    roleId: role._id, slug: 'admin-session-test', passwordHash: await hashPassword('AdminTest123!')
  });
  return signAccessToken({ userId: user._id, role: 'administrador' });
};
