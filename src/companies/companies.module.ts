import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';

import { Company } from '../db/entities/company.entity';
import { Membership } from '../db/entities/membership.entity';
import { Role } from '../db/entities/role.entity';
import { Permission } from '../db/entities/permission.entity';
import { RolePermission } from '../db/entities/role-permission.entity';
import { User } from '../db/entities/user.entity';

import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      Membership,
      Role,
      Permission,
      RolePermission,
      User,
    ]),
    AuthModule, // to use AuthService (signAccess)
  ],
  controllers: [CompaniesController],
  providers: [CompaniesService],
})
export class CompaniesModule {}
