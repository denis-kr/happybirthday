import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { PeopleService } from './people.service.js';
import { CreateCoffeeDto } from './dto/create-coffee.dto.js';
import { UpdateCoffeeDto } from './dto/update-coffee.dto.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';

// Every route acts on the signed-in user's people only.
@Controller('people')
export class PeopleController {
  constructor(private readonly peopleService: PeopleService) {}

  @Get()
  getAll(
    @CurrentUser('id') userId: string,
    paginationQuery?: PaginationQueryDto,
  ) {
    const { limit = 5, offset = 0 } = paginationQuery || {};
    return this.peopleService.getAll(userId, limit, offset);
  }

  @Get(':id')
  getById(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.peopleService.getById(userId, id);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() body: CreateCoffeeDto) {
    return this.peopleService.create(userId, body);
  }

  @Put(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCoffeeDto,
  ) {
    return this.peopleService.update(userId, id, body);
  }

  @Delete(':id')
  deleteById(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.peopleService.deleteById(userId, id);
  }
}
