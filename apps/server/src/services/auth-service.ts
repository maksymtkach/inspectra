import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { AuthCredentials, AuthToken, CreateUserRequest, User } from "../../../../core/types";
import { isNonEmptyString, isValidEmail } from "../../../../core/utils";
import { prismaClient } from "../lib/prisma-client";
import { BCRYPT_ROUNDS, JWT_EXPIRY, JWT_SECRET, MIN_PASSWORD_LENGTH } from "../constants";

export class AuthService {
  /** Creates a new user account. Throws if validation fails or email is taken. */
  async register(request: CreateUserRequest): Promise<User> {
    if (!isValidEmail(request.email)) throw new Error("Invalid email address");
    if (!isNonEmptyString(request.password) || request.password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    if (!isNonEmptyString(request.name)) throw new Error("Name is required");

    const existingUser = await prismaClient.user.findUnique({ where: { email: request.email } });
    if (existingUser) throw new Error("Email is already registered");

    const passwordHash = await bcrypt.hash(request.password, BCRYPT_ROUNDS);
    const user = await prismaClient.user.create({
      data: { email: request.email, name: request.name, passwordHash },
    });

    return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
  }

  /** Verifies credentials and returns a signed access token. */
  async login(credentials: AuthCredentials): Promise<AuthToken> {
    const user = await prismaClient.user.findUnique({ where: { email: credentials.email } });
    if (!user) throw new Error("Invalid email or password");

    const passwordMatches = await bcrypt.compare(credentials.password, user.passwordHash);
    if (!passwordMatches) throw new Error("Invalid email or password");

    const accessToken = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRY });
    return { accessToken, userId: user.id, name: user.name };
  }
}
