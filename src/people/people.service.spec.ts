import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Person } from './entities/person.entity.js';
import { PeopleService } from './people.service.js';

const ID = '3f1c2b6e-8d4a-4f7e-9b1a-2c3d4e5f6a7b';
const USER_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const makePerson = (overrides: Partial<Person> = {}): Person => ({
  id: ID,
  name: 'Alice Johnson',
  age: 36,
  birthday: '1990-03-14',
  about: 'Coffee enthusiast.',
  job: 'Software Engineer',
  hobbies: ['hiking', 'chess'],
  userId: USER_ID,
  ...overrides,
});

describe('PeopleService', () => {
  let service: PeopleService;
  const repo = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    merge: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PeopleService,
        { provide: getRepositoryToken(Person), useValue: repo },
        {
          provide: ConfigService,
          useValue: { getOrThrow: vi.fn().mockReturnValue('test-api-key') },
        },
      ],
    }).compile();

    service = module.get<PeopleService>(PeopleService);
  });

  describe('getAll', () => {
    it("returns a page of the user's people", async () => {
      const people = [makePerson()];
      repo.find.mockResolvedValue(people);

      await expect(service.getAll(USER_ID, 5, 10)).resolves.toEqual(people);
      expect(repo.find).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        take: 5,
        skip: 10,
      });
    });
  });

  describe('getById', () => {
    it("returns the person when it is the user's", async () => {
      const person = makePerson();
      repo.findOne.mockResolvedValue(person);

      await expect(service.getById(USER_ID, ID)).resolves.toEqual(person);
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: ID, userId: USER_ID },
      });
    });

    it("throws NotFoundException when missing or another user's", async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.getById(USER_ID, ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const { id: _id, userId: _userId, ...input } = makePerson();

    it('creates and saves a new person owned by the user', async () => {
      const entity = { ...input, userId: USER_ID };
      const saved = makePerson();
      repo.create.mockReturnValue(entity);
      repo.save.mockResolvedValue(saved);

      await expect(service.create(USER_ID, input)).resolves.toEqual(saved);
      expect(repo.create).toHaveBeenCalledWith({ ...input, userId: USER_ID });
      expect(repo.save).toHaveBeenCalledWith(entity);
    });

    it('throws NotFoundException when the user is deleted before the insert', async () => {
      repo.create.mockReturnValue({ ...input, userId: USER_ID });
      repo.save.mockRejectedValue(
        new QueryFailedError('INSERT', [], {
          code: '23503',
        } as unknown as Error),
      );

      await expect(service.create(USER_ID, input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it("merges the changes into the user's person and saves it", async () => {
      const person = makePerson();
      const merged = makePerson({ job: 'CTO' });
      repo.findOne.mockResolvedValue(person);
      repo.merge.mockReturnValue(merged);
      repo.save.mockResolvedValue(merged);

      await expect(
        service.update(USER_ID, ID, { job: 'CTO' }),
      ).resolves.toEqual(merged);
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: ID, userId: USER_ID },
      });
      expect(repo.merge).toHaveBeenCalledWith(person, { job: 'CTO' });
      expect(repo.save).toHaveBeenCalledWith(merged);
    });

    it("throws NotFoundException when missing or another user's", async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.update(USER_ID, ID, { job: 'CTO' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('deleteById', () => {
    it('removes the person and returns it with its id', async () => {
      const person = makePerson();
      repo.findOne.mockResolvedValue(person);
      // TypeORM strips the id from the removed entity
      repo.remove.mockResolvedValue({ ...person, id: undefined });

      await expect(service.deleteById(USER_ID, ID)).resolves.toEqual(person);
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: ID, userId: USER_ID },
      });
      expect(repo.remove).toHaveBeenCalledWith(person);
    });

    it("throws NotFoundException when missing or another user's", async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.deleteById(USER_ID, ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.remove).not.toHaveBeenCalled();
    });
  });
});
