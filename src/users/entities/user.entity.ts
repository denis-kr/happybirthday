import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Person } from '../../people/entities/person.entity.js';

@Entity() // sql table === 'user'
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  /** Optional: magic-link sign-in creates users without one; set later from the dashboard. */
  @Column({ type: 'varchar', nullable: true })
  name: string | null;
  @Column({ unique: true })
  email: string;

  @OneToMany(() => Person, (person) => person.user)
  people: Relation<Person[]>;
}
