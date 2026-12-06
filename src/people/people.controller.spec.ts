import { Test, TestingModule } from '@nestjs/testing';
import { PeopleController } from './people.controller.js';
import { PeopleService } from './people.service.js';
import { Person } from './entities/person.entity.js';

const ID = '3f1c2b6e-8d4a-4f7e-9b1a-2c3d4e5f6a7b';
const USER_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const person: Person = {
  id: ID,
  name: 'Alice Johnson',
  age: 36,
  birthday: '1990-03-14',
  about: 'Coffee enthusiast.',
  job: 'Software Engineer',
  hobbies: ['hiking', 'chess'],
  userId: USER_ID,
};

describe('PeopleController', () => {
  let controller: PeopleController;
  const service = {
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteById: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PeopleController],
      providers: [{ provide: PeopleService, useValue: service }],
    }).compile();

    controller = module.get<PeopleController>(PeopleController);
  });

  it("getAll asks for the user's first page by default", async () => {
    service.getAll.mockResolvedValue([person]);
    await expect(controller.getAll(USER_ID)).resolves.toEqual([person]);
    expect(service.getAll).toHaveBeenCalledWith(USER_ID, 5, 0);
  });

  it('getById delegates to the service with the user', async () => {
    service.getById.mockResolvedValue(person);
    await expect(controller.getById(USER_ID, ID)).resolves.toEqual(person);
    expect(service.getById).toHaveBeenCalledWith(USER_ID, ID);
  });

  it('create delegates to the service with the user', async () => {
    const { id: _id, userId: _userId, ...body } = person;
    service.create.mockResolvedValue(person);
    await expect(controller.create(USER_ID, body)).resolves.toEqual(person);
    expect(service.create).toHaveBeenCalledWith(USER_ID, body);
  });

  it('update delegates to the service with the user', async () => {
    const updated = { ...person, job: 'CTO' };
    service.update.mockResolvedValue(updated);
    await expect(
      controller.update(USER_ID, ID, { job: 'CTO' }),
    ).resolves.toEqual(updated);
    expect(service.update).toHaveBeenCalledWith(USER_ID, ID, { job: 'CTO' });
  });

  it('deleteById delegates to the service with the user', async () => {
    service.deleteById.mockResolvedValue(person);
    await expect(controller.deleteById(USER_ID, ID)).resolves.toEqual(person);
    expect(service.deleteById).toHaveBeenCalledWith(USER_ID, ID);
  });
});
