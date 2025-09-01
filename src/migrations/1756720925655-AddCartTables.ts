import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCartTables1756720925655 implements MigrationInterface {
  name = 'AddCartTables1756720925655';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cart_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "cartId" uuid NOT NULL, "productId" uuid NOT NULL, "productVariantId" uuid, "quantity" integer NOT NULL DEFAULT '1', "priceAtAdded" numeric(10,4) NOT NULL, "currentPrice" numeric(10,4), "taxRateAtAdded" numeric(5,4) NOT NULL DEFAULT '0', "discountPercentage" numeric(5,4) NOT NULL DEFAULT '0', "priceChanged" boolean NOT NULL DEFAULT false, "isAvailable" boolean NOT NULL DEFAULT false, "unavailableReason" character varying(255), "metadata" jsonb, "version" integer NOT NULL, CONSTRAINT "UQ_c931df0040a22c75a96ceafcd59" UNIQUE ("cartId", "productId", "productVariantId"), CONSTRAINT "PK_6fccf5ec03c172d27a28a82928b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_edd714311619a5ad0952504583" ON "cart_items" ("cartId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_72679d98b31c737937b8932ebe" ON "cart_items" ("productId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."carts_status_enum" AS ENUM('active', 'abandoned', 'converted', 'expired', 'merged')`,
    );
    await queryRunner.query(
      `CREATE TABLE "carts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "companyId" uuid NOT NULL, "customerId" uuid, "sessionId" character varying(128), "status" "public"."carts_status_enum" NOT NULL DEFAULT 'active', "expiresAt" TIMESTAMP NOT NULL, "subtotal" numeric(10,4) NOT NULL DEFAULT '0', "taxAmount" numeric(10,4) NOT NULL DEFAULT '0', "shippingAmount" numeric(10,4) NOT NULL DEFAULT '0', "discountAmount" numeric(10,4) NOT NULL DEFAULT '0', "total" numeric(10,4) NOT NULL DEFAULT '0', "currency" character varying(3), "metadata" jsonb, "version" integer NOT NULL, CONSTRAINT "PK_b5f695a59f5ebb50af3c8160816" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_afe8a0565f48e1d6ad51502aaf" ON "carts" ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_78bd84419ec0f3913cde6a0372" ON "carts" ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a4393093f31aabad6de1f54b0e" ON "carts" ("customerId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_08c5fb75dc0c2ed434aac2b0f5" ON "carts" ("sessionId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4e68206ae4a5d92fadfff8b75f" ON "carts" ("expiresAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5038a6417de35c0ac0c9d7c232" ON "carts" ("companyId", "sessionId", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7c3df1c4be6f995883ede06f38" ON "carts" ("companyId", "customerId", "status") `,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" ADD CONSTRAINT "FK_edd714311619a5ad09525045838" FOREIGN KEY ("cartId") REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" ADD CONSTRAINT "FK_72679d98b31c737937b8932ebe6" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" ADD CONSTRAINT "FK_98ba4bbf6e3611d2062b898f5c1" FOREIGN KEY ("productVariantId") REFERENCES "product_variants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "carts" ADD CONSTRAINT "FK_a4393093f31aabad6de1f54b0e9" FOREIGN KEY ("customerId") REFERENCES "customer_profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "carts" DROP CONSTRAINT "FK_a4393093f31aabad6de1f54b0e9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" DROP CONSTRAINT "FK_98ba4bbf6e3611d2062b898f5c1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" DROP CONSTRAINT "FK_72679d98b31c737937b8932ebe6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_items" DROP CONSTRAINT "FK_edd714311619a5ad09525045838"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7c3df1c4be6f995883ede06f38"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5038a6417de35c0ac0c9d7c232"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4e68206ae4a5d92fadfff8b75f"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_08c5fb75dc0c2ed434aac2b0f5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a4393093f31aabad6de1f54b0e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_78bd84419ec0f3913cde6a0372"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_afe8a0565f48e1d6ad51502aaf"`,
    );
    await queryRunner.query(`DROP TABLE "carts"`);
    await queryRunner.query(`DROP TYPE "public"."carts_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_edd714311619a5ad0952504583"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_72679d98b31c737937b8932ebe"`,
    );
    await queryRunner.query(`DROP TABLE "cart_items"`);
  }
}
