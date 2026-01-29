import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';

import { RegisterOwnerDto } from './dto/register-owner.dto';
import { LoginDto } from './dto/login.dto';
import { SelectCompanyDto } from './dto/select-company.dto';
import { SwitchCompanyDto } from './dto/switch-company.dto';

import { JwtAccessGuard } from '../common/guards/jwt-access.guard';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register-owner')
  registerOwner(@Body() dto: RegisterOwnerDto) {
    return this.auth.registerOwner(dto);
  }

  // Platform admin approves owner (admin must be logged and isPlatformAdmin=true)
  @UseGuards(JwtAccessGuard)
  @Post('admin/approve/:userId')
  approve(@Req() req: any, @Param('userId') userId: string) {
    return this.auth.approveOwner(req.user.sub, userId);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  // Select company uses refresh token in body (validated by jwt-refresh strategy)
  @UseGuards(AuthGuard('jwt-refresh'))
  @Post('select-company')
  selectCompany(@Req() req: any, @Body() dto: SelectCompanyDto) {
    // req.user.sub from refresh payload
    return this.auth.selectCompany(req.user.sub, dto.companyId);
  }

  // Switch company uses access token (must be Owner in current company)
  @UseGuards(JwtAccessGuard)
  @Post('switch-company')
  switchCompany(@Req() req: any, @Body() dto: SwitchCompanyDto) {
    const currentUserId = req.user.sub;
    const currentCompanyId = req.user.companyId;
    return this.auth.switchCompany(
      currentUserId,
      currentCompanyId,
      dto.targetCompanyId,
    );
  }
}
