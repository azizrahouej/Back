import { IsUUID, IsString, MinLength } from 'class-validator';

export class RefreshDto {
  @IsString()
  @MinLength(10)
  refreshToken: string;

  @IsUUID()
  companyId: string;
}
