import { prisma } from '../../lib/prisma';
import { NotFoundError, ConflictError } from '../../types';
import type { CreateUserInput, UpdateProfileInput, MarketingPreferencesInput } from './users.validators';

export async function createUser(data: CreateUserInput) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw new ConflictError('User with this email already exists');

  return prisma.user.create({
    data: {
      googleId: data.googleId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      institutionName: data.institutionName ?? null,
      phone: data.phone,
      occupations: data.occupations,
      marketingConsent: true,
    },
  });
}

export async function getUserByGoogleId(googleId: string) {
  const user = await prisma.user.findUnique({ where: { googleId } });
  if (!user) throw new NotFoundError('User');
  return user;
}

export async function updateUserProfile(id: string, data: UpdateProfileInput) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('User');
  // Profile fields deliberately exclude marketingConsent.
  return prisma.user.update({ where: { id }, data });
}

export async function updateMarketingPreferences(id: string, data: MarketingPreferencesInput) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('User');
  return prisma.user.update({ where: { id }, data: { marketingConsent: data.marketingConsent } });
}

export async function deleteAccount(id: string) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('User');
  await prisma.user.delete({ where: { id } });
  return { deleted: true as const, marketingConsent: false as const };
}
