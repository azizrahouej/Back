import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, In } from 'typeorm';

import { Company } from '../db/entities/company.entity';
import { Membership } from '../db/entities/membership.entity';
import { Role } from '../db/entities/role.entity';
import { Permission } from '../db/entities/permission.entity';
import { RolePermission } from '../db/entities/role-permission.entity';

import { CreateCompanyDto } from './dto/create-company.dto';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly ds: DataSource,
    private readonly auth: AuthService,

    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,
    @InjectRepository(Membership)
    private readonly memRepo: Repository<Membership>,
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permRepo: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rpRepo: Repository<RolePermission>,
  ) {}

  // -------- Permissions Catalogue (global) --------
  private permissionCatalog() {
    return [
      // Company / Users
      { code: 'USER_INVITE', label: 'Invite users' },
      { code: 'USER_READ', label: 'View users' },
      { code: 'USER_UPDATE', label: 'Update users' },

      // Expenses
      { code: 'EXPENSE_CREATE', label: 'Create expense' },
      { code: 'EXPENSE_READ', label: 'Read expenses' },
      { code: 'EXPENSE_UPDATE', label: 'Update expense' },
      { code: 'EXPENSE_DELETE', label: 'Delete expense' },

      // Invoices
      { code: 'INVOICE_CREATE', label: 'Create invoice' },
      { code: 'INVOICE_READ', label: 'Read invoices' },
      { code: 'INVOICE_UPDATE', label: 'Update invoice' },
      { code: 'INVOICE_DELETE', label: 'Delete invoice' },

      // Reports
      { code: 'REPORT_READ', label: 'Read reports' },
    ];
  }

  private async seedPermissionsIfNeeded() {
    const count = await this.permRepo.count();
    if (count > 0) return;

    await this.permRepo.save(this.permissionCatalog());
  }

  async createCompany(ownerUserId: string, dto: CreateCompanyDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Company name required');

    const qr = this.ds.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      // 1) Ensure permissions exist (global)
      // use normal repo (outside tx ok) لكن نخليها داخل tx باستعمال manager
      const permCount = await qr.manager.getRepository(Permission).count();
      if (permCount === 0) {
        await qr.manager
          .getRepository(Permission)
          .save(this.permissionCatalog());
      }

      // 2) Create company (tenant)
      const company = await qr.manager.getRepository(Company).save({
        ownerUserId,
        name,
        taxId: dto.taxId,
        currency: dto.currency || 'TND',
      });

      // 3) Create default roles for this company
      const roleRepo = qr.manager.getRepository(Role);

      const ownerRole = await roleRepo.save({
        companyId: company.id,
        name: 'Owner',
        description: 'Business owner (full access)',
      });

      const adminRole = await roleRepo.save({
        companyId: company.id,
        name: 'BusinessAdmin',
        description: 'Company admin',
      });

      const financeRole = await roleRepo.save({
        companyId: company.id,
        name: 'Finance',
        description: 'Finance operations',
      });

      const accountantRole = await roleRepo.save({
        companyId: company.id,
        name: 'Accountant',
        description: 'Accountant (read/write limited)',
      });

      // 4) Assign permissions to roles
      const perms = await qr.manager.getRepository(Permission).find();
      const byCode = new Map(perms.map((p) => [p.code, p.id]));

      const allPermIds = perms.map((p) => p.id);

      const adminPerms = [
        'USER_INVITE',
        'USER_READ',
        'USER_UPDATE',
        'EXPENSE_CREATE',
        'EXPENSE_READ',
        'EXPENSE_UPDATE',
        'EXPENSE_DELETE',
        'INVOICE_CREATE',
        'INVOICE_READ',
        'INVOICE_UPDATE',
        'INVOICE_DELETE',
        'REPORT_READ',
      ]
        .map((c) => byCode.get(c))
        .filter(Boolean) as string[];

      const financePerms = [
        'EXPENSE_CREATE',
        'EXPENSE_READ',
        'EXPENSE_UPDATE',
        'INVOICE_CREATE',
        'INVOICE_READ',
        'INVOICE_UPDATE',
        'REPORT_READ',
      ]
        .map((c) => byCode.get(c))
        .filter(Boolean) as string[];

      const accountantPerms = ['EXPENSE_READ', 'INVOICE_READ', 'REPORT_READ']
        .map((c) => byCode.get(c))
        .filter(Boolean) as string[];

      const rpRepo = qr.manager.getRepository(RolePermission);

      // Owner: كل شيء
      await rpRepo.save(
        allPermIds.map((pid) => ({ roleId: ownerRole.id, permissionId: pid })),
      );

      // BusinessAdmin
      await rpRepo.save(
        adminPerms.map((pid) => ({ roleId: adminRole.id, permissionId: pid })),
      );

      // Finance
      await rpRepo.save(
        financePerms.map((pid) => ({
          roleId: financeRole.id,
          permissionId: pid,
        })),
      );

      // Accountant
      await rpRepo.save(
        accountantPerms.map((pid) => ({
          roleId: accountantRole.id,
          permissionId: pid,
        })),
      );

      // 5) Create membership for owner
      await qr.manager.getRepository(Membership).save({
        userId: ownerUserId,
        companyId: company.id,
        roleId: ownerRole.id,
        status: 'ACTIVE',
      });

      await qr.commitTransaction();

      // 6) Return access token for this company
      const accessToken = this.auth.signAccess(ownerUserId, company.id);

      return {
        message: 'Company created',
        companyId: company.id,
        accessToken,
        role: { id: ownerRole.id, name: ownerRole.name },
      };
    } catch (e) {
      await qr.rollbackTransaction();
      throw e;
    } finally {
      await qr.release();
    }
  }

  async listMyCompanies(userId: string) {
    const memberships = await this.memRepo.find({
      where: { userId, status: 'ACTIVE' },
    });
    const companyIds = memberships.map((m) => m.companyId);

    if (companyIds.length === 0) return { companies: [] };

    const companies = await this.companyRepo.find({
      where: { id: In(companyIds) },
    });

    return {
      companies: companies.map((c) => ({
        id: c.id,
        name: c.name,
        currency: c.currency,
        taxId: c.taxId,
      })),
    };
  }
}
