import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  const insertQuery = {
    insert: vi.fn(),
    values: vi.fn(),
    orIgnore: vi.fn(),
    execute: vi.fn(),
  };
  const repo = {
    findOneBy: vi.fn(),
    findOneByOrFail: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  const id = '3f1c2a4e-8b6d-4c3a-9e2f-1a2b3c4d5e6f';

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('findById', () => {
    it('returns the user', async () => {
      const user = { id, name: 'Ann', email: 'ann@example.com' };
      repo.findOneBy.mockResolvedValue(user);
      await expect(service.findById(id)).resolves.toBe(user);
      expect(repo.findOneBy).toHaveBeenCalledWith({ id });
    });

    it('returns null when missing', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(service.findById(id)).resolves.toBeNull();
    });
  });

  describe('findOrCreateByEmail', () => {
    const email = 'jane@example.com';

    beforeEach(() => {
      repo.createQueryBuilder.mockReturnValue(insertQuery);
      insertQuery.insert.mockReturnValue(insertQuery);
      insertQuery.values.mockReturnValue(insertQuery);
      insertQuery.orIgnore.mockReturnValue(insertQuery);
    });

    it('returns the existing user without inserting', async () => {
      const user = { id, name: 'Jane', email };
      repo.findOneBy.mockResolvedValue(user);

      await expect(service.findOrCreateByEmail(email)).resolves.toBe(user);
      expect(repo.findOneBy).toHaveBeenCalledWith({ email });
      expect(repo.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('inserts a nameless user, ignoring conflicts, when none exists', async () => {
      const created = { id, name: null, email };
      repo.findOneBy.mockResolvedValue(null);
      insertQuery.execute.mockResolvedValue({});
      repo.findOneByOrFail.mockResolvedValue(created);

      await expect(service.findOrCreateByEmail(email)).resolves.toBe(created);
      expect(insertQuery.values).toHaveBeenCalledWith({ email });
      expect(insertQuery.orIgnore).toHaveBeenCalled();
      expect(repo.findOneByOrFail).toHaveBeenCalledWith({ email });
    });
  });
});
