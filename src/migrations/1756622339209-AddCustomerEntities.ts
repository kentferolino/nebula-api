import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerEntities1756622339209 implements MigrationInterface {
  name = 'AddCustomerEntities1756622339209';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "organizationId" uuid NOT NULL, "companyId" uuid NOT NULL, "parentId" uuid, "name" character varying(100) NOT NULL, "slug" character varying(100) NOT NULL, "description" text, "imageUrl" character varying(500), "displayOrder" integer NOT NULL DEFAULT '0', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9a6f051e66982b5f0318981bca" ON "categories" ("parentId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_92d9e96e1be5a0b3e94fddb892" ON "categories" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fe443d2de1a8eece18310ef9b2" ON "categories" ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_5614b142a0d6ead913089b5f74" ON "categories" ("companyId", "slug") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inventory_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "productId" uuid, "variantId" uuid, "companyId" uuid NOT NULL, "quantityAvailable" integer NOT NULL DEFAULT '0', "quantityReserved" integer NOT NULL DEFAULT '0', "quantityIncoming" integer NOT NULL DEFAULT '0', "reorderPoint" integer, "reorderQuantity" integer, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_4a1e232a660d7d51a13f20099b" UNIQUE ("productId"), CONSTRAINT "REL_3b2d13feb14d9846fe503e45e5" UNIQUE ("variantId"), CONSTRAINT "CHK_6cb857f329ce902686e7a7c288" CHECK (("productId" IS NOT NULL AND "variantId" IS NULL) OR ("productId" IS NULL AND "variantId" IS NOT NULL)), CONSTRAINT "PK_cf2f451407242e132547ac19169" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3b2d13feb14d9846fe503e45e5" ON "inventory_items" ("variantId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4a1e232a660d7d51a13f20099b" ON "inventory_items" ("productId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f93f29598f35a71ea2f22bd9fd" ON "inventory_items" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_variants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "productId" uuid NOT NULL, "companyId" uuid NOT NULL, "sku" character varying(100) NOT NULL, "name" character varying(255), "options" jsonb NOT NULL DEFAULT '{}', "price" numeric(10,2), "compareAtPrice" numeric(10,2), "cost" numeric(10,2), "weight" numeric(10,3), "imageUrl" character varying(500), "position" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_281e3f2c55652d6a22c0aa59fd7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6e1fa8f57ef34c2bc503e1997f" ON "product_variants" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f515690c571a03400a9876600b" ON "product_variants" ("productId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_2eda39a3faa2ed4550267056da" ON "product_variants" ("companyId", "sku") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."products_status_enum" AS ENUM('active', 'draft', 'archived')`,
    );
    await queryRunner.query(
      `CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "organizationId" uuid NOT NULL, "companyId" uuid NOT NULL, "sku" character varying(100) NOT NULL, "name" character varying(255) NOT NULL, "description" text, "categoryId" uuid, "price" numeric(10,2) NOT NULL, "compareAtPrice" numeric(10,2), "cost" numeric(10,2), "taxRate" numeric(5,2) NOT NULL DEFAULT '0', "weight" numeric(10,3), "weightUnit" character varying(10) NOT NULL DEFAULT 'kg', "trackInventory" boolean NOT NULL DEFAULT true, "allowBackorder" boolean NOT NULL DEFAULT false, "status" "public"."products_status_enum" NOT NULL DEFAULT 'draft', "images" jsonb NOT NULL DEFAULT '[]', "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1846199852a695713b1f8f5e9a" ON "products" ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ff56834e735fa78a15d0cf2192" ON "products" ("categoryId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_47942e65af8e4235d4045515f0" ON "products" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_746c8057201c260fe77b5e7f61" ON "products" ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_0acbfcfe37d7e85d8137b6ef41" ON "products" ("companyId", "sku") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."customer_addresses_type_enum" AS ENUM('billing', 'shipping', 'both')`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_addresses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "customerProfileId" uuid NOT NULL, "companyId" uuid NOT NULL, "type" "public"."customer_addresses_type_enum" NOT NULL DEFAULT 'both', "label" character varying, "firstName" character varying NOT NULL, "lastName" character varying NOT NULL, "company" character varying, "street" character varying NOT NULL, "street2" character varying, "city" character varying NOT NULL, "state" character varying NOT NULL, "postalCode" character varying NOT NULL, "country" character varying(2) NOT NULL, "phone" character varying, "isDefault" boolean NOT NULL DEFAULT false, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_336bda7b0a0cd04241f719fc834" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_036c475c6ea7e67defb5085736" ON "customer_addresses" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2ed3e2f0a18870212ca0496059" ON "customer_addresses" ("companyId", "isDefault") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_73ed704e8dccffb1f8497b5d27" ON "customer_addresses" ("customerProfileId", "companyId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."customer_profiles_status_enum" AS ENUM('active', 'inactive', 'blocked')`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_profiles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "companyId" uuid NOT NULL, "phone" character varying, "preferences" jsonb NOT NULL DEFAULT '{}', "dateOfBirth" date, "marketingOptIn" boolean NOT NULL DEFAULT true, "status" "public"."customer_profiles_status_enum" NOT NULL DEFAULT 'active', "version" integer NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_5b534069c56790acd59665798c" UNIQUE ("userId"), CONSTRAINT "PK_ece08ee55cbe707d9f870907727" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5b534069c56790acd59665798c" ON "customer_profiles" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bc279b6e96f1875894502ea82c" ON "customer_profiles" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_3e01bd0e12ee220c1b7adbc839" ON "customer_profiles" ("userId", "companyId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" ADD CONSTRAINT "FK_9a6f051e66982b5f0318981bcaa" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inventory_items" ADD CONSTRAINT "FK_4a1e232a660d7d51a13f20099b2" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inventory_items" ADD CONSTRAINT "FK_3b2d13feb14d9846fe503e45e5d" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_variants" ADD CONSTRAINT "FK_f515690c571a03400a9876600b5" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "FK_ff56834e735fa78a15d0cf21926" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_addresses" ADD CONSTRAINT "FK_a3c3ed0b4d09ef07bc53849e40d" FOREIGN KEY ("customerProfileId") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_profiles" ADD CONSTRAINT "FK_5b534069c56790acd59665798c3" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "customer_profiles" DROP CONSTRAINT "FK_5b534069c56790acd59665798c3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_addresses" DROP CONSTRAINT "FK_a3c3ed0b4d09ef07bc53849e40d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" DROP CONSTRAINT "FK_ff56834e735fa78a15d0cf21926"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_variants" DROP CONSTRAINT "FK_f515690c571a03400a9876600b5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inventory_items" DROP CONSTRAINT "FK_3b2d13feb14d9846fe503e45e5d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inventory_items" DROP CONSTRAINT "FK_4a1e232a660d7d51a13f20099b2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "categories" DROP CONSTRAINT "FK_9a6f051e66982b5f0318981bcaa"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3e01bd0e12ee220c1b7adbc839"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bc279b6e96f1875894502ea82c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5b534069c56790acd59665798c"`,
    );
    await queryRunner.query(`DROP TABLE "customer_profiles"`);
    await queryRunner.query(
      `DROP TYPE "public"."customer_profiles_status_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_73ed704e8dccffb1f8497b5d27"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2ed3e2f0a18870212ca0496059"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_036c475c6ea7e67defb5085736"`,
    );
    await queryRunner.query(`DROP TABLE "customer_addresses"`);
    await queryRunner.query(
      `DROP TYPE "public"."customer_addresses_type_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0acbfcfe37d7e85d8137b6ef41"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_746c8057201c260fe77b5e7f61"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_47942e65af8e4235d4045515f0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ff56834e735fa78a15d0cf2192"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1846199852a695713b1f8f5e9a"`,
    );
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TYPE "public"."products_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2eda39a3faa2ed4550267056da"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f515690c571a03400a9876600b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6e1fa8f57ef34c2bc503e1997f"`,
    );
    await queryRunner.query(`DROP TABLE "product_variants"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f93f29598f35a71ea2f22bd9fd"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4a1e232a660d7d51a13f20099b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3b2d13feb14d9846fe503e45e5"`,
    );
    await queryRunner.query(`DROP TABLE "inventory_items"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5614b142a0d6ead913089b5f74"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fe443d2de1a8eece18310ef9b2"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_92d9e96e1be5a0b3e94fddb892"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9a6f051e66982b5f0318981bca"`,
    );
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
