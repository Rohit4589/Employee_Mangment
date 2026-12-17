import { withTransaction } from '../../db/pool.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import {
  AuthUserRow,
  findAuthUserByEmail,
  findAuthUserById,
  findRefreshTokenByHash,
  revokeRefreshTokenByHash,
  revokeRefreshTokenById,
  saveRefreshToken,
  updateLastLogin,
  updateUserPasswordHash,
} from './auth.repository.js';
import { ChangePasswordInput, LoginInput } from './auth.schema.js';

function formatAuthProfile(row: AuthUserRow) {
  return {
    id: row.user_id,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at,
    employee: row.employee_id
      ? {
          id: row.employee_id,
          employeeCode: row.employee_code,
          fullName: row.full_name,
          department: row.department,
          designation: row.designation,
          status: row.employee_status,
        }
      : null,
  };
}

function getRefreshExpiryDate(): Date {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date;
}

export async function login(input: LoginInput) {
  const user = await findAuthUserByEmail(input.email);
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  const passwordValid = await verifyPassword(input.password, user.password_hash);
  if (!passwordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken({
    sub: user.user_id,
    email: user.email,
    role: user.role,
    employeeId: user.employee_id,
  });

  const { token: refreshToken } = signRefreshToken(user.user_id);
  const tokenHash = hashToken(refreshToken);

  await saveRefreshToken(user.user_id, tokenHash, getRefreshExpiryDate());
  await updateLastLogin(user.user_id);

  return {
    accessToken,
    refreshToken,
    user: formatAuthProfile(user),
  };
}

export async function refreshSession(rawRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const incomingHash = hashToken(rawRefreshToken);

  return withTransaction(async (client) => {
    const storedToken = await findRefreshTokenByHash(incomingHash, client);
    if (!storedToken || storedToken.revoked_at || new Date(storedToken.expires_at) <= new Date()) {
      throw new AppError('Refresh token is revoked or expired', 401, 'INVALID_REFRESH_TOKEN');
    }

    const user = await findAuthUserById(payload.sub);
    if (!user || !user.is_active) {
      throw new AppError('User account is inactive or missing', 403, 'ACCOUNT_INACTIVE');
    }

    await revokeRefreshTokenById(storedToken.id, client);

    const accessToken = signAccessToken({
      sub: user.user_id,
      email: user.email,
      role: user.role,
      employeeId: user.employee_id,
    });

    const { token: nextRefreshToken } = signRefreshToken(user.user_id);
    await saveRefreshToken(user.user_id, hashToken(nextRefreshToken), getRefreshExpiryDate(), client);

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      user: formatAuthProfile(user),
    };
  });
}

export async function logout(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  await revokeRefreshTokenByHash(hashToken(rawRefreshToken));
}

export async function getMe(userId: string) {
  const user = await findAuthUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return formatAuthProfile(user);
}

export async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const user = await findAuthUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const valid = await verifyPassword(input.currentPassword, user.password_hash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  const newHash = await hashPassword(input.newPassword);
  await updateUserPasswordHash(userId, newHash);
}
