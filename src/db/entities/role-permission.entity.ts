// src/db/entities/role-permission.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

@Entity('role_permissions')
@Index(['roleId', 'permissionId'], { unique: true })
export class RolePermission {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() roleId: string;

  @Column() permissionId: string;
}
