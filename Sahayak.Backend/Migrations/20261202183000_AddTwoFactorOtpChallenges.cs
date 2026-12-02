using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable
namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261202183000_AddTwoFactorOtpChallenges")]
public partial class AddTwoFactorOtpChallenges : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        CREATE TABLE "TwoFactorOtpChallenges" (
            "Id" uuid NOT NULL PRIMARY KEY,
            "PhoneNumber" varchar(20) NOT NULL,
            "ProviderSessionId" varchar(100) NOT NULL,
            "CreatedAt" timestamptz NOT NULL,
            "ExpiresAt" timestamptz NOT NULL,
            "AttemptCount" integer NOT NULL,
            "IsConsumed" boolean NOT NULL
        );
        CREATE INDEX "IX_TwoFactorOtpChallenges_PhoneNumber_CreatedAt"
            ON "TwoFactorOtpChallenges" ("PhoneNumber", "CreatedAt");
        """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        DROP TABLE IF EXISTS "TwoFactorOtpChallenges";
        """);
    }
}
