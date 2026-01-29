// src/common/guards/company.guard.ts
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { User } from '../../db/entities/user.entity';
import { Membership } from '../../db/entities/membership.entity';
import { Role } from '../../db/entities/role.entity';
import { RolePermission } from '../../db/entities/role-permission.entity';
import { Permission } from '../../db/entities/permission.entity';

@Injectable()
export class CompanyGuard implements CanActivate {
  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    @InjectRepository(Membership) private memRepo: Repository<Membership>,
    @InjectRepository(Role) private roleRepo: Repository<Role>,
    @InjectRepository(RolePermission)
    private rpRepo: Repository<RolePermission>,
    @InjectRepository(Permission) private permRepo: Repository<Permission>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const req: any = ctx.switchToHttp().getRequest();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const jwt = req.user; // from JwtAuthGuard
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const userId = jwt?.sub;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const companyId = jwt?.companyId;

    if (!userId || !companyId)
      throw new ForbiddenException('Missing company context');

    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user || user.status !== 'ACTIVE')
      throw new ForbiddenException('User not active');

    const membership = await this.memRepo.findOne({
      where: { userId, companyId, status: In(['ACTIVE', 'INVITED']) },
    });
    if (!membership || membership.status !== 'ACTIVE')
      throw new ForbiddenException('No access to this company');

    const role = await this.roleRepo.findOne({
      where: { id: membership.roleId, companyId },
    });
    if (!role) throw new ForbiddenException('Role invalid');

    const rolePerms = await this.rpRepo.find({ where: { roleId: role.id } });
    const permIds = rolePerms.map((rp) => rp.permissionId);
    const perms = permIds.length
      ? await this.permRepo.find({ where: { id: In(permIds) } })
      : [];
    const codes = perms.map((p) => p.code);

    req.companyId = companyId;
    req.userContext = {
      userId,
      companyId,
      roleName: role.name,
      permissions: codes,
    };

    return true;
  }
}
