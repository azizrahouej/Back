// src/db/entities/user.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export type UserStatus = 'PENDING' | 'ACTIVE' | 'BLOCKED';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() fullName: string;

  @Index({ unique: true })
  @Column()
  email: string;

  @Column() passwordHash: string;

  @Column({ type: 'varchar', default: 'PENDING' })
  status: UserStatus;

  @Column({ default: false })
  isPlatformAdmin: boolean;

  @CreateDateColumn() createdAt: Date;
}
