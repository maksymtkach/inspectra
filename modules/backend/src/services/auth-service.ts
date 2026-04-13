import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { CreateUserRequest, AuthCredentials, AuthToken, User } from "../../../../core/types";
import { isValidEmail, isNonEmptyString } from "../../../../core/utils";
import { prismaClient } from "../lib/prisma-client";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-in-production";
const BCRYPT_ROUNDS = 10;

export class AuthService {
  async register(request: CreateUserRequest): Promise<User> {
    if (!isValidEmail(request.email)) {
      throw new Error("Invalid email address");
    }
    if (!isNonEmptyString(request.password) || request.password.length < 8) {
      throw new Error("Password must be at least 8 characters");
    }
    if (!isNonEmptyString(request.name)) {
      throw new Error("Name is required");
    }

    const existingUser = await prismaClient.user.findUnique({
      where: { email: request.email },
    });
    if (existingUser) {
      throw new Error("Email is already registered");
    }

    const passwordHash = await bcrypt.hash(request.password, BCRYPT_ROUNDS);
    const user = await prismaClient.user.create({
      data: {
        email: request.email,
        name: request.name,
        passwordHash,
      },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }

  async login(credentials: AuthCredentials): Promise<AuthToken> {
    const user = await prismaClient.user.findUnique({
      where: { email: credentials.email },
    });

    if (!user) {
      throw new Error("Invalid email or password");
    }

    const passwordMatches = await bcrypt.compare(credentials.password, user.passwordHash);
    if (!passwordMatches) {
      throw new Error("Invalid email or password");
    }

    const accessToken = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });

    return { accessToken, userId: user.id };
  }
}
