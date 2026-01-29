// src/db/entities/company.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index()
  @Column()
  ownerUserId: string;

  @Column() name: string;

  @Column({ nullable: true }) taxId?: string;

  @Column({ default: 'TND' }) currency: string;

  @CreateDateColumn() createdAt: Date;
}
