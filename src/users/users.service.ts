import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  /** The user, or null when there is none (e.g. deleted while signed in). */
  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ id });
  }

  /**
   * Returns the user with this email, creating one (without a name) if none exists.
   * The insert ignores a unique-email conflict, so two concurrent first sign-ins
   * for the same email both end up with the same single user.
   */
  async findOrCreateByEmail(email: string): Promise<User> {
    const existing = await this.usersRepository.findOneBy({ email });
    if (existing) return existing;

    await this.usersRepository
      .createQueryBuilder()
      .insert()
      .values({ email })
      .orIgnore()
      .execute();
    return this.usersRepository.findOneByOrFail({ email });
  }
}
