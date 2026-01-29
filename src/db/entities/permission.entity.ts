// src/db/entities/permission.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index({ unique: true })
  @Column()
  code: string;

  @Column() label: string;
}
