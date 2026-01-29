import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import type { StringValue } from 'ms';

import { User } from '../db/entities/user.entity';
import { Membership } from '../db/entities/membership.entity';
import { Role } from '../db/entities/role.entity';
import { Company } from '../db/entities/company.entity';

import { RegisterOwnerDto } from './dto/register-owner.dto';
import { LoginDto } from './dto/login.dto';

type CompanyItem = {
  companyId: string;
  companyName: string;
  roleId: string;
  roleName: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Membership)
    private readonly memRepo: Repository<Membership>,
    @InjectRepository(Role) private readonly rolesRepo: Repository<Role>,
    @InjectRepository(Company)
    private readonly companiesRepo: Repository<Company>,
  ) {}

  // ---------- Tokens ----------
  signAccess(userId: string, companyId: string) {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET is missing');

    const exp = (process.env.JWT_ACCESS_EXPIRES || '15m') as StringValue;

    return this.jwt.sign(
      { sub: userId, companyId },
      { secret, expiresIn: exp },
    );
  }

  signRefresh(userId: string) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error('JWT_REFRESH_SECRET is missing');

    const exp = (process.env.JWT_REFRESH_EXPIRES || '30d') as StringValue;

    return this.jwt.sign({ sub: userId }, { secret, expiresIn: exp });
  }

  // ---------- Register Owner (Pending) ----------
  async registerOwner(dto: RegisterOwnerDto) {
    const email = dto.email.toLowerCase().trim();

    const exists = await this.usersRepo.findOne({ where: { email } });
    if (exists) throw new BadRequestException('Email already used');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.usersRepo.save({
      fullName: dto.fullName,
      email,
      passwordHash,
      status: 'PENDING',
      isPlatformAdmin: false,
    });

    return {
      message: 'Registered. Waiting for platform admin approval.',
      userId: user.id,
    };
  }

  // ---------- Platform Admin Approve ----------
  async approveOwner(platformAdminId: string, userId: string) {
    const admin = await this.usersRepo.findOne({
      where: { id: platformAdminId },
    });
    if (!admin || !admin.isPlatformAdmin) {
      throw new ForbiddenException('Only platform admin');
    }

    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new BadRequestException('User not found');

    user.status = 'ACTIVE';
    await this.usersRepo.save(user);

    return { message: 'Approved', userId: user.id };
  }

  // ---------- Login ----------
  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    const user = await this.usersRepo.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException(`User status is ${user.status}`);
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const memberships = await this.memRepo.find({
      where: { userId: user.id, status: 'ACTIVE' },
    });

    const companies: CompanyItem[] = [];

    for (const m of memberships) {
      const role = await this.rolesRepo.findOne({
        where: { id: m.roleId, companyId: m.companyId }, // scoped per company
      });

      const company = await this.companiesRepo.findOne({
        where: { id: m.companyId },
      });

      companies.push({
        companyId: m.companyId,
        companyName: company?.name ?? 'Unknown Company',
        roleId: m.roleId,
        roleName: role?.name ?? 'UNKNOWN',
      });
    }

    const refreshToken = this.signRefresh(user.id);

    return {
      user: { id: user.id, fullName: user.fullName, email: user.email },
      refreshToken,
      companies,
      message:
        'Login ok. Use /auth/select-company to get access token for a company.',
    };
  }

  // ---------- Select Company (Create access token) ----------
  async selectCompany(userId: string, companyId: string) {
    const membership = await this.memRepo.findOne({
      where: { userId, companyId, status: 'ACTIVE' },
    });
    if (!membership) throw new ForbiddenException('No access to this company');

    const role = await this.rolesRepo.findOne({
      where: { id: membership.roleId, companyId },
    });
    if (!role) throw new ForbiddenException('Role invalid');

    const accessToken = this.signAccess(userId, companyId);

    return {
      accessToken,
      companyId,
      role: { id: role.id, name: role.name },
    };
  }

  // ---------- Switch Company (Owner only) ----------
  async switchCompany(
    currentUserId: string,
    currentCompanyId: string,
    targetCompanyId: string,
  ) {
    const currentMembership = await this.memRepo.findOne({
      where: {
        userId: currentUserId,
        companyId: currentCompanyId,
        status: 'ACTIVE',
      },
    });
    if (!currentMembership)
      throw new ForbiddenException('No access to current company');

    const currentRole = await this.rolesRepo.findOne({
      where: { id: currentMembership.roleId, companyId: currentCompanyId },
    });

    const isOwner = (currentRole?.name ?? '').toLowerCase() === 'owner';
    if (!isOwner) throw new ForbiddenException('Only Owner can switch company');

    const targetMembership = await this.memRepo.findOne({
      where: {
        userId: currentUserId,
        companyId: targetCompanyId,
        status: 'ACTIVE',
      },
    });
    if (!targetMembership)
      throw new ForbiddenException('No access to target company');

    const targetRole = await this.rolesRepo.findOne({
      where: { id: targetMembership.roleId, companyId: targetCompanyId },
    });
    if (!targetRole)
      throw new ForbiddenException('Role invalid in target company');

    const accessToken = this.signAccess(currentUserId, targetCompanyId);

    return {
      accessToken,
      companyId: targetCompanyId,
      role: { id: targetRole.id, name: targetRole.name },
    };
  }
}
