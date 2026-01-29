// src/db/entities/role.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

@Entity('roles')
@Index(['companyId', 'name'], { unique: true })
export class Role {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index()
  @Column()
  companyId: string;

  @Column() name: string; // Owner, Finance, Accountant...

  @Column({ default: '' }) description: string;
}
