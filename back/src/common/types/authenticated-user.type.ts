import type { Role } from '@prisma/client';

export interface AuthenticatedBusinessSummary {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  description: string;
  imageUrl: string | null;
}

export interface AuthenticatedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: Date;
  business: AuthenticatedBusinessSummary | null;
}
