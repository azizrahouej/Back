import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { CompaniesService } from './companies.service';
import { CreateCompanyDto } from './dto/create-company.dto';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  // ✅ Create company using refreshToken (so user can create first company)
  @UseGuards(AuthGuard('jwt-refresh'))
  @Post()
  create(@Req() req: any, @Body() dto: CreateCompanyDto) {
    return this.companies.createCompany(req.user.sub, dto);
  }

  // ✅ List my companies (also via refresh)
  @UseGuards(AuthGuard('jwt-refresh'))
  @Get('my')
  myCompanies(@Req() req: any) {
    return this.companies.listMyCompanies(req.user.sub);
  }
}
