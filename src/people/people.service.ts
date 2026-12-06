import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Person } from './entities/person.entity.js';

export type CreatePersonInput = Omit<Person, 'id' | 'user' | 'userId'>;
export type UpdatePersonInput = Partial<CreatePersonInput>;

const FOREIGN_KEY_VIOLATION = '23503';

/**
 * Every method is scoped to one user: `userId` comes from the session, and a
 * person of another user is reported as not found (no hint that it exists).
 */
@Injectable()
export class PeopleService {
  constructor(
    @InjectRepository(Person)
    private readonly peopleRepository: Repository<Person>,
    private readonly config: ConfigService,
  ) {}

  getAll(userId: string, limit: number, offset: number): Promise<Person[]> {
    return this.peopleRepository.find({
      where: { userId },
      take: limit,
      skip: offset,
    });
  }

  async getById(userId: string, id: string): Promise<Person> {
    const person = await this.peopleRepository.findOne({
      where: { id, userId },
    });
    if (!person) {
      throw new NotFoundException(`Person with id ${id} not found`);
    }
    return person;
  }

  async create(userId: string, input: CreatePersonInput): Promise<Person> {
    const person = this.peopleRepository.create({ ...input, userId });
    try {
      return await this.peopleRepository.save(person);
    } catch (error) {
      // The user was deleted after this request authenticated.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === FOREIGN_KEY_VIOLATION
      ) {
        throw new NotFoundException(`User with id ${userId} not found`);
      }
      throw error;
    }
  }

  async update(
    userId: string,
    id: string,
    input: UpdatePersonInput,
  ): Promise<Person> {
    const person = await this.getById(userId, id);
    return this.peopleRepository.save(
      this.peopleRepository.merge(person, input),
    );
  }

  async deleteById(userId: string, id: string): Promise<Person> {
    const person = await this.getById(userId, id);
    const removed = await this.peopleRepository.remove(person);
    removed.id = id; // TypeORM clears the id on removed entities
    return removed;
  }
}
