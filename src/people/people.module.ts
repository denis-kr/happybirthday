import { Module } from '@nestjs/common';

import { PeopleController } from './people.controller.js';
import { PeopleService } from './people.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Person } from './entities/person.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Person])],
  controllers: [PeopleController],
  providers: [PeopleService],
})
export class PeopleModule {}
