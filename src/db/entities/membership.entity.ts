// src/db/entities/membership.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  CreateDateColumn,
} from 'typeorm';

export type MembershipStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED';

@Entity('memberships')
@Index(['userId', 'companyId'], { unique: true })
export class Membership {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index()
  @Column()
  userId: string;

  @Index()
  @Column()
  companyId: string;

  @Column() roleId: string;

  @Column({ type: 'varchar', default: 'ACTIVE' })
  status: MembershipStatus;

  @CreateDateColumn() joinedAt: Date;
}
