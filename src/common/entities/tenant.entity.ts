import { Column, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

export abstract class TenantEntity extends BaseEntity {
  @Column({ type: 'uuid' })
  @Index()
  organizationId: string;

  @Column({ type: 'uuid' })
  @Index()
  companyId: string;
}
