import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { TenantCommonModule } from '../../common/tenant/tenant-common.module';
import { CustomerProfile } from './entities/customer-profile.entity';
import { CustomerAddress } from './entities/customer-address.entity';
import { CustomerService } from './services/customer.service';
import { CustomerProfileService } from './services/customer-profile.service';
import { CustomerAddressService } from './services/customer-address.service';
import { CustomerResolver } from './resolvers/customer.resolver';
import { CustomerAddressResolver } from './resolvers/customer-address.resolver';
import { User } from '../auth/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, CustomerProfile, CustomerAddress]),
    AuthModule,
    TenantCommonModule,
  ],
  providers: [
    CustomerService,
    CustomerProfileService,
    CustomerAddressService,
    CustomerResolver,
    CustomerAddressResolver,
  ],
  exports: [CustomerService, CustomerProfileService, CustomerAddressService],
})
export class CustomerModule {}
