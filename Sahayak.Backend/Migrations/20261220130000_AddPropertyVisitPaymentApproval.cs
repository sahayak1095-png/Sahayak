using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261220130000_AddPropertyVisitPaymentApproval")]
public partial class AddPropertyVisitPaymentApproval : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Some production databases already contain this column from an earlier
        // manual/schema update. Keep the migration chain moving in either case.
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyVisits"
            ADD COLUMN IF NOT EXISTS "PaymentStatus" character varying(30)
            NOT NULL DEFAULT 'Payment Pending';
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyVisits"
            DROP COLUMN IF EXISTS "PaymentStatus";
            """);
    }
}
