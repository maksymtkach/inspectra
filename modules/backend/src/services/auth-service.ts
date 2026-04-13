import type { CreateUserRequest, AuthCredentials, AuthToken, User } from "../../../../core/types";

export class AuthService {
  async register(request: CreateUserRequest): Promise<User> {
    // TODO: hash password, persist to database
    const user: User = {
      id: crypto.randomUUID(),
      email: request.email,
      name: request.name,
      createdAt: new Date(),
    };
    return user;
  }

  async login(credentials: AuthCredentials): Promise<AuthToken> {
    // TODO: verify credentials against database
    return {
      accessToken: "stub-token",
      userId: "stub-user-id",
    };
  }
}
