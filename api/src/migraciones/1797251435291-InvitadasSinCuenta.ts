import { MigrationInterface, QueryRunner } from 'typeorm';

// Invitadas sin cuenta: el email deja de ser obligatorio (null = invitada).
// "down" deshace el cambio (solo funciona si no queda ninguna invitada).

export class InvitadasSinCuenta1797251435291 implements MigrationInterface {
  name = 'InvitadasSinCuenta1797251435291';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarias" ALTER COLUMN "email" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarias" ALTER COLUMN "email" SET NOT NULL`,
    );
  }
}
