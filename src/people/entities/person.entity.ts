import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

@Entity() // sql table === 'person'
export class Person {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  age: number;

  @Column({ type: 'date' })
  birthday: string; // 'YYYY-MM-DD'

  @Column()
  about: string;

  @Column()
  job: string;

  @Column('text', { array: true, default: '{}' }) // postgres text[]
  hobbies: string[];

  @Column('uuid')
  userId: string;

  // A person can't exist without a user: deleting the user deletes their people.
  @ManyToOne(() => User, (user) => user.people, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>; // only present when the relation is loaded
}
