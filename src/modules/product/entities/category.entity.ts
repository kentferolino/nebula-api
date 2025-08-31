import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  JoinColumn,
} from 'typeorm';
import {
  IsNotEmpty,
  IsString,
  IsBoolean,
  IsOptional,
  IsInt,
  Min,
  Matches,
} from 'class-validator';
import type {
  OrganizationId,
  CompanyId,
} from '../../../common/types/branded-types';
import { Product } from './product.entity';

@Entity('categories')
@Index(['companyId', 'slug'], { unique: true })
@Index(['organizationId'])
@Index(['companyId'])
@Index(['parentId'])
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @IsNotEmpty()
  organizationId: OrganizationId;

  @Column('uuid')
  @IsNotEmpty()
  companyId: CompanyId;

  @Column({ type: 'uuid', nullable: true })
  @IsOptional()
  parentId?: string;

  @Column({ length: 100 })
  @IsNotEmpty()
  @IsString()
  name: string;

  @Column({ length: 100 })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  slug: string;

  @Column({ type: 'text', nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Column({ length: 500, nullable: true })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @Column({ type: 'int', default: 0 })
  @IsInt()
  @Min(0)
  displayOrder: number = 0;

  @Column({ default: true })
  @IsBoolean()
  isActive: boolean = true;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Category, (category) => category.children, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'parentId' })
  parent?: Category;

  @OneToMany(() => Category, (category) => category.parent)
  children: Category[] = [];

  @OneToMany(() => Product, (product) => product.category)
  products: Product[] = [];
}
